// Wat de lifters en Yvan zeggen. Elke zin heeft een voorwaarde, zodat ze klopt met waar je rijdt en wat er net gebeurde.
// c: b (landschap), zee, nacht, laag (lage zon), tunnel, muziek, open (dak), v, turbo, mee (s sinds instappen),
//    klap (s geleden), klappen en krassen (sinds instappen), huis (afzetplek), nota (bocht die eraan komt)
const in_ = (...b) => c => !c.tunnel && b.includes(c.b);
const zeg = (L, c) => { const l = L.find(l => !l[0] || l[0](c)); return l ? l[1] : ''; };

const HALLO = {
  lotte: [[c => c.zee, 'Mijn bus is weg en de golven wachten niet!'], [c => c.nacht, 'Laatste bus gemist. Mag ik mee?'], [0, 'Mijn bus is weg. Mag ik mee?']],
  sofie: [[c => c.nacht, 'Ik draai over een uur. Rij je mijn kant op?'], [0, 'Ik moet vanavond draaien. Rij je mijn kant op?']],
  emma: [[0, 'Jij stuurt, ik lees de bochten. Afgesproken?']],
  nina: [[0, 'Zes-in-lijn, hoor ik. Mag ik even aan de mapping?']],
  charlotte: [[c => c.nacht, "Nachtfoto's vanuit een cabrio. Mag ik mee?"], [c => c.laag, 'Het licht is nu perfect. Rijden!'], [0, 'Ik zoek mooie plekjes. Rij je me rond?']],
};
export const hallo = (id, c) => zeg(HALLO[id], c);

// bij het uitstappen: iets over de plek, of iets van haarzelf
const PLEK = {
  strandbar: 'Voetjes in het zand. Merci, Yvan!', riv2: 'Kamer met zeezicht. Merci, Yvan!', mas: 'Slapen tussen de lavendel. Merci, Yvan!', kapel: 'Mooi stil hier. Merci, Yvan!', motel: 'Eindelijk een bed. Merci, Yvan!', tank: 'Vanaf hier geraak ik er wel. Merci, Yvan!',
  windmill: 'Wind genoeg hier! Merci, Yvan!', frituur: 'Een grote met stoofvleessaus! Merci, Yvan!', berghut: 'Warme choco, ik kom eraan! Merci, Yvan!', chalet: 'Open haard aan. Merci, Yvan!', boshotel: 'Ontbijt met zicht op het bos. Merci, Yvan!', boshut: 'Geen bereik. Heerlijk. Merci, Yvan!',
  theehuis: 'Tijd voor groene thee. Merci, Yvan!', pagoda: 'Wat een plek. Merci, Yvan!', nachtclub: 'De nacht is nog jong. Merci, Yvan!', tower1: 'Een grote kom ramen! Merci, Yvan!', promenade: 'Net op tijd voor de zonsondergang. Merci!', deco2: 'Kamer met zeezicht. Merci, Yvan!',
};
const DAG = {
  lotte: [[c => c.zee, 'Merci Yvan! Kom eens surfen!'], [0, 'Merci Yvan! De volgende keer aan zee, hè.']],
  sofie: [[c => c.huis === 'nachtclub', 'Net op tijd! Je staat op de gastenlijst.'], [c => c.huis === 'strandbar', 'Hier draai ik vanavond. Kom je luisteren?'], [0, 'Merci! Ik zet je op de gastenlijst.']],
  emma: [[c => !c.klappen && !c.krassen, 'Foutloos gereden. Respect!'], [c => !c.klappen, 'Netjes gereden. Op dat krasje na.'], [c => c.klappen === 1, 'Goed gereden. Op die ene klap na.'], [0, 'De volgende keer mik je ernaast, hè.']],
  nina: [[c => c.huis === 'tank', 'Perfect. Gooi hem hier meteen vol!'], [c => c.klappen, 'Laat die bumper eens nakijken. Merci!'], [0, 'Laat die olie eens nakijken. Tot ziens!']],
  charlotte: [[0, "Ik stuur je de foto's. Dag Yvan!"]],
};
export const dag = (id, c) => PLEK[c.huis] && Math.random() < .45 ? PLEK[c.huis] : zeg(DAG[id], c);

