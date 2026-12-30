// Uzaklığa göre sadeleştirme: köşeler ortak kalır, yalnızca üçgen listesi seyrelir
import * as THREE from 'three';
// h boyunda hücreye ve aynı yöne düşen köşeleri tek köşede toplar, ezilen üçgenleri atar
export function thin(P, N, idx, h) {
  const seen = new Map(), to = new Map(), out = [], r = i => {
    let q = to.get(i); if (q !== undefined) return q; const k = i * 3, a = N[k], b = N[k + 1], c = N[k + 2], x = Math.abs(a), y = Math.abs(b), z = Math.abs(c), d = x > y && x > z ? (a > 0 ? 0 : 1) : y > z ? (b > 0 ? 2 : 3) : c > 0 ? 4 : 5;
    const key = (((Math.floor(P[k] / h) + 8192) * 16384 + Math.floor(P[k + 2] / h) + 8192) * 4096 + Math.floor(P[k + 1] / h) + 512) * 6 + d; q = seen.get(key); if (q === undefined) seen.set(key, q = i); to.set(i, q); return q };
  for (let i = 0; i < idx.length; i += 3) { const a = r(idx[i]), b = r(idx[i + 1]), c = r(idx[i + 2]); if (a !== b && b !== c && a !== c) out.push(a, b, c) }
  return out;
}
const share = (g, idx) => { const q = new THREE.BufferGeometry(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); q.setIndex(idx); q.boundingBox = g.boundingBox; q.boundingSphere = g.boundingSphere; return q };
export function levels(g) { const P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array; if (I.length < 3600) return null; return [g, share(g, thin(P, N, I, .045)), share(g, thin(P, N, I, .1))] }
const p = new THREE.Vector3();
// yansımada (low) her şey bir kademe daha sadedir
export function setLod(root, cam, low = 0) { cam.getWorldPosition(p); root.traverse(o => { const L = o.userData.lod; if (!L) return; const d = L[0].boundingBox && !o.isSkinnedMesh ? L[0].boundingBox.distanceToPoint(p) : Math.hypot(o.matrixWorld.elements[12] - p.x, o.matrixWorld.elements[14] - p.z); o.geometry = L[Math.min(2, (d > 24 ? 2 : d > 9 ? 1 : 0) + low)] }) }
