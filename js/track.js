// Route en landschappen
import { rng, noise, fbm, ridge, lerp, clamp, sstep, col } from './util.js?v=2612241528';

export const HW = 7.5, DS = 2, FORK = 460, TUN = 240, GAP = 46, CH = 80;
export const STAGES = 5;
// keuze per etappe: [links, rechts]
export const ROUTE = [['riviera'], ['provence', 'woestijn'], ['vlaanderen', 'alpen'], ['herfst', 'bloesem'], ['neon', 'boulevard']];
const LEN = [3440, 3600, 3680, 3680, 3600];

// waar een lifter uitstapt: elke halte in een landschap heeft haar eigen gebouw
export const halte = st => { const L = BIOMES[st.biome].haltes; return L[st.hk % L.length]; };
// zijwaartse druk in een bocht: in scherpe bochten loopt hij harder op, zodat je gas moet lossen of driften
export const DRUK = k => .33 + 9 * Math.max(0, Math.abs(k) - .008);
// elk landschap heeft zijn eigen, vaste weg: les = aandeel scherpe bochten. Links is rustig, rechts is lastig
const WEG = { riviera: [172, .24], provence: [22, .22], woestijn: [318, .40], vlaanderen: [99, .22], alpen: [394, .62], herfst: [194, .30], bloesem: [358, .48], neon: [84, .30], boulevard: [105, .48] };
export const wegen = WEG;

