// Yvan en zijn passagiers: realistische figuren met skelet
// Basismodellen: Microsoft Rocketbox Avatar Library (MIT-licentie, (c) 2020 Microsoft), aangepast voor dit spel
import * as THREE from 'three';
import { V, M, merge, limb, sph, lerp, clamp } from './util.js?v=2612241716';
import { std, patch } from './fx.js?v=2612241716';

export const uHair = { value: 1 };
function glasses(up, tint = 0x0c0c10) { const P = [], y = up ? .098 : .014, z = up ? -.080 : -.094, rx = up ? .42 : 0; const q = M(0, y, z, rx); for (const s of [1, -1]) { P.push({ g: sph(1, 16, 10), c: tint, m: q.clone().multiply(M(s * .034, 0, 0, 0, s * -.18, 0, .029, .021, .006)) }, { g: limb([[s * .061, .006, .004], [s * .078, .006, .05], [s * .078, -.006, .10]], [.003], 6, 5), c: 0x17171a, m: q }); } P.push({ g: limb([[-.01, .004, -.004], [0, .007, -.006], [.01, .004, -.004]], [.003], 4, 5), c: 0x17171a, m: q }); return P; }

// De lifters: elk met eigen stijl, verhaal en voordeel
export const RIDERS = [
  { id: 'lotte', name: 'Lotte', job: 'surflerares', top: 0xff7a59, bottom: 0xf4ead6, kind: 'shorts', hair: 'long', hc: [0xc99b4e, 0xf6dfa0], gl: 0, perk: 'tijd', perkT: '+4 extra seconden' },
  { id: 'sofie', name: 'Sofie', job: 'dj', top: 0x7a3cff, bottom: 0x15151c, kind: 'pants', hair: 'bob', hc: [0xd9b56a, 0xfbeab8], gl: 1, perk: 'score', perkT: 'een kwart meer score' },
  { id: 'emma', name: 'Emma', job: 'rallynavigator', top: 0xe8e8ea, bottom: 0xd0312d, kind: 'overall', hair: 'tail', hc: [0xc08f45, 0xecc985], gl: 0, perk: 'grip', perkT: 'meer grip in de bochten' },
  { id: 'nina', name: 'Nina', job: 'motoringenieur', top: 0x1f6f78, bottom: 0x22314f, kind: 'pants', hair: 'long', hc: [0xb98a48, 0xe9cb8e], gl: 1, perk: 'snel', perkT: 'hogere topsnelheid' },
  { id: 'charlotte', name: 'Charlotte', job: 'fotografe', top: 0xf6c945, bottom: 0xf6c945, kind: 'dress', hair: 'long', hc: [0xd2a860, 0xfff0c4], gl: 1, perk: 'foto', perkT: 'drifts en rakelings inhalen ×3' },
];

