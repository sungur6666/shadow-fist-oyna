// Görüntü teknikleri: düzlemsel yansıma, ışık saçan yağmur, iç mekân haritalama, alan derinliği, hareket bulanıklığı, AgX
import * as THREE from 'three';

/* AgX: üç boyutlu sahnenin film eğrisi; üstüne hafif kontrast ve doygunluk */
{ const k = 'tonemapping_pars_fragment', a = 'color = agxDefaultContrastApprox( color );', s = THREE.ShaderChunk[k]; if (!s.includes(a)) console.error('AgX eğrisi bulunamadı'); THREE.ShaderChunk[k] = s.replace(a, a + '\n{ color=pow(max(color,vec3(0.)),vec3(1.22)); float l=dot(color,vec3(.2126,.7152,.0722)); color=max(vec3(0.),mix(vec3(l),color,1.14)); }') }

/* ---- iç mekân haritalama: cam düzleminin arkasındaki oda ışınla çözülür ---- */
export const ROOM = `
float rh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 room(vec3 p,vec3 d,vec3 S,float id){
  d=vec3(abs(d.x)<1e-4?1e-4:d.x,abs(d.y)<1e-4?1e-4:d.y,max(d.z,1e-3));
  vec3 t3=max(-p/d,(S-p)/d); float t=min(min(t3.x,t3.y),t3.z); vec3 h=p+d*t; float a=rh(vec2(id,1.)),b=rh(vec2(id,2.)),c=rh(vec2(id,3.));
  vec3 wal=mix(mix(vec3(.42,.12,.09),vec3(.12,.27,.23),step(.4,a)),vec3(.5,.36,.18),step(.72,a)),col;
  if(t==t3.y){ if(d.y<0.){vec2 q=floor(h.xz*2.2);col=mix(vec3(.3,.17,.09),vec3(.16,.08,.045),mod(q.x+q.y,2.));}else{col=vec3(.42,.36,.27)*(.75+.25*step(.12,fract(h.z*1.3)));} }
  else{ bool back=t==t3.z; float u=back?h.x:h.z; col=h.y<.95?vec3(.2,.095,.045)*(.7+.3*step(.06,fract(u*2.6))):wal*(.85+.15*step(.5,fract(u*3.)));
    if(back){ float sh=fract((h.y-1.25)*2.4),k=floor((h.y-1.25)*2.4); if(b>.35&&h.y>1.25&&h.y<2.5&&u>S.x*.12&&u<S.x*.62){ col=vec3(.1,.05,.03); float n=floor(u*11.),r=rh(vec2(n+id,k)); if(sh<.35+.5*r&&abs(fract(u*11.)-.5)<.33)col=mix(vec3(.55,.1,.05),mix(vec3(.75,.5,.14),vec3(.1,.35,.25),step(.66,r)),step(.33,r)); if(sh>.94)col=vec3(.35,.18,.08);} 
      vec2 f=abs(vec2(u-S.x*.8,h.y-1.65))-vec2(.3,.4); float m=max(f.x,f.y); if(m<0.)col=m>-.05?vec3(.7,.48,.18):mix(vec3(.1,.16,.2),vec3(.5,.42,.3),smoothstep(1.4,1.9,h.y+.2*sin(u*7.))); }
    else { float m=max(abs(fract(h.z*.6+c)-.5)-.2,abs(h.y-1.65)-.3); if(m<0.)col=m>-.04?vec3(.6,.42,.16):vec3(.16,.13,.1);} }
  vec3 L=vec3(S.x*.5,min(S.y*.8,2.25),S.z*.48); float q=dot(h-L,h-L); vec3 warm=mix(vec3(1.,.62,.27),vec3(1.,.76,.46),b); col*=warm*(2.6/(.5+q))+.03;
  for(int i=0;i<2;i++){ float z=S.z*(i==0?.66:.36),tc=(z-p.z)/d.z; if(tc>0.&&tc<t){ vec3 g=p+d*tc; float s=float(i),x0=S.x*(.26+.45*fract(a*3.7+s*.43)); vec3 o=vec3(-1.); vec2 e=g.xy-vec2(x0,0.);
      float bob=.012*sin(uTime*(.7+s*.4)+id*5.); if(length((e-vec2(bob,1.2))*vec2(1.12,.92))<.115)o=vec3(.42,.25,.16); if(e.y>1.24&&length((e-vec2(bob,1.235))*vec2(1.05,.95))<.12)o=vec3(.03,.02,.018);
      if(length((e-vec2(0.,.78))*vec2(1.,.62))<.25&&e.y<1.08)o=mix(vec3(.05,.055,.07),vec3(.25,.05,.05),step(.6,fract(b*5.+s*.37)));
      vec2 w=g.xy-vec2(x0+.42,0.); if(abs(w.y-.72)<.025&&abs(w.x)<.42)o=vec3(.4,.2,.09); if(abs(w.x)<.03&&w.y<.72)o=vec3(.12,.06,.03); if(length((w-vec2(-.12,.79))*vec2(1.4,1.))<.045)o=vec3(1.4,.3,.05);
      if(o.x>=0.){ float k=dot(g-L,g-L); col=o*(warm*(1.5/(.4+k))+.03);} } }
  vec3 r=normalize(d); float s=dot(L-p,r); vec3 n=p+r*s-L; if(s>0.&&s<t*length(d))col+=warm*.012/(dot(n,n)+.0022);
  return col; }`;