export class Track {
  constructor(seed, first, endless) { this.R = rng(seed); this.seed = seed; this.f = [0]; this.h = [8]; this.th = [0]; this.stages = []; this.endless = endless; this.addStage(first, 0, 'in'); }
  get end() { return (this.f.length - 1) * DS; }
  // rol = wat er in deze etappe gebeurt: 'in' (er staat een lifter), 'uit' (hier wil je passagier eruit) of niets
  addStage(biome, x0, rol) {
    const i = this.stages.length, last = !this.endless && i >= STAGES - 1, s0 = this.end, L = (this.endless ? 3440 : LEN[i]), B = BIOMES[biome], [zaad, les] = WEG[biome], R = this.endless ? this.R : rng(zaad * 7919 + i * 31 + 5);
    const st = { i, biome, s0, L, last, sF: last ? 1e9 : s0 + L - FORK - 0, side: 0 }; st.sR = last ? 1e9 : st.sF + FORK; st.s1 = last ? s0 + L : st.sR + TUN; st.finish = last ? s0 + L : 1e9;
    st.opts = last ? null : this.endless ? this.pickTwo(biome) : ROUTE[i + 1]; st.halt = s0 + Math.round(L * (i === 0 ? .30 : R.r(.38, .48)) / 10) * 10; st.pickSide = 1; st.pick = rol === 'in' ? st.halt : 0; st.drops = rol === 'uit' ? [st.halt] : []; st.stops = rol ? [st.halt] : []; st.scherp = []; st.hk = (this.seed + i) % 2; const hold = s => s >= st.halt - 210 && s < st.halt + 40 && st.halt;
    if (i) { this.f[this.f.length - 1] = x0; }
    const [lo, hi] = B.alt, tgt = last ? s0 + L + 1600 : st.s1, winding = B.wind * (1 + i * .07); let th = 0, h = this.h[this.h.length - 1], hT0 = h, hT1 = h, hs0 = s0, hs1 = s0 + 260, first = true;
    let tA = 0, tB = 0, a = s0, b = s0 + 130, rust = 0;
    const stop = last ? s0 + L - 160 : st.sF - 40;
    for (let s = s0 + DS; s <= tgt; s += DS) {
      if (s > b) { // volgend stuk: recht of bocht
        a = b; tA = tB; const room = stop - s;
        const hp = hold(s); if (hp && Math.abs(tA) < .5) { b = Math.max(s + 40, hp + 70); }
        else if (room < 190) { tB = 0; b = Math.max(stop, s + 60); if (s > stop) { tA = 0; b = 1e9; } }
        else if (rust || R() < .16) { b = a + R.r(50, rust ? 110 : 150); rust = 0; }
        else if (R() < les && room > 520 && s - s0 > 300 && !(hold(s + 150) || hold(s + 260))) { // echte bocht: hier moet je gas lossen of driften
          const w = Math.abs(tA) > .2 ? -Math.sign(tA) : R.sign(), r = R.r(47, 62); tB = clamp(w * R.r(.62, .86), -.86, .86); const D = Math.abs(tB - tA); b = a + 1.5 * D * r * .9; st.scherp.push({ s: a, e: b, w: Math.sign(tB - tA) }); rust = 1; }
        else { let t = R.r(.35, .95) * winding * (Math.abs(tA) > .2 ? -Math.sign(tA) : R.sign()); t = clamp(t, -.88, .88); const rad = R.r(150, 300) / (.75 + .35 * winding) * (1 - i * .035); tB = t; b = a + Math.max(70, Math.abs(tB - tA) * 1.5 * rad); if (b > stop - 150) { tB = 0; b = Math.min(stop, a + Math.max(200, Math.abs(tA) * 330)); } }
      }
      th = lerp(tA, tB, sstep(a, b, s));
      if (s > hs1) { hs0 = hs1; hT0 = hT1; const room = stop - s; if (room < 200) { hs1 = 1e9; hT1 = hT0; } else { hT1 = R.r(lo, hi); hs1 = Math.min(stop, hs0 + Math.max(130, Math.abs(hT1 - hT0) * R.r(11, 17))); } }
      h = hs1 > 1e8 ? hT1 : lerp(hT0, hT1, sstep(hs0, hs1, s));
      this.f.push(this.f[this.f.length - 1] + Math.tan(th) * DS); this.th.push(th); this.h.push(h);
    }
    this.stages.push(st); return st;
  }
  pickTwo(b) { const l = Object.keys(BIOMES).filter(k => k !== b && !this.stages.slice(-2).some(s => s.biome === k)); const a = l.splice(Math.floor(this.R() * l.length), 1)[0]; return [a, this.R.pick(l)]; }
  commit(side, rol) { const st = this.stages[this.stages.length - 1]; st.side = side; const b = st.opts[side < 0 ? 0 : 1], x1 = this.cx0(st.s1); st.x1 = x1; return this.addStage(b, x1 + side * GAP, rol); }
  stage(s) { let r = this.stages[0]; for (const t of this.stages) if (s >= t.s0) r = t; return r; }
  atStop(st, s, r) { return st.stops.some(p => Math.abs(p - s) < r); }
  _i(a, s) { const x = clamp(s / DS, 0, a.length - 1.001), i = Math.floor(x), f = x - i; return a[i] + (a[i + 1] - a[i]) * f; }
  // laatste meters van een etappe: niet mengen met het begin van de volgende, die ligt 46 m opzij
  cx0(s) { const t = this.stage(s); return t.x1 !== undefined && s > t.s1 - DS ? t.x1 : this._i(this.f, s); }
  gap(s) { const t = this.stage(s); return s < t.sF ? 0 : GAP * sstep(t.sF, t.sF + 400, s); }
  hy(s) { return this._i(this.h, s); }
  theta(s) { return this._i(this.th, s); }
  curv(s) { return (this.theta(s + 6) - this.theta(s - 6)) / 12 * Math.cos(this.theta(s)); }
  // rijtijd op topsnelheid tussen twee punten: langer door bochten, trager bergop
  rijtijd(a, b) { let t = 0; for (let s = a; s < b; s += 8) { const k = Math.abs(this.curv(s)); t += 8 / Math.cos(this.theta(s)) / Math.min(58 * Math.pow(clamp(1 - .5 * this.slope(s), .5, 1.3), .45), k > .010 ? .97 * Math.sqrt(17 / (DRUK(k) * k)) : 99); } return t; }
  slope(s) { return (this.hy(s + 4) - this.hy(s - 4)) / 8 * Math.cos(this.theta(s)); }
}

/* Landschapshoogte: e = meter naast de wegrand, sd = kant (-1 links, 1 rechts) */
const hills = (x, s, a, f) => (fbm(x * f, s * f, 4) - .35) * a;
const C = h => { const c = col(h); return [c.r, c.g, c.b]; }, mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const seaside = (seaS, beach, cliff) => (e, sd, x, s, rh) => {
  if (sd === seaS) { const w = noise(s * .011, 3) * 26, t = sstep(3, 26 + rh * .8, e); let y = lerp(rh, 1.5 + noise(x * .1, s * .1) * .4, t); y -= sstep(beach * .5 + w, beach + 55 + w, e) * 8.5; return y + (cliff ? (noise(x * .09, s * .06) - .5) * 5 * t * (1 - t) * 4 : 0); }
  return rh + sstep(4, 60, e) * (3 + hills(x, s, 16, .02)) + sstep(40, 380, e) * (90 * ridge(x * .0035, s * .0035, 4) + 14);
};
const G1 = C(0x6f8f3a), G2 = C(0x93a24a), SAND = C(0xd9c08c), WET = C(0xa58c60), ROCK = C(0x9a8d7c), DIRT = C(0xa08a62);

