// Botsvormen: de echte omtrek op bumperhoogte, een tikje kleiner dan je ziet. Zie je lucht, dan is er geen botsing.
// Vlakke punten zijn [r, f]: r = rechts, f = vooruit. In de wereld: x en z, vooruit = (sin a, -cos a).
export const MARGE = .07;

// lijnstukken waar een vorm de hoogtes ys snijdt, als punten om de .12 m
export function slice(g, ys, out = [], step = .12) {
  const a = g.attributes.position.array, ix = g.index?.array, n = ix ? ix.length : a.length / 3; if (!a) return out;
  for (let t = 0; t < n; t += 3) { const v = [0, 1, 2].map(j => (ix ? ix[t + j] : t + j) * 3), lo = Math.min(a[v[0] + 1], a[v[1] + 1], a[v[2] + 1]), hi = Math.max(a[v[0] + 1], a[v[1] + 1], a[v[2] + 1]);
    for (const y of ys) { if (y < lo || y >= hi) continue; const s = []; for (let e = 0; e < 3; e++) { const p = v[e], q = v[(e + 1) % 3], d = a[p + 1] - y, h = a[q + 1] - y; if (d * h < 0 || (d === 0) !== (h === 0)) { const k = d / (d - h); s.push(a[p] + (a[q] - a[p]) * k, a[p + 2] + (a[q + 2] - a[p + 2]) * k); } } if (s.length < 4) continue; const m = Math.max(1, Math.ceil(Math.hypot(s[2] - s[0], s[3] - s[1]) / step)); for (let i = 0; i <= m; i++) out.push([s[0] + (s[2] - s[0]) * i / m, s[1] + (s[3] - s[1]) * i / m]); } }
  return out;
}
const kr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
export function hull(P) { const S = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = L => { const h = []; for (const p of L) { while (h.length > 1 && kr(h[h.length - 2], h[h.length - 1], p) <= 1e-9) h.pop(); h.push(p); } h.pop(); return h; }; return [...half(S), ...half(S.reverse())]; }
// punten weglaten die weinig oppervlak kosten, daarna elke zijde d naar binnen
function thin(H, max) { H = H.slice(); while (H.length > max) { let b = 0, m = 1e9; for (let i = 0; i < H.length; i++) { const a = Math.abs(kr(H[(i + H.length - 1) % H.length], H[i], H[(i + 1) % H.length])); if (a < m) { m = a; b = i; } } H.splice(b, 1); } return H; }
function inset(H, d) { const n = H.length, N = H.map((p, i) => { const q = H[(i + 1) % n], x = q[0] - p[0], y = q[1] - p[1], l = Math.hypot(x, y) || 1; return [y / l, -x / l]; }); return H.map((p, i) => { const a = N[(i + n - 1) % n], b = N[i], k = d / Math.max(.35, 1 + a[0] * b[0] + a[1] * b[1]); return [p[0] - (a[0] + b[0]) * k, p[1] - (a[1] + b[1]) * k]; }); }
export function shape(P, d = MARGE, max = 14) { const H = inset(thin(hull(P), max), d), R = H.map(p => p[0]), F = H.map(p => p[1]); return { H, n: H.length, w: Math.max(...R), front: Math.max(...F), back: -Math.min(...F), q: new Float64Array(H.length * 2), rad: Math.max(...H.map(p => Math.hypot(p[0], p[1]))) }; }
// de roadster zelf: carrosserie zonder spiegels
export const CAR = shape([[0, 2.16], [.32, 2.13], [.57, 2.06], [.73, 1.90], [.90, 1.60], [.93, -1.31], [.92, -1.54], [.87, -1.83], [.80, -1.97], [.60, -2.14], [0, -2.16]].flatMap(([r, f]) => [[r, f], [-r, f]]), MARGE, 20);