// onderweg: [gewicht, voorwaarde, zin]; elke zin hoogstens één keer per rit
const ZIN = {
  lotte: [[3, c => c.zee && !c.tunnel, 'Ruik je dat? Zout en vrijheid.'], [3, in_('riviera', 'boulevard'), 'Mooie deining vandaag. Zie je dat?'], [3, in_('woestijn'), 'Zoveel zand en nergens zee. Jammer.'], [3, in_('alpen'), 'Sneeuw is ook gewoon water, hè.'], [3, in_('provence'), 'Lavendel! Ruikt beter dan mijn wetsuit.'], [3, in_('vlaanderen'), 'Zo vlak als de zee bij eb.'], [3, in_('herfst'), 'Al die blaadjes in de lucht. Zalig!'], [3, in_('bloesem'), 'Het regent bloemblaadjes. Echt waar!'], [3, in_('neon'), 'Die natte straat glimt als een golf.'],
    [1, c => c.v > 45, 'Dit is beter dan een perfecte golf!'], [1, c => c.muziek, 'Zet die radio harder, Yvan!'], [1, c => c.open && c.v > 40, 'Met het dak open is alles beter.']],
  sofie: [[4, c => c.tunnel && c.muziek, 'Hoor je die galm? Gratis effect.'], [3, in_('neon'), 'Deze stad heeft precies mijn tempo.'], [3, in_('alpen'), 'Echo tussen de bergen. Die gebruik ik.'], [3, c => c.muziek && in_('boulevard')(c), 'Zonsondergang en synths. Meer moet dat niet zijn.'], [3, c => c.muziek && in_('riviera')(c), 'Zon, zee en deze plaat. Klopt helemaal.'], [3, c => c.muziek && in_('woestijn', 'provence', 'vlaanderen', 'herfst', 'bloesem')(c), 'Stil hier. Gelukkig hebben wij muziek.'],
    [1, c => c.muziek && !c.nacht, 'Dit nummer gaat vanavond in mijn set.'], [1, c => c.muziek, 'Schakelen op de maat. Mooi zo!'], [1, c => c.muziek, 'Harder! De muziek. En de auto ook.'], [3, c => !c.muziek, 'Geen radio? Dan neurie ik wel.']],
  emma: [[6, c => c.nota, c => c.nota], [4, c => c.klap < 14, 'Dat stond niet in mijn notities.'], [1, c => c.klap > 40 && c.v > 50, 'Mooie lijn. Zo blijven rijden.']],
  nina: [[5, c => c.mee < 30, 'Ik heb de mapping aangepast. Voel je het?'], [4, c => c.klap < 14, 'Dat geluid hoort daar niet.'], [3, in_('alpen'), 'IJle lucht. Ik geef hem wat meer druk.'], [3, in_('woestijn'), 'Al dat stof. Arm luchtfilter.'], [3, in_('neon'), 'Koele nachtlucht. Daar houdt een turbo van.'], [3, in_('herfst'), 'Bladeren op de weg zijn glad. Rustig insturen.'],
    [1, c => c.v > 48, 'Hoor die zes cilinders zingen!'], [1, c => c.turbo > .5, 'Turbodruk ziet er prima uit.'], [1, c => c.klap > 30, 'Olietemperatuur is perfect. Blijven gaan.']],
  charlotte: [[5, c => c.drift < 9, "Nog zo'n drift, voor de cover!"], [3, c => c.laag && !c.tunnel, 'Gouden uur. Niet knipperen.'], [3, in_('provence'), 'Paars tot aan de horizon. Klik!'], [3, in_('woestijn'), 'Rode rotsen, grote lucht. Klik!'], [3, in_('vlaanderen'), 'Klaprozen vooraan, wolken erboven. Klik!'], [3, in_('alpen'), 'Sneeuw op de toppen. Klik!'], [3, in_('bloesem'), 'Roze bloesem, rode poorten. Klik!'], [3, in_('neon'), 'Al dat neon in de natte straat. Klik!'], [3, in_('riviera'), 'Witte dorpen, blauwe zee. Klik!'], [3, in_('boulevard'), 'Palmen tegen een roze lucht. Klik!'], [3, in_('herfst'), 'Goud, oranje, rood. Klik!'], [1, 0, 'Niet bewegen... klik! Prachtig.']],
};
export function zin(id, c, al) { const L = ZIN[id].filter(l => !al.has(l[2]) && (!l[1] || l[1](c))); if (!L.length) return ''; let n = L.reduce((a, l) => a + l[0], 0) * Math.random(); const t = (L.find(l => (n -= l[0]) < 0) || L[0])[2]; if (typeof t === 'function') return t(c); al.add(t); return t; }

