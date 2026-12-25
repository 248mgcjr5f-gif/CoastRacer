// Radio met eigen synthwave-nummers, motorgeluid en effecten
const TRACKS = [['audio/laatste-zon.mp3', 'Laatste Zon'], ['audio/kustlijn.mp3', 'Kustlijn'], ['audio/magnolia.mp3', 'Magnolia Radio'], ['audio/nachtrit.mp3', 'Nachtrit']];
const LOOPS = [[0, 950], [0, 2000], [0, 3600], [0, 5400], [1, 1600], [1, 2500], [1, 3500], [1, 4600], [1, 5800], [1, 6900]];
const ROEP = ['three', 'two', 'one', 'go', 'checkpoint', 'finish', 'timeup', 'gameover', 'totalloss'];
const FX = ['klap-groot', 'klap-klein', ...['lotte', 'sofie', 'emma', 'nina', 'charlotte'].flatMap(i => [`gil-${i}-kort`, `gil-${i}-lang`])];
export class Audio {
  constructor() {
    this.c = null; this.buf = {}; this.eb = {}; this.muted = false; try { this.muted = localStorage.getItem('costa-stil') === '1'; } catch { } this.want = -1; this.cur = -1; this.stuck = 0; this.lt = -1; this.rpm = 950; this.load = 0; this.pop = 0;
    for (const w of ROEP) { const p = this.eb['o' + w] = fetch(new URL(`../audio/omroep-${w}.mp3?v=2612251215`, import.meta.url)).then(x => { if (!x.ok) throw new Error(x.status); return x.arrayBuffer(); }); p.catch(() => { }); }
    // elke aanraking of toets wekt het geluid weer, ook na een oproep of appwissel
    const wake = () => { const c = this.c, now = performance.now(); if (c && !this.paused) { if (c.state === 'closed' || (c.state === 'running' && this.stuck > 2)) this.rebuild(); else if (c.state !== 'running') { this.t0 ??= now; if (now - this.t0 > 1200) { this.t0 = null; this.rebuild(); } } else this.t0 = null; } this.unlock(); }; for (const e of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(e, wake, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.c && !this.paused) this.c.resume?.().catch(() => { }); });
  }
  get ok() { return !!this.c && this.c.state === 'running' && this.stuck < 3; }
  rebuild() { try { this.c.close().catch(() => { }); } catch { } this.c = null; this.src = null; this.stuck = 0; if (this.want < 0) this.want = Math.max(0, this.cur); }
  check() { // twee keer per seconde: loopt de klok van het geluid nog?
    if (!this.c || this.paused) return; if (this.c.state === 'running') { this.stuck = this.c.currentTime === this.lt ? this.stuck + 1 : 0; this.lt = this.c.currentTime; if (!this.src && !this.busy && this.want >= 0) { const w = this.want; this.want = -1; this.play(w); } } }
  unlock() {
    if (this.c) { if (this.c.state !== 'running' && !this.paused) this.c.resume?.().catch(() => { }); return; }
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A({ latencyHint: 'balanced' }); c.resume?.().catch(() => { }); { const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0); }
    const g = (v, to) => { const n = c.createGain(); n.gain.value = v; n.connect(to); return n; }; this.master = g(this.muted ? 0 : 1, c.destination); const cp = c.createDynamicsCompressor(); cp.threshold.value = -10; cp.ratio.value = 5; cp.connect(this.master);
    this.cp = cp; this.om = {}; this.omg = g(1, cp); this.fb = {}; const haal = f => this.eb[f] ??= fetch(new URL(`../audio/${f}`, import.meta.url)).then(x => { if (!x.ok) throw new Error(x.status); return x.arrayBuffer(); }); for (const f of FX) haal(f + '.mp3').then(b => c.decodeAudioData(b.slice(0))).then(b => { if (this.c === c) this.fb[f] = b; }).catch(() => { delete this.eb[f + '.mp3']; });
    this.gier = null; Promise.all(['banden-gier.wav', 'banden-schuur.wav'].map(f => haal(f).then(b => c.decodeAudioData(b.slice(0))))).then(L => { if (this.c !== c) return; this.gier = L.map(b => { const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.loop = true; a.gain.value = 0; s.connect(a); a.connect(cp); s.start(0, Math.random() * b.duration); return [a, s]; }); }).catch(() => { delete this.eb['banden-gier.wav']; delete this.eb['banden-schuur.wav']; });
    for (const w of ROEP) this.om[w] = this.eb['o' + w]?.then(x => c.decodeAudioData(x.slice(0))).catch(() => { this.om[w] = null; }); this.mus = g(.58, this.omg); this.musF = c.createBiquadFilter(); this.musF.type = 'lowpass'; this.musF.frequency.value = 20000; this.musF.connect(this.mus); this.fx = g(.8, cp); this.eng = g(0, cp);
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.nb = nb;
    const ir = c.createBuffer(2, c.sampleRate * 1.1, c.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 2.6); } this.cv = c.createConvolver(); this.cv.buffer = ir; this.rev = g(0, this.cv); this.cv.connect(cp); this.eng.connect(this.rev); this.fx.connect(this.rev);
    // motor: opgewekte zescilinderlussen per toerental, met en zonder gas, in elkaar overvloeiend
    this.ef = c.createBiquadFilter(); this.ef.type = 'highshelf'; this.ef.frequency.value = 1500; this.ef.gain.value = -4; const lo = c.createBiquadFilter(); lo.type = 'peaking'; lo.frequency.value = 170; lo.Q.value = .8; lo.gain.value = 3; lo.connect(this.ef); this.ef.connect(this.eng); this.loops = [];
    for (const [on, r] of LOOPS) { const n = `m${on}-${r}`; this.eb[n] ??= fetch(new URL(`../audio/${n}.wav`, import.meta.url)).then(x => { if (!x.ok) throw new Error(x.status); return x.arrayBuffer(); }); this.eb[n].then(b => c.decodeAudioData(b.slice(0))).then(b => { if (this.c !== c) return; const q = c.createBufferSource(), a = g(0, lo); q.buffer = b; q.loop = true; q.connect(a); q.start(0, Math.random() * b.duration); this.loops.push({ on, r, q, a, v: 0 }); }).catch(e => { delete this.eb[n]; console.warn('motor', e); }); }
    const loop = (type, f, q, to) => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const a = g(0, to); s.connect(b); b.connect(a); s.start(0, Math.random()); return [a, b]; };
    this.wind = loop('bandpass', 700, .5, cp); this.roll = loop('lowpass', 220, .7, cp); this.sq = loop('bandpass', 1150, 5, this.fx); this.sq2 = loop('bandpass', 1720, 8, this.fx); this.tb = loop('bandpass', 5200, 3, this.fx);
    if (this.want >= 0) { const w = this.want; this.want = -1; this.play(w); }
  }
  async play(i) {
    if (this.want === i && (this.src || this.busy)) return; this.want = i; if (!this.c) return; const c = this.c, [url, name] = TRACKS[i], me = this.busy = {};
    try { if (!this.buf[i]) { this.buf[i] = fetch(new URL('../' + url, import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }); } const ab = await this.buf[i], b = await c.decodeAudioData(ab.slice(0)); if (this.want !== i || this.c !== c || this.busy !== me) return; this.stop(1.4); const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(1, c.currentTime + .5); s.connect(g); g.connect(this.musF); s.start(); this.src = [s, g]; this.cur = i; s.onended = () => { if (this.src && this.src[0] === s) { this.src = null; const n = i === 0 ? 0 : 1 + i % 3; this.want = -1; this.play(n); } }; this.onTrack?.(name); } catch (e) { console.warn('muziek', e); delete this.buf[i]; } finally { if (this.busy === me) this.busy = null; }
  }
  stop(t = .5) { if (!this.src) return; const [s, g] = this.src, n = this.c.currentTime; this.src = null; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.linearRampToValueAtTime(0, n + t); s.stop(n + t + .05); }
  next() { this.unlock(); this.play(1 + (this.cur < 1 ? 0 : this.cur) % 3); }
  toggle() { this.unlock(); this.muted = !this.muted; try { localStorage.setItem('costa-stil', this.muted ? '1' : '0'); } catch { } if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 1, this.c.currentTime, .05); return this.muted; }
  pause(p) { this.paused = p; if (this.c) p ? this.c.suspend() : this.c.resume(); }
  duck(v) { if (this.c) this.mus.gain.setTargetAtTime(.58 * v, this.c.currentTime, .25); }
  engine(on, rpm, gas, sp, skid, tun, boost, dt = .016) {
    if (!this.c || !this.musF) return; this.acc = (this.acc || 0) + dt; this.ck = (this.ck || 0) + dt; if (this.ck > .5) { this.ck = 0; this.check(); } if (this.acc < .032) return; const h = this.acc; this.acc = 0;
    const n = this.c.currentTime, T = .03, tr = 900 + rpm * 6000, was = this.load; this.rpm += (tr - this.rpm) * (1 - Math.exp(-h * (tr > this.rpm ? 9 : 7))); this.load += ((gas ? 1 : 0) - this.load) * (1 - Math.exp(-h * 11)); const R = this.rpm * (1 + Math.sin(n * 31) * .002), set = (p, v) => p.setTargetAtTime(v, n, T);
    for (const on_ of [0, 1]) { const L = this.loops.filter(l => l.on === on_).sort((a, b) => a.r - b.r); L.forEach((l, i) => { const a = L[i - 1]?.r ?? 0, b = L[i + 1]?.r ?? 1e5; let w = R <= l.r ? (i ? (R - a) / (l.r - a) : 1) : (b > 9e4 ? 1 : (b - R) / (b - l.r)); w = Math.sqrt(Math.max(0, Math.min(1, w))) * (on_ ? Math.sqrt(this.load) : Math.sqrt(1 - this.load) * .72); if (Math.abs(w - l.v) > .004 || w === 0 && l.v) { l.v = w; set(l.a.gain, w); } if (w > .003) set(l.q.playbackRate, R / l.r); }); }
    set(this.eng.gain, on * (.34 + .30 * this.load + .16 * rpm)); set(this.ef.gain, -7 + 6 * this.load + 4 * rpm + (boost ? 3 : 0)); if (was > .6 && !gas && rpm > .45) this.pop = .9; if (this.pop > 0) { this.pop -= h; if (on && Math.random() < h * 13) this.burst(180 + Math.random() * 260, 1.4, .05 + Math.random() * .05, .16 + Math.random() * .22, 'lowpass', 70); }
    set(this.wind[0].gain, on * sp * sp * .10); set(this.wind[1].frequency, 400 + sp * 900); set(this.roll[0].gain, on * Math.min(1, sp * 1.4) * .13); { const G = this.gier, vol = skid > .9, rand = skid > .5 && !vol, k = G && skid > .5 ? 0 : 1; set(this.sq[0].gain, skid * .20 * on * k); set(this.sq2[0].gain, (skid > .5 ? .12 * k : 0) * on);
      if (G) { // hoe schuiner je hangt, hoe harder en hoger ze gieren; bij het inzetten een korte uitschieter omhoog
        const h_ = Math.min(1, (this.slip || 0) / .6); this.gt = skid > .5 ? (this.gt || 0) + h : 0; const zet = (p, v, tc) => p.setTargetAtTime(v, n, tc), lift = vol ? .17 * Math.exp(-this.gt * 6) : 0;
        zet(G[0][0].gain, on * (vol ? .20 + .26 * h_ : rand ? .11 : 0), skid > .5 ? .035 : .11); zet(G[1][0].gain, on * (vol ? .20 + .14 * h_ : rand ? .12 : 0), skid > .5 ? .05 : .16);
        zet(G[0][1].playbackRate, .80 + .16 * sp + .13 * h_ + lift - (skid > .5 ? 0 : .10), .06); zet(G[1][1].playbackRate, .75 + .45 * sp, .1); } } set(this.sq[1].frequency, (skid > .5 ? 1050 : 420) + Math.sin(n * 13) * 70); set(this.tb[0].gain, boost ? .05 : 0); set(this.tb[1].frequency, 3800 + rpm * 3200); set(this.rev.gain, tun * .5); set(this.musF.frequency, tun > .5 ? 2600 : 20000);
  }
  tone(f, d, v = .2, type = 'square', t = 0, f2 = 0) { if (!this.c) return; const c = this.c, n = c.currentTime + t, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, n); if (f2) o.frequency.exponentialRampToValueAtTime(f2, n + d); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + .008); g.gain.exponentialRampToValueAtTime(.0008, n + d); o.connect(g); g.connect(this.fx); o.start(n); o.stop(n + d + .02); }
  burst(f, q, d, v, type = 'bandpass', f2 = 0, pan = 0) { if (!this.c) return; const c = this.c, n = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, n); if (f2) b.frequency.exponentialRampToValueAtTime(f2, n + d); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0008, n + d); s.connect(b); b.connect(g); let o = g; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); o = p; } o.connect(this.fx); s.start(n, Math.random()); s.stop(n + d + .02); }
  // stadionomroeper: eigen opnames, de muziek zakt even weg terwijl hij roept
  async roep(w) {
    const c = this.c; if (!c || this.paused) return; const t0 = c.currentTime;
    try { const b = await (this.om[w] ??= this.eb['o' + w].then(x => c.decodeAudioData(x.slice(0)))); if (this.c !== c || c.currentTime - t0 > .5) return; const s = c.createBufferSource(), g = c.createGain(), n = c.currentTime; s.buffer = b; g.gain.value = .6; s.connect(g); g.connect(this.cp); s.start(); const m = this.omg.gain, d = Math.max(.3, b.duration - .8); m.cancelScheduledValues(n); m.setTargetAtTime(.6, n, .03); m.setTargetAtTime(1, n + d, .25); this.geroepen = w; } catch { }
  }
  munt() { this.tone(988, .09, .12, 'square'); this.tone(1319, .38, .12, 'square', .09); }
  gameover() { [[392, 0, .22], [330, .24, .22], [262, .48, .22], [196, .72, .8]].forEach(([f, t, d]) => { this.tone(f, d, .11, 'square', t); this.tone(f / 2, d, .10, 'sawtooth', t); }); }
  beep(k) { this.tone(k ? 1046 : 523, k ? .7 : .22, .16, 'square'); if (k) this.tone(1568, .7, .08, 'square'); }
  tik(t) { const h = t < 5; this.tone(h ? 740 + (5 - t) * 70 : 523, h ? .09 : .16, h ? .20 : .15, 'square'); }
  leeg() { this.tone(330, .9, .22, 'sawtooth', 0, 82); this.tone(196, 1.1, .16, 'square', .05, 55); }
  shift() { this.load *= .15; this.burst(240, 1.2, .07, .34, 'lowpass', 80); }
  thud(v) { this.tone(110, .28, .5 * v, 'sine', 0, 38); this.burst(700, .7, .25, .5 * v, 'lowpass', 120); }
  // eigen opnames: klappen en gillende passagiers
  speel(f, v = 1, rate = 1, pan = 0) { const b = this.fb?.[f], c = this.c; if (!b || !c || this.paused) return false; const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.cp); } else g.connect(this.cp); s.start(); this.speelde = f; return true; }
  gil(id, lang) { const n = this.c?.currentTime || 0; if (!id || n < (this.gilT || 0)) return; if (this.speel(`gil-${id}-${lang ? 'lang' : 'kort'}`, lang ? .44 : .26, .95 + Math.random() * .1, .22)) this.gilT = n + (lang ? 5 : 3.5); }
  crash(v) { if (this.speel(v > .6 ? 'klap-groot' : 'klap-klein', .55 + .4 * v, .92 + Math.random() * .14)) { this.tone(62, .4, .5 * v, 'sine', 0, 28); return; } this.tone(68, .5, .8 * v, 'sine', 0, 28); this.burst(1500, .5, .42, .9 * v, 'lowpass', 160); this.burst(3400, 1.2, .5, .35 * v, 'bandpass', 1800); for (let i = 0; i < 7; i++) this.later(() => this.burst(2600 + Math.random() * 4200, 7, .10 + Math.random() * .18, .22 * v, 'bandpass'), 60 + Math.random() * 620); for (let i = 0; i < 3; i++) this.later(() => this.tone(320 + Math.random() * 700, .16, .07 * v, 'triangle', 0, 140), 40 + i * 130); }
  later(f, ms) { setTimeout(() => { if (!this.paused) f(); }, ms); }
  post() { this.burst(900, 1.5, .10, .5, 'bandpass', 260); this.tone(190, .12, .30, 'triangle', 0, 70); }
  clang() { this.burst(420, 1.2, .22, .7, 'lowpass', 90); for (const [f, v] of [[310, .16], [742, .10], [1213, .06]]) this.tone(f, .7, v, 'sine', 0, f * .97); }
  leaves() { this.burst(3200, .6, .30, .28, 'bandpass', 1500); }
  scrape() { const n = this.c?.currentTime || 0; if (n - (this.ls || 0) < .11) return; this.ls = n; this.burst(2600, 3, .16, .16, 'bandpass', 1500); }
  whoosh(p, v) { this.burst(500, .8, .38, .34 * v, 'bandpass', 1500, p * .8); }
  horn() { this.tone(415, .45, .07, 'sawtooth', .12); this.tone(523, .45, .07, 'sawtooth', .12); }
  door(k) { this.burst(k ? 260 : 1400, 1, k ? .16 : .06, k ? .55 : .16, 'lowpass', k ? 70 : 500); if (k) this.tone(82, .14, .35, 'sine', 0, 44); }
  chime() { [659, 831, 988, 1319].forEach((f, i) => this.tone(f, .5, .12, 'triangle', i * .08)); }
  // rivalen: elk een eigen motorgeluid (een eigen lus door een filter, of twee zoemers voor de elektrische), een eigen claxon
  rivaal(id, v = 0, pan = 0, sp = 0, dop = 0) {
    if (!this.c || !this.loops) return; const c = this.c, n = c.currentTime, o = this.rv; if (o && (o.id !== id || o.c !== c)) { this.rv = null; if (o.c === c) { o.g.gain.setTargetAtTime(0, n, .09); for (const q of o.q) try { q.stop(n + .6); } catch { } } } if (!id) return;
    const P = { gust: [1600, .40, .62, 'lowpass', 1250, .9, .62], bea: [3500, .55, .80, 'highpass', 230, .7, .44], rico: [1600, .50, .72, 'lowpass', 820, 1.6, .74], noa: [0, 210, 830, 'lowpass', 2600, .7, .085], viktor: [5800, .50, .66, 'highpass', 170, .8, .46] }[id];
    if (!this.rv) { if (v < .02) return; const L = P[0] && this.loops.find(l => l.on && l.r === P[0]); if (P[0] && !L) return; const g = c.createGain(), f = c.createBiquadFilter(), s = c.createStereoPanner ? c.createStereoPanner() : null, q = []; g.gain.value = 0; f.type = P[3]; f.frequency.value = P[4]; f.Q.value = P[5]; for (const d of P[0] ? [1] : [1, 1.006, 1.5]) { const x = P[0] ? c.createBufferSource() : c.createOscillator(); if (P[0]) { x.buffer = L.q.buffer; x.loop = true; } else { x.type = d === 1.5 ? 'sine' : 'sawtooth'; x.frequency.value = P[1]; x.d = d; } x.connect(f); x.start(0); q.push(x); } f.connect(g); if (s) { g.connect(s); s.connect(this.fx); } else g.connect(this.fx); this.rv = { id, c, g, f, s, q, t: 0 }; }
    const r = this.rv; if (n - r.t < .03) return; r.t = n; r.g.gain.setTargetAtTime(v * P[6], n, .05); r.s?.pan.setTargetAtTime(pan, n, .05); for (const q of r.q) { const y = (P[1] + P[2] * sp) * (1 + dop) * (id === 'gust' ? 1 + .035 * Math.sin(n * 23) : 1); if (P[0]) q.playbackRate.setTargetAtTime(y, n, .05); else q.frequency.setTargetAtTime(y * q.d, n, .05); }
  }
  claxon(id) {
    if (id === 'gust') { this.tone(196, .26, .13, 'sawtooth', 0, 415); this.tone(415, .62, .13, 'sawtooth', .25, 175); this.tone(204, .26, .07, 'square', 0, 430); this.tone(430, .62, .07, 'square', .25, 182); }
    if (id === 'bea') for (const [t, d] of [[0, .10], [.16, .10], [.32, .30]]) { this.tone(784, d, .10, 'square', t); this.tone(988, d, .08, 'square', t); }
    if (id === 'rico') [[440, 0, .11], [523, .12, .11], [659, .24, .11], [784, .36, .20], [659, .58, .11], [880, .70, .42]].forEach(([f, t, d]) => { this.tone(f, d, .10, 'sawtooth', t); this.tone(f / 2, d, .08, 'square', t); });
    if (id === 'noa') [[1175, 0], [1760, .10], [2349, .20]].forEach(([f, t]) => { this.tone(f, .8, .11, 'sine', t); this.tone(f * 1.004, .8, .05, 'triangle', t); });
    if (id === 'viktor') for (const [t, d] of [[0, .16], [.22, .70]]) for (const f of [233, 294, 349]) this.tone(f, d, .085, 'sawtooth', t);
  }
  inhaal() { [[659, 0], [784, .07], [988, .14], [1319, .21]].forEach(([f, t]) => { this.tone(f, .16, .10, 'square', t); this.tone(f / 2, .16, .08, 'sawtooth', t); }); for (const f of [659, 988, 1319]) this.tone(f, .6, .07, 'sawtooth', .30); }
  stap() { this.tone(784, .12, .11, 'square'); this.tone(1175, .26, .11, 'square', .09); }
  checkpoint() { [523, 659, 784, 1046, 1318].forEach((f, i) => { this.tone(f, .42, .10, 'sawtooth', i * .085); this.tone(f * 1.005, .42, .08, 'square', i * .085); }); }
  fanfare() { [[523, 0], [523, .15], [523, .3], [698, .45], [880, .75], [1046, 1.05]].forEach(([f, t], i) => { for (const m of [1, 1.26, 1.5]) this.tone(f * m, i === 5 ? 1.6 : .3, .07, 'sawtooth', t); }); }
}
