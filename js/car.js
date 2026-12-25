// De roadster van Yvan (eigen ontwerp) en het overige verkeer
import * as THREE from 'three';
import { V, M, merge, limb, box, cyl, sph, lerp, clamp, sstep, canvasTex, TAU, col } from './util.js?v=2612251236';
import { std, patch } from './fx.js?v=2612251236';
import { neus, staart, cabine, stuurwiel, kus, wiel, klauw, zetLicht, embleemTex, binnen, LAMP, KIEUW } from './afwerking.js?v=2612251236';

// Vloeiende tabelcurve (monotone Hermite)
export const curve = P => { const n = P.length, m = []; const d = i => (P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]); for (let i = 0; i < n; i++) { if (i === 0) m.push(d(0)); else if (i === n - 1) m.push(d(n - 2)); else { const a = d(i - 1), b = d(i); m.push(a * b <= 0 ? 0 : 2 * a * b / (a + b)); } }
  return x => { if (x <= P[0][0]) return P[0][1]; if (x >= P[n - 1][0]) return P[n - 1][1]; let i = 0; while (x > P[i + 1][0]) i++; const h = P[i + 1][0] - P[i][0], t = (x - P[i][0]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * P[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * P[i + 1][1] + (t3 - t2) * h * m[i + 1]; }; };
export const cr = (p, t) => { // Catmull-Rom door 2D-punten
  const n = p.length - 1, x = clamp(t) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)];
  const g = k => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f); return [g(0), g(1)]; };

// zonneglans op lak afgetopt, zodat er geen witte vlek uitbrandt
export const LAKL = 'reflectedLight.directSpecular=reflectedLight.directSpecular/(1.+.75*reflectedLight.directSpecular); clearcoatSpecularDirect=clearcoatSpecularDirect/(1.+.35*clearcoatSpecularDirect);';