// na het kiezen van een richting
export const KIES = { provence: 'Provence! Ik ruik de lavendel al.', woestijn: 'De woestijn. Heb je water mee?', vlaanderen: 'Vlaanderen. Lekker vlak, lekker snel.', alpen: 'De Alpen! Hou de bochten in het oog.', herfst: 'Naar het herfstwoud. Goede keuze.', bloesem: 'De bloesems! Ik hoopte het al.', neon: 'Neonstad. Eindelijk nacht.', boulevard: 'De boulevard, recht op de zon af.', riviera: 'De Riviera! Zonnebril op.' };

let vorig = ''; export const een = L => { const K = L.filter(t => t !== vorig); return vorig = K[Math.random() * K.length | 0]; };
// botsing met verkeer; rechts = de klap zat aan de kant van de passagier
export const klapZin = (pas, rechts) => een(pas ? ['Au! Alles goed, Yvan?', 'De rem zit in het midden!', rechts ? 'Dat was mijn kant!' : 'Die had je toch gezien?'] : ['Mijn lak!', 'Die stond daar daarnet nog niet.', 'Sorry! Formulier volgt!']);
export const tikZin = pas => een(pas ? ['Oei. Die reed trager dan wij.', 'Dat poetst er wel uit... toch?', 'De rem zit in het midden, Yvan!'] : ['Sorry! Formulier volgt!', 'Die stond daar daarnet nog niet.']);
// van de weg en ergens tegenaan; kant = waar de weg ligt
const DING = { boom: ['Die boom stond er al een tijdje, Yvan.', 'Bomen. Altijd in de weg.'], huis: ['We hoefden niet naar binnen, hoor.', 'Verkeerde oprit.'], rock: ['Van een rots win je niet, Yvan.', 'De rots wint. Alweer.'], torii: ['Die poort is heel oud, Yvan. Was.', 'Sorry, poort.'] };
export const vastZin = (pas, naam, kant) => { const d = DING[/palm|tree|plane|pine|cypress|poplar|blossom/.test(naam || '') ? 'boom' : naam]; return een(pas ? [d ? d[0] : 'Dat was geen afrit, Yvan!', `De weg ligt ${kant} van ons, Yvan.`, 'Leef ik nog? Ja. Rijden maar!'] : [d ? d[1] : 'Dat voelt duur.', 'Achteruit dan maar.', 'Niemand heeft dat gezien.']); };

// vlak voor een splitsing zegt ze waar ze het liefst heen wil
const NAAR = { provence: 'de lavendel', woestijn: 'de woestijn', vlaanderen: 'Vlaanderen', alpen: 'de Alpen', herfst: 'het herfstwoud', bloesem: 'de bloesems', neon: 'Neonstad', boulevard: 'de boulevard', riviera: 'zee' };
const ZIN_W = { lotte: (w, k) => `Neem ${k}, Yvan! Naar ${w}!`, sofie: (w, k) => `${k === 'links' ? 'Links' : 'Rechts'}! Naar ${w}. Daar zit de sfeer.`, emma: (w, k) => `Splitsing. Ik zeg ${k}: naar ${w}.`, nina: (w, k) => `Mag het ${k} zijn? Ik wil naar ${w}.`, charlotte: (w, k) => `Naar ${k}! Voor een foto van ${w}.` };
export const wensZin = (id, b, kant) => ZIN_W[id](NAAR[b], kant);
