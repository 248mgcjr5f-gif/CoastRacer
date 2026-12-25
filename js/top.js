// Topscores. Elke score staat op dit toestel. Wie in het spel zelf mag opslaan (de maker en zijn bewerkers), deelt ze ook:
// iedereen die het spel aangemeld opent, ziet ze dan. Zonder aanmelding, verbinding of opslag blijft alles gewoon werken.
// Bezoekers mogen niet in de gedeelde lijst schrijven. Zij delen een uitdaaglink: wie die opent, krijgt de score in zijn lijst,
// en de maker kan ze met één tik voor iedereen toevoegen.
import { BIOMES } from './track.js?v=2612251236';
import { RIVALEN, wieIs } from './rivals.js?v=2612251236';
import { RIDERS } from './people.js?v=2612251236';
import { FIREBASE_PROJECT } from './instelling.js?v=2612251236';
import { online } from './online.js?v=2612251236';
const thuis = /(^|\.)(claude\.ai|claudeusercontent\.com)$/.test(location.hostname) || !!window.claude, LINK = thuis || !/^https?:$/.test(location.protocol) ? 'https://claude.ai/artifact/PgJrCSPVd2AYT78WQz3Lb9' : location.origin + location.pathname;
// avatars bij je naam: Yvan en de liftsters meteen, een rivaal zodra je hem één keer hebt ingehaald
const AVATARS = ['yvan', ...RIDERS.map(r => r.id), ...RIVALEN.map(r => r.id)];
const N = 10, DEEL = 30, $ = id => document.getElementById(id);
// de vijf rivalen zetten de lat, van etappe twee tot voorbij de finish
const HUIS = RIVALEN.map(({ id, kort, p, b, w }) => ({ id: 'huis-' + id, h: id, n: kort, p, b, w }));
const letters = t => String(t ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
// alles van buiten eerst zuiveren: alleen drie letters, een heel getal en een bekend landschap komen erdoor
const net = (e, id) => { id = String(id ?? e?.id ?? ''); const p = Math.round(Number(e?.p)), n = letters(e?.n); return /^[\w-]{4,40}$/.test(id) && !id.startsWith('huis') && p >= 1000 && p < 1e7 && n ? { id, n, p, b: Object.hasOwn(BIOMES, e.b) ? e.b : '', w: e.w ? 1 : 0, a: AVATARS.includes(e.a) ? e.a : 'yvan', d: /^\d{4}-\d\d-\d\d$/.test(e.d) ? e.d : '', s: e.s ? 1 : 0 } : null; };
const nets = (L, n) => (Array.isArray(L) ? L : []).map(e => net(e)).filter(Boolean).slice(0, n);
// uitdaging als stukje adres: alleen letters, cijfers en streepjes; het controlegetal vangt tikfouten, geen valsspelers
const som = t => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36); };
const code = e => { const c = [e.n, e.p, e.b || 'x', e.w, e.id, e.a || 'yvan'].join('-'); return 'score-' + c + '-' + som('coast ' + c); };
const lees = h => { const m = String(h).replace(/^#/, '').split('-'); return (m.length === 7 || m.length === 8) && m[0] === 'score' && som('coast ' + m.slice(1, -1).join('-')) === m[m.length - 1] ? net({ n: m[1], p: m[2], b: m[3], w: m[4] === '1', a: m.length === 8 ? m[6] : '' }, m[5]) : null; };
const hoog = (a, b) => b.p - a.p || (a.d < b.d ? -1 : 1);
const tijd = (p, ms) => Promise.race([p, new Promise((_, n) => setTimeout(() => n({ code: 'traag' }), ms))]);
const rits = () => Date.now().toString(36) + (Math.random() * 1e6 | 0).toString(36);

export class Top {
  // haken voor het spel: tik(letter), klaarmee(score), rijd(), magOpen()
  constructor(store, fmt, foto) {
    Object.assign(this, { store, fmt, foto, db: null, mag: null, gedeeld: [], over: [], bezig: null, nu: null, uit: null, duel: null, laatst: null, gezien: '' });
    this.naam = letters(store.get('naam', '')) || 'YVN'; this.gast = nets(store.get('uitdagers', []), 12); this.a = AVATARS.includes(store.get('avatar', '')) ? store.get('avatar') : 'yvan';
    // eerste keer: het record van vóór de topscores verhuist mee
    const L = store.get('top', null), oud = store.get('best', 0); this.eigen = L ? nets(L, 20).sort(hoog) : nets([{ id: rits(), n: this.naam, p: oud }], 1); if (!L && this.eigen.length) this.bewaar();
    $('topK').replaceChildren(...[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '<', 'OK'].map(k => { const b = document.createElement('button'); b.type = 'button'; b.textContent = k === '<' ? '⌫' : k; if (k === '<') b.setAttribute('aria-label', 'Letter wissen'); if (k === 'OK') b.className = 'ok'; b.onclick = () => this.toets(k); return b; }));
    $('topF').replaceChildren(...AVATARS.map(a => { const b = document.createElement('button'), i = document.createElement('img'); b.type = 'button'; b.dataset.a = a; i.alt = ''; b.append(i); b.onclick = () => this.kies(a); return b; }));
    addEventListener('keydown', e => {
      if (!this.open) return; e.stopImmediatePropagation(); if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return;
      if (this.nu) { const k = e.key === 'Backspace' ? '<' : e.key === 'Enter' ? (document.activeElement?.closest?.('#topK') ? '' : 'OK') : /^[a-z]$/i.test(e.key) ? e.key.toUpperCase() : ''; if (k) { e.preventDefault(); this.toets(k); return; } }
      if (e.key === 'Escape') this.dicht();
    }, true);
    $('topX').onclick = () => this.dicht(); $('topD').onclick = () => this.daag(); $('topV').onclick = () => this.voorIedereen(); $('topG').onclick = () => { this.weg(); this.rijd?.(); };
    addEventListener('hashchange', () => this.uitdaging());
  }
  get open() { return $('top').classList.contains('on'); }
  vrij(a) { return !wieIs(a) || this.store.get('gehaald', []).includes(a); }
  // rivalen die je inhaalde, worden een avatar
  gehaald(L) { const h = new Set(this.store.get('gehaald', [])); for (const a of L) h.add(a); this.store.set('gehaald', [...h]); }
  kies(a) { if (!this.nu) return; if (!this.vrij(a)) { this.tip = `Haal ${wieIs(a).kort} één keer in, dan kun je deze avatar kiezen.`; return this.teken(); } this.tip = ''; this.a = this.nu.a = a; this.store.set('avatar', a); this.tik?.('A'); this.teken(); }
  bewaar() { this.store.set('top', this.eigen); }
  // alles samen, hoogste eerst: huis, uitdagers, gedeeld en eigen; van een ander tellen hooguit drie ritten mee
  lijst(n = N) { const M = new Map(), T = {}; for (const e of [...HUIS, ...this.gast, ...this.gedeeld, ...this.eigen]) M.set(e.id, e); return [...M.values()].sort(hoog).filter(e => e.h || e.id === this.duel?.id || this.eigen.includes(e) || (T[e.n] = (T[e.n] || 0) + 1) <= 3).slice(0, n); }
  plaats(id) { return this.lijst(99).findIndex(e => e.id === id) + 1; }
  // rit afgelopen: opslaan (doorrijden na de tijd blijft dezelfde rit) en de score teruggeven, met p = de beste van die rit
  meld(e) { e = net({ ...e, n: this.naam, a: this.a }); if (!e) return null; let o = this.eigen.find(q => q.id === e.id); if (!o) this.eigen.push(o = e); else if (e.p > o.p) Object.assign(o, e, { n: o.n, a: o.a }); this.eigen.sort(hoog); this.eigen.length = Math.min(20, this.eigen.length); this.bewaar(); return o; }
  tekort(p) { const L = this.lijst(); return L.length < N ? 0 : L[N - 1].p - Math.round(p) + 1; }

  /* ---- scherm ---- */
  toon(id) { this.uit = null; this.nu = id && this.eigen.find(e => e.id === id) || null; this.in = this.nu ? this.nu.n : ''; this.vers = true; this.tip = ''; this.laatst = id || this.laatst; this.knop = ''; $('topU').hidden = true; $('top').classList.add('on'); this.teken(); $('top').scrollTop = 0; if (!this.nu) this.haal(); }
  weg() { this.uit = null; $('top').classList.remove('on'); }
  dicht() { if (this.nu) this.klaar(); else this.weg(); }
  toets(k) { if (!this.nu) return; if (k === 'OK') return this.klaar(); if (k === '<') this.in = this.vers ? '' : this.in.slice(0, -1); else { if (this.vers) this.in = ''; if (this.in.length < 3) this.in += k; } this.vers = false; this.tik?.(k); this.teken(); }
  klaar() { const e = this.nu; e.n = this.naam = this.in || this.naam; e.a = this.a; this.store.set('naam', e.n); e.s = 0; this.bewaar(); this.nu = null; this.teken(); this.klaarmee?.(e); this.stuur(); }
  teken() {
    const E = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, V = this.lijst(99), L = V.slice(0, N), typ = !!this.nu, u = this.uit, extra = this.nu || u; if (extra) { const x = V.find(e => e.id === extra.id); if (x && !L.includes(x)) L.push(x); }
    // tijdens het typen alleen de buren: zo passen de letters ook op een klein scherm
    const i = typ ? Math.max(0, Math.min(L.length - 5, L.findIndex(e => e.id === this.nu.id) - 2)) : 0;
    $('topL').replaceChildren(...L.slice(i, typ ? i + 5 : 11).map(e => {
      const r = E('li', (e.id === this.laatst ? 'ik ' : '') + (e.h ? 'huis' : '')), f = E('img'), n = E('b', 'n'), w = E('span', 'w', e.w ? 'Finish' : e.b ? BIOMES[e.b].name : ''), src = this.foto[e.h || e.a || 'yvan']; f.alt = ''; if (src) f.src = src; if (e.w) w.prepend(E('i', 'vlag'));
      if (typ && this.nu.id === e.id) { n.classList.add('in'); for (let k = 0; k < 3; k++) n.append(E('span', k === (this.vers ? 0 : Math.min(2, this.in.length)) ? 'nu' : '', this.in[k] || ' ')); } else n.textContent = e.n;
      r.append(E('span', 'r', String(V.indexOf(e) + 1)), f, n, w, E('span', 'p', this.fmt(e.p))); return r;
    }));
    const b = this.bron(); $('top').classList.toggle('typ', typ); if (typ) for (const q of $('topF').children) { const a = q.dataset.a, ok = this.vrij(a), nm = wieIs(a)?.kort || RIDERS.find(r => r.id === a)?.name || 'Yvan'; if (this.foto[a] && !q.firstChild.src) q.firstChild.src = this.foto[a]; q.className = (a === this.a ? 'sel ' : '') + (ok ? '' : 'dicht'); q.setAttribute('aria-label', `Avatar ${nm}${ok ? '' : ', nog niet vrijgespeeld'}`); q.setAttribute('aria-pressed', String(a === this.a)); } $('topH').textContent = typ ? 'Je naam en avatar' : u ? u.n + ' daagt je uit' : 'Topscores'; $('topX').hidden = typ; $('topG').hidden = !u; $('topD').hidden = typ || !!u || !b; if (b) $('topD').textContent = this.knop || `Daag iemand uit met ${this.fmt(b.p)}`;
    $('topV').hidden = !(u && this.mag && (this.knopV || !this.gedeeld.some(e => e.id === u.id))); $('topV').textContent = this.knopV || 'Zet in de lijst voor iedereen';
    $('topN').textContent = typ ? this.tip || '' : u ? `Klop ${this.fmt(u.p)} punten en zet je eigen naam erboven.`   : this.db?.online ? this.eigen.some(e => this.moet(e)) && !this.zendt ? 'De lijst is even niet bereikbaar. Jouw score wordt later vanzelf doorgestuurd.' : 'Iedereen die hier speelt, komt in deze lijst.' : this.mag ? this.eigen.some(e => this.moet(e)) && !this.zendt ? 'Delen is nog niet gelukt. Het spel probeert het later vanzelf opnieuw.' : 'Jouw scores zijn te zien voor iedereen die het spel opent en bij Claude is aangemeld.' : this.db && this.mag === false ? 'Jouw scores staan op dit toestel. Via je uitdaaglink kan de maker van het spel ze voor iedereen in de lijst zetten.' : 'Jouw scores staan op dit toestel. Deel ze met een uitdaaglink.';
  }

  /* ---- uitdagen met een link ---- */
  bron() { return this.eigen.find(e => e.id === this.laatst) || this.eigen[0]; }
  async daag() { const e = this.bron(), u = $('topU'); if (!e) return; const t = `Klop mijn ${this.fmt(e.p)} punten in Coast Racer: ${LINK}#${code(e)}`; try { await navigator.clipboard.writeText(t); this.knop = 'Link gekopieerd'; u.hidden = true; } catch { this.knop = 'Kopieer deze tekst'; u.hidden = false; u.value = t; u.focus(); u.select(); } $('topD').textContent = this.knop; clearTimeout(this.kt); this.kt = setTimeout(() => { this.knop = ''; if (this.open && !this.nu) this.teken(); }, 5000); }
  // iemand opende een uitdaaglink: de score in de lijst van dit toestel zetten en tonen, elke link één keer
  uitdaging() { let h = ''; try { h = location.hash; } catch { } if (h === this.gezien || !this.magOpen?.()) return; this.gezien = h; let e = null; try { e = lees(h); } catch { } if (!e) return; const o = this.eigen.find(q => q.id === e.id); if (!o) { this.gast = [e, ...this.gast.filter(q => q.id !== e.id)].slice(0, 12); this.store.set('uitdagers', this.gast); } this.toon(); this.uit = this.duel = o || e; this.laatst = e.id; this.teken(); }
  async voorIedereen() { const e = this.uit; if (!e || !this.db || this.knopV) return; const zet = (t, ms) => { this.knopV = t; if (this.open) this.teken(); if (ms) setTimeout(() => zet(''), ms); }; zet('Even geduld'); try { await this.schrijf(e); zet('Staat in de lijst', 2500); } catch { zet('Niet gelukt, probeer opnieuw', 2500); } }

  /* ---- gedeelde lijst ---- */
  moet(e) { return !e.s && e !== this.nu && !(this.gedeeld.length >= DEEL && e.p <= this.gedeeld[DEEL - 1].p); }
  async schrijf({ id, n, p, b, w, d, a }) { await tijd(this.db.doc('scores/' + id).set({ n, p, b, w, d, a }), 10000); this.gedeeld = [...this.gedeeld.filter(q => q.id !== id), { id, n, p, b, w, d, a, s: 1 }].sort(hoog); }
  async verbind() { if (!thuis && FIREBASE_PROJECT) { this.db = online(FIREBASE_PROJECT); this.mag = true; await this.haal(); await this.stuur(); return this.ververs(); } try { const c = window.claude; if (!c?.use) return; const [db, wie] = await Promise.all([c.use('db'), c.use('user')]); this.db = db || null; if (!db) return; try { this.mag = await wie?.can?.('data.write') ?? null; } catch { } await this.haal(); await this.stuur(); } catch { } finally { this.ververs(); } }
  ververs() { if (this.open && !this.nu) this.teken(); }
  haal() { if (!this.db) return; return this.bezig ??= (async () => { try { const q = await tijd(this.db.collection('scores').orderBy('p', 'desc').limit(60).get(), 10000), D = q.docs.map(d => net(d.data(), d.id)).filter(Boolean).sort(hoog); this.gedeeld = D.slice(0, DEEL); this.over = q.docs.map(d => d.id).filter(i => !this.gedeeld.some(e => e.id === i)); } catch { } finally { this.bezig = null; this.ververs(); } })(); }
  // eigen scores die nog niet gedeeld zijn, één voor één; geweigerd = deze bezoeker mag niet schrijven
  async stuur() {
    if (!this.db || this.mag === false || this.zendt) return; this.zendt = true;
    try {
      for (const e of [...this.eigen]) { if (!this.moet(e)) continue; const { n, p } = e; await this.schrijf(e); this.mag = true; if (e.n === n && e.p === p) e.s = 1; this.bewaar(); }
      if (this.mag && !this.db.online && this.over.length > 10) for (const id of this.over.splice(0)) await tijd(this.db.doc('scores/' + id).delete(), 10000);
    } catch (f) { if (f?.code === 'invalid_argument') this.mag = false; } finally { this.zendt = false; this.ververs(); }
  }
}
