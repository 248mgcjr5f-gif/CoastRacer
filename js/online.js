// Gedeelde scorelijst voor een eigen site: praat rechtstreeks met Firestore, zonder extra bibliotheek.
// Wat er geschreven mag worden, bepaalt firestore.rules op de server, niet dit bestand.
const naar = v => typeof v === 'number' ? { integerValue: String(Math.round(v)) } : { stringValue: String(v) };
const van = v => v.integerValue !== undefined ? Number(v.integerValue) : v.doubleValue !== undefined ? v.doubleValue : v.stringValue ?? '';
export function online(project) {
  const B = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(project)}/databases/(default)/documents`;
  const vraag = async (u, m, b) => { const r = await fetch(B + u, { method: m, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); if (!r.ok) throw { code: r.status === 403 ? 'geweigerd' : 'fout ' + r.status }; return r.json(); };
  return {
    online: true,
    doc: pad => ({ set: d => vraag('/' + pad.split('/').map(encodeURIComponent).join('/'), 'PATCH', { fields: Object.fromEntries(Object.entries(d).map(([k, v]) => [k, naar(v)])) }) }),
    collection: c => ({ orderBy: (f, r) => ({ limit: n => ({ get: async () => { const L = await vraag(':runQuery', 'POST', { structuredQuery: { from: [{ collectionId: c }], orderBy: [{ field: { fieldPath: f }, direction: r === 'desc' ? 'DESCENDING' : 'ASCENDING' }], limit: n } }); return { docs: L.filter(x => x.document).map(x => ({ id: x.document.name.split('/').pop(), data: () => Object.fromEntries(Object.entries(x.document.fields || {}).map(([k, v]) => [k, van(v)])) })) }; } }) }) }),
  };
}