export function place(S, x, z, a) { const c = Math.cos(a), s = Math.sin(a), q = S.q; for (let i = 0; i < S.n; i++) { const r = S.H[i][0], f = S.H[i][1]; q[i * 2] = x + r * c + f * s; q[i * 2 + 1] = z + r * s - f * c; } return q; }
// afstand tussen twee bolle vormen (wereldpunten); negatief = overlap
export function apart(A, B) { let best = -1e9; for (let k = 0; k < 2; k++) { const P = k ? B : A, Q = k ? A : B, n = P.length; let ar = 0; for (let i = 0; i < n; i += 2) ar += P[i] * P[(i + 3) % n] - P[i + 1] * P[(i + 2) % n]; const w = ar > 0 ? 1 : -1; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, ex = P[j] - P[i], ez = P[j + 1] - P[i + 1], l = Math.hypot(ex, ez) || 1, nx = ez / l * w, nz = -ex / l * w; let m = 1e9; for (let u = 0; u < Q.length; u += 2) { const d = (Q[u] - P[i]) * nx + (Q[u + 1] - P[i + 1]) * nz; if (d < m) m = d; } if (m > best) best = m; } } return best; }
// bereik langs een richting
const sp = [0, 0]; export function span(A, ux, uz) { let a = 1e9, b = -1e9; for (let i = 0; i < A.length; i += 2) { const d = A[i] * ux + A[i + 1] * uz; if (d < a) a = d; if (d > b) b = d; } sp[0] = a; sp[1] = b; return sp; }
// afstand van een punt tot de vorm; negatief = erin
export function dist(P, x, z) { let d = 1e18, s = 1; const n = P.length; for (let i = 0, j = n - 2; i < n; j = i, i += 2) { const ex = P[j] - P[i], ez = P[j + 1] - P[i + 1], wx = x - P[i], wz = z - P[i + 1], t = Math.max(0, Math.min(1, (wx * ex + wz * ez) / (ex * ex + ez * ez || 1))), bx = wx - ex * t, bz = wz - ez * t; d = Math.min(d, bx * bx + bz * bz); const a = z >= P[i + 1], b = z < P[j + 1], c = ex * wz > ez * wx; if (a && b && c || !a && !b && !c) s = -s; } return s * Math.sqrt(d); }

// omtrek van een gebouw aan de wegkant: stukken muur van gelijke diepte (z = naar de weg toe), als vierhoeken
export function gevel(P, diep = 9, stap = .5) {
  const out = []; if (!P.length) return out; let x0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z1 = Math.max(z1, p[1]); }
  const runs = (key, val, lo, hi, best, mk) => { const n = Math.max(1, Math.ceil((hi - lo) / stap)), A = Array(n).fill(null); for (const p of P) { const u = key(p); if (u < lo || u > hi) continue; const i = Math.min(n - 1, Math.floor((u - lo) / stap)), v = val(p), c = A[i]; if (!c) A[i] = { v, a: u, b: u }; else { if (v > c.v + .06) { c.v = v; c.a = c.b = u; } else if (v > c.v - .10) { c.a = Math.min(c.a, u); c.b = Math.max(c.b, u); c.v = Math.max(c.v, v); } } }
    let r = null; const end = () => { if (r) mk(r); r = null; }; for (const c of A) { if (!c || c.v < best) { end(); continue; } if (r && Math.abs(r.v - c.v) < .14 && c.a - r.b < .35) { r.b = c.b; r.v = Math.min(r.v, c.v); } else { end(); r = { v: c.v, a: c.a, b: c.b }; } } end(); };
  const D = .5, dun = (a, b) => b - a < .16 ? [(a + b) / 2 - .08, (a + b) / 2 + .08] : [a, b];
  runs(p => p[0], p => p[1], x0, x1, z1 - diep, r => { const [a, b] = dun(r.a, r.b), d = Math.min(D, Math.max(.16, b - a)); out.push([[a, r.v], [b, r.v], [b, r.v - d], [a, r.v - d]]); });
  for (const w of [-1, 1]) runs(p => p[1], p => p[0] * w, z1 - diep, z1, (w > 0 ? x1 : -x0) - 3.5, r => { const [a, b] = dun(r.a, r.b), d = Math.min(D, Math.max(.16, b - a)); out.push([[w * r.v, a], [w * r.v, b], [w * (r.v - d), b], [w * (r.v - d), a]]); });
  return out;
}
// losse delen (pijlers, poten, palen) als aparte omtrekken
export function losse(P, c = .35) {
  const G = new Map(), k = p => Math.round(p[0] / c) + ',' + Math.round(p[1] / c); for (const p of P) { const n = k(p); (G.get(n) || G.set(n, []).get(n)).push(p); }
  const out = []; for (const [n0] of G) { if (!G.has(n0)) continue; const st = [n0], A = []; while (st.length) { const n = st.pop(), L = G.get(n); if (!L) continue; G.delete(n); A.push(...L); const [x, z] = n.split(',').map(Number); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (i || j) st.push((x + i) + ',' + (z + j)); } const H = hull(A); if (H.length > 2) out.push(thin(H, 10)); } return out;
}
// ronde stam: middelpunt en straal
export function stam(P) { const H = hull(P); if (H.length < 3) return null; let a = 0, x = 0, z = 0; for (let i = 0; i < H.length; i++) { const p = H[i], q = H[(i + 1) % H.length], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; z += (p[1] + q[1]) * c; } return { x: x / (3 * a), z: z / (3 * a), r: Math.sqrt(Math.abs(a) / 2 / Math.PI) }; }
export const rond = (H, max = 8) => thin(H, max);