export const TIME = { value: 0 };

/* ---- düzlemsel yansıma ---- */
export const REF = { uRef: { value: null }, uRefM: { value: new THREE.Matrix4() }, uRefOn: { value: 0 }, uTime: TIME, uRain: { value: 0 } };
export const RIPPLE = `
vec2 ripple(vec2 p,float t){ vec2 o=vec2(0.); for(int k=0;k<2;k++){ vec2 q=p*(k==0?2.6:3.7)+float(k)*7.3,c=floor(q),f=fract(q)-.5; float r=fract(sin(dot(c,vec2(41.3,289.1)))*4375.85),tt=t*1.5+r*9.; float n=floor(tt); tt=fract(tt); vec2 j=(vec2(fract(sin(n*12.9+r*78.)*437.5),fract(sin(n*39.3+r*11.)*761.3))-.5)*.5; vec2 e=f-j; float l=length(e),w=sin((l-tt*.45)*42.)*exp(-abs(l-tt*.45)*16.)*(1.-tt); o+=e/(l+.01)*w; } return o; }`;
export class Mirror {
  constructor() { this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cam = new THREE.PerspectiveCamera(); REF.uRef.value = this.rt.texture }
  render(rd, scene, cam, hide, scale = .5) {
    const s = rd.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(4, s.x * scale | 0), h = Math.max(4, s.y * scale | 0); if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    const c = this.cam; cam.updateMatrixWorld(); const p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), f = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld), u = new THREE.Vector3(0, 1, 0).transformDirection(cam.matrixWorld); if (p.y < .02) { REF.uRefOn.value = 0; return }
    c.position.set(p.x, -p.y, p.z); c.up.set(u.x, -u.y, u.z).negate().negate(); c.lookAt(p.x + f.x, -p.y - f.y, p.z + f.z); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix);
    REF.uRefM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // su altını kesen eğik yakın düzlem
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.004).applyMatrix4(c.matrixWorldInverse), cl = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), e = c.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(cl.x) + e[8]) / e[0], (Math.sign(cl.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cl.multiplyScalar(2 / cl.dot(q)); e[2] = cl.x; e[6] = cl.y; e[10] = cl.z + 1; e[14] = cl.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const on = REF.uRefOn.value, vis = hide.map(o => o.visible); REF.uRefOn.value = 0; REF.uRef.value = null; hide.forEach(o => o.visible = false); const old = rd.getRenderTarget(); rd.setRenderTarget(this.rt); rd.clear(); rd.render(scene, c); rd.setRenderTarget(old); hide.forEach((o, i) => o.visible = vis[i]); REF.uRef.value = this.rt.texture; REF.uRefOn.value = on || 1;
  }
}