const bin = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); };
const url = f => new URL('../people/' + f, import.meta.url).href, DATA = {};
const tex = async (f, srgb) => { const t = await new THREE.TextureLoader().loadAsync(url(f)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
// huid: licht dat rood doorschijnt aan de schaduwrand, natte ogen
const SKIN = (v, f) => [v, f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS>0
  { float nl=dot(normal,directionalLights[0].direction); vec3 c=diffuseColor.rgb; float sk=step(c.b,c.r*.86)*step(.10,c.r); reflectedLight.directDiffuse+=c*directionalLights[0].color*vec3(.17,.05,.028)*smoothstep(-.45,.12,nl)*(1.-smoothstep(.05,.55,nl))*sk; float rim=pow(1.-max(dot(geometryViewDir,normal),0.),3.5); reflectedLight.directSpecular+=directionalLights[0].color*rim*.045*max(0.,nl+.4); }
  #endif`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  { vec2 e=vMapUv; float ey=smoothstep(.075,.055,length((e-vec2(.263,.068))*vec2(1.,1.))); roughnessFactor=mix(roughnessFactor,.08,ey*uEye); }`).replace('#include <common>', '#include <common>\nuniform float uEye;')];
export const extra = id => DATA[id].extra, matsOf = id => DATA[id].mats, unpack = (s, T) => bin(s, T);
export async function load(id) {
  const [d, hc, bc, hr, hn, bn] = await Promise.all([fetch(url(id + '.json')).then(r => r.json()), tex(id + '-head.webp', 1), tex(id + '-body.webp', 1), id === 'gust' ? null : tex(id + '-hair.webp', 1), tex(id + '-head-n.webp'), tex(id + '-body-n.webp')]);
  const g = new THREE.BufferGeometry(), q = bin(d.pos, Int16Array), P = new Float32Array(q.length); for (let i = 0; i < q.length; i++) P[i] = q[i] / 15000;
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(bin(d.nor, Int8Array), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(bin(d.uv, Uint16Array), 2, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(bin(d.si, Uint8Array), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(bin(d.sw, Uint8Array), 4, true)); g.setIndex(new THREE.BufferAttribute(bin(d.idx, Uint16Array), 1));
  const mats = { body: patch(new THREE.MeshStandardMaterial({ map: bc, normalMap: bn, roughness: .82, metalness: 0 }), { key: 'skin', uniforms: { uEye: { value: 0 } }, hook: SKIN }), head: patch(new THREE.MeshStandardMaterial({ map: hc, normalMap: hn, roughness: .60, metalness: 0 }), { key: 'skin', uniforms: { uEye: { value: 1 } }, hook: SKIN }),
    hair: patch(new THREE.MeshStandardMaterial({ map: hr, roughness: .88, envMapIntensity: .7, metalness: 0, alphaTest: .35, side: THREE.DoubleSide }), { key: 'hair2', mipA: 512, trans: .25, uniforms: { uHair }, vPars: 'uniform float uHair;', vMain: 'transformed+=vec3(sin(uTime*13.+position.y*60.+position.x*40.),cos(uTime*11.+position.x*70.),sin(uTime*9.+position.y*50.))*.0028*uHair;' }) };
  d.groups.forEach(([n, s, c], i) => g.addGroup(s, c, i)); const inv = d.bones.map(b => { const m = new THREE.Matrix4().fromArray(b[2]); for (const k of [12, 13, 14]) m.elements[k] *= .01; return m; }); DATA[id] = { g, m: d.groups.map(x => mats[x[0]]), bones: d.bones, inv, mats, extra: d.extra };
}
// opgenomen bewegingen (motion capture) uit dezelfde bibliotheek
let CL = null; const loadClips = async () => { const d = await fetch(url('clips.json')).then(r => r.json()); CL = { bones: d.bones, c: {} }; for (const k in d.clips) { const c = d.clips[k]; CL.c[k] = { n: c.n, fps: c.fps, q: bin(c.q, Int16Array), p: c.p, len: (c.n - 1) / c.fps }; } };
export const clipLen = k => CL.c[k].len;
const LIFE = ['Spine1', 'Spine2', 'Neck', 'L_Clavicle', 'R_Clavicle'];
export async function loadPeople(cb) { await loadClips(); let n = 0; const ids = ['yvan', ...RIDERS.map(r => r.id)]; await Promise.all(ids.map(i => load(i).then(() => cb?.(++n / ids.length)))); }

const _a = V(), _b = V(), _c = V(), _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _m = new THREE.Matrix4();
export class Person {
  constructor(id) {
    const d = DATA[id]; this.id = id; this.group = new THREE.Group(); const inn = this.in = new THREE.Group(); inn.rotation.y = Math.PI; this.group.add(inn);
    const B = this.B = {}, list = d.bones.map(b => { const o = new THREE.Bone(); o.name = b[0]; B[b[0]] = o; return o; }), W = d.inv.map(m => m.clone().invert()); d.bones.forEach((b, i) => { const l = b[1] < 0 ? W[i] : d.inv[b[1]].clone().multiply(W[i]); l.decompose(list[i].position, list[i].quaternion, list[i].scale); (b[1] < 0 ? inn : list[b[1]]).add(list[i]); });
    this.rest = list.map(b => b.quaternion.clone()); this.list = list; const m = this.mesh = new THREE.SkinnedMesh(d.g, d.m); inn.add(m); inn.updateMatrixWorld(true); m.bind(new THREE.Skeleton(list, d.inv), new THREE.Matrix4()); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; this.root = B.Pelvis; this.rootP = B.Pelvis.position.clone(); this.head = B.Head; this.headQ = B.Head.quaternion.clone(); this.jawQ = B.MJaw?.quaternion.clone();
  }
  reset() { this.list.forEach((b, i) => b.quaternion.copy(this.rest[i])); this.root.position.copy(this.rootP); this.in.updateMatrixWorld(true); }
  // richting en positie in groepsruimte (-z is vooruit)
  pos(n, o = V()) { return this.group.worldToLocal(o.setFromMatrixPosition(this.B[n].matrixWorld)); }
  aim(n, ch, d) { const b = this.B[n], c = this.B[ch]; if (!b || !c) return; b.updateWorldMatrix(true, false); c.updateWorldMatrix(true, false); _a.setFromMatrixPosition(b.matrixWorld); _b.setFromMatrixPosition(c.matrixWorld).sub(_a).normalize(); _c.copy(d).transformDirection(this.group.matrixWorld); _q.setFromUnitVectors(_b, _c); this.turn(b, _q); }
  turn(b, q) { b.parent.getWorldQuaternion(_p); const w = b.getWorldQuaternion(new THREE.Quaternion()).premultiply(q); b.quaternion.copy(_p.invert().multiply(w)); b.updateMatrixWorld(true); }
  spin(n, ax, a) { const b = this.B[n]; b.updateWorldMatrix(true, false); this.turn(b, _q.setFromAxisAngle(_c.copy(ax).transformDirection(this.group.matrixWorld), a)); }
  ik(s, T, pole, w = 1) { this.ikn(s + '_UpperArm', s + '_Forearm', s + '_Hand', T, pole, w); }
  leg(s, T, toe) { this.ikn(s + '_Thigh', s + '_Calf', s + '_Foot', T, toe ? V(toe.x, Math.max(.25, toe.y + .35), toe.z) : V(0, .15, -1)); if (toe) this.aim(s + '_Foot', s + '_Toe0', toe); }
  ikn(u, f, h, T, pole, w = 1) { // twee schakels naar een doelpunt
    const A = this.pos(u), E = this.pos(f), H = this.pos(h); if (w < 1) T = H.clone().lerp(T, w); const l1 = A.distanceTo(E), l2 = E.distanceTo(H), D = V().subVectors(T, A), d = Math.min(D.length(), (l1 + l2) * .998); D.normalize(); const ca = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca); let P = pole.clone(); if (w < 1) { const q = E.clone().sub(A); q.addScaledVector(D, -q.dot(D)); if (q.length() > .01) P = q.normalize().lerp(P.normalize(), w); } P.addScaledVector(D, -P.dot(D)).normalize(); const e = A.clone().addScaledVector(D, l1 * ca).addScaledVector(P, l1 * sa); this.aim(u, f, e.clone().sub(A).normalize()); const E2 = this.pos(f); this.aim(f, h, A.clone().addScaledVector(D, d).sub(E2).normalize()); }
  // clip afspelen; keep = welke verplaatsing van het bekken in de pose blijft
  play(name, t, o = {}) {
    const c = CL.c[name], q = c.q, n = CL.bones.length; let f = t * c.fps; f = o.loop ? ((f % (c.n - 1)) + c.n - 1) % (c.n - 1) : clamp(f, 0, c.n - 1.001); const i = Math.floor(f), k = f - i, w = o.w ?? 1, a = i * n * 4, b = a + n * 4;
    for (let j = 0; j < n; j++) { const e = this.B[CL.bones[j]]; if (!e) continue; const x = a + j * 4, y = b + j * 4; _q.set(q[x], q[x + 1], q[x + 2], q[x + 3]).normalize(); _p.set(q[y], q[y + 1], q[y + 2], q[y + 3]).normalize(); _q.slerp(_p, k); w < 1 ? e.quaternion.slerp(_q, w) : e.quaternion.copy(_q); }
    const p = this.travel(name, t, o.loop); this.root.position.lerp(_a.set(o.move ? p.x : 0, p.y, o.move ? p.z : 0), w); this.in.position.y = lerp(this.in.position.y, 0, w); this.in.updateMatrixWorld(true); return p;
  }
  travel(name, t, loop) { const c = CL.c[name]; let f = t * c.fps; f = loop ? ((f % (c.n - 1)) + c.n - 1) % (c.n - 1) : clamp(f, 0, c.n - 1.001); const i = Math.floor(f), k = f - i, S = this.rootP.y / (this.id === 'yvan' ? 89.52 : 91.94), g = j => lerp(c.p[i * 3 + j], c.p[i * 3 + 3 + j], k) * S; return V(g(0), g(1), g(2)); }
  // zittend blijven ademen en bewegen, bovenop een vaste houding
  alive(name, t, amp = 1) { const c = CL.c[name], n = CL.bones.length; let f = (t * c.fps) % (c.n - 1); const i = Math.floor(f), k = f - i, get = (j, o, r) => r.set(c.q[o + j * 4], c.q[o + j * 4 + 1], c.q[o + j * 4 + 2], c.q[o + j * 4 + 3]).normalize(); this.live ??= Object.fromEntries([...LIFE, 'Head'].map(b => [b, (b === 'Head' ? this.headQ : this.B[b].quaternion).clone()]));
    for (const b of [...LIFE, 'Head']) { const j = CL.bones.indexOf(b); get(j, 0, _q).invert(); get(j, i * n * 4, _p); const q1 = get(j, (i + 1) * n * 4, new THREE.Quaternion()); _p.slerp(q1, k); _q.multiply(_p); if (amp < 1) _q.slerp(new THREE.Quaternion(), 1 - amp); const r = b === 'Head' ? this.headQ : this.B[b].quaternion; r.copy(this.live[b]).multiply(_q); } this.in.updateMatrixWorld(true); }
  fingers(s, k, base = V(0, 0, -1), down = V(0, -1, 0)) { for (const n of ['1', '2', '3', '4']) { const a = `${s}_Finger${n}`, d1 = base.clone().lerp(down, k * .35).normalize(), d2 = base.clone().lerp(down, k * 1.0).addScaledVector(base, -k * .25).normalize(), d3 = down.clone().multiplyScalar(k).addScaledVector(base, 1 - k * 1.7).normalize(); this.aim(a, a + '1', d1); this.aim(a + '1', a + '2', d2); const c = this.B[a + '2']; if (c && k > .2) { c.updateWorldMatrix(true, false); } } }
  look(y, x = 0, t = 0) { this.head.quaternion.copy(this.headQ); this.head.updateMatrixWorld(true); this.spin('Head', V(0, 1, 0), y); if (x) this.spin('Head', V(1, 0, 0), x); if (t) this.spin('Head', V(0, 0, 1), t); }
  talk(k) { if (!this.jawQ) return; this.B.MJaw.quaternion.copy(this.jawQ); if (k > .01) { this.B.MJaw.updateMatrixWorld(true); this.spin('MJaw', V(1, 0, 0), -k * .10); } }
  sit() { this.reset(); const g = .94; this.group.scale.setScalar(g); this.root.position.copy(this.rootP); this.in.position.y = -.945; this.in.updateMatrixWorld(true); const X = V(1, 0, 0); this.spin('Spine', X, .20); this.spin('Neck', X, -.12); this.spin('Head', X, -.07); this.headQ = this.head.quaternion.clone(); for (const [s, k] of [['L', -1], ['R', 1]]) { this.aim(s + '_Thigh', s + '_Calf', V(k * .10, .20, -1).normalize()); this.aim(s + '_Calf', s + '_Foot', V(0, -.52, -.85).normalize()); this.aim(s + '_Foot', s + '_Toe0', V(k * .1, .25, -1).normalize()); } }
  // wandelen: f = fase, a = hoe ver de pas uitslaat
  walk(f, a = 1, bag = true) {
    for (const [s, k, o] of [['L', -1, 0], ['R', 1, Math.PI]]) { const q = f + o, th = .40 * Math.sin(q) * a, kn = (.10 + .85 * Math.max(0, Math.cos(q)) ** 1.5) * a, ca = th - kn, ft = ca + Math.PI / 2 + (.10 + .35 * Math.max(0, -Math.cos(q)) * Math.max(0, -Math.sin(q))) * a - .1;
      this.aim(s + '_Thigh', s + '_Calf', V(k * .045, -Math.cos(th), -Math.sin(th)).normalize()); this.aim(s + '_Calf', s + '_Foot', V(0, -Math.cos(ca), -Math.sin(ca)).normalize()); this.aim(s + '_Foot', s + '_Toe0', V(k * .12, -Math.cos(ft - .30), -Math.sin(ft - .30)).normalize());
      const sw = -.34 * Math.sin(q) * a * (bag && s === 'L' ? .25 : 1); this.aim(s + '_UpperArm', s + '_Forearm', V(k * .14, -Math.cos(sw), -Math.sin(sw)).normalize()); this.aim(s + '_Forearm', s + '_Hand', V(k * .05, -Math.cos(sw + .16), -Math.sin(sw + .16)).normalize()); this.aim(s + '_Hand', s + '_Finger2', V(0, -1, -.12).normalize()); }
    this.in.position.y = -.022 * a * (1 - Math.abs(Math.sin(f)) ** .8) - .008; this.spinRest('Spine', V(0, 1, 0), .07 * Math.sin(f) * a);
  }
  spinRest(n, ax, a) { const i = this.list.indexOf(this.B[n]); this.B[n].quaternion.copy(this.sp ??= this.rest[i].clone()); this.B[n].updateMatrixWorld(true); this.spin(n, ax, a); }
  snap() { return { q: this.list.map(b => b.quaternion.clone()), y: this.in.position.y, r: this.root.position.clone() }; }
  mix(a, b, k) { this.list.forEach((n, i) => n.quaternion.slerpQuaternions(a.q[i], b.q[i], k)); this.in.position.y = lerp(a.y, b.y, k); this.root.position.lerpVectors(a.r, b.r, k); this.in.updateMatrixWorld(true); }
  // linkerarm ontspannen langs het lichaam met de koffer
  carry(sw = 0) { this.aim('L_UpperArm', 'L_Forearm', V(-.17, -1, -sw * .5).normalize()); this.aim('L_Forearm', 'L_Hand', V(-.06, -1, -.10 - sw * .6).normalize()); this.aim('L_Hand', 'L_Finger2', V(0, -1, -.06).normalize()); this.grip('L'); if (this.bag.parent === this.group) this.bagAt(this.pos('L_Hand')); }
  grip(s) { const k = s === 'L' ? 1 : -1; for (const n of ['1', '2', '3', '4']) { const f = `${s}_Finger${n}`; this.aim(f, f + '1', V(k * .35, -1, 0).normalize()); this.aim(f + '1', f + '2', V(k * 1, -.15, 0).normalize()); } }
  bagAt(h) { this.bag.position.set(h.x + .01, h.y - .085, h.z - .01); this.bag.rotation.set(0, Math.PI / 2, 0); }
  wait(t) { this.play('wave', t, { loop: true, move: true }); this.carry(Math.sin(t * .9) * .03); }
  stand() { this.reset(); this.group.scale.setScalar(1); this.in.position.y = 0; }
}
function glassesOn(p, up, tint) { const g = new THREE.Mesh(merge(glasses(up, tint)), std({ vertexColors: true, roughness: .12, metalness: .3 })); p.reset(); p.group.updateMatrixWorld(true); const h = p.pos('Head'); g.position.set(0, h.y + (up ? .092 : .085), h.z - .012 + (up ? .012 : 0)); if (up) g.position.set(0, h.y + .098, h.z - .030); g.rotation.x = .10; g.scale.setScalar(up ? .95 : .97); g.castShadow = true; p.group.add(g); g.updateMatrixWorld(true); p.head.attach(g); return g; }
export function yvanSeated() { const p = new Person('yvan'); glassesOn(p, true); p.sit(); p.hold = (L, R) => { for (const [s, T, k] of [['L', L, -1], ['R', R, 1]]) { p.ik(s, T, V(k * .55, -1, .15)); p.aim(s + '_Hand', s + '_Finger2', V(-k * .32, .42, -.85).normalize()); p.fingers(s, .82, V(-k * .30, .30, -.9), V(-k * .1, -.95, .1)); } }; return p; }
const relax = (p, s, k) => { p.aim(s + '_UpperArm', s + '_Forearm', V(k * .16, -1, .05).normalize()); p.aim(s + '_Forearm', s + '_Hand', V(k * .04, -1, -.18).normalize()); p.aim(s + '_Hand', s + '_Finger2', V(0, -1, -.08).normalize()); p.fingers(s, .34, V(0, -1, -.1), V(-k * .5, -.2, -.8)); };
export function yvanStanding() { const p = new Person('yvan'); glassesOn(p, true); p.stand(); p.idle = t => p.play('idle', t, { loop: true, move: true }); relax(p, 'L', -1); p.ik('R', V(.215, .93, -.02), V(.5, 0, 1)); p.aim('R_Hand', 'R_Finger2', V(-.18, -1, -.22).normalize()); p.fingers('R', .3, V(-.15, -1, -.3), V(-.6, -.2, -.6)); p.aim('L_Thigh', 'L_Calf', V(-.09, -1, -.05).normalize()); p.aim('L_Calf', 'L_Foot', V(-.03, -1, .07).normalize()); return p; }
export function riderSeated(o) {
  const p = new Person(o.id); p.sit(); p.group.scale.setScalar(.96); p.ik('L', V(-.05, .16, -.24), V(-.6, -.5, .6)); p.aim('L_Hand', 'L_Finger2', V(.45, -.15, -.85).normalize()); p.fingers('L', .35); p.up = 0;
  p.arm = k => { p.up = lerp(p.up, k, .12); const T = V(.30, .37, -.10).lerp(V(.33, .98, -.12), p.up); p.ik('R', T, V(.9, -.5, .5)); p.aim('R_Hand', 'R_Finger2', V(.05, lerp(-.12, 1, p.up), lerp(-1, -.2, p.up)).normalize()); }; p.arm(0); p.fingers('R', .3); return p;
}
export function riderStanding(o) {
  const p = new Person(o.id); p.stand();
  const L = [{ g: new THREE.BoxGeometry(.44, .31, .15), c: 0x7a4526, m: M(0, -.23, 0) }, { g: new THREE.BoxGeometry(.445, .025, .155), c: 0xe0cfa6, m: M(0, -.15, 0) }, { g: new THREE.BoxGeometry(.445, .025, .155), c: 0xe0cfa6, m: M(0, -.31, 0) }, { g: limb([[-.08, -.08, 0], [-.06, -.005, 0], [.06, -.005, 0], [.08, -.08, 0]], [.011], 10, 6), c: 0x3a2214 }]; const s = p.bag = new THREE.Mesh(merge(L), std({ vertexColors: true, roughness: .7 })); s.castShadow = true;
  p.home = () => { p.group.add(s); s.scale.setScalar(1); s.visible = true; p.group.scale.setScalar(1); p.wait(0); }; p.home(); return p;
}