// Carrosserie als loft: secties langs t (vooruit = +t, model -z)
// punten op de rand van een opening precies op de omtrek leggen: geen kartels
export const opRand = (P, x, y, sx = 1, sy = 1) => { let b = 1e9, r = [x, y]; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ax = P[j][0], ay = P[j][1], dx = P[i][0] - ax, dy = P[i][1] - ay, l = (dx * sx) ** 2 + (dy * sy) ** 2 || 1e-9, k = clamp(((x - ax) * dx * sx * sx + (y - ay) * dy * sy * sy) / l), qx = ax + dx * k, qy = ay + dy * k, d = ((x - qx) * sx) ** 2 + ((y - qy) * sy) ** 2; if (d < b) { b = d; r = [qx, qy]; } } return r; };
export class Body {
  constructor(d) { this.d = d; this.W = curve(d.W); this.S = curve(d.S); this.C = curve(d.C); this.B = curve(d.B); }
  warp(t, x) { const w = this.d.warp; return w && t > w[0] ? w[1] * (t - w[0]) * Math.min(1, (t - w[0]) / .24) * Math.pow(Math.min(1, Math.abs(x) / this.W(t)), w[2]) : 0; } // hoeken van de neus naar achter
  yb(t) { const d = this.d; let y = this.B(t); for (const a of d.axles) { const u = Math.abs(t - a); if (u < d.R) y = Math.max(y, d.ay + Math.sqrt(d.R * d.R - u * u)); } return y; }
  arch(t) { let k = 0; for (const a of this.d.axles) k = Math.max(k, 1 - sstep(this.d.R * .85, this.d.R * 1.35, Math.abs(t - a))); return k; }
  sec(t) {
    const w = this.W(t), s = this.S(t), c = this.C(t), b = this.yb(t), k = this.arch(t), f = this.d.f || [.945, .985, .985, .945, .79, .42];
    const x0 = lerp(f[0], this.d.rel ? .975 : 1.012, k), x1 = lerp(f[1], 1.012, k), x2 = lerp(f[2], .998, k);
    const m = this.d.mod ? this.d.mod(t, s, b) : [0, 0, 0, 0];
    return [[w * x0, b], [w * x1 + m[0], lerp(b, s, .3)], [w * x2 + m[1], lerp(b, s, .74)], [w * f[3], s], [w * f[4], lerp(s, c, .62) + m[2]], [w * f[5], lerp(s, c, .96) + m[3]], [0, c]];
  }
  // motorkap en spatborden als één gespannen vlak: plooien uitstrijken (dunne plaat), randen blijven liggen
  strijk(a, b, v0, n = 40, m = 26, kracht = 30) { const w = m + 1, N = (n + 1) * w, A = [0, 1, 2].map(() => new Float64Array(N)), L = new Float64Array(N); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const q = this.p0(lerp(a, b, i / n), lerp(v0, 1, j / m)); for (let k = 0; k < 3; k++) A[k][i * w + j] = q[k]; }
    const tau = 1 / 72; for (let it = 0; it < kracht / tau; it++) for (let k = 0; k < 3; k++) { const u = A[k], sg = k ? 1 : -1; for (let i = 1; i < n; i++) for (let j = 1; j <= m; j++) { const c = i * w + j, r = j < m ? u[c + 1] : sg * u[c - 1]; L[c] = u[c - w] + u[c + w] + u[c - 1] + r - 4 * u[c]; } for (let i = 2; i < n - 1; i++) for (let j = 2; j <= m; j++) { const c = i * w + j, r = j < m ? L[c + 1] : sg * L[c - 1]; u[c] -= tau * (L[c - w] + L[c + w] + L[c - 1] + r - 4 * L[c]); } for (let i = 0; i <= n; i++) if (!k) u[i * w + m] = 0; }
    this.G = { a, b, v0, n, m, w, A }; }
  g(t, v) { const { a, b, v0, n, m, w, A } = this.G, x = clamp((t - a) / (b - a)) * n, y0 = (v - v0) / (1 - v0) * m, y = Math.max(0, y0), i = Math.min(n - 1, Math.floor(x)), j = Math.min(m - 1, Math.floor(y)), f = x - i, h = y - j, c = (p, q, r, s, z) => .5 * (2 * q + (r - p) * z + (2 * p - 5 * q + 4 * r - s) * z * z + (3 * q - p - 3 * r + s) * z * z * z);
    return A.map((u, k) => { const at = (I, J) => { I = Math.max(0, Math.min(n, I)); let sg = 1; if (J > m) { J = 2 * m - J; if (!k) sg = -1; } return sg * u[I * w + Math.max(0, J)]; }, rij = I => c(at(I, j - 1), at(I, j), at(I, j + 1), at(I, j + 2), h); return c(rij(i - 1), rij(i), rij(i + 1), rij(i + 2), f); }); }
  p(t, v, side = 1, off = 0) { const G = this.G; if (!G || t < G.a || v < G.v0) return this.p0(t, v, side, off); const k = sstep(G.v0, G.v0 + .07, v) * sstep(G.a, G.a + .10, t) * sstep(G.b, G.b - .02, t), mix = (T, V_) => { const P = this.g(T, V_); if (k >= 1) return P; const Q = this.p0(T, V_); return P.map((q, i) => lerp(Q[i], q, k)); }, q = mix(t, v); 
    { const e = .006, t0 = Math.max(G.a, t - e), t1 = Math.min(G.b, t + e), c = this.g(t0, v), d = this.g(t1, v), a = this.g(t, Math.max(G.v0, v - e)), b = this.g(t, Math.min(1, v + e)), x = d.map((z, i) => z - c[i]), y = b.map((z, i) => z - a[i]), n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = Math.hypot(...n) || 1, s = n[0] * .3 + n[1] > 0 ? 1 : -1, o = off + (this.d.lijn ? this.d.lijn(t, v) : 0); if (o) for (let i = 0; i < 3; i++) q[i] += n[i] / l * s * o; }
    q[0] *= side; return q; }
  p0(t, v, side = 1, off = 0) { const q = cr(this.sec(t), v); if (this.d.rel) off += this.d.rel(t, v, q[1]); if (off) { const a = cr(this.sec(t), v - .01), b = cr(this.sec(t), v + .01); const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1; q[0] += ty / l * off; q[1] += -tx / l * off; } return [q[0] * side, q[1], -t + this.warp(t, q[0])]; }
  stations() { const s = new Set(), d = this.d, a = d.t0, b = d.t1, n = d.n || 60; for (let i = 0; i <= n; i++) s.add(lerp(a, b, i / n)); for (const x of d.axles) for (let i = -8; i <= 8; i++) s.add(x + d.R * Math.sin(i / 8 * Math.PI / 2) * .9999); (d.extra || []).forEach(x => s.add(x)); const r = [...s].sort((p, q) => p - q), o = [r[0]]; for (const x of r) if (x - o[o.length - 1] > .004) o.push(x); return o; }
  shell(nv = 26, skip) {
    const st = this.stations(), P = [], I = [], w = nv * 2 + 1;
    for (const t of st) for (let j = 0; j < w; j++) { const v = j <= nv ? j / nv : (2 * nv - j) / nv, sd = j <= nv ? 1 : -1; P.push(...this.p(t, v, sd)); }
    for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < w - 1; j++) { const v = (j < nv ? j + .5 : 2 * nv - j - .5) / nv, t = (st[i] + st[i + 1]) / 2; if (skip && skip(t, v)) continue; const a = i * w + j; I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
    return geo(P, I);
  }
  // panelen delen dezelfde punten en normalen, zodat het licht doorloopt over de naden
  panels(nv, skip, name, gaten = [], binnen) {
    const st = this.stations(), P = [], w = nv * 2 + 1, L = {}, all = [], in_ = gaten.map(G => (i, j) => i >= 0 && j >= 0 && i < st.length - 1 && j < nv && binnen(G, (st[i] + st[i + 1]) / 2, (j + .5) / nv)); st.forEach((t0, i) => { for (let j = 0; j < w; j++) { let t = t0, v = j <= nv ? j / nv : (2 * nv - j) / nv; const J = Math.round(v * nv); gaten.forEach((G, g) => { const f = in_[g], n = f(i, J) + f(i - 1, J) + f(i, J - 1) + f(i - 1, J - 1); if (n && n < 4) [t, v] = opRand(G, t, v, 1, .9); }); P.push(...this.p(t, v, j <= nv ? 1 : -1)); } });
    for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < w - 1; j++) { const v = (j < nv ? j + .5 : 2 * nv - j - .5) / nv, t = (st[i] + st[i + 1]) / 2; if (skip(t, v)) continue; const a = i * w + j, q = [a, a + w, a + 1, a + 1, a + w, a + w + 1]; all.push(...q); (L[name(t, v, j < nv ? 1 : -1)] ??= []).push(...q); }
    const G = geo(P, all), out = {}; for (const k in L) { const g = out[k] = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'uv']) g.setAttribute(n, G.attributes[n]); g.setIndex(L[k]); } return out;
  }
  // rasterpleister net boven het oppervlak
  patch(f, nu, nv, side, off = .004) { const P = [], I = [], w = nv + 1; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [t, v] = f(i / nu, j / nv); P.push(...this.p(t, v, side, off)); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * w + j; side > 0 ? I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1) : I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } return geo(P, I); }
  // voor- of achterkant als bol raster
  cap(t, dir, bulge, y0 = 0, y1 = 1, x0 = -1, x1 = 1, off = 0, nx = 24, ny = 14) {
    const sc = this.sec(t), pts = []; for (let i = 0; i <= 60; i++) pts.push(cr(sc, i / 60)); const b = pts[0][1], c = pts[60][1];
    const wAt = y => { let w = 0; for (let i = 0; i < 60; i++) { const p = pts[i], q = pts[i + 1]; if ((p[1] - y) * (q[1] - y) <= 0 && p[1] !== q[1]) w = Math.max(w, lerp(p[0], q[0], (y - p[1]) / (q[1] - p[1]))); } return w; };
    const full = y0 === 0 && y1 === 1; if (full) ny = Math.max(ny, 30); const P = [], I = [], w = nx + 1; for (let j = 0; j <= ny; j++) { let fy = lerp(y0, y1, j / ny), y = lerp(b, c, fy), hw; if (full) { const q = cr(sc, j / ny); hw = q[0]; y = q[1]; fy = clamp((y - b) / (c - b)); } else hw = wAt(Math.min(y, c - 1e-4)); for (let i = 0; i <= nx; i++) { const u = lerp(x0, x1, i / nx); P.push(u * hw, y, -(t + dir * (bulge(u, fy) + off)) + this.warp(t, u * hw)); } }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * w + i; dir < 0 ? I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w) : I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } return geo(P, I);
  }
}
export function geo(P, I) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); return g; }