/* ---- yağmur: yalnızca ışığın içinden geçerken görünür (ileri saçılım) ---- */
export class Rain {
  constructor(n, post) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    this.u = { uTime: { value: 0 }, uC: { value: new THREE.Vector3() }, uV: { value: new THREE.Vector3(.4, -9.5, 1.1) }, uL: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, -99, 0, 1)) }, uLC: { value: Array.from({ length: 10 }, () => new THREE.Vector3()) }, uFS: { value: 1 }, uRoof: { value: new THREE.Vector4(1, 0, 1, 0) }, uRoofY: { value: 0 }, uGain: { value: 1 }, tD: { value: null }, res: { value: new THREE.Vector2(1, 1) } };
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, defines: post ? { POST: 1 } : {}, side: THREE.DoubleSide, vertexShader: `
attribute vec4 seed; uniform float uTime,uFS,uRoofY,uGain; uniform vec3 uC,uV; uniform vec4 uL[10],uRoof; uniform vec3 uLC[10]; varying vec3 vC; varying float vX;
void main(){ vec3 B=vec3(22.,11.,22.); vec3 v=uV*(.85+.3*seed.w); vec3 p=seed.xyz*B+v*uTime; p=mod(p-uC+B*.5,B)-B*.5+uC; p.y+=1.5;
 vec3 c=vec3(.0012,.0015,.002); vec3 V=normalize(cameraPosition-p);
 for(int i=0;i<10;i++){ vec3 l=p-uL[i].xyz; float d2=dot(l,l),r=uL[i].w; if(d2<r*r){ float ct=dot(l/sqrt(d2+1e-4),V),g=.78; float ph=(1.-g*g)/pow(1.+g*g-2.*g*ct,1.5)*.5+.05; float w=1.-d2/(r*r); c+=uLC[i]*ph*w*w/(d2*.7+.25);} }
 c=mix(vec3(.05,.06,.075),c,uFS)*uGain; float dist=length(cameraPosition-p); float len=.3+.12*seed.w; vec3 dir=normalize(v),side=normalize(cross(dir,V)); float w=max(.0022,dist*.00075); c*=.0022/w*1.5*smoothstep(.3,1.2,dist);
 if(p.y<0.||(p.x>uRoof.x&&p.x<uRoof.y&&p.z>uRoof.z&&p.z<uRoof.w&&p.y<uRoofY))c=vec3(0.); vC=c; vX=position.x; gl_Position=projectionMatrix*viewMatrix*vec4(p+side*position.x*w-dir*position.y*len,1.); }`, fragmentShader: `
varying vec3 vC; varying float vX; uniform sampler2D tD; uniform vec2 res; void main(){
#ifdef POST
 if(gl_FragCoord.z>texture2D(tD,gl_FragCoord.xy/res).r)discard;
#endif
 gl_FragColor=vec4(vC*(1.-vX*vX*.8),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); this.m.frustumCulled = false; this.L = []
  }
  up(dt, cam, lamps, boost = 1) { const u = this.u; u.uTime.value = (u.uTime.value + dt) % 1000; const f = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), p = cam.position; u.uC.value.set(p.x + f.x * 7, p.y + 1, p.z + f.z * 7); const s = lamps.map(l => [Math.hypot(l.x - p.x - f.x * 6, l.y - p.y, l.z - p.z - f.z * 6), l]).sort((a, b) => a[0] - b[0]); for (let i = 0; i < 10; i++) { const l = s[i]?.[1]; if (!l) { u.uL.value[i].set(0, -99, 0, .1); continue } u.uL.value[i].set(l.x, l.y, l.z, Math.min(l.r, 6.5)); u.uLC.value[i].set(l.c[0] * boost, l.c[1] * boost, l.c[2] * boost) } }
}

/* ---- son işlem zinciri ---- */
const FS = 'varying vec2 vU; void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post {
  constructor(rd) {
    this.rd = rd; this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.q); this.c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const hf = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, ...o });
    this.A = hf({ samples: 4 }); this.A.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.B = hf(); this.C = hf({ depthBuffer: false }); this.D = hf({ depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const S = (u, f, d = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: FS, fragmentShader: 'varying vec2 vU;\n' + f, depthTest: false, depthWrite: false, defines: d, toneMapped: !!d.OUT });
    this.copy = S({ t: { value: null } }, 'uniform sampler2D t;void main(){gl_FragColor=texture2D(t,vU);}');
    this.mb = S({ t: { value: null }, tD: { value: null }, iVP: { value: new THREE.Matrix4() }, pVP: { value: new THREE.Matrix4() }, uP: { value: new THREE.Vector4(0, -99, 0, 0) }, uDl: { value: new THREE.Vector3() }, k: { value: 0 } }, `uniform sampler2D t,tD;uniform mat4 iVP,pVP;uniform vec4 uP;uniform vec3 uDl;uniform float k;
void main(){ float z=texture2D(tD,vU).r; if(k<=0.){gl_FragColor=vec4(texture2D(t,vU).rgb,0.);return;} vec4 w=iVP*vec4(vec3(vU,z)*2.-1.,1.); w/=w.w; if(w.y>.03&&w.y<uP.y&&length(w.xz-uP.xz)<uP.w)w.xyz-=uDl; vec4 q=pVP*vec4(w.xyz,1.); vec2 v=q.w>0.?(vU-(q.xy/q.w*.5+.5))*k:vec2(0.); float l=length(v); v*=min(1.,.045/max(l,1e-5)); float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); vec3 c=vec3(0.); for(int i=0;i<10;i++)c+=min(texture2D(t,vU+v*((float(i)+j)/10.-.5)).rgb,vec3(30.)); gl_FragColor=vec4(c/10.,smoothstep(.0015,.006,l)); }`);
    this.dof = S({ t: { value: null }, tD: { value: null }, nf: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() }, foc: { value: 3 }, ap: { value: 1 }, mx: { value: 20 }, st: { value: 1.6 } }, `uniform sampler2D t,tD;uniform vec2 nf,px;uniform float foc,ap,mx,st;
