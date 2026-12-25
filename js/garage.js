// Garage: de roadster en de wagens van de rivalen in een neutrale studio, rondom te bekijken
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { V, col, lerp, damp, clamp, canvasTex } from './util.js?v=2612251155';
import { U, patch } from './fx.js?v=2612251155';

const NA = { voor: [[-1.75, 1.42, -4.7], [.05, .62, 0]], schuin: [[3.7, 1.75, 4.9], [0, .62, .1]] }; // bij een rivaal: het figuur zelf in beeld
const VIEWS = { schuin: [[3.5, 1.72, 4.5], [0, .58, .05]], voor: [[-1.5, 1.05, -5.4], [0, .55, 0]], zij: [[5.9, 1.05, .1], [0, .6, .05]], wiel: [[2.35, .62, 2.35], [.78, .36, 1.2]], cockpit: [[.42, 1.62, 1.72], [-.12, .76, -.25]] };
export class Garage {
  constructor(ren, dom) {
    this.ren = ren; const S = this.scene = new THREE.Scene(), E = new THREE.Scene(); S.background = col(0xaeb1b6);
    // zachte lichtbakken als omgeving, voor lange weerspiegelingen over de lak
    const box = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, .6, 0); E.add(m); }; E.add(new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), new THREE.MeshBasicMaterial({ color: 0x8b8d92, side: THREE.BackSide })));
    box(9, 2.2, 0, 9, 0, 0xffffff, 15); box(1.6, 9, -9, 4, 2, 0xf3f7ff, 12); box(1.6, 9, 9, 4, -2, 0xfff4e6, 12); box(10, 1.3, 0, 4.5, 11, 0xffffff, 9); box(10, 1.3, 0, 4.5, -11, 0xffffff, 9); box(60, 60, 0, -9, 0, 0xb9bbc0, .8);
    S.environment = new THREE.PMREMGenerator(ren).fromScene(E, .015, .1, 100).texture; S.environmentIntensity = .62;
    const sun = this.sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.position.set(3.2, 7, 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 1, far: 16 }); sun.shadow.normalBias = .02; sun.shadow.radius = 7; S.add(sun, new THREE.HemisphereLight(0xffffff, 0x77787c, .5)); S.add(new THREE.PointLight(0xffffff, 0, 1));
    const fl = new THREE.Mesh(new THREE.CircleGeometry(15, 64), new THREE.MeshStandardMaterial({ color: 0xb4b6ba, roughness: .5, metalness: 0, map: canvasTex(512, 512, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, '#f2f3f5'); g.addColorStop(.32, '#d2d4d8'); g.addColorStop(.75, '#b9bbc0'); g.addColorStop(1, '#aeb1b6'); x.fillStyle = g; x.fillRect(0, 0, w, w); }) })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; S.add(fl); const d = new THREE.Mesh(new THREE.RingGeometry(3.15, 3.18, 96), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8 })); d.rotation.x = -Math.PI / 2; d.position.y = .004; S.add(d);
    this.cam = new THREE.PerspectiveCamera(34, 1, .05, 80); const o = this.ctl = new OrbitControls(this.cam, dom); o.enabled = false; o.enableDamping = true; o.dampingFactor = .07; o.enablePan = false; o.minDistance = 1.1; o.maxDistance = 9; o.maxPolarAngle = Math.PI * .495; o.autoRotateSpeed = .55; o.addEventListener('start', () => { this.go = null; o.autoRotate = false; }); this.k = 1; this.want = 1; this.t = 0;
  }
  enter(car) { this.car = car; this.par = car.group.parent; this.sv = [car.group.position.clone(), car.group.rotation.clone()]; this.scene.add(car.group); car.group.position.set(0, 0, 0); car.group.rotation.set(0, 0, 0); car.body.rotation.set(0, 0, 0); car.body.position.set(0, 0, 0); this.want = this.k = 1; car.setRoof(1); this.ctl.enabled = true; this.ctl.autoRotate = !matchMedia('(prefers-reduced-motion:reduce)').matches; this.view('schuin', true); U.uHeadK.value = 0; car.tail.emissiveIntensity = 1.6; car.brake.emissiveIntensity = 0; car.head.emissiveIntensity = 2.6; }
  // een rivaal met zijn wagen op bezoek; zonder rivaal staat de roadster er weer
  bezoek(q) { const o = this.q; if (o) { o.par.add(o.w.group); o.w.group.visible = false; } this.q = null; this.car.group.visible = !q; if (!q) return; this.q = q; q.par = q.w.group.parent; const { w, p } = q; this.scene.add(w.group); w.group.visible = true; w.group.position.set(0, 0, 0); w.group.rotation.set(0, 0, 0); w.koets.position.set(0, 0, 0); w.koets.rotation.set(0, 0, 0); w.stuur.rotation.z = 0; w.rem.emissiveIntensity = 1.5; w.nacht?.(.35); p.wind.value = .12; this.zw = 1.6; this.kijk = 0; this.view('voor'); }
  leeft(dt, t) { // het figuur ademt, kijkt je aan en steekt even de hand op
    const { w, p, d } = this.q; w.tik?.(dt, t); this.zw -= dt; if (this.zw < -7) this.zw = 1.6; this.up = damp(this.up || 0, this.zw > 0 ? 1 : 0, 5, dt); w.group.updateMatrixWorld(true); const h = k => p.group.worldToLocal(w.stuur.localToWorld(V(k * .165, .03, .03))), c = this.cam.position, a = Math.atan2(c.x - w.zit.x, -(c.z - w.zit.z)); this.kijk = damp(this.kijk, Math.abs(a) < 2.3 ? clamp(a, -1.15, 1.15) : 0, 4, dt); p.alive('drive', t, 1); p.look(-this.kijk, 0, 0); p.hold(h(-1), h(1), this.up, Math.sin(t * 7)); p.talk(0);
  }
  leave() { this.bezoek(null); this.ctl.enabled = false; this.par.add(this.car.group); this.car.group.position.copy(this.sv[0]); this.car.group.rotation.copy(this.sv[1]); }
  view(n, now) { const z = this.q?.w.zit, a = this.cam.aspect, [p, t] = z && n === 'cockpit' ? [[z.x - .55, z.y + .92, z.z - 1.55], [z.x, z.y + .56, z.z]] : this.q && NA[n] || VIEWS[n], f = z && n === 'cockpit' ? Math.max(1, Math.min(1.45, .8 / a)) : n === 'wiel' || n === 'cockpit' ? 1 : Math.max(1, Math.min(2.0, 1.62 / a)); this.ctl.maxDistance = 9 * f; const P = V(...p).sub(V(...t)).multiplyScalar(f).add(V(...t)); if (n === 'cockpit' && !this.q) this.want = 0; if (now) { this.cam.position.copy(P); this.ctl.target.set(...t); this.go = null; } else { this.go = [P, V(...t)]; this.ctl.autoRotate = false; } }
  step(dt, w, h, t) {
    if (this.q) this.leeft(dt, t);
    this.cam.aspect = w / h; if (this.go) { const [p, t] = this.go; this.cam.position.lerp(p, 1 - Math.exp(-4.5 * dt)); this.ctl.target.lerp(t, 1 - Math.exp(-4.5 * dt)); if (this.cam.position.distanceTo(p) < .02) this.go = null; } this.ctl.update(dt); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld();
    if (Math.abs(this.k - this.want) > .001) { this.k += Math.sign(this.want - this.k) * Math.min(Math.abs(this.want - this.k), dt / 1.4); this.car.setRoof(this.k); } this.car.steer.rotation.z = damp(this.car.steer.rotation.z, 0, 4, dt); for (const q of this.car.wheels) if (q.front) q.st.rotation.y = damp(q.st.rotation.y, -.28, 4, dt);
  }
}