export const BIOMES = {
  riviera: {
    rots: [.50, .44, .34], haltes: [['strandbar', 'de strandbar'], ['riv2', 'het hotel']], name: 'Riviera', sub: 'Zeelucht en witte dorpen', wind: 1, alt: [8, 26], sea: -1, land: seaside(-1, 62, true), ring: 'islands', ringC: [0x5f7f8c, 0x86a0a0],
    sky: [0x1f6fc4, 0x5fa9e0, 0xcfe6ee], fog: 0xbfdcea, fogSun: 0xffe2b0, fk: .55, dens: .00062, sun: [0xfff0d2, 4.4, -38, 38], sunSky: 9, amb: [0xbfdcff, 0x8d8062, .9], env: .85, cloud: .42, cc: [0xffffff, 0x9fb6cc], expo: 1.0, sh: 0x0a2038, hi: 0xfff6e6, wind_: .55,
    water: [0x0a6f8f, 0x35c4c0], grass: ['grass', .8, [0x86a548, 0xb3b95c]], road: [0x5c5b5c, .82],
    color: (y, n, e, sd, x, s, sl) => sd < 0 && e > 8 ? (y < 2.4 ? mix(WET, SAND, sstep(-.4, 1.0, y)) : mix(mix(ROCK, G2, n), SAND, sstep(4, 2.2, y))) : mix(mix(G1, DIRT, n * .7), ROCK, sstep(.75, .5, sl)),
    houses(H, R, s) { const A = [0xfff3df, 0xffd9b0, 0xf6c3a0, 0xffe9b8, 0xf4b8a8, 0xfaf3e8]; if (noise(s * .004, 5) > .40) for (let k = 0; k < 7; k++) H('riv' + R.pick([1, 2, 3, 1]), s + R.r(0, 80), 1, k < 2 ? R.r(10, 18) : R.r(20, 105), { c: R.pick(A) }); },
    props(P, R, s) { const L = P.L; for (let q = s + 8; q < s + L; q += 20) { P('palm', q, -1, 3.2, { sc: R.r(.9, 1.2) }); if ((q / 20 | 0) % 2 === 0) P('palm', q, 1, 3.4, { sc: R.r(.85, 1.15) }); }
      for (let k = 0; k < 9; k++) P(R() < .5 ? 'pinea' : 'cypress', s + R.r(0, L), 1, R.r(14, 150), { sc: R.r(.8, 1.3), c: 0xa7b87a }); for (let k = 0; k < 10; k++) P('bush', s + R.r(0, L), R.sign(), R.r(4, 26), { sc: R.r(.5, 1.2), c: R.pick([0x9dbb62, 0xd98bb8, 0x9dbb62, 0xe7a3c4]) }); for (let k = 0; k < 4; k++) P('rock', s + R.r(0, L), -1, R.r(16, 46), { sc: R.r(.8, 3), c: 0xd8cbb4 });
      for (let k = 0; k < 6; k++) P('parasol', s + R.r(0, L), -1, R.r(38, 52), { c: R.pick([0xff6b5a, 0xffffff, 0x2f9ec4, 0xffc94a]) }); for (let k = 0; k < 2; k++) if (R() < .6) P('sail', s + R.r(0, L), -1, R.r(190, 700), { y: 0, sc: R.r(1, 1.7), rot: R.r(0, 6) }); if (R() < .10) P('lighthouse', s + 40, -1, 70, { sc: 1 }); },
  },
  provence: {
    rots: [.54, .46, .35], haltes: [['mas', 'het lavendelhof'], ['kapel', 'de kapel']], name: 'Provence', sub: 'Lavendel tot aan de horizon', wind: 1.05, alt: [8, 34], ring: 'hills', ringC: [0x7d86a8, 0x9a9cb4],
    land: (e, sd, x, s, rh) => rh + sstep(6, 60, e) * hills(x, s, 9, .009) + sstep(120, 500, e) * (60 * ridge(x * .0028, s * .0028, 3)),
    sky: [0x3a78c8, 0x86b4e2, 0xf6dcc0], fog: 0xe6d3d0, fogSun: 0xffc98a, fk: .8, dens: .00068, sun: [0xffdca6, 4.4, 32, 26], sunSky: 9, amb: [0xc9d3ff, 0x9a7e72, .9], env: .85, cloud: .5, cc: [0xfffaf0, 0xb09fb8], expo: 1.0, sh: 0x1c1038, hi: 0xfff0dc, wind_: .6,
    fields: 1, grass: ['grass', .7, [0xb9a84e, 0xd2bd66]], road: [0x6a6664, .85],
    color: (y, n, e, sd, x, s, sl) => mix(C(0x8d9a45), C(0xc2ae5e), n),
    houses(H, R, s) { if (R() < .42) H('mas', s + R.r(0, 80), R.sign(), R.r(24, 130)); if (R() < .16) H('duiventil', s + R.r(0, 80), R.sign(), R.r(16, 60)); if (R() < .10) H('kapel', s + R.r(0, 80), R.sign(), R.r(22, 80)); },
    props(P, R, s) { const L = P.L; for (const sd of [-1, 1]) { const t = P.field(s, sd); if (t === 1) for (let e = 6; e < 60; e += 2.5) for (let q = s; q < s + L; q += e < 26 ? 1.7 : 3.0) P('lavender', q + R.r(-.2, .2), sd, e, { sc: (e < 26 ? 1 : 1.5) * R.r(.85, 1.15), flat: 1 }); if (t === 2) for (let e = 6; e < 40; e += 2.0) for (let q = s; q < s + L; q += e < 20 ? 1.6 : 2.7) P('sunflower', q + R.r(-.3, .3), sd, e + R.r(-.3, .3), { sc: R.r(.85, 1.15), rot: R.r(-.3, .3) }); if (t === 3) for (let k = 0; k < 9; k++) P('bale', s + R.r(0, L), sd, R.r(10, 80), { rot: R.r(0, 3) }); }
      for (let q = s + 10; q < s + L; q += 16) if (noise(s * .006, 8) > .5) P('cypress', q, 1, 4.2, { sc: R.r(.9, 1.15), c: 0x8fa564 }); else if (noise(s * .006, 8) < .36) P('plane', q, q / 16 % 2 < 1 ? 1 : -1, 4.6, { sc: R.r(.85, 1.05), c: 0xb4c06a });
      for (const h of P.H) for (let k = 0; k < 6; k++) P('cypress', h.s + R.r(-26, 26), h.sd, h.e + R.r(-18, 24), { sc: R.r(.8, 1.3), c: 0x8fa564 }); for (let k = 0; k < 6; k++) P('tree', s + R.r(0, L), R.sign(), R.r(80, 240), { sc: R.r(.8, 1.4), c: 0xa5b45c }); if (R() < .13) P('balloon', s + R.r(0, L), R.sign(), R.r(120, 380), { y: R.r(60, 150), c: R.pick([0xff6a4d, 0xffc53d, 0x7c5cff]) }); },
  },
  woestijn: {
    rots: [.52, .235, .12], haltes: [['motel', 'het motel'], ['tank', 'het tankstation']], name: 'Rode Woestijn', sub: 'Rotsen, stof en stilte', wind: .9, alt: [6, 26], ring: 'mesa', ringC: [0x9c5a4a, 0xc08a74],
    land: (e, sd, x, s, rh) => rh + sstep(8, 60, e) * hills(x, s, 9, .012) + sstep(60, 260, e) * 26 * Math.pow(ridge(x * .004, s * .004, 4), 2),
    sky: [0x2b62ae, 0x79a7cf, 0xf6c79a], fog: 0xe8b890, fogSun: 0xffb56a, fk: .85, dens: .00066, sun: [0xffd09a, 4.8, -30, 22], sunSky: 9, amb: [0xb8c8f0, 0xb06a44, .95], env: .8, cloud: .22, cc: [0xfff0e0, 0xc49a90], expo: .98, sh: 0x2a1030, hi: 0xffeacc, wind_: .35,
    grass: ['dry', .28, [0xc9a765, 0xa98d58]], road: [0x6d625c, .88], dust: 0xd9a070,
    color: (y, n, e, sd, x, s, sl) => mix(mix(C(0xc06a3c), C(0xdb9a62), n), C(0x8e4630), sstep(.82, .55, sl)),
    houses(H, R, s) { const q = R(); if (q < .07) H('tank', s + 40, R.sign(), 18, { near: 3 }); else if (q < .13) H('motel', s + 40, R.sign(), 20); else if (q < .27) H('adobe', s + R.r(0, 80), R.sign(), R.r(16, 70)); if (R() < .10) H('watertoren', s + R.r(0, 80), R.sign(), R.r(18, 70)); },
    props(P, R, s) { const L = P.L; if (R() < .55) P('mesa' + R.pick([1, 2]), s + R.r(0, L), R.sign(), R.r(130, 420), { sc: R.r(.8, 1.7), rot: R.r(0, 6), dy: -4 }); if (R() < .5) P('spire', s + R.r(0, L), R.sign(), R.r(36, 140), { sc: R.r(.7, 1.6), rot: R.r(0, 6), dy: -1.5 }); for (let k = 0; k < 9; k++) P('cactus', s + R.r(0, L), R.sign(), R.r(5, 90), { sc: R.r(.7, 1.3), rot: R.r(0, 6) }); for (let k = 0; k < 14; k++) P('rock', s + R.r(0, L), R.sign(), R.r(5, 80), { sc: Math.pow(R(), 3) * 4 + .3, c: 0xd2855a }); for (let k = 0; k < 16; k++) P('scrub', s + R.r(0, L), R.sign(), R.r(4, 50), { sc: R.r(.6, 1.3), c: 0xb0a262 }); for (let q = s + 20; q < s + L; q += 40) P('pole', q, 1, 9, {});; },
  },
  vlaanderen: {
    far: () => 2.3, rots: [.20, .235, .085], haltes: [['windmill', 'de oude molen'], ['frituur', 'de frituur']], name: 'Vlaamse Velden', sub: 'Klaprozen onder een grote lucht', wind: .95, alt: [4, 12], ring: 'hills', ringC: [0x7f97a0, 0x9fb0ae], ringK: .22,
    land: (e, sd, x, s, rh) => lerp(rh, 3.2, sstep(5, 40, e)) + sstep(10, 60, e) * (noise(x * .02, s * .02) - .5) * 1.2 - (sd < 0 ? Math.exp(-(((e - 17) / 4.2) ** 2)) * 4.6 : 0),
    sky: [0x3f7fc0, 0x8dbbe0, 0xe9ecdf], fog: 0xd5dfdc, fogSun: 0xfff0c4, fk: .6, dens: .00074, sun: [0xfff2d6, 3.9, 40, 34], sunSky: 9, amb: [0xcfe0f4, 0x7f8c5c, 1.05], env: .95, cloud: .95, cc: [0xffffff, 0x8d9db0], expo: 1.0, sh: 0x0c2030, hi: 0xfffaf0, wind_: .8,
    canal: -1, water: [0x3d5a58, 0x6f8f80], waterY: .9, grass: ['grass', 1.1, [0x7fa63c, 0xa0bb4e]], flowers: ['poppy', .5], road: [0x62625f, .84],
    color: (y, n, e, sd, x, s, sl) => { const f = noise(Math.floor(x / 70) * 3.1, Math.floor(s / 110) * 1.7); return e < 14 ? mix(C(0x5f8c33), C(0x86a746), n) : mix(f > .62 ? C(0xc9b45a) : f > .42 ? C(0x6f9a3c) : C(0x8a7350), C(0x7fa044), n * .5); },
    houses(H, R, s) { const v = noise(s * .0045, 11), A = [0xffffff, 0xf6d9a8, 0xe8b8a0, 0xd8e0d0, 0xf4e8d0]; if (v > .56) { const sd = R.sign(), e = sd < 0 ? 38 : 13; for (let k = 0; k < 7; k++) H(R.pick(['trapgevel', 'klokgevel', 'trapgevel']), s + 8 + k * 9.4, sd, e, { c: R.pick(A), dicht: 1 }); if (R() < .5) H('kerk', s + 40, sd, e + 42, {}); if (R() < .5) H('frituur', s + 40, -sd, sd < 0 ? 10 : 34, { near: 4 }); } else { if (R() < .20) H('windmill', s + R.r(0, 80), R.sign(), R.r(45, 110)); if (R() < .34) H('hoeve', s + R.r(0, 80), R.sign(), R.r(34, 90)); if (R() < .26) H('schuur', s + R.r(0, 80), R.sign(), R.r(36, 100)); if (R() < .10) H('frituur', s + 40, 1, 10, { near: 4 }); if (R() < .08) H('kerk', s + 40, R.sign(), R.r(80, 130)); } },
    props(P, R, s) { const L = P.L; for (let q = s + 7; q < s + L; q += 14) P('poplar', q, -1, 26, { sc: R.r(.9, 1.15), c: 0x9dbb5a }); if (noise(s * .005, 2) > .55) for (let q = s + 10; q < s + L; q += 20) P('poplar', q, 1, 5, { sc: R.r(.85, 1.05), c: 0xa5bd5e });
      for (let k = 0; k < 7; k++) if (R() < .6) P('cow', s + R.r(0, L), 1, R.r(16, 70), { rot: R.r(0, 6) }); for (let k = 0; k < 6; k++) P('tree', s + R.r(0, L), R.sign(), R.r(70, 260), { sc: R.r(.8, 1.4), c: 0x9ab55a }); for (let k = 0; k < 5; k++) P('bush', s + R.r(0, L), 1, R.r(6, 40), { sc: R.r(.5, 1.1), c: 0x92b052 }); },
  },
  alpen: {
    steil: 1, far: rh => rh * .1 - 7.5, rots: [.34, .345, .37], haltes: [['berghut', 'de berghut'], ['chalet', 'het chalet']], name: 'Alpenpas', sub: 'Haarspelden en ijle lucht', wind: 1.35, alt: [14, 60], ring: 'alps', ringC: [0x5d6f8e, 0xeef4ff],
    land: (e, sd, x, s, rh) => sd > 0 ? rh + sstep(3, 30, e) * (6 + 6 * noise(x * .05, s * .05)) + sstep(16, 330, e) * 150 * (.35 + .65 * ridge(x * .0045, s * .0045, 4)) + sstep(120, 520, e) * 260 * Math.pow(ridge(x * .0031 + 4, s * .0031, 5), 1.6) : rh - sstep(6, 130, e) * (rh * .9 + 6) + sstep(6, 40, e) * hills(x, s, 6, .03),
    sky: [0x1a5bb8, 0x5c9fe0, 0xdcebf8], fog: 0xcfe2f2, fogSun: 0xfff0d0, fk: .5, dens: .00056, sun: [0xfff6e6, 4.7, -52, 40], sunSky: 9, amb: [0xbcd6ff, 0x8e96a0, .95], env: .9, cloud: .55, cc: [0xffffff, 0xa4b6cf], expo: .95, sh: 0x0a1c40, hi: 0xffffff, wind_: .5,
    grass: ['grass', .7, [0x6f9a44, 0x8fb055]], flowers: ['daisy', .22], road: [0x58595c, .84], snow: 1, part: 'snow',
    color: (y, n, e, sd, x, s, sl) => { const sn = sstep(46, 78, y + n * 26 + (sl - .7) * 40); return mix(mix(mix(C(0x55803a), C(0x7c9a4c), n), C(0x7d7a78), sstep(.80, .60, sl)), C(0xb9c6da), sn * sstep(.35, .62, sl)); },
    houses(H, R, s) { const v = noise(s * .005, 21); for (let k = 0; k < (v > .55 ? 4 : 1); k++) if (R() < (v > .55 ? .85 : .30)) H('chalet', s + R.r(0, 80), R() < .62 ? 1 : -1, R.r(12, 58)); if (v > .55 && R() < .4 || R() < .05) H('bergkapel', s + R.r(0, 80), R.sign(), R.r(12, 50)); },
    props(P, R, s) { const L = P.L; for (let k = 0; k < 46; k++) P(R() < .5 ? 'pine' : 'pine2', s + R.r(0, L), 1, 6 + Math.pow(R(), 1.4) * 150, { sc: R.r(.7, 1.35), c: R.pick([0x8fae78, 0x7f9f6c, 0xa3bb84]) }); for (let k = 0; k < 30; k++) P(R() < .5 ? 'pine' : 'pine2', s + R.r(0, L), -1, 9 + R() * 170, { sc: R.r(.7, 1.3), c: 0x86a672 }); for (let k = 0; k < 16; k++) P('rock', s + R.r(0, L), R.sign(), R.r(3.5, 60), { sc: Math.pow(R(), 2.5) * 5 + .4, c: 0xc3c6cc }); },
  },
  herfst: {
    rots: [.36, .26, .15], haltes: [['boshotel', 'het boshotel'], ['boshut', 'de blokhut']], name: 'Herfstwoud', sub: 'Gouden bladeren, laag licht', wind: 1.25, alt: [8, 36], ring: 'hills', ringC: [0x8b6a54, 0xb08c6c],
    land: (e, sd, x, s, rh) => rh + sstep(4, 40, e) * (hills(x, s, 14, .02) + 1.5) + sstep(50, 300, e) * 70 * ridge(x * .004, s * .004, 3),
    sky: [0x4a6fa0, 0xa9b7c0, 0xffdca0], fog: 0xe9c08a, fogSun: 0xffb65a, fk: 1, dens: .00125, sun: [0xffc67e, 4.6, 12, 17], sunSky: 9, amb: [0xe6d8c8, 0xa4724a, 1.3], env: .8, cloud: .5, cc: [0xffe8c4, 0xb58f7a], expo: 1.3, sh: 0x2a1208, hi: 0xffecca, wind_: .5,
    grass: ['dry', .8, [0xb98a3c, 0xc9702e]], road: [0x5e5650, .7], part: 'leaves', leaves: 1,
    color: (y, n, e, sd, x, s, sl) => mix(mix(C(0xa8602a), C(0xc99a42), n), C(0x6f7a34), noise(x * .06, s * .06) * .6),
    houses(H, R, s) { if (R() < .32) H('boshut', s + R.r(0, 80), R.sign(), R.r(12, 46)); if (R() < .05) H('boshotel', s + 40, R.sign(), R.r(16, 40)); },
    props(P, R, s) { const L = P.L, A = [0xffb03a, 0xff7a2a, 0xe8502a, 0xffd25a, 0xd9a03a]; for (let q = s + 5; q < s + L; q += 10) for (const sd of [-1, 1]) P('tree', q + R.r(-2, 2), sd, R.r(3.8, 6.5), { sc: R.r(1, 1.35), c: R.pick(A), rot: R.r(0, 6) }); for (let k = 0; k < 56; k++) P(R() < .8 ? 'tree' : 'pine', s + R.r(0, L), R.sign(), 8 + R() * 120, { sc: R.r(.8, 1.4), c: R.pick(A), rot: R.r(0, 6) }); for (let k = 0; k < 14; k++) P('bush', s + R.r(0, L), R.sign(), R.r(3, 30), { sc: R.r(.5, 1), c: R.pick(A) }); for (let k = 0; k < 5; k++) P('rock', s + R.r(0, L), R.sign(), R.r(4, 30), { sc: R.r(.4, 1.6), c: 0xa99b86 }); },
  },
  bloesem: {
    rots: [.29, .31, .22], haltes: [['theehuis', 'het theehuis'], ['pagoda', 'de pagode']], name: 'Bloesemvallei', sub: 'Roze regen, rode poorten', wind: 1.15, alt: [8, 34], ring: 'volcano', ringC: [0x7a88b4, 0xf8f4ff],
    land: (e, sd, x, s, rh) => rh + sstep(5, 60, e) * hills(x, s, 11, .012) + sstep(90, 420, e) * 80 * ridge(x * .003, s * .003, 3),
    sky: [0x4c86d2, 0x9fc3ec, 0xffdfe0], fog: 0xf3d8dc, fogSun: 0xffd9b8, fk: .6, dens: .00072, sun: [0xffecd6, 4.1, -28, 30], sunSky: 9, amb: [0xe0dcff, 0xa08c78, 1.0], env: .9, cloud: .5, cc: [0xffffff, 0xc4aec8], expo: 1.0, sh: 0x24123a, hi: 0xfff4f0, wind_: .6,
    grass: ['grass', .9, [0x86ad4c, 0xa6c060]], flowers: ['daisy', .3], road: [0x5f5d62, .82], part: 'petals',
    color: (y, n, e, sd, x, s, sl) => mix(mix(C(0x6f9f42), C(0x9dba58), n), C(0xf0b6c6), e < 14 ? .32 * noise(x * .2, s * .2) : 0),
    houses(H, R, s) { if (R() < .28) H('pagoda', s + R.r(0, 80), R.sign(), R.r(34, 110)); for (let k = 0; k < 2; k++) if (R() < .42) H('minka', s + R.r(0, 80), R.sign(), R.r(18, 64)); if (R() < .06) H('theehuis', s + 40, R.sign(), R.r(14, 30)); },
    props(P, R, s) { const L = P.L, A = [0xffc2d6, 0xffd9e4, 0xffaac8, 0xfff0f4]; for (let q = s + 6; q < s + L; q += 13) for (const sd of [-1, 1]) P('blossom', q + R.r(-2, 2), sd, R.r(4, 6), { sc: R.r(.9, 1.2), c: R.pick(A), rot: R.r(0, 6) }); for (let k = 0; k < 16; k++) P('blossom', s + R.r(0, L), R.sign(), R.r(12, 130), { sc: R.r(.8, 1.4), c: R.pick(A), rot: R.r(0, 6) }); for (let k = 0; k < 14; k++) P('pine2', s + R.r(0, L), R.sign(), R.r(50, 210), { sc: R.r(.8, 1.3), c: 0x86a86e }); if ((s / 80 | 0) % 5 === 2) P('torii', s + 40, 0, 0, { y: 'road' }); for (let q = s + 13; q < s + L; q += 26) P('lantern', q, R.sign(), 2.6, {}); },
  },
  neon: {
    far: rh => rh - 1.2, rots: [.10, .09, .14], haltes: [['nachtclub', 'de nachtclub'], ['tower1', 'de ramenbar']], name: 'Neonstad', sub: 'De nacht is van jou', wind: .8, alt: [5, 14], ring: 'skyline', ringC: [0x1a1440, 0x3a2a70], night: 1, lamps: 1, wet: 1,
    land: (e, sd, x, s, rh) => rh,
    sky: [0x060818, 0x141238, 0x4a1c62], fog: 0x2c1450, fogSun: 0x8a2a80, fk: .8, dens: .00098, sun: [0x7f96ff, .75, -30, 40], sunSky: 3, amb: [0x5a56b8, 0x5a2050, 1.1], env: 1.25, cloud: .35, cc: [0x3a2a66, 0x140f30], expo: 1.25, sh: 0x120a3a, hi: 0xffeeff, wind_: .3, stars: 1, moon: 1,
    road: [0x2a2a32, .26], lampC: 0xff9adf,
    color: () => C(0x2b2a33),
    houses(H, R, s) { for (const sd of [-1, 1]) { for (let q = s + 13; q < s + 80; q += 27) { H('tower' + R.pick([1, 2, 3, 4, 1, 3, 6]), q, sd, R.r(19, 22), { near: 8.6 }); H('tower' + R.pick([5, 6, 2, 5, 4]), q + 6, sd, R.r(50, 58), { sc: R.r(1, 1.3) }); } } },
    props(P, R, s) { const L = P.L; for (const sd of [-1, 1]) { for (let q = s + 20; q < s + L; q += 40) P('lamp2', q, sd, 1.6, { face: 1 }); for (let q = s; q < s + L; q += 13) if (R() < .5) P('palm', q, sd, 4.2, { sc: R.r(.7, .85) }); for (let k = 0; k < 2; k++) P('automaat', s + R.r(0, L), sd, 9.6, { face: 1 }); } if ((s / 80 | 0) % 6 === 3) P('gantryneon', s + 40, 0, 0, { y: 'road' }); },
  },
  boulevard: {
    rots: [.40, .27, .27], haltes: [['promenade', 'de promenade'], ['deco2', 'hotel Marina']], name: 'Sunset Boulevard', sub: 'De zon wacht op niemand', wind: .85, alt: [4, 14], sea: 1, land: seaside(1, 70, false), ring: 'islands', ringC: [0x5a3070, 0x8a4a80], night: .55, lamps: 1,
    sky: [0x2a1c6a, 0xb0407e, 0xff9a5a], fog: 0xe8748a, fogSun: 0xffa04a, fk: 1, dens: .00075, sun: [0xff9a62, 3.6, 10, 9], sunSky: 5, sunSize: 7.5, stripe: 1, amb: [0xb088ff, 0xa04468, 1.0], env: .95, cloud: .45, cc: [0xff9a8a, 0x7a3a80], expo: 1.0, sh: 0x2a0a4a, hi: 0xffe4d0, wind_: .55, stars: .5,
    water: [0x3a2468, 0xb04a80], grass: ['dry', .3, [0x9a7a80, 0xb08a78]], road: [0x46424e, .5], lampC: 0xffc070,
    color: (y, n, e, sd, x, s, sl) => sd > 0 && e > 6 ? (y < 2.2 ? mix(C(0xa8806c), C(0xe8bf94), sstep(-.4, 1, y)) : C(0xdcb288)) : mix(C(0x8d8a72), C(0xb8a088), n),
    houses(H, R, s) { const A = [0xffb8c8, 0xa8e4de, 0xffd9a0, 0xcdb8ff, 0xfff0e4, 0xffc8a8]; for (let q = s + 14; q < s + 80; q += 27) { if (R() < .92) H('deco' + R.pick([1, 2, 3]), q, -1, R.r(16, 19), { near: 7, c: R.pick(A) }); if (R() < .55) H('tower' + R.pick([1, 2, 4, 6]), q, -1, R.r(62, 90)); } if (R() < .09) H('reuzenrad', s + 40, 1, 44, { rot: -.45 }); },
    props(P, R, s) { const L = P.L; for (let q = s + 10; q < s + L; q += 20) { P('palmtall', q, 1, 3, { sc: R.r(.95, 1.2) }); P('palmtall', q + 10, -1, 3, { sc: R.r(.95, 1.2) }); } for (let q = s + 20; q < s + L; q += 40) P('lamp', q, 1, 1.4, { face: 1 }); for (let k = 0; k < 5; k++) P('parasol', s + R.r(0, L), 1, R.r(36, 56), { c: R.pick([0xff5a7a, 0xffd24a, 0x37c4c0]) }); if (R() < .6) P('sail', s + R.r(0, L), 1, R.r(200, 700), { y: 0, sc: R.r(1, 1.7), rot: R.r(0, 6) }); if (R() < .14) P('lifeguard', s + 40, 1, 40, { face: 1 }); },
  },
};