float dep(vec2 u){float z=texture2D(tD,u).r;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));} float coc(float d){return clamp(ap*abs(1./foc-1./d),0.,1.)*mx;}
void main(){ vec4 c0=texture2D(t,vU);float bl=c0.a; vec3 c=min(c0.rgb,vec3(24.)); if(ap<=0.){gl_FragColor=vec4(c,bl);return;} float hit=0.; float cd=dep(vU),cs=coc(cd),tot=1.,r=st; float a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283; for(int i=0;i<150;i++){ if(r>mx)break; vec2 u=vU+vec2(cos(a),sin(a))*r*px; vec3 s=min(texture2D(t,u).rgb,vec3(24.)); float d=dep(u),z=coc(d); if(d>cd)z=min(z,cs*2.); float w=smoothstep(r-1.,r+1.,z); hit+=w; c+=mix(c/tot,s,w); tot+=1.; a+=2.39996; r+=st/r*1.4; } gl_FragColor=vec4(c/tot,max(bl,smoothstep(1.,12.,hit))); }`);
    this.out = S({ t: { value: null }, asp: { value: 1 }, uTime: TIME, dr: { value: Array.from({ length: 12 }, () => new THREE.Vector4(9, 9, 0, 0)) }, fade: { value: 1 }, blo: { value: .05 } }, `uniform sampler2D t;uniform float asp,uTime,fade,blo;uniform vec4 dr[12];
void main(){ vec2 u=vU; float e=1.; vec3 add=vec3(0.); for(int i=0;i<12;i++){ if(dr[i].z<=0.)continue; vec2 q=(vU-dr[i].xy)*vec2(asp,1.)/dr[i].z; q.y*=q.y>0.?.78:1.; float r=dot(q,q); if(r<1.){ float z=sqrt(1.-r); vec2 k=q/(z+.35); u=dr[i].xy-k*vec2(.3/asp,.3)*1.15; u=clamp(u,.01,.99); e=mix(1.,.35,smoothstep(.45,1.,r)); add=vec3(.5,.6,.75)*.35*smoothstep(.16,.0,length(q-vec2(-.32,.42))); } }
 vec4 c0=texture2D(t,u);vec3 c=c0.rgb;if(c0.a>.02){vec2 px=1./vec2(textureSize(t,0));vec3 s=vec3(0.);float ws=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec4 q=texture2D(t,u+vec2(x,y)*px);float w=q.a+.001;s+=q.rgb/(1.+dot(q.rgb,vec3(.3)))*w;ws+=w;}s/=ws;c=mix(c,s/max(.05,1.-dot(s,vec3(.3))),c0.a);}c=c*e+add; c+=(textureLod(t,vU,3.).rgb+textureLod(t,vU,4.).rgb+textureLod(t,vU,5.).rgb)*blo; vec2 v=vU-.5; c*=1.-dot(v,v)*.75; c*=fade; gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
 float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.98,78.23)))*43758.5)-.5; gl_FragColor.rgb+=g*.028; }`, { OUT: 1 });
    this.pVP = new THREE.Matrix4(); this.fresh = true
  }
  size() { const s = this.rd.getDrawingBufferSize(new THREE.Vector2()); if (this.A.width === s.x && this.A.height === s.y) return; for (const k of 'ABCD') this[k].setSize(s.x, s.y); this.fresh = true }
  pass(m, rt) { this.q.material = m; this.rd.setRenderTarget(rt); this.rd.render(this.s, this.c) }
  render(scene, cam, glass, o) {
    this.size(); const rd = this.rd, { A, B, C, D } = this, w = A.width, h = A.height; cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); const VP = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); if (this.fresh || o.cut) { this.pVP.copy(VP); this.fresh = false }
    rd.setRenderTarget(A); rd.clear(); rd.render(scene, cam); this.copy.uniforms.t.value = A.texture; let src = A; if (glass) { this.pass(this.copy, B); rd.clearDepth(); rd.render(glass, cam); src = B }
    let u = this.mb.uniforms; u.t.value = src.texture; u.tD.value = A.depthTexture; u.iVP.value.copy(VP).invert(); u.pVP.value.copy(this.pVP); u.k.value = o.mb ? .75 : 0; if (o.subj) { u.uP.value.set(o.subj.x, o.subj.y + 2.4, o.subj.z, .95); u.uDl.value.copy(o.delta) } else u.uP.value.w = 0; this.pass(this.mb, C); this.pVP.copy(VP);
    u = this.dof.uniforms; u.t.value = C.texture; u.tD.value = A.depthTexture; u.nf.value.set(cam.near, cam.far); u.px.value.set(1 / w, 1 / h); u.foc.value = o.focus; u.ap.value = o.dof || 0; u.mx.value = h * .028; u.st.value = Math.max(1.1, h * .028 / (o.low ? 11 : 15)); this.pass(this.dof, D);
    u = this.out.uniforms; u.t.value = D.texture; u.asp.value = w / h; u.fade.value = o.fade ?? 1; this.pass(this.out, null)
  }
}