export function wheelParts(R, w, det) {
  const r = det ? .2415 : R * .74, parts = [], N = det ? 56 : 14, lathe = (pts, c, n = N) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n); g.rotateZ(Math.PI / 2); parts.push({ g, c }); };
  lathe([[r * 1.0, -w * .47], [R * .84, -w * .515], [R * .95, -w * .49], [R * .992, -w * .43], [R, -w * .3], [R, w * .3], [R * .992, w * .43], [R * .95, w * .49], [R * .84, w * .515], [r * 1.0, w * .47]].reverse(), 0x101012);
  if (det) { // profielgroeven, blokken en ribbels op de wang
    for (const x of [-.27, -.09, .09, .27]) lathe([[R + .0012, x * w - .005], [R + .0012, x * w + .005]].reverse(), 0x030304); for (let k = 0; k < 44; k++) for (const s of [1, -1]) { const g = box(w * .15, .003, .006); g.rotateY(s * .35); g.translate(s * w * .40, R - .001, 0); g.rotateX(k / 44 * TAU); parts.push({ g, c: 0x050506 }); }
    for (const s of [1, -1]) for (const q of [.79, .87]) { const g = new THREE.TorusGeometry(R * q, .0016, 4, 56); g.rotateY(Math.PI / 2); g.translate(s * w * (q < .8 ? .512 : .512), 0, 0); parts.push({ g, c: 0x1c1c1f }); }
  }
  lathe([[r * 1.0, -w * .47], [r * .93, -w * .44], [r * .90, -w * .30], [r * .88, w * .25], [r * .93, w * .44], [r * 1.0, w * .47], [r * 1.035, w * .475]].reverse(), 0x0c0c0e);
  for (const s of [1, -1]) { const x = s * w * .40;
    if (det) { for (let k = 0; k < 10; k++) for (const o of [-1, 1]) { const a = k / 10 * TAU, a0 = a + o * .045, a1 = a + o * .20, q = (rr, an, xx) => [xx, Math.cos(an) * rr, Math.sin(an) * rr]; parts.push({ g: limb([q(r * .20, a0, x - s * .020), q(r * .45, lerp(a0, a1, .25), x - s * .012), q(r * .75, lerp(a0, a1, .7), x - s * .002), q(r * .96, a1, x + s * .006)], [.0085, .0072, .0062, .0078], 8, 6), c: 0x08080a }); }
      const h = cyl(r * .23, r * .26, .022, 32); h.rotateZ(Math.PI / 2 * s); h.translate(x - s * .016, 0, 0); parts.push({ g: h, c: 0x0a0a0c }); const c2 = cyl(r * .115, r * .13, .016, 24); c2.rotateZ(-Math.PI / 2 * s); c2.translate(x - s * .002, 0, 0); parts.push({ g: c2, c: 0x26282c }); for (let k = 0; k < 5; k++) { const b = cyl(.0072, .0072, .014, 6); b.rotateZ(Math.PI / 2); const an = k / 5 * TAU; b.translate(x - s * .004, Math.cos(an) * r * .178, Math.sin(an) * r * .178); parts.push({ g: b, c: 0x6d7075 }); } }
    else { for (let k = 0; k < 5; k++) { const g = box(.02, r * .9, .09); g.translate(0, r * .5, 0); g.rotateX(k / 5 * TAU); g.translate(x, 0, 0); parts.push({ g, c: 0x8f9499 }); } const h = cyl(r * .17, r * .2, .03, 16); h.rotateZ(Math.PI / 2); h.translate(x, 0, 0); parts.push({ g: h, c: 0x202226 }); } }
  if (det) { const d = cyl(.172, .172, .024, 44); d.rotateZ(Math.PI / 2); parts.push({ g: d, c: 0x77797d }); for (let k = 0; k < 30; k++) for (const s of [1, -1]) { const h = cyl(.0045, .0045, .002, 6); h.rotateZ(Math.PI / 2); const an = k / 30 * TAU, q = .105 + (k % 3) * .022; h.translate(s * .013, Math.cos(an) * q, Math.sin(an) * q); parts.push({ g: h, c: 0x16161a }); } const e = cyl(.085, .085, .034, 28); e.rotateZ(Math.PI / 2); parts.push({ g: e, c: 0x1a1b1e }); }
  return parts;
}

