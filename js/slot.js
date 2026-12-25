// Slotscènes: elke route eindigt anders. Vier eindes, afhankelijk van waar je vandaan komt en waar je aankomt
import * as THREE from 'three';
import { V, col, clamp, lerp, sstep, canvasTex, TAU, box } from './util.js?v=2612251215';
import { std } from './fx.js?v=2612251215';

export const EINDES = {
  'bloesem-neon': { nr: 1, naam: 'Nul zwaartekracht', wie: 'noa' }, 'herfst-neon': { nr: 2, naam: 'De toegift', wie: 'rico' },
  'herfst-boulevard': { nr: 3, naam: 'Pizza voor iedereen', wie: 'bea' }, 'bloesem-boulevard': { nr: 4, naam: 'De beker', wie: 'viktor' },
};
const KL = [0xff4f7a, 0xffd23f, 0x3fe0d8, 0xb06aff, 0x7dff6a];
export class Slot {
  constructor(g) { this.g = g; this.aan = null; this.L = []; }
  // duur van de scène in seconden, 0 als er geen is
  begin(a, b, t0) { this.weg(); const e = EINDES[a + '-' + b], R = this.g.rivalen; if (!e || !R.L.some(r => r.d.id === e.wie)) return 0; this.aan = e; this.t0 = t0; this.t = 0; this.k = 0; this.wie = R.L.find(r => r.d.id === e.wie); this.was = -1; return 5.8; }
  weg() { for (const o of this.L) this.g.scene.remove(o); this.L = []; this.aan = null; this.wie = null; this.beker = null; this.bam = 0; this.k = 0; }
  op(t) { return this.was < t && this.t >= t; }
  // waar de camera naar kijkt
  get punt() { return this.aan && this.k > 0 ? this.doel ??= V() : null; }
  step(dt) {
    const { S, say, audio, smoke, spark, lamp } = this.g; if (!this.aan || S.ft < this.t0) return; this.was = this.t || -1; this.t = S.ft - this.t0; const t = this.t, r = this.wie, G = r.w.group, p = G.position; this.k = sstep(0, .9, t); this.punt.copy(p).add(V(0, .7, 0));
    const vonk = (x, y, z, c, v = 2, n = 1) => { for (let i = 0; i < n; i++) spark.emit(x, y, z, (Math.random() - .5) * v, Math.random() * v, (Math.random() - .5) * v, .5 + Math.random() * .6, .16, 0, col(c).multiplyScalar(3), 1, 5); };
    if (this.aan.wie === 'noa') { // het prototype stijgt op
      const h = sstep(.5, 2, t) * .8, u = Math.max(0, t - 2.7); r.dy = h + Math.sin(t * 5) * .05 * sstep(.6, 1.2, t) + u * u * 5.5; r.dz = u * u * 9; r.dp = sstep(0, 1.2, u) * .42; r.w.nacht?.(1); this.punt.y += r.dy * .75;
      if (this.op(.1)) { say('noa', 'Nul weerstand. En nu ook nul zwaartekracht.', 2600); audio.claxon('noa'); } if (this.op(2.7)) { audio.tone(180, 1.6, .16, 'sawtooth', 0, 1400); audio.whoosh(0, 1.2); } if (this.op(3.5)) say('yvan', 'Heeft iemand dat gefilmd?', 2300); if (t > .4 && t < 4.4) for (const s of [-.7, .7]) vonk(p.x + s, p.y + .1, p.z + (Math.random() - .5) * 2.6, 0x30e8ff, 1.2);
    } else if (this.aan.wie === 'rico') { // het hele plein danst mee
      const m = t * 2; if (this.op(.1)) { audio.duck(.12); say('rico', 'Nog één keer! Jullie kennen het refrein!', 2700); } if (this.op(3.3)) say('viktor', 'Ik ken het refrein niet.', 2200); const n = Math.floor(m * 2), o = Math.floor(this.was * 4);
      if (n !== o && t < 5.6) { if (n % 2 === 0) { audio.thud(.75); this.bam = 1; } else audio.burst(7000, 1, .05, .12, 'highpass'); audio.tone([110, 110, 131, 147, 165, 147, 131, 98][n % 8] * (n % 2 ? 2 : 1), .16, .16, 'sawtooth'); if (n % 4 === 2) for (const f of [440, 523, 659]) audio.tone(f, .22, .05, 'square'); if (n % 2 === 0) this.kleur = KL[(n >> 1) % 5]; }
      this.bam = Math.max(0, (this.bam || 0) - dt * 3.4); for (const q of this.g.rivalen.L) { q.dy = 0; q.w.koets.position.y = this.bam * .10; q.w.koets.rotation.z = Math.sin(m * Math.PI + q.hw * 40) * .035; } lamp(this.kleur ?? KL[0], 240 + this.bam * 620, p); if (Math.random() < dt * 60) vonk(p.x + (Math.random() - .5) * 14, p.y + 4 + Math.random() * 3, p.z + (Math.random() - .5) * 14, KL[Math.random() * 5 | 0], 1);
    } else if (this.aan.wie === 'bea') { // dozen door de lucht, voor elke auto één
      if (this.op(.1)) say('bea', 'Pizza voor iedereen! Binnen de twintig minuten!', 2800); if (this.op(3.4)) say('viktor', 'Zonder ananas, hoop ik.', 2300);
      const sn = Math.sin(S.psi), cs = Math.cos(S.psi), D = [[V(S.x - sn * 1.72, S.y + .99, -S.s + cs * 1.72), .25], ...[[3.4, 2.4], [6.5, -1.6], [9, 1.9], [4.6, -2.9], [12, -.4], [7.6, 3.1], [2.9, 3.4]].map(([f, l], i) => [V(S.x + sn * f + cs * l, S.y + .06, -S.s - cs * f + sn * l), .55 + i * .36]), ...this.g.rivalen.L.filter(q => q !== r).map((q, i) => [q.w.group.position.clone().add(V(.25, .98, -1.1).applyQuaternion(q.w.group.quaternion)), .75 + i * .42])]; if (this.op(.05)) { this.tx ??= canvasTex(128, 128, (x, w) => { x.fillStyle = '#f3ead8'; x.fillRect(0, 0, w, w); x.fillStyle = '#c62828'; x.beginPath(); x.arc(64, 64, 46, 0, TAU); x.fill(); x.fillStyle = '#ffcf4a'; x.beginPath(); x.arc(64, 64, 37, 0, TAU); x.fill(); x.fillStyle = '#b3271e'; for (const [a, b] of [[48, 50], [78, 46], [66, 72], [44, 78], [86, 76]]) { x.beginPath(); x.arc(a, b, 7, 0, TAU); x.fill(); } }); this.mt ??= std({ map: this.tx, roughness: .8 }); this.doos ??= box(.72, .10, .72); for (const d of D) { const o = new THREE.Mesh(this.doos, this.mt); o.castShadow = true; o.visible = false; o.userData = { d, a: r.w.koets.localToWorld(V(.25, 1.35, 1.35)) }; this.g.scene.add(o); this.L.push(o); } }
      for (const o of this.L) { const { d: [b, w], a } = o.userData, q = clamp((t - .4 - w) / 1.35); if (q <= 0) continue; if (!o.visible) { o.visible = true; audio.whoosh(0, .5); } o.position.lerpVectors(a, b, q); o.position.y += Math.sin(q * Math.PI) * 2.3; o.rotation.set(0, q * 9 + w, Math.sin(q * Math.PI) * .5); if (q === 1 && !o.userData.k) { o.userData.k = 1; audio.thud(.3); } }
    } else { // de beker vertrekt achter de wagen van Gust aan
      const g = this.g.rivalen.L.find(q => q.d.id === 'gust'); if (this.op(.02)) { const P = [[.001, 0], [.20, 0], [.22, .05], [.10, .09], [.045, .16], [.05, .30], [.16, .38], [.25, .52], [.28, .72], [.30, .74], [.26, .74], [.22, .54], [.001, .44]].map(q => new THREE.Vector2(...q)), m = std({ color: 0xf2b83a, metalness: 1, roughness: .2, side: THREE.DoubleSide }), o = this.beker = new THREE.Group(), c = new THREE.Mesh(new THREE.LatheGeometry(P, 32), m); c.castShadow = true; o.add(c); for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(.12, .018, 8, 20), m); h.position.set(s * .33, .58, 0); o.add(h); } o.scale.setScalar(1.25); o.position.set(S.x - Math.cos(S.psi) * 2.0 + Math.sin(S.psi) * 3.6, S.y, -S.s - Math.cos(S.psi) * 3.6 - Math.sin(S.psi) * 2); this.g.scene.add(o); this.L.push(o); const l = this.touw = new THREE.Mesh(box(.025, .025, 1), std({ color: 0xc9b58a, roughness: 1 })); this.g.scene.add(l); this.L.push(l); audio.chime(); say('viktor', 'Die beker is van mij. Mijn naam staat er al op.', 2700); }
      if (!this.beker) return; const o = this.beker, tr = o.position.clone(); if (g) { if (t > 2.5) { g.los = true; g.v = Math.min(15, g.v + 6 * dt); g.s += g.v * dt; g.doel.s = g.s; g.lat = lerp(g.lat, -5.9, 1 - Math.exp(-3 * dt)); } if (this.op(2.5)) audio.claxon('gust'); if (this.op(3.1)) say('gust', 'Sorry, jongen. Dat wordt mijn paraplubak.', 2600);
        g.w.group.updateMatrixWorld(true); const h = g.w.group.localToWorld(V(0, .30, 2.3)), d = h.clone().sub(o.position); d.y = 0; const L = 2.6, n = d.length(); if (n > L && t > 2.5) { o.position.addScaledVector(d.normalize(), n - L); o.rotation.z = Math.sin(t * 19) * .22; o.rotation.x = -.25; o.position.y = this.g.S.y + .04 + Math.abs(Math.sin(t * 13)) * .10; if (Math.random() < dt * 40) vonk(o.position.x, o.position.y, o.position.z, 0xffb050, 3); if (Math.random() < dt * 7) audio.tone(1400 + Math.random() * 900, .12, .05, 'triangle'); }
        const a = o.position.clone().add(V(0, .5, 0)); this.touw.position.copy(a).add(h).multiplyScalar(.5); this.touw.scale.z = a.distanceTo(h); this.touw.lookAt(h); this.punt.copy(t < 2.5 ? tr : o.position).add(V(0, .5, 0)); }
    }
  }
}
