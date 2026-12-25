// De rivalen: vijf eigen personages met elk een eigen racewagen. Je komt ze onderweg tegen, één per etappe, en haalt ze in.
// Figuren: eigen kleding, haar en accessoires op een basis uit de Microsoft Rocketbox Avatar Library (MIT-licentie)
import * as THREE from 'three';
import { V, M, merge, limb, sph, cyl, box, lerp, clamp, sstep, TAU } from './util.js?v=2612251236';
import { std, patch } from './fx.js?v=2612251236';
import { Person, extra, unpack, matsOf } from './people.js?v=2612251236';

const cm = p => [-p[0] / 100, p[1] / 100, -p[2] / 100]; // modelmaat (z vooruit) naar groepsruimte (-z vooruit)
const man = { x: .0332, y: .099, z: -.0968 }, vrouw = { x: .031, y: .0901, z: -.0946 };
// losse mesh meenemen op een bot, geplaatst in rusthouding
function op(p, g, m, bot = 'Head') { const o = new THREE.Mesh(g, m); o.castShadow = true; p.group.add(o); o.updateMatrixWorld(true); p.B[bot].attach(o); return o; }
let mV, mG, mL; const mats = () => { mV ??= std({ vertexColors: true, roughness: .62, metalness: 0, side: THREE.DoubleSide }); mG ??= std({ vertexColors: true, roughness: .16, metalness: .55, side: THREE.DoubleSide }); return { mV, mG }; };
// bril: omtrek per glas in het platte vlak, gebogen om het gezicht
function bril(p, e, h, punten, kl) {
  const P = [], y0 = h.y + e.y, z0 = h.z + e.z - .029, w = (x, y) => [x, y0 + y, z0 + Math.abs(x) ** 2.4 * 11];
  for (const s of [1, -1]) { const L = punten.map(([x, y]) => [s * (e.x + .002 + x), y]), sh = new THREE.Shape(L.map(q => new THREE.Vector2(q[0], q[1]))), g = new THREE.ShapeGeometry(sh, 8), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setXYZ(i, ...w(a.getX(i), a.getY(i))); g.computeVertexNormals(); P.push({ g, c: kl.glas }, { g: limb([...L, L[0]].map(q => w(q[0], q[1])), [kl.dik], L.length * 4, 6), c: kl.rand });
    const uit = L.reduce((m, q) => Math.abs(q[0]) > Math.abs(m[0]) ? q : m), oy = uit[1]; P.push({ g: limb([w(uit[0], oy), [s * .081, y0 + oy, z0 + .060], [s * .081, y0 + oy - .002, z0 + .118], [s * .079, y0 + oy - .022, z0 + .138]], [kl.dik * .9], 12, 6), c: kl.rand }); }
  P.push({ g: limb([w(-(e.x - kl.brug), .006), w(0, .011), w(e.x - kl.brug, .006)], [kl.dik], 8, 6), c: kl.rand }); return op(p, merge(P), mats().mG);
}
const AAN = {
  gust(p, h) { // leren racekap, stofbril op het voorhoofd, snor en wollen sjaal
    const x = extra('gust'), q = unpack(x.cap[0], Int16Array), P = []; for (let i = 0; i < q.length; i += 3) P.push(-q[i] / 15000, q[i + 1] / 15000, -q[i + 2] / 15000); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(unpack(x.cap[1], Uint16Array), 1)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2));
    const L = [{ g, c: (x, y, z) => { const n = Math.sin(x * 260 + y * 190) * Math.sin(z * 240) * .5 + .5, k = (.72 + .28 * n) * (Math.abs(x) < .0045 ? .55 : 1); return [.105 * k, .040 * k, .017 * k]; } }], B = x.band.map(cm);
    { const P = [], I = [], n = B.length; B.forEach((b, i) => { for (const d of [-.0075, .0075]) P.push(b[0], b[1] + d, b[2]); if (i < n - 1) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); L.push({ g, c: 0x1a1512 }); }
    const S = x.snor.map(cm), W = [0xf4f0e6, 0xe9e2d2, 0xfffcf4, 0xdcd3c0]; for (const s of [1, -1]) for (let k = 0; k < 22; k++) { const o = k / 21 - .5, r = Math.sin(k * 7.3) * .5 + .5, pts = S.map((b, i) => { const q = Math.min(1, i / 9), v = Math.cos(q * 1.2); return [s * -b[0] * (1 + .03 * Math.sin(k * 3)), b[1] - .021 * (o + .18) * v - .001, b[2] - (.013 - .020 * Math.abs(o + .05)) * v - .002 * r]; }); L.push({ g: limb(pts.slice(0, S.length - (k % 5 === 0 ? 0 : 1 + k % 3)), [.0042, .0066, .0064, .0050, .0012], 20, 6), c: W[k % 4] }); }
    op(p, merge(L), mats().mV);
    const G = [], c = B[0]; for (const s of [1, -1]) { const m = M(s * .034, c[1] + .001, c[2] - .006, .72, -s * .30, 0); G.push({ g: new THREE.TorusGeometry(.0265, .0052, 10, 30), c: 0x9a6a22, m }, { g: cyl(.029, .031, .016, 26, true).rotateX(Math.PI / 2), c: 0x2a1a10, m: m.clone().multiply(M(0, 0, .008)) }, { g: sph(1, 20, 10), c: 0x18323a, m: m.clone().multiply(M(0, 0, 0, 0, 0, 0, .025, .025, .008)) }); } G.push({ g: cyl(.004, .004, .022, 8).rotateZ(Math.PI / 2), c: 0x9a6a22, m: M(0, c[1] + .001, c[2] - .008) }); op(p, merge(G), mats().mG);
    const n = p.pos('Neck'), ST = [0xa81c26, 0xeadfc8], R = [], cS = ST.map(c => new THREE.Color(c)); for (let k = 0; k < 2; k++) { const g = new THREE.TorusGeometry(.074 + .007 * k, .0195, 10, 44), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), q = Math.atan2(y, x), f = 1 + .06 * Math.sin(q * 5 + k * 2) + .04 * Math.sin(q * 11); a.setXYZ(i, x * f, y * f, a.getZ(i) * (1 + .25 * Math.sin(q * 7 + k)) + .008 * Math.sin(q * 3 + k * 2)); } g.computeVertexNormals(); R.push({ g, c: (x, y, z) => { const c = cS[Math.floor((Math.atan2(x, z - n.z) / TAU + .5) * 15 + k * .5) % 2]; return [c.r, c.g, c.b]; }, m: M(0, n.y + .010 + k * .020, n.z + .004 - k * .010, Math.PI / 2 - .42 + k * .12, 0, 0, 1, 1.10, 1) }); } op(p, merge(R), mats().mV, 'Neck');
    { const a = [], I = [], C = [], N = 40, cA = new THREE.Color(ST[0]), cB = new THREE.Color(ST[1]); for (let i = 0; i <= N; i++) { const t = i / N, c = Math.floor(t * 9) % 2 ? cB : cA; for (const w of [-.5, 0, .5]) { a.push(.055 + w * .15 * (.75 + .25 * t), n.y + .055 + .30 * t - .10 * t * t + w * .03, n.z + .07 + t * .80); C.push(c.r, c.g, c.b); } if (i < N) for (const j of [0, 1]) { const q = i * 3 + j; I.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const z0 = (n.z + .07).toFixed(4);
      p.sjaal = op(p, g, patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide }), { key: 'sjaal', uniforms: { uHair: p.wind }, vPars: 'uniform float uHair;', vMain: `{ float t=max(0.,position.z-${z0}); float k=t*clamp(uHair,0.,1.); transformed.y+=sin(uTime*15.-t*11.)*.11*k-t*1.15*(1.-clamp(uHair,0.,1.)); transformed.x+=sin(uTime*11.-t*8.+1.)*.10*k; transformed.z-=t*.75*(1.-clamp(uHair,0.,1.)); }` }), 'Neck'); p.sjaal.frustumCulled = false; }
  },
  bea(p, h) { // koptelefoon met microfoon: ze neemt al rijdend bestellingen aan
    const L = [], y0 = h.y + .078, A = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI; A.push([.092 * Math.cos(a), y0 + .140 * Math.sin(a), h.z + .004 - .010 * Math.sin(a)]); } L.push({ g: limb(A, [.0085], 40, 8, .55), c: 0x111114 }, { g: limb(A.slice(5, 16).map(q => [q[0] * 1.05, q[1] + .006, q[2]]), [.006], 24, 8, .6), c: 0xffc414 });
    for (const s of [1, -1]) L.push({ g: cyl(.036, .033, .024, 24).rotateZ(Math.PI / 2), c: 0x111114, m: M(s * .092, y0, h.z + .002) }, { g: cyl(.026, .028, .010, 24).rotateZ(Math.PI / 2), c: 0xffc414, m: M(s * .106, y0, h.z + .002) }, { g: new THREE.TorusGeometry(.030, .010, 8, 24).rotateY(Math.PI / 2), c: 0x26262b, m: M(s * .080, y0, h.z + .002) });
    L.push({ g: limb([[-.098, y0 - .018, h.z - .010], [-.094, y0 - .050, h.z - .050], [-.060, y0 - .066, h.z - .098], [-.034, y0 - .064, h.z - .112]], [.0032], 18, 6), c: 0x111114 }, { g: sph(.0105, 12, 8), c: 0x1c1c20, m: M(-.030, y0 - .064, h.z - .113, 0, 0, 0, 1.3, 1, 1) }); op(p, merge(L), mats().mV);
  },
  rico(p, h) { // sterrenbril en gouden ketting
    const st = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .0195 : .0365; st.push([Math.cos(a) * r, Math.sin(a) * r - .002]); } bril(p, man, h, st, { glas: 0x5a0f3c, rand: 0xe8b23a, dik: .0030, brug: .022 });
    const K = extra('rico').ketting.map(cm); op(p, merge([{ g: limb(K, [.0042], 80, 6), c: 0xf0b63c }, { g: limb(K.map(q => [q[0] * .82, q[1] + .022, q[2] - .002]), [.0030], 80, 6), c: 0xffd070 }, { g: cyl(.021, .021, .006, 24).rotateX(Math.PI / 2), c: 0xf0b63c, m: M(K[16][0], K[16][1] - .020, K[16][2] - .003) }]), mats().mG, 'Spine2');
  },
  noa(p, h) { // lichtend vizier
    const e = vrouw, y0 = h.y + e.y + .001, z0 = h.z - .012, P = [], I = [], n = 34, T = [], B = []; for (let i = 0; i <= n; i++) { const a = lerp(-1.42, 1.42, i / n), k = Math.cos(a / 1.42 * Math.PI / 2) ** .5, hh = lerp(.007, .0195, k), x = .083 * Math.sin(a), z = z0 - .106 * Math.cos(a) ** .85; P.push(x, y0 - hh, z, x, y0 + hh, z); T.push([x * 1.01, y0 + hh, z - .001]); B.push([x * 1.01, y0 - hh, z - .001]); if (i < n) { const q = i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); op(p, g, mL ??= std({ color: 0x04262c, emissive: 0x18d8f0, emissiveIntensity: 1.15, roughness: .12, metalness: .2, side: THREE.DoubleSide })); const L = [{ g: limb(T, [.0036], 60, 6), c: 0xf2f5f8 }, { g: limb(B, [.0032], 60, 6), c: 0xf2f5f8 }]; for (const s of [1, -1]) L.push({ g: box(.010, .024, .050), c: 0xf2f5f8, m: M(s * .083, y0, h.z - .002) }); op(p, merge(L), mats().mV);
  },
  viktor(p, h) { // spiegelende pilotenbril
    bril(p, man, h, [[-.021, .014], [0, .017], [.024, .013], [.028, -.002], [.018, -.020], [.002, -.026], [-.014, -.019], [-.022, -.003]], { glas: 0x6a4a24, rand: 0xd9a63a, dik: .0021, brug: .020 });
  },
};
// achter het stuur, handen op het stuurwiel; arm(k) steekt de rechterhand op
export function rivaalZit(id) {
  const p = new Person(id); p.wind = { value: 1 }; p.reset(); p.group.updateMatrixWorld(true); const h = p.pos('Head'); AAN[id](p, h); p.sit(); const m = matsOf(id); if (id === 'rico') { m.body.roughness = .34; m.body.metalness = .35; } if (id === 'viktor') m.body.roughness = .5;
  p.hold = (L, R, up = 0, w = 0) => { for (const [s, T, k] of [['L', L, -1], ['R', R, 1]]) { const g = s === 'R' && up > .01, D = g ? T.clone().lerp(V(.44 + .05 * w, .80 + .05 * Math.abs(w), -.16), sstep(0, 1, up)) : T; p.ik(s, D, V(k * .55, -1, g ? .5 : .15)); if (g) { p.aim(s + '_Hand', s + '_Finger2', V(lerp(-.32, .25 * w, up), lerp(.42, 1, up), lerp(-.85, -.1, up)).normalize()); p.fingers(s, lerp(.82, .15, up), V(.2 * w, lerp(.3, 1, up), lerp(-.9, -.1, up)), V(-.1, lerp(-.95, .2, up), lerp(.1, -1, up))); } else { p.aim(s + '_Hand', s + '_Finger2', V(-k * .32, .42, -.85).normalize()); p.fingers(s, .82, V(-k * .30, .30, -.9), V(-k * .1, -.95, .1)); } } }; return p;
}