export function makeRoadster(licht = false) {
  zetLicht(licht);
  // Maten: 4,25 m lang, 1,82 m breed, 1,30 m hoog, wielbasis 2,48 m
  const G = new THREE.Group(), body = new THREE.Group(); G.add(body); const AF = 1.28, AR = -1.20, T0 = -1.98, T1 = 2.02, gs = (x, m, w) => Math.exp(-(((x - m) / w) ** 2));
  const B = new Body({
    t0: T0, t1: T1, n: licht ? 72 : 116, warp: [1.540, .70, 2.2], axles: [AF, AR], R: .382, ay: .335, extra: [.40, -.90, .455, -.685, .62, ...Array.from({ length: licht ? 20 : 30 }, (_, i) => .545 + i * (licht ? .0140 : .0092)), ...Array.from({ length: licht ? 24 : 34 }, (_, i) => 1.600 + i * (licht ? .0172 : .0120))], f: [.945, .985, .990, .945, .80, .42],
    W: [[T0, .800], [-1.93, .845], [-1.80, .888], [-1.55, .915], [AR, .922], [-.72, .872], [-.1, .850], [.45, .852], [.95, .878], [AF, .892], [1.58, .880], [1.8, .866], [1.93, .850], [T1, .832]],
    S: [[T0, .835], [-1.8, .842], [-1.6, .858], [AR, .878], [-.65, .828], [0, .795], [.45, .79], [.95, .812], [1.10, .816], [1.30, .800], [1.48, .764], [1.66, .718], [1.84, .671], [T1, .624]],
    C: [[T0, .992], [-1.92, .972], [-1.80, .938], [-1.6, .912], [-1.0, .918], [-.5, .895], [.4, .90], [.56, .90], [1.1, .860], [1.50, .796], [1.86, .706], [T1, .656]],
    B: [[T0, .350], [-1.90, .325], [-1.66, .275], [-1.5, .25], [AR, .19], [0, .155], [1.24, .16], [1.60, .186], [1.8, .188], [T1, .188]],
    // zijkant hol achter het voorwiel, schouder boven het achterwiel, twee vouwen in de motorkap
    mod: t => [-.020 * gs(t, -.05, .55), .010 * gs(t, AR, .45) + .004 * gs(t, AF, .4), .012 * gs(t, AR, .4), 0],
  });
  // reliëf in het plaatwerk: vouwen, holle deuren, wielranden en krachtlijnen op de motorkap
  const nok = (x, b) => { const k = Math.max(0, 1 - Math.abs(x) / b); return k * k * (3 - 2 * k) * .45 + k * .55; }, tus = (t, a, b, f) => sstep(a - f, a + f, t) * sstep(b + f, b - f, t);
  B.d.rel = (t, v, y) => { let o = 0; const eind = sstep(T0, T0 + .10, t) * sstep(T1, T1 - .05, t);
    o += .0200 * nok(v - (.462 - .022 * sstep(.75, -.6, t)), .085) * tus(t, -.95, .78, .16);              // schouderlijn over de deur
    o -= .0300 * gs(v, .300, .085) * tus(t, -.62, .62, .22);                                              // holle deur eronder
    { const c = lerp(.075, .275, sstep(.62, -.86, t)); o += .0260 * nok(v - c, .080) * tus(t, -.84, .60, .14); } // oplopende dorpellijn
    o += .0260 * gs(v, .47, .13) * gs(t, AR + .02, .36) + .0060 * gs(v, .38, .12) * gs(t, AF - .20, .24);          // brede heupen
    for (const a of [AF, AR]) { const r = Math.hypot(t - a, y - .335); o += .0095 * nok(r - .400, .030) * sstep(.52, .40, v) * sstep(.20, .36, y); }      // omgezette wielrand
    o -= .0130 * Math.exp(-(((t + .40) / .050) ** 2) - ((v - .418) / .030) ** 2);                          // kom achter de deurgreep
    o += .0100 * nok(v - .60, .07) * tus(t, -1.90, -1.0, .10);                                           // vouw naast de kofferklep
    return o * eind; };
  B.d.lijn = (t, v) => .0045 * nok(v - lerp(.765, .800, sstep(.6, 1.9, t)), .075) * sstep(.62, 1.15, t) * sstep(1.95, 1.55, t);
  B.strijk(.47, T1, .40);
  const paint = patch(new THREE.MeshPhysicalMaterial({ color: 0x75797f, metalness: .82, roughness: .37, clearcoat: .30, clearcoatRoughness: .30, envMapIntensity: 1.30, side: THREE.DoubleSide, normalMap: null }), { key: 'lak', fLight: LAKL });
  const dark = std({ vertexColors: true, roughness: .42, metalness: .35, side: THREE.DoubleSide }), gloss = std({ vertexColors: true, roughness: .12, metalness: .45, side: THREE.DoubleSide }), soft = std({ vertexColors: true, roughness: .62, metalness: 0, side: THREE.DoubleSide }), metal = std({ color: 0xaeb2b8, metalness: 1, roughness: .24, side: THREE.DoubleSide });
  const parts = {}, add = (g, m, p = body, sh = true, name) => { const o = new THREE.Mesh(g, m); o.castShadow = sh && (!licht || /deur|motorkap|scherm|klep|bumper|softtop|chassis/.test(name || '')); o.receiveShadow = true; p.add(o); if (name) { o.name = name; parts[name] = o; } return o; };
  const cut = t => t > -.90 && t < .40;
  /* koets: motorkap, deuren, schermen, kofferklep als aparte panelen */
  const P = B.panels(licht ? 44 : 60, (t, v) => cut(t) && v > .60 || t > .54 && t < .83 && v < .44 && binnen(KIEUW, t, v) || t > 1.58 && binnen(LAMP, t, v), (t, v, s) => t > .455 && v > .665 ? 'motorkap' : t > -.685 && t <= .455 && v < .62 ? (s > 0 ? 'deurR' : 'deurL') : t > .455 ? 'voorschermen' : v > .70 && t < -.90 ? 'kofferklep' : 'achterschermen', [KIEUW, LAMP], binnen); 
  // portieren scharnieren vooraan; bekleding, spiegel en sierlijst draaien mee
  const doors = {}, DP = { 1: { soft: [], metal: [], verf: [] }, '-1': { soft: [], metal: [], verf: [] } }; for (const q of [1, -1]) { const g = doors[q] = new THREE.Group(); g.position.set(q * .845, 0, -.455); body.add(g); }
  const hang = (g, q) => { g = g.clone(); g.translate(-q * .845, 0, .455); return g; };
  for (const k in P) { const q = k === 'deurR' ? 1 : k === 'deurL' ? -1 : 0; add(q ? hang(P[k], q) : P[k], paint, q ? doors[q] : body, true, k); }
  // profiel van de achterkant: ingetrokken onderrand, bumper, vouw, verzonken lichtband, spoilerlip
  const kom = (x, a, b) => sstep(a, b, x), rbY = curve([[0, -.055], [.05, .010], [.12, .050], [.24, .064], [.335, .058], [.372, .030], [.41, .016], [.55, .010], [.605, .012], [.622, -.012], [.79, -.004], [.806, .020], [.86, .034], [.915, .072], [.955, .098], [.985, .100], [1, .082]]), rb = (u, y) => .115 * (1 - Math.pow(Math.abs(u), 2.4)) + rbY(y) * (1 - Math.pow(Math.abs(u), 7)) - .022 * kom(Math.abs(u), .43, .36) * kom(y, .345, .385) * kom(y, .600, .560);

  /* donkere delen en naden */
  const D = [], D2 = [], H = [], bl = 0x08080a; const line = (f, n = 14, r = .0032) => { const a = []; for (let i = 0; i <= n; i++) a.push(f(i / n)); D.push({ g: limb(a, [r], n * 2, 4), c: 0x050506 }); };
  for (const s of [1, -1]) {
    D.push({ g: B.patch((a, b) => [lerp(-.76, .86, a), lerp(-.01, .050, b)], 30, 2, s, .016), c: bl });
    line(q => B.p(.455 + .03 * q, lerp(.055, .60, q), s, .0004)); line(q => B.p(-.685 - .10 * sstep(0, 1, q), lerp(.055, .60, q), s, .0004)); line(q => B.p(lerp(-.69, .46, q), .058, s, .0004), 18); // deurnaden
    line(q => B.p(lerp(.47, 1.868, q), .665 - .02 * q, s, .0004), 26); line(q => B.p(lerp(-.92, -1.93, q), .705, s, .0004), 16); // motorkap en kofferklep
    { const q = [-.475, -.455, -.40, -.345, -.325].map((t, i) => B.p(t, .420, s, [-.004, .006, .008, .006, -.004][i])); DP[s].verf.push({ g: limb(q, [.0075, .0098, .0098, .0098, .0075], 22, 10, .75) }); if (s > 0) { const e = []; for (let i = 0; i <= 28; i++) { const a = i / 28 * TAU, f = (x, k) => Math.sign(x) * Math.pow(Math.abs(x), k); e.push(B.p(-1.18 + f(Math.cos(a), .5) * .085, .545 + f(Math.sin(a), .5) * .040, s, .0004)); } D.push({ g: limb(e, [.0018], 60, 4), c: 0x050506 }); } }
    { const m = M(s * .972, .948, -.365, 0, s * .16, 0); DP[s].verf.push({ g: kus(.205, .100, .125, .55), m }); DP[s].soft.push({ g: kus(.200, .050, .118, .5), c: bl, m: M(s * .972, .917, -.362, 0, s * .16, 0) }, { g: kus(.196, .098, .020, .45), c: bl, m: M(s * .963, .945, -.306, 0, s * .16, 0) }, { g: limb([[s * .80, .862, -.395], [s * .845, .885, -.385], [s * .900, .912, -.372]], [.022, .015, .013], 8, 8), c: bl }); DP[s].metal.push({ g: kus(.172, .080, .005, .4), m: M(s * .961, .946, -.2955, 0, s * .16, 0) }); }
    for (const [a, x] of [[AF, .655], [AR, .70]]) { const c = new THREE.CylinderGeometry(.379, .379, .34, 26, 1, true, .12, Math.PI - .24); c.rotateZ(Math.PI / 2); D.push({ g: c, c: 0x040405, m: M(s * x, .335, -a) }, { g: new THREE.CircleGeometry(.378, 24, .12, Math.PI - .24), c: 0x040405, m: M(s * .545, .335, -a, 0, Math.PI / 2, 0) }); }
  }
  line(q => { const x = (q * 2 - 1) * .66; return [x, .905 + .006 * (1 - q * 4 * (1 - q)), -(.47 + .06 * (1 - (2 * q - 1) ** 2))]; }, 16);
  D.push({ g: box(1.30, .1, 3.1), c: 0x040405, m: M(0, .22, -.10) });
  // achter: diffuser met vinnen, spoilerlip, reflectoren
  D.push({ g: B.cap(T0, -1, rb, .0, .215, -.93, .93, .007, 48, 12), c: bl }); // zwart onderdeel van de bumper
  { const q = [], ix = [], n = 12; for (let i = 0; i <= n; i++) { const t = i / n, z = lerp(1.50, 2.045, t), y = .225 + .115 * Math.pow(t, 1.35), w = lerp(.50, .60, t); q.push(-w, y, z, w, y, z); } for (let i = 0; i < n; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } D.push({ g: geo(q, ix), c: 0x0b0b0d });
    for (const x of [-.45, -.30, -.15, 0, .15, .30, .45]) { const a = [], b = []; for (let i = 0; i <= 8; i++) { const t = i / 8, z = lerp(1.62, 2.055, t), y = .225 + .115 * Math.pow((z - 1.5) / .545, 1.35); a.push(x - .005, y + .01, z, x - .005, y - lerp(.004, .040, Math.sin(t * 2.6)), z); b.push(x + .005, y + .01, z, x + .005, y - lerp(.004, .040, Math.sin(t * 2.6)), z); } const f = []; for (let i = 0; i < 8; i++) { const k = i * 2; f.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } D.push({ g: geo(a, f), c: 0x070708 }, { g: geo(b, f), c: 0x070708 }, { g: box(.012, .060, .006), c: 0x121315, m: M(x, .345, 2.052) }); }
    for (const e of [1, -1]) D.push({ g: limb([[e * .60, .345, 2.05], [e * .585, .28, 1.80], [e * .53, .235, 1.52]], [.012], 12, 6), c: 0x141417 }); }
  D.push({ g: B.cap(T0, -1, (u, y) => rb(u, y) + .004, .955, .990, -.97, .97, .006, 48, 4), c: bl });
  add(merge(D), dark, body, true, 'chassis');


  /* verlichting */
  const lens = std({ color: 0x120104, roughness: .06, metalness: .25, side: THREE.DoubleSide }), tail = patch(new THREE.MeshStandardMaterial({ color: 0x300004, emissive: 0xff0a14, emissiveIntensity: 1.6, roughness: .25, side: THREE.DoubleSide }));
  const LB = [{ g: B.cap(T0, -1, rb, .620, .792, -.985, .985, .004, 64, 8) }], TL = [], TC = [];
  { const at = (u, y, o = .011) => { const g = B.cap(T0, -1, rb, y, y + .0001, u, u + .0001, o, 1, 1).attributes.position; return [g.getX(0), g.getY(0), g.getZ(0)]; }, tube = (P, r, n = 40, w = 6) => TL.push({ g: limb(P, [r], n, w) });
    { const P = []; for (let i = 0; i <= 24; i++) P.push(at(lerp(-.60, .60, i / 24), .745)); tube(P, .0042, 60); } // doorlopende lijn
    for (const e of [1, -1]) { // omhullende signatuur met drie schuine balken
      const P = [], q = (u, y) => P.push(at(e * u, y)); q(.60, .745); q(.66, .752); q(.76, .757); q(.86, .757); q(.935, .748); q(.955, .710); q(.935, .668); q(.86, .655); q(.76, .655); q(.67, .660); tube(P, .0056, 70, 7);
      for (let k = 0; k < 4; k++) { const u = .700 + k * .058; TL.push({ g: limb([at(e * u, .680), at(e * (u + .020), .730)], [.0062], 4, 6) }); }
      LB.push({ g: B.patch((a, b) => [T0 + .004 + a * .235, .520 + b * (.110 - a * .055) + a * .012], 14, 4, e, .004) }); { const S = []; for (let i = 0; i <= 8; i++) S.push(B.p(T0 + .010 + i / 8 * .205, .588 - i / 8 * .012, e, .010)); TL.push({ g: limb(S, [.0052, .003], 20, 6) }); }
} }
  const VA = staart({ B, T0, rb, add, body, paint, dark, gloss, metal, tail });
  add(merge(LB), lens, body, false); add(merge(TL), tail, body, false, 'achterlichten');
  const brake = patch(new THREE.MeshStandardMaterial({ color: 0x200003, emissive: 0xff1018, emissiveIntensity: 0, roughness: .3, side: THREE.DoubleSide })); add(B.cap(T0, -1, rb, .868, .884, -.17, .17, .006, 8, 1), brake, body, false);
  const plate = canvasTex(512, 116, (x, w, h) => { x.fillStyle = '#f4f3ee'; x.fillRect(0, 0, w, h); x.strokeStyle = '#a01226'; x.lineWidth = 8; x.strokeRect(6, 6, w - 12, h - 12); x.fillStyle = '#a01226'; x.font = 'bold 92px "Barlow Condensed", Arial Narrow, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('1 · YVAN · 80', w / 2, h / 2 + 5, w - 40); });
  { const p = add(new THREE.PlaneGeometry(.50, .112), std({ map: plate, roughness: .5 }), body, false); const a = VA.f0(0, .43), b = VA.f0(0, .53), m = VA.f0(0, .48); p.position.set(0, m[1], m[2] + .012); p.rotation.x = -Math.atan2(a[2] - b[2], b[1] - a[1]); }
  const head = neus({ B, T1, add, body, paint, dark, gloss, metal, plaat: std({ map: plate, roughness: .5 }) });

  /* interieur: zwart leer, metalen lijsten */
  const bez = (a, r, n = 20, w = 8) => limb(a, [r], n, w); cabine({ B, add, body, soft, metal, gloss, DP });
  for (const q of [1, -1]) { add(hang(merge(DP[q].soft), q), soft, doors[q]); add(hang(merge(DP[q].metal), q), metal, doors[q]); add(hang(merge(DP[q].verf), q), paint, doors[q]); }
  const setDoor = (q, k) => { doors[q].rotation.y = q * 1.08 * k * k * (3 - 2 * k); };
  const stow = add(sph(1, 28, 12), std({ color: 0x0b0b0c, roughness: .95 }), body); stow.position.set(0, .895, .96); stow.scale.set(.67, .070, .19);
  const scr = (w, h, x, y, z, f, rx = -.35, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: canvasTex(512, 200, f) })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); body.add(m); return m; };
  scr(.282, .110, .0565, .9115, -.1805, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1b1140'); g.addColorStop(1, '#ff4f8b'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#ffd66b'; x.beginPath(); x.arc(w / 2, 124, 52, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 44px Arial'; x.textAlign = 'center'; x.fillText('80s FM', w / 2, 56); x.fillStyle = 'rgba(10,8,24,.72)'; x.fillRect(0, 0, 118, h); x.fillRect(w - 118, 0, 118, h); x.font = 'bold 30px Arial'; x.fillStyle = '#7cf5e6'; ['Radio', 'Route', 'Dak', 'Wagen'].forEach((t, i) => x.fillText(t, 59, 42 + i * 46)); x.fillStyle = '#fff'; x.fillText('24°', w - 59, 52); x.fillStyle = '#ffd23f'; x.fillText('19:86', w - 59, 104); x.fillStyle = '#ff9ab8'; x.fillText('Zon', w - 59, 156); }, -.30, -.14);
  scr(.274, .100, -.37, .8855, -.1545, (x, w, h) => { x.fillStyle = '#05070c'; x.fillRect(0, 0, w, h); for (const [cx, c, k, t] of [[110, '#17d0c5', .62, '6'], [402, '#ff4f6d', .45, '80']]) { x.lineWidth = 12; x.strokeStyle = '#1d2330'; x.beginPath(); x.arc(cx, 108, 72, Math.PI * .8, Math.PI * 2.2); x.stroke(); x.strokeStyle = c; x.beginPath(); x.arc(cx, 108, 72, Math.PI * .8, Math.PI * (.8 + 1.4 * k)); x.stroke(); x.fillStyle = '#fff'; x.font = 'bold 54px Arial'; x.textAlign = 'center'; x.fillText(t, cx, 128); } x.fillStyle = '#9fb0c4'; x.font = '26px Arial'; x.fillText('km/u', 402, 164); x.fillText('Coast', 256, 80); x.fillStyle = '#ffd23f'; x.fillRect(216, 96, 80, 6); });
  const sw = new THREE.Group(); sw.position.set(-.37, .785, -.03); sw.rotation.x = -.35; body.add(sw); const swi = new THREE.Group(); sw.add(swi);
  stuurwiel(swi, { add, soft, metal, gloss });

  /* voorruit */
  const glass = patch(new THREE.MeshPhysicalMaterial({ color: 0x8fb4bf, metalness: 0, roughness: .03, transparent: true, opacity: .17, side: THREE.DoubleSide, envMapIntensity: 2.0, depthWrite: false }));
  const wf = (u, v) => [lerp(-.685, .685, u) * lerp(1, .865, v), lerp(.878, 1.225, v) + .022 * (1 - (2 * u - 1) ** 2) * v, -lerp(.58, .13, v) - .09 * (1 - (2 * u - 1) ** 2)], sheet = (f, a, b) => { const q = [], x = []; for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) q.push(...f(i / a, j / b)); for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const k = j * (a + 1) + i; x.push(k, k + 1, k + a + 1, k + 1, k + a + 2, k + a + 1); } return geo(q, x); };
  { const m = add(sheet(wf, 20, 8), glass, body, false, 'voorruit'); m.renderOrder = 5; const fr = []; for (let i = 0; i <= 5; i++) fr.push(wf(0, i / 5)); for (let i = 1; i < 14; i++) fr.push(wf(i / 14, 1)); for (let i = 5; i >= 0; i--) fr.push(wf(1, i / 5)); add(merge([{ g: bez(fr, .0185, 70, 10), c: 0x0b0b0d }]), dark); }

  /* softtop: stof, achterruit van glas, zijruiten */
  const roof = new THREE.Group(); body.add(roof); const RY = curve([[-1.52, .925], [-1.36, 1.005], [-1.12, 1.135], [-.88, 1.235], [-.60, 1.282], [-.28, 1.288], [.05, 1.268], [.24, 1.240]]), RX = curve([[-1.52, .50], [-1.2, .53], [-.86, .575], [-.5, .605], [.24, .590]]), RR = curve([[-1.52, .915], [-1.2, 1.02], [-.86, 1.155], [-.5, 1.226], [-.1, 1.234], [.24, 1.212]]), BX = curve([[-1.52, .54], [-1.3, .625], [-1.0, .668], [-.6, .688], [.55, .684]]), BY = curve([[-1.52, .918], [-1.2, .915], [-.9, .905], [.55, .885]]);
  const rs = t => [[BX(t), BY(t)], [lerp(BX(t), RX(t), .52), lerp(BY(t), RR(t), .55)], [RX(t), RR(t)], [RX(t) * .80, lerp(RR(t), RY(t), .66)], [RX(t) * .42, lerp(RR(t), RY(t), .94)], [0, RY(t)]], rp = (t, v, s, off = 0) => { const q = cr(rs(t), v), a = cr(rs(t), v - .01), b = cr(rs(t), v + .01), tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1; return [(q[0] + ty / l * off) * s, q[1] - tx / l * off, -t]; };
  const weave = canvasTex(64, 64, (x, w) => { x.fillStyle = '#8a8a8a'; x.fillRect(0, 0, w, w); for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const o = (i + j) % 2; x.fillStyle = o ? '#c9c9c9' : '#5c5c5c'; x.fillRect(i * 4 + .5, j * 4 + (o ? .5 : 1), 3, o ? 2.4 : 2); } }, { repeat: true, aniso: 8, srgb: false });
  const cloth = std({ color: 0x141416, roughness: .97, metalness: 0, side: THREE.DoubleSide, bumpMap: weave, bumpScale: 1.1, map: weave }, { key: 'cloth' }); cloth.color.set(0x26262a);
  { const tf = q => .125 + .092 * (1 - Math.min(1, Math.abs(q) / .6) ** 2), Q = [], X = [], U_ = [], nt = 70, nv = 40, w = nv + 1; for (let i = 0; i <= nt; i++) { const wob = .003 * Math.sin(i * .9); for (let j = 0; j <= nv; j++) { const q = j / nv * 2 - 1, t = lerp(-1.52, tf(q), i / nt), v = 1 - Math.abs(q), p = rp(t, v, q < 0 ? -1 : 1, .006 + wob * gs(v, .8, .3)); Q.push(...p); U_.push(q * 16, t * 16); } }
    for (let i = 0; i < nt; i++) for (let j = 0; j < nv; j++) { const q = (j + .5) / nv * 2 - 1, t = lerp(-1.52, tf(q), (i + .5) / nt), v = 1 - Math.abs(q); if (t > -.80 + (v - .2) * .28 && v < .395) continue; const a = i * w + j; X.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } const g = geo(Q, X); g.setAttribute('uv', new THREE.Float32BufferAttribute(U_, 2)); add(g, cloth, roof, true, 'softtop'); }
  { const sg = []; for (const s of [1, -1]) { sg.push({ g: sheet((a, b) => { const v = b * .40; return rp(lerp(-.80 + (v - .2) * .28, .50 - b * .375, a), v, s, -.002); }, 22, 6) }); } const m = add(merge(sg), patch(new THREE.MeshPhysicalMaterial({ color: 0x1a2226, roughness: .04, transparent: true, opacity: .52, side: THREE.DoubleSide, envMapIntensity: 1.8, depthWrite: false })), roof, false, 'zijruiten'); m.renderOrder = 4;
    const rw = (a, b, off) => { const t = lerp(-1.34, -.985, b), q = a * 2 - 1, k = .56 * (1 - .10 * b); return rp(t, 1 - Math.abs(q) * k, q < 0 ? -1 : 1, off); }; add(merge([{ g: sheet((a, b) => rw(a * 1.07 - .035, b * 1.12 - .06, .0105), 26, 8), c: 0x050506 }, ...[1, -1].flatMap(s => [{ g: bez([0, .2, .4, .6, .8, 1].map(b => rp(-.80 + (b * .40 - .2) * .28, b * .40, s, .008)), .008), c: 0x050506 }, { g: bez([0, .25, .5, .75, 1].map(a => rp(lerp(-.745, .125, a), .40, s, .009)), .008), c: 0x050506 }]), ...[-.26, -.74].map(t => ({ g: bez([-1, -.8, -.6, -.4, -.2, 0, .2, .4, .6, .8, 1].map(q => rp(t, 1 - Math.abs(q) * .58, q < 0 ? -1 : 1, .008)), .0035, 40, 5), c: 0x0b0b0c }))]), dark, roof, false);
    add(sheet((a, b) => rw(a, b, .0135), 26, 8), std({ color: 0x0c1114, roughness: .05, metalness: .55, side: THREE.DoubleSide }), roof, false, 'achterruit'); }
  // k = 0 open, 1 dicht
  const setRoof = k => { const e = k * k * (3 - 2 * k); roof.visible = k > .02; roof.position.set(0, .90 * (1 - e), 1.42 * (1 - e)); roof.scale.set(1, Math.max(.04, e), Math.max(.12, e)); roof.position.y = .90 * (1 - Math.max(.04, e)); roof.position.z = 1.30 * (1 - Math.max(.12, e)); stow.visible = k < .6; }; setRoof(0);

  /* wielen: 235 voor, 265 achter */
  const wheels = [], em = std({ map: embleemTex(), roughness: .25, metalness: .3 }), WF = wiel(.335, .235, em), WR = wiel(.335, .265, em);
  for (const [a, f] of [[AF, 1], [AR, 0]]) for (const s of [1, -1]) { const st = new THREE.Group(); st.position.set(s * (f ? .775 : .776), .335, -a); G.add(st); const w = s > 0 ? f ? WF : WR : (f ? WF : WR).clone(); if (licht && s < 0) for (const o of w.children) { o.rotation.y = Math.PI; o.position.x *= -1; } w.name = (f ? 'voorwiel' : 'achterwiel') + (s > 0 ? 'R' : 'L'); st.add(w); st.add(klauw(s, f ? .25 : Math.PI - .25)); wheels.push({ st, w, front: !!f, side: s }); }
  const bs = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 5.0), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(64, 128, (x, w, h) => { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(0,0,0,.88)'); g.addColorStop(.55, 'rgba(0,0,0,.62)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.translate(w / 2, h / 2); x.scale(w / 2, h / 2); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); }) })); bs.rotation.x = -Math.PI / 2; bs.position.y = .03; bs.renderOrder = 1; G.add(bs);
  return { group: G, body, wheels, steer: swi, tail, brake, head, paint, roof, setRoof, setDoor, parts, exhaust: [V(-.565, .458, 2.12), V(.565, .458, 2.12)], seat: { l: V(-.37, .465, .27), r: V(.37, .465, .27) } };
}
