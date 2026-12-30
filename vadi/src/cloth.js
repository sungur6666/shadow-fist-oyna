// Verlet kumaş: palto eteği ve atkı
import * as THREE from 'three'; import { litMat } from './models.js';
export class Cloth {
  constructor(nx, ny, rest, col, o = {}) {
    this.nx = nx; this.ny = ny; const N = nx * ny; this.N = N; this.p = new Float32Array(N * 3); this.o = new Float32Array(N * 3); this.c = []; this.pin = o.pin || (() => null); const at = (i, j) => j * nx + i; const R = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const v = rest(i, j); R.push(v); this.p.set(v, at(i, j) * 3) } this.o.set(this.p); const L = (a, b, k) => this.c.push([a, b, Math.hypot(R[a][0] - R[b][0], R[a][1] - R[b][1], R[a][2] - R[b][2]), k]);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = at(i, j); if (i + 1 < nx) L(a, at(i + 1, j), 1); if (j + 1 < ny) L(a, at(i, j + 1), 1); if (i + 1 < nx && j + 1 < ny) { L(a, at(i + 1, j + 1), .6); L(at(i + 1, j), at(i, j + 1), .6) } if (i + 2 < nx) L(a, at(i + 2, j), o.bend ?? .25); if (j + 2 < ny) L(a, at(i, j + 2), o.bend ?? .25) }
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); const c = new THREE.Color(col), cc = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const s = o.stripe && (i / nx | 0) > ny - 3 ? 1.9 : 1; cc.set([c.r * s, c.g * s, c.b * s], i * 3) } g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); const ix = []; for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = at(i, j), b = a + nx; ix.push(a, b, a + 1, a + 1, b, b + 1) } g.setIndex(ix); g.computeVertexNormals(); this.mat = litMat({ roughness: .95, side: THREE.DoubleSide, envMapIntensity: .2 }); this.m = new THREE.Mesh(g, this.mat); this.m.frustumCulled = false; this.acc = 0; this.first = true; this.drag = o.drag ?? .9
  }
  // caps: [ax,ay,az,bx,by,bz,r]
  up(dt, caps, wind, t) {
    const { p, o, N } = this, pins = []; for (let i = 0; i < N; i++) { const v = this.pin(i % this.nx, i / this.nx | 0); if (v) pins.push([i, v.x, v.y, v.z, p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]) }
    if (this.first && pins.length) { this.first = false; const q = pins[0], dx = q[1] - p[q[0] * 3], dy = q[2] - p[q[0] * 3 + 1], dz = q[3] - p[q[0] * 3 + 2]; for (let i = 0; i < N; i++) { p[i * 3] += dx; p[i * 3 + 1] += dy; p[i * 3 + 2] += dz } o.set(p); for (const q of pins) { q[4] = q[1]; q[5] = q[2]; q[6] = q[3] } }
    this.acc += Math.min(dt, .05); const H = 1 / 120, n = Math.min(6, this.acc / H | 0); this.acc -= n * H; if (!n) return;
    for (let s = 1; s <= n; s++) {
      for (let i = 0; i < N; i++) { const k = i * 3, x = p[k], y = p[k + 1], z = p[k + 2], g = .55 + .45 * Math.sin(t * 2.3 + z * 3 + x * 2) + .35 * Math.sin(t * 7.1 + y * 9 + i); const D = Math.pow(this.drag, H * 12); p[k] += (x - o[k]) * D + wind.x * g * H * H; p[k + 1] += (y - o[k + 1]) * D + (-9.8 + wind.y * g) * H * H; p[k + 2] += (z - o[k + 2]) * D + wind.z * g * H * H; o[k] = x; o[k + 1] = y; o[k + 2] = z }
      for (let it = 0; it < 5; it++) {
        for (const q of pins) { const f = s / n, k = q[0] * 3; p[k] = q[4] + (q[1] - q[4]) * f; p[k + 1] = q[5] + (q[2] - q[5]) * f; p[k + 2] = q[6] + (q[3] - q[6]) * f }
        for (const [a, b, L, w] of this.c) { const A = a * 3, B = b * 3, dx = p[B] - p[A], dy = p[B + 1] - p[A + 1], dz = p[B + 2] - p[A + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = (l - L) / l * .5 * w; p[A] += dx * f; p[A + 1] += dy * f; p[A + 2] += dz * f; p[B] -= dx * f; p[B + 1] -= dy * f; p[B + 2] -= dz * f }
        if (it > 2) for (let i = 0; i < N; i++) { const k = i * 3; for (const c of caps) { const ux = c[3] - c[0], uy = c[4] - c[1], uz = c[5] - c[2]; let h = ((p[k] - c[0]) * ux + (p[k + 1] - c[1]) * uy + (p[k + 2] - c[2]) * uz) / (ux * ux + uy * uy + uz * uz); h = h < 0 ? 0 : h > 1 ? 1 : h; const x = p[k] - c[0] - ux * h, y = p[k + 1] - c[1] - uy * h, z = p[k + 2] - c[2] - uz * h, d = Math.sqrt(x * x + y * y + z * z); if (d < c[6] && d > 1e-5) { const f = c[6] / d - 1; p[k] += x * f; p[k + 1] += y * f; p[k + 2] += z * f } } if (p[k + 1] < .02) p[k + 1] = .02 }
      } for (const q of pins) { const k = q[0] * 3; p[k] = q[1] * (s / n) + q[4] * (1 - s / n); p[k + 1] = q[2] * (s / n) + q[5] * (1 - s / n); p[k + 2] = q[3] * (s / n) + q[6] * (1 - s / n) }
    } this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals()
  }
}