/* ---------- wie ze zijn en wat ze zeggen ---------- */
// pas = tempo op de open weg en duel = tempo met jou in zijn nek (deel van jouw topsnelheid), geduld = seconden tot hij een foutje maakt,
// dicht = hoe graag hij de deur dichtdoet, zwier = slingeren op de maat, sprint = één keer wegschieten, vanachter = haalt jou eerst in
export const RIVALEN = [
  { id: 'gust', naam: 'Gust Octaan', kort: 'Gust', rol: 'garagist op rust', wagen: 'De Zilveren Sigaar', over: 'Eenenzeventig jaar, en nog altijd vloeibare benzine in de aders. Klonk deze wagen zelf, met de ogen dicht. Dat zie je hier en daar.', p: 25000, b: 'provence', w: 0, punten: 2000, pas: .80, duel: .83, geduld: 7, dicht: 0,
    hallo: 'Zo, jongen. Rijdt dat ding ook, of blinkt het alleen?', weg: 'Eenenzeventig, en nog altijd sneller!', terug: 'Traag en zeker, jongen. Traag en zeker.', tik: 'Hé! Dat heb ik zelf gelast!', dag: ['Rij maar door, jongen. Ik moet toch tanken.', 'In mijn tijd deden we dit zonder remmen!', 'Schone wagen. Morgen krijg ik je.'], slot: ['Zo, jongen. Jij betaalt de eerste pint.', 'Ik heb al een dutje gedaan, jongen.'] },
  { id: 'bea', naam: 'Bea Bliksem', kort: 'Bea', rol: 'pizzakoerier', wagen: 'Bea Expres', over: 'Belooft elke pizza binnen twintig minuten en vertrekt altijd na een kwartier. Wie haar hoort toeteren, gaat best aan de kant.', p: 60000, b: 'alpen', w: 0, punten: 2500, pas: .84, duel: .88, geduld: 9, dicht: .5, vanachter: 1,
    hallo: 'Aan de kant, Yvan! De pizza wordt koud!', weg: 'Geleverd in twintig minuten. Zoals altijd!', terug: 'Piep piep! Express!', tik: 'Voorzichtig! De saus schuift!', dag: ['Goed, jij wint. Maar ik hou de fooi!', 'Dat kost jou een extra large!', 'Daar gaan mijn twintig minuten!'], slot: ['Pizza voor iedereen! Een beetje koud.', 'Daar ben je! Jouw pizza is al op.'] },
  { id: 'rico', naam: 'Rico Refrein', kort: 'Rico', rol: 'zanger van één hit', wagen: 'De Glitterslee', over: 'Stond in 1983 één week op nummer één en rijdt sindsdien van optreden naar optreden. De spiegelbol draait nog, het publiek is naar huis.', p: 100000, b: 'herfst', w: 0, punten: 3000, pas: .86, duel: .90, geduld: 11, dicht: .4, zwier: .85,
    hallo: 'Herken je mij? Nummer één in 1983. Eén week lang!', weg: 'Dank u! Dank u! Ik was Rico Refrein!', terug: 'En daar is hij weer. De comeback!', tik: 'Niet aan mijn glitter komen!', dag: ['Oké. Tijd voor een comeback.', 'Rij maar voorop. Ik zing het refrein wel.', 'Je was een prachtig publiek!'], slot: ['Dames en heren, de winnaar: Yvan!', 'Je hebt mijn toegift gemist!'] },
  { id: 'noa', naam: 'Noa Ohm', kort: 'Noa', rol: 'uitvindster', wagen: 'Prototype Nul Ohm', over: 'Praat liever met haar auto dan met mensen. Haar prototype kent geen weerstand, geen geluid en volgens haar ook geen verlies.', p: 140000, b: 'neon', w: 0, punten: 3500, pas: .88, duel: .925, geduld: 12, dicht: .7, sprint: 'Nul weerstand!',
    hallo: 'Hoor je mijn motor? Nee? Precies.', weg: 'Stil vertrokken. Stil gewonnen.', terug: 'Software bijgewerkt.', tik: 'Dat was nu net wél weerstand.', dag: ['Interessant. Dat stond niet in mijn berekening.', 'Mooi ingehaald. Ik noteer het.', 'Nul ohm, en toch verloren.'], slot: ['Ik moet mijn berekening nog eens nakijken.', 'Precies op tijd. Voor de tweede plaats.'] },
  { id: 'viktor', naam: 'Viktor Volgas', kort: 'Viktor', rol: 'kampioen, zegt hij', wagen: 'De Volgas', over: 'Vijfvoudig kampioen van een wedstrijd die niemand anders kent. Kijkt nooit achterom: dat is voor de tweede.', p: 180000, b: 'boulevard', w: 1, punten: 5000, pas: .90, duel: .955, geduld: 13, dicht: 1.3,
    hallo: 'Yvan. Leuk wagentje. Voor een zondag.', weg: 'Kampioen. Alweer. Het went nooit.', terug: 'Zo hoort het. Ik voorop, jij erachter.', tik: 'Blijf van mijn vleugel af!', dag: ['Onmogelijk. Er rijdt nooit iemand voor mij!', 'Geniet ervan, Yvan. Eén keer.', 'Wie is er... Yvan?!'], slot: ['Tweede. Dat telt niet mee, hè?', 'Daar ben je eindelijk. Ik deel al een uur handtekeningen uit.'] },
];
export const wieIs = id => RIVALEN.find(r => r.id === id);
// wat je passagier ervan vindt als je er net een voorbij bent
const NA = { gust: ['Dag Gust! Rij voorzichtig!', 'Die sjaal alleen al!'], bea: ['Nu heb ik honger.', 'Rook jij dat ook? Vier kazen.'], rico: ['Mijn moeder had die plaat!', 'Zag je die bol draaien?'], noa: ['Die auto maakte echt geen geluid.', 'Zag je dat vizier?'], viktor: ['Heb je zijn gezicht gezien?', 'De kampioen is net tweede geworden!'] };
// slotbeeld: plaatsen rond Yvan na de finish (meter voor hem, zijwaarts, scheef), van ver naar dichtbij
const PLEK = [[26, .3, .05], [20, 3.4, .14], [16.5, -2.7, -.20], [11.5, 4.7, .20], [7.6, -4.4, -.12]];
const BAAN = [-5.3, -3.5, -1.75, 0, 1.75, 3.5, 5.3], VT = 58, ROOSTER = [[4, 46, -3.1, .10], [3, 40, 3.1, 0], [2, 34, -3.1, .22], [1, 28, 3.1, .12], [0, 22, -3.1, .18]], _v = V(), zacht = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

