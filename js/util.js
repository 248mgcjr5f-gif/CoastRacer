// Gedeelde hulpmiddelen: ruis, wiskunde, geometrie samenvoegen, procedurele texturen
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const col = h => new THREE.Color(h);
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.r = (lo, hi) => lo + (hi - lo) * f();
  f.pick = a => a[Math.floor(f() * a.length)];
  f.sign = () => f() < .5 ? -1 : 1;
  return f;
}
const h2 = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(h2(xi, yi), h2(xi + 1, yi), u), lerp(h2(xi, yi + 1), h2(xi + 1, yi + 1), u), v);
}
export function fbm(x, y, o = 4) { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s / n; }
export function ridge(x, y, o = 4) { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { const v = 1 - Math.abs(noise(x, y) * 2 - 1); s += a * v * v; n += a; x = x * 2.05 + 11.3; y = y * 2.05 + 5.9; a *= .5; } return s / n; }

/* ---------- geometrie ---------- */
// parts: [{g, c, m, e}]  c = hex | (x,y,z,nx,ny,nz)=>[r,g,b]
export function merge(parts) {
  let n = 0; const list = [];
  for (const p of parts) {
    let g = p.g.index ? p.g.toNonIndexed() : p.g.clone();
    if (p.m) g.applyMatrix4(p.m);
    if (!g.attributes.normal) g.computeVertexNormals();
    list.push([g, p]); n += g.attributes.position.count;
  }
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), T = new Float32Array(n * 2), S = new Float32Array(n);
  let o = 0; const c = new THREE.Color();
  for (const [g, p] of list) {
    const k = g.attributes.position.count;
    P.set(g.attributes.position.array.subarray(0, k * 3), o * 3); N.set(g.attributes.normal.array.subarray(0, k * 3), o * 3);
    if (g.attributes.uv) T.set(g.attributes.uv.array.subarray(0, k * 2), o * 2);
    if (g.attributes.sway) S.set(g.attributes.sway.array.subarray(0, k), o);
    if (g.attributes.color && p.c === undefined) C.set(g.attributes.color.array.subarray(0, k * 3), o * 3);
    else if (typeof p.c === 'function') for (let i = 0; i < k; i++) { const a = (o + i) * 3, r = p.c(P[a], P[a + 1], P[a + 2], N[a], N[a + 1], N[a + 2]); C[a] = r[0]; C[a + 1] = r[1]; C[a + 2] = r[2]; }
    else { c.set(p.c ?? 0xffffff); for (let i = 0; i < k; i++) { const a = (o + i) * 3; C[a] = c.r; C[a + 1] = c.g; C[a + 2] = c.b; } }
    o += k; g.dispose();
  }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  G.setAttribute('color', new THREE.BufferAttribute(C, 3)); G.setAttribute('uv', new THREE.BufferAttribute(T, 2)); G.setAttribute('sway', new THREE.BufferAttribute(S, 1));
  return G;
}
const _q = new THREE.Quaternion(), _e = new THREE.Euler();
export function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(V(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)).clone(), V(sx, sy, sz));
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (a, b, h, s = 12, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open);
export const sph = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b);

// Buis met variabele dikte langs een kromme (ledematen, haar, stammen)
export function limb(pts, radii, seg = 10, rad = 8, flat = 1) {
  const cv = new THREE.CatmullRomCurve3(pts.map(p => Array.isArray(p) ? V(...p) : p), false, 'centripetal');
  const P = [], N = [], T = [], S = [], I = [], fr = cv.computeFrenetFrames(seg, false);
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, p = cv.getPoint(t), x = t * (radii.length - 1), j = Math.min(radii.length - 2, Math.floor(x));
    const r = radii.length === 1 ? radii[0] : lerp(radii[j], radii[j + 1], x - j);
    for (let k = 0; k <= rad; k++) {
      const a = k / rad * TAU, c = Math.cos(a), s = Math.sin(a) * flat;
      const n = fr.normals[i].clone().multiplyScalar(c).addScaledVector(fr.binormals[i], s);
      P.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); n.normalize(); N.push(n.x, n.y, n.z); T.push(k / rad, t); S.push(t);
    }
  }
  const w = rad + 1;
  for (let i = 0; i < seg; i++) for (let k = 0; k < rad; k++) { const a = i * w + k; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  // eindkappen
  for (const e of [0, seg]) { const c = P.length / 3, p = cv.getPoint(e / seg), t = cv.getTangent(e / seg).multiplyScalar(e ? 1 : -1); P.push(p.x, p.y, p.z); N.push(t.x, t.y, t.z); T.push(0, 0); S.push(e ? 1 : 0); for (let k = 0; k < rad; k++) { const a = e * w + k; e ? I.push(a, a + 1, c) : I.push(a + 1, a, c); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('sway', new THREE.Float32BufferAttribute(S, 1));
  g.setIndex(I); return g;
}
export function deform(g, f) { const p = g.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }

/* ---------- texturen ---------- */
export function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); if (o.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = o.aniso ?? 4; return t;
}
// Naadloze ruis: R=grof fbm, G=fijn fbm, B=korrel, A=cellen
function tileNoise(N, f, oct, seed) {
  const out = new Float32Array(N * N); let amp = .5, tot = 0;
  for (let o = 0; o < oct; o++) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N * f, v = y / N * f, xi = Math.floor(u), yi = Math.floor(v), a = u - xi, b = v - yi, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b);
      const g = (i, j) => h2(((xi + i) % f) + seed * 131 + o * 57, ((yi + j) % f) + seed * 17);
      out[y * N + x] += amp * lerp(lerp(g(0, 0), g(1, 0), s), lerp(g(0, 1), g(1, 1), s), t);
    }
    tot += amp; amp *= .5; f *= 2;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
}
let _noise, _norm;
export function noiseTex() {
  if (_noise) return _noise; const N = 256, a = tileNoise(N, 4, 6, 1), b = tileNoise(N, 16, 4, 2), c = tileNoise(N, 64, 2, 3), d = tileNoise(N, 8, 5, 4), D = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { D[i * 4] = a[i] * 255; D[i * 4 + 1] = b[i] * 255; D[i * 4 + 2] = c[i] * 255; D[i * 4 + 3] = d[i] * 255; }
  const t = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return _noise = t;
}
export function normTex() {
  if (_norm) return _norm; const N = 256, a = tileNoise(N, 12, 5, 9), D = new Uint8Array(N * N * 4), g = (x, y) => a[((y + N) % N) * N + (x + N) % N];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const n = V((g(x - 1, y) - g(x + 1, y)) * 7, (g(x, y - 1) - g(x, y + 1)) * 7, 1).normalize(), i = (y * N + x) * 4; D[i] = n.x * 127 + 128; D[i + 1] = n.y * 127 + 128; D[i + 2] = n.z * 127 + 128; D[i + 3] = 255; }
  const t = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return _norm = t;
}
