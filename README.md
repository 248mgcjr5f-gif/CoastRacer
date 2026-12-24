# Coast Racer

Een racegame in de geest van de strandracers uit de jaren 80. Vijf etappes, negen landschappen, vijf rivalen en één vijand: de klok.

Het spel is een gewone website zonder bouwstap: `index.html` en een paar mappen. Het heeft wel een webserver nodig, dubbelklikken op `index.html` werkt niet.

## 1. Online zetten met GitHub Pages

Ga in deze repository naar **Settings > Pages**, kies bij *Source* voor **Deploy from a branch**, daarna **main** en **/ (root)**, en klik op **Save**. Na een paar minuten staat het spel op `https://248mgcjr5f-gif.github.io/CoastRacer/`.

## 2. Topscores voor iedereen

GitHub Pages kan zelf niets bewaren. De scores staan daarom in een gratis Firebase-database (project `coast-racer`, locatie België). Spelers hoeven zich niet aan te melden. Alles hieronder is al gedaan. Je hebt het alleen nodig als je een ander project wilt gebruiken.

1. Maak op [console.firebase.google.com](https://console.firebase.google.com) een nieuw project. Analytics is niet nodig, en je hebt geen betaalkaart nodig.
2. Open **Firestore Database** en klik op **Create database**. Kies een locatie in Europa en **production mode**.
3. Open het tabblad **Rules**, vervang alles door de inhoud van [`firestore.rules`](firestore.rules) en klik op **Publish**.
4. Zoek het **project-ID** onder *Project settings* en vul het in [`js/instelling.js`](js/instelling.js) in: `export const FIREBASE_PROJECT = 'jouw-project-id';`

Het project-ID is geen wachtwoord en mag openbaar zijn. De regels bepalen wat er mag: lezen en een geldige score toevoegen, niets wissen. Ze houden geen valsspeler tegen die een verzonnen score opstuurt. Zo'n score wis je zelf in de Firebase-console.

## Wat zit waar

| Map | Inhoud |
| --- | --- |
| `js/` | het spel: `main.js` (verloop), `track.js` (wegen), `rivals.js` en `wagens.js` (rivalen), `slot.js` (slotscènes), `top.js` (topscores) |
| `people/` | figuren |
| `sky/`, `ground/`, `flora/`, `beeld/` | landschappen |
| `audio/` | muziek en motorgeluid |

## Met dank aan

Mensmodellen: Microsoft Rocketbox Avatar Library, © 2020 Microsoft, MIT-licentie, aangepast (zie `people/LICENSE.txt`). 3D met [three.js](https://threejs.org), MIT-licentie, geladen via jsDelivr.

## Omroeper

De omroeper (`audio/omroep-*.mp3`) en de gillen (`audio/gil-*.mp3`) zijn gemaakt met het open spraakmodel Kokoro-82M (Apache 2.0) en daarna bewerkt.

## Bijwerken

Draai `sh versie.sh` voor elke commit: dat geeft de scripts een nieuw versienummer, zodat browsers de oude versie niet uit hun cache blijven spelen.