/* ---------- op de weg ---------- */
// De klok blijft de enige vijand: een rivaal missen kost niets, hem inhalen levert punten en turbo op.
export class Rivalen {
  constructor(g) { this.g = g; this.W = {}; this.L = []; this.r = null; this.gehaald = []; this.klaar = false; this.A = []; this.ik = { on: true, ik: true, hw: .95, front: 2.2, back: 2.2 }; }
  // bestanden ophalen kan al terwijl de wereld gebouwd wordt; bouwen gebeurt daarna, één wagen per keer
  haal(load) { return this.net ??= Promise.all(RIVALEN.map(d => load(d.id))); }
  async bouw(WAGENS, f) { await this.net; for (const [n, d] of RIVALEN.entries()) { const w = WAGENS[d.id](), p = rivaalZit(d.id); w.top = Math.max(1.45, new THREE.Box3().setFromObject(w.koets).max.y) + .16; p.group.position.copy(w.zit); w.koets.add(p.group); { const K = new Set([w.delen.lak, p.mesh, ...w.assen.map(a => a.o)]); w.group.traverse(o => { if (o.isMesh && !K.has(o)) o.castShadow = this.g.fijn && o === w.delen.mat; }); } w.group.visible = false; this.g.scene.add(w.group); this.W[d.id] = { w, p }; f?.(n); await new Promise(r => setTimeout(r, 0)); } this.klaar = true; }
  maak(i, s, lat, v, fase) { const d = RIVALEN[i % 5], { w, p } = this.W[d.id]; this.weg(this.L.find(r => r.d === d)); const r = { d, w, p, s, lat, tl: lat, vl: 0, v, side: 0, fase, t: 0, td: 0, tk: 0, up: 0, kijk: 0, rem: 0, x: 0, yaw: 0, spr: 0, fout: 0, sprak: 0, tikT: -9, n: 0, hw: w.hw, front: w.voor, back: w.achter, on: true }; w.group.visible = true; w.koets.rotation.set(0, 0, 0); this.L.push(r); this.plaats(r, 0); return r; }
  weg(r) { const i = this.L.indexOf(r); if (i < 0) return; r.w.group.visible = false; this.L.splice(i, 1); this.g.bord(r.d); if (this.r === r) this.r = null; }
  // wie voor je bleef, staat al voorbij de finish. Wie je inhaalde, komt na jou toeterend aan
  wachters(st) { this.slot = 0; for (const d of [...RIVALEN].reverse()) { if (this.gehaald.includes(d.id) || this.r?.d === d) continue; const [f, l, y] = PLEK[this.slot++], r = this.maak(RIVALEN.indexOf(d), st.finish + 80 + f, l, 0, 'finale'); r.doel = { s: r.s, l, y }; r.sch = y; r.eerst = true; } }
  finale(stop) {
    const { S } = this.g, r = this.r; if (!this.klaar || this.endless) return 0; if (this.slot === undefined) this.slot = 0; let k = 0; const sm = innerWidth < innerHeight ? .82 : 1, zet = (q, eerst) => { let [f, l, y] = PLEK[this.slot++]; l *= sm; Object.assign(q, { fase: 'finale', eerst, spr: 0, fout: 0, doel: { s: Math.max(stop + f, eerst ? q.s + q.v * q.v / 44 + 1 : 0), l, y } }); };
    if (r && !r.af) zet(r, true); for (const id of [...this.gehaald].reverse()) { const i = RIVALEN.findIndex(d => d.id === id); let q = this.L.find(q => q.d.id === id); if (!q || q.s < S.s - 160 || q.s > S.s) q = this.maak(i, S.s - 52 - 25 * k, PLEK[this.slot][1] < 1 ? -4.3 : 6, 56, 'finale'); zet(q, false); k++; } this.r = null; this.spreekt = 0; return this.L.length ? k ? 4.9 + k * .45 : 4.6 : 0;
  }
  slotrij(r, T, dt) { // tot stilstand op zijn plaats, zwaaiend
    if (r.los) { r.rem = 0; return this.plaats(r, dt); }
    const { S, say, audio } = this.g, q = r.doel, d = q.s - r.s, gap = r.s - S.s, v = Math.min(56, Math.sqrt(44 * Math.max(0, d - .05))); r.rem = zacht(r.rem, v < r.v - .1 || v < 1 ? 1 : 0, 10, dt); r.v = v < .25 ? 0 : r.v > v ? v : Math.min(v, r.v + 20 * dt); r.s += r.v * dt; const baan = r.eerst ? q.l : q.l < 1 ? -4.3 : 6, l = lerp(baan, q.l, sstep(1, 5.5, gap)), w = r.lat; r.lat = r.v < .2 ? r.lat : zacht(r.lat, l, 5, dt); r.vl = dt ? (r.lat - w) / dt : 0; r.sch = q.y * sstep(16, 0, d);
    if (!r.toet && !r.eerst && gap > -9) { r.toet = 1; audio.claxon(r.d.id); audio.whoosh(r.lat < 0 ? -1 : 1, .6); } if (S.mode === 'finish' && !this.spreekt && r.v < 3 && Math.abs(gap) < 60 && S.ft > 2.6) { this.spreekt = 1; say(r.d.id, r.d.slot[r.eerst ? 1 : 0], 3600); } this.plaats(r, dt);
  }
  opruimen() { this.slot = undefined; while (this.L.length) this.weg(this.L[0]); this.g.audio.rivaal(null); this.wacht = 1e9; }
  // race: alle vijf voor je op de startplaats. Cruisen: je komt er om de paar kilometer een tegen
  begin(endless) { this.opruimen(); this.endless = endless; this.gehaald = []; this.hint = 0; this.nr = 0; this.off = endless ? Math.random() * 5 | 0 : 0; if (!this.klaar) return; if (endless) { this.nr = -1; return; } for (const [i, s, l, w] of ROOSTER) { const r = this.maak(i, s, l, 0, i ? 'weg' : 'start'); r.w8 = w; } this.r = this.L[4]; }
  step(dt) {
    const { S } = this.g, T = this.g.track(); if (!this.klaar || !T) return; const cur = T.stage(S.s), race = S.mode === 'race';
    if (this.nr < 0 && S.s > 200) this.zet(0, S.s + 430); else if (this.nr === cur.i && cur.side && !cur.last && S.s > cur.sF + 200 && T.stages[cur.i + 1]) this.zet(cur.i + 1, T.stages[cur.i + 1].s0 + 58);
    if (S.s > this.wacht && race && !S.cr && S.v > 30) { const i = (this.nr + this.off) % 5; this.wacht = 1e9; if (S.s < cur.sF - 900 || cur.last) this.r = this.maak(i, S.s - 62, (S.lat ?? 0) > 0 ? -3.5 : 3.5, S.v + 12, 'nader'); }
    if (cur.last && this.slot === undefined && race && S.s > cur.finish - 420 && !this.endless) this.wachters(cur);
    // wie en wat er op de weg rijdt, ook jij
    const A = this.A; A.length = 0; for (const t of this.g.traffic()) if (t.on) A.push(t); for (const r of this.L) A.push(r); const ik = this.ik, th = T.theta(S.s); ik.s = S.s; ik.v = S.v; ik.lat = ik.tl = race ? S.lat ?? 0 : (S.x - T.cx0(S.s)) * Math.cos(th) - (S.bsd || 0) * T.gap(S.s); if (S.mode !== 'intro') A.push(ik);
    for (const r of [...this.L]) this.rij(r, T, dt, cur, race); const r = this.r, gap = r ? r.s - S.s : 0;
    // zuigen in zijn zog: iets meer top, en de turbo laadt
    const zog = race && r && gap > 5 && gap < 32 && Math.abs(ik.lat - r.lat) < 1.6 && S.v > 26 && !S.cr; S.zog = zacht(S.zog || 0, zog ? 1 : 0, zog ? 2.4 : 4, dt); if (S.zog > .85 && !this.hint) { this.hint = 1; this.g.pop('In zijn zog', 'turbo laadt', 'good'); }
  }
  // de rivaal van deze etappe staat klaar voorbij de tunnel, of komt straks van achteren
  zet(nr, s) { this.nr = nr; const i = (nr + this.off) % 5; if (RIVALEN[i].vanachter) { this.wacht = s + (nr ? 190 : 0); return; } this.r = this.maak(i, s, -2.2, 0, 'rol'); }
  rij(r, T, dt, cur, race) {
    const { S, pop, say, audio } = this.g, d = r.d, st = T.stage(r.s), gap = r.s - S.s, stil = S.mode === 'pickup', mak = 1 - .009 * (S.krap || 0), pas = VT * d.pas * mak; let vt = pas, a = 13; r.t += dt; if (r.fase === 'finale') return this.slotrij(r, T, dt);
    if (S.mode === 'intro') { this.plaats(r, dt); return; }
    if (r === this.r && !r.sprak && S.mode === 'race' && S.runT > 4.5 && gap > -20 && S.t > (S.sayE ?? 0)) { r.sprak = 1; audio.claxon(d.id); say(d.id, d.hallo, 3600); } // pas na de start, niet door de aftelling heen
    if (r.w8 > 0) { r.w8 -= dt; this.plaats(r, dt); return; }
    if (r.fase === 'weg') { vt = VT * 1.5; a = 25; if (gap > 340 || r.s > T.end - 40) return this.weg(r); }
    else if (r.fase === 'start') { vt = Math.max(50, S.v + 8); a = 27; if (gap > 46 || r.t > 9 && gap > 20) r.fase = 'jaag'; }
    else if (r.fase === 'rol') { vt = gap > 255 ? 0 : pas; a = 15; if (gap < 120) r.fase = 'jaag'; }
    else if (r.fase === 'nader') { vt = Math.max(S.v + 13, 42); a = 16; if (gap > -34 && !r.sprak && race) { r.sprak = 1; audio.claxon(d.id); say(d.id, d.hallo, 3000); } if (gap > 24) { r.fase = 'jaag'; r.td = 0; } }
    else if (r.fase === 'vlucht') { vt = VT * 1.4; a = 13; if (gap > 340 || r.s > T.end - 40 || st.side && r.side && r.side !== st.side && r.s > st.sR - 30) return this.weg(r); }
    else if (r.fase === 'jaag') {
      if (stil) vt = gap > 150 ? 0 : pas; else { const du = Math.min(VT * d.duel * mak, Math.max(S.v, 30) + 3), ver = clamp(S.v - clamp(gap / 6, 4, 24), pas * .5, pas); vt = lerp(du, ver, sstep(12, 32, gap)); }
      if (race && !S.cr && gap < 40) { r.td += dt; if (d.sprint && !r.spD && gap < 13) { r.spD = 1; r.spr = 1.5; if (S.t > (S.sayE ?? 0)) say(d.id, d.sprint, 1800); } if (r.td > d.geduld) { r.fout = 1.7; r.td = -5; } }
      if (race && !S.cr && gap > .5 && gap < 7 && Math.abs((S.lat ?? 0) - r.lat) > 1.5 && (r.zij = (r.zij || 0) + dt) < 1.7) { vt = S.v - 2.4; a = 34; r.td = 0; }
      else if (r.spr > 0) { r.spr -= dt; vt = S.v + 20; a = 30; } else if (r.fout > 0) { r.fout -= dt; vt = Math.min(vt, S.v * .78); }
      if (race && S.runT > 4.5 && gap < 105 && !r.sprak && S.t > (S.sayE ?? 0) + .2 && S.t > (S.cardE ?? 0) - .6) { r.sprak = 1; audio.claxon(d.id); say(d.id, d.hallo, 3400); }
      if (!st.last && r.s > st.sF - 70 && gap > 0) { r.fase = 'vlucht'; if (race && gap < 170 && !r.af && !S.cr && S.t > (S.sayE ?? 0)) say(d.id, d.weg, 3000); }
      if (gap < -3) this.voorbij(r);
    } else { // achter jou: nog even blijven hangen, want wie nu botst, ziet hem terugkomen
      r.ta += dt; vt = r.ta < 7 ? Math.max(Math.min(VT * d.duel * mak, S.v - 1.5), pas * .55) : S.v * .80; if (S.s > cur.sF - 60 && !cur.last) vt = S.v * .7;
      if (gap > 4.5) { r.fase = 'jaag'; r.td = -3; if (race) { pop(`${d.kort} is terug`, '', 'bad'); say(d.id, d.terug, 2800); } } else if (gap < -75 || stil || S.s > cur.sF - 40 && !cur.last && gap < -14) return this.weg(r);
    }
    if (st.last && r.s > st.finish + 30) vt = Math.min(vt, 22); if (S.mode === 'finish' || S.mode === 'over') vt = gap < 0 ? 0 : vt;
    this.kies(r, T, dt, st, race);
    // nooit door een ander heen: afremmen achter wie in de weg rijdt
    for (const o of this.A) { const q = o.s - r.s; if (o === r || q <= 0 || q > 160 || Math.abs(o.lat - r.lat) > r.hw + o.hw + .25) continue; const vrij = q - r.front - o.back - 1.3, dv = Math.max(0, r.v - o.v); if (vrij < dv * dv / 34 + 3) vt = Math.min(vt, Math.max(0, o.v + vrij * .8)); }
    const v0 = r.v; r.v += clamp(vt - r.v, -26 * dt, a * dt * (r.v > 40 ? .6 : 1)); r.rem = zacht(r.rem, r.v < v0 - 5 * dt ? 1 : 0, 12, dt);
    const tl = r.tl + (d.zwier && r.vrij && r.fase === 'jaag' && gap < 95 ? d.zwier * Math.sin(S.t * 2.5) : 0); r.vl = zacht(r.vl, clamp((tl - r.lat) * 1.8, -5.4, 5.4) * clamp(r.v / 22), 5, dt); r.lat = clamp(r.lat + r.vl * dt, -6.2, 6.2); r.s += r.v * Math.cos(T.theta(r.s)) * dt; if (r.s > T.end - 30) return this.weg(r);
    this.plaats(r, dt); if (race || S.mode === 'over') this.raken(r);
  }
  voorbij(r) {
    const { S, pop, say, bonus, audio } = this.g, d = r.d; r.fase = 'achter'; r.ta = 0; audio.whoosh(Math.sign(r.lat - (S.lat ?? 0)) || 1, .8);
    if (r.af) { pop(`Opnieuw voorbij ${d.kort}`, '', 'good'); return; }
    r.af = true; if (!this.gehaald.includes(d.id)) this.gehaald.push(d.id); bonus(d.punten); S.turbo = Math.min(1, S.turbo + .4); audio.inhaal(); pop(`${d.kort} ingehaald`, '+' + this.g.fmt(d.punten), 'good'); say(d.id, d.dag[Math.random() * d.dag.length | 0], 3000);
    if (S.pass && Math.random() < .6) { const id = S.pass, t = NA[d.id][Math.random() * 2 | 0], nu = S.runT; setTimeout(() => { if (S.mode === 'race' && S.pass === id && S.runT - nu < 6 && !S.cr && !S.leeg && S.t > (S.sayE ?? 0)) say(id, t, 2600); }, 3500); }
  }
  // rijstrook kiezen: om het verkeer heen, de bocht snijden, en jou de ruimte geven (of net niet)
  kies(r, T, dt, st, race) {
    r.tk -= dt; if (r.tk > 0) return; r.tk = .15; const wens = r.w8 === undefined || r.t > 4 ? clamp(T.curv(r.s + 34) * 820, -3.2, 3.2) : r.lat, ik = this.ik, ds = ik.s - r.s, sl = ik.lat; let best = 1e9, tl = r.tl, vrij = true;
    for (const L of BAAN) { if (L > 3 && T.atStop(st, r.s, 60) || Math.abs(L) > 5 && !st.last && r.s > st.sR - 90) continue; let c = .13 * Math.abs(L - wens) + .24 * Math.abs(L - r.lat) + (L === r.tl ? -.12 : 0);
      for (const o of this.A) { if (o === r) continue; const q = o.s - r.s, rel = Math.max(2, r.v - o.v), ver = 16 + rel * 3.4, br = r.hw + o.hw + (o.ik ? .75 : .55); if (q < -(r.back + o.front + 2) || q > ver) continue; vrij = false; const e = Math.min(Math.abs(o.lat - L), Math.abs(o.tl - L)); if (e < br) c += 10 + 34 * (1 - Math.max(0, q) / ver); if (Math.abs(q) < r.front + o.back + 3) { const lo = Math.min(L, r.lat) - br * .6, hi = Math.max(L, r.lat) + br * .6; if (o.lat > lo && o.lat < hi && Math.abs(o.lat - r.lat) > .3) c += 40; } }
      if (race && r.d.dicht && r.fase === 'jaag' && ds < -15 && ds > -42) c -= r.d.dicht * Math.max(0, 1 - Math.abs(sl - L) / 3.2);
      if (c < best) { best = c; tl = L; } } r.tl = tl; r.vrij = vrij;
  }
  plaats(r, dt) {
    const { S } = this.g, T = this.g.track(), night = this.g.world().night, w = r.w, G = w.group, g = T.gap(r.s), th = T.theta(r.s), k = T.curv(r.s), t = S.t; r.side = g > 0 ? r.side || T.stage(r.s).side || (r.lat >= 0 ? 1 : -1) : 0; r.x = T.cx0(r.s) + (r.lat + r.side * g) / Math.cos(th); r.yaw = zacht(r.yaw, Math.atan2(r.vl, Math.max(r.v, 9)) * .85, 8, dt); const gap = r.s - S.s, los = S.mode === 'intro';
    G.position.set(r.x, T.hy(r.s) + (r.dy || 0), -r.s - (r.dz || 0)); G.rotation.set(Math.atan(T.slope(r.s)) + (r.dp || 0), -th - r.yaw - (r.sch || 0), 0, 'YXZ'); w.koets.rotation.z = zacht(w.koets.rotation.z, clamp(r.vl * .010 + k * r.v * r.v * .0045, -.06, .06), 6, dt); w.koets.rotation.x = zacht(w.koets.rotation.x, r.rem * -.020 + (r.v < 30 && r.v > 1 ? .016 : 0), 6, dt); w.koets.position.y = Math.sin(t * 31 + r.hw * 90) * .003 * (los ? 1 : clamp(r.v / 30)) + Math.sin(t * 13) * .004 * clamp(r.v / 20); for (const a of w.assen) a.o.rotation.x -= r.v * dt / a.R; w.stuur.rotation.z = -clamp(k * 26 + r.yaw * 2.4, -1.3, 1.3);
    w.rem.emissiveIntensity = 1.3 + night * 1.6 + r.rem * 4.2 + (los ? 1.6 : 0); w.tik?.(dt, t); w.nacht?.(clamp(night + (T.stage(r.s).sR < r.s ? .6 : 0))); if (Math.abs(gap) > 85 || Math.abs(gap) > 26 && r.n++ % 3) return;
    // het figuur kijkt opzij als je langskomt en laat weten wat hij ervan vindt
    const p = r.p, bij = r.fase === 'finale' ? r.v < 30 : gap < 13 && gap > -6 && S.mode === 'race' && r.fase !== 'nader', h3 = Math.abs(gap) > 26 ? dt * 3 : dt; r.up = zacht(r.up, bij && !(r.up > .5 && r.t % 7 > 6) ? 1 : 0, 5, h3); const zij = clamp(Math.atan2(S.x - r.x, Math.max(1.5, gap + 2)), -1.25, 1.25); r.kijk = zacht(r.kijk, (r.fase === 'finale' ? gap < 40 : gap < 13) && gap > -7 ? (gap > 0 ? Math.sign(zij || 1) * Math.min(1.25, Math.abs(zij) + .5) : zij * .7) : clamp(k * 26, -.4, .4), 5, h3); G.updateMatrixWorld(true);
    const h = q => p.group.worldToLocal(w.stuur.localToWorld(V(q * .165, .03, .03))), f = { gust: 13, bea: 9, rico: 5, noa: 3, viktor: 11 }[r.d.id]; p.alive('drive', t + r.hw * 50, 1); p.look(-r.kijk, 0, 0); p.hold(h(-1), h(1), r.up, Math.sin(t * f)); p.wind.value = clamp(r.v / 40); p.talk(this.g.praat() === r.d.id ? Math.max(0, Math.sin(t * 17) + Math.sin(t * 11) * .6) : 0);
    if (r.d.id === 'gust' && dt && Math.random() < dt * (los || r.fase === 'start' ? 16 : 6)) this.rook(r, r.fase === 'start' && !los ? 1 : .5); if (w.vlam && r.v > 26 && r.v < 54 && Math.random() < dt * 6) for (const u of w.uitlaat) { const q = G.localToWorld(u.clone()); this.g.spark.emit(q.x, q.y, q.z, 0, .2, -r.v * .9, .10, .42, -1, this.g.cVuur, 1); }
  }
  rook(r, k) { const q = r.w.group.localToWorld(r.w.uitlaat[0].clone()); this.g.smoke.emit(q.x, q.y, q.z, (Math.random() - .5) * .8, .5 + Math.random() * .6, -r.v * .3 + 1, .5 + Math.random() * .6, .22, 1.9, this.g.cRook, .30 * k, -.3); }
  // elkaar raken mag: duwen, vonken en een vloek, maar geen crash en geen tijdstraf
  raken(r) {
    const { S, CAR, place, apart, span, audio, sparkAt, pop, say } = this.g, ya = -r.w.group.rotation.y, sn = Math.sin(ya), cs = Math.cos(ya), ds = r.s - S.s, f = (r.x - S.x) * sn + ds * cs; if (S.cr || Math.abs(f) > r.w.H.rad + CAR.rad + .4) return; const me = place(CAR, S.x, -S.s, S.psi + S.slip), he = place(r.w.H, r.x, -r.s, ya); if (apart(me, he) >= 0) return;
    const a = span(me, cs, sn), a0 = a[0], a1 = a[1], b = span(he, cs, sn), p = Math.min(a1 - b[0], b[1] - a0), w = a1 - b[0] < b[1] - a0 ? -1 : 1, F1 = span(me, sn, -cs)[1], F0 = span(me, sn, -cs)[0], q = span(he, sn, -cs), ol = Math.min(F1 - q[0], q[1] - F0); if (p <= 0 || ol <= 0) return; const hard = Math.abs(S.v - r.v);
    if (ol < p && ol < 1.1) { if (f > 0) { S.v = Math.min(S.v, Math.max(r.v * .97, S.v * .82)); r.v += 3; r.s += ol * .5 + .02; S.s -= (ol * .5 + .02) * cs; } else { r.v = Math.min(r.v, S.v * .95); r.s -= ol + .03; S.v += 1; } }
    else { S.x += w * (p * .5 + .02) / Math.max(.5, cs); S.rel = w * .06; r.lat = clamp(r.lat - w * (p * .5 + .02), -6.2, 6.2); r.vl = -w * 2.6; r.tk = .5; r.tl = clamp(r.lat - w * 1.4, -5.3, 5.3); }
    if (S.t - r.tikT > .5) { S.shake = Math.max(S.shake, .18 + Math.min(.3, hard * .012)); audio.scrape(); if (hard > 5) audio.thud(Math.min(.8, hard / 30)); for (let i = 0; i < 7; i++) sparkAt(-w); S.combo = 0; if (r.fase !== 'weg' && S.t - (r.tikZ ?? -9) > 9) { r.tikZ = S.t; S.kras++; pop('Tegen ' + r.d.kort, '', 'bad'); if (S.t > (S.sayE ?? 0) - 1.5) say(r.d.id, r.d.tik, 2400); } } r.tikT = S.t;
  }
  // geluid van de dichtstbijzijnde en naamplaatjes, elk getekend beeld
  beeld(cam, W, H) {
    const { S, audio, bord } = this.g; let n = null, af = 80; const aan = ['race', 'intro', 'pickup', 'over'].includes(S.mode) || S.mode === 'finish' && !S.shown;
    for (const r of this.L) { const gap = r.s - S.s, q = Math.hypot(gap, r.x - S.x); if (q < af) { af = q; n = r; } const los = S.mode === 'intro', zie = los ? S.cd > 3 : S.mode === 'race' && r === this.r && !r.af && gap > 7.5 && gap < 240 && r.fase !== 'vlucht' && S.t > (S.cardE ?? 0) - .3 && !S.kaart; if (!zie) { bord(r.d); continue; } const y = r.w.top ?? 1.75, z = _v.set(r.x, r.w.group.position.y + y, -r.s).project(cam); if (z.z > 1 || Math.abs(z.x) > 1.02 || Math.abs(z.y) > 1.1) { bord(r.d); continue; } bord(r.d, (z.x * .5 + .5) * W, (.5 - z.y * .5) * H, los ? '' : `${gap < 50 ? Math.round(gap / 5) * 5 : Math.round(gap / 10) * 10} m`, los ? Math.round((r.s - 22) / 6) : 0); }
    if (!aan || !n) audio.rivaal(null); else audio.rivaal(n.d.id, sstep(80, 4, af) * (S.mode === 'pickup' ? .4 : 1), clamp((n.x - S.x) / 7, -.8, .8), S.mode === 'intro' ? .05 + .25 * Math.max(0, Math.sin(S.t * 3.4 + n.hw * 9)) : clamp(n.v / 62) * (n.rem > .5 ? .85 : 1), clamp((S.v - n.v) * Math.sign(n.s - S.s) / 340, -.08, .08));
  }
}
