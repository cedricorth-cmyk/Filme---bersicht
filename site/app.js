import { STATUS, heute, passt, sichereUrl, teileStarts } from './logik.js';

const $ = (s, wo = document) => wo.querySelector(s);
const filter = { suche: '', art: '', reihe: '' };
const aufgedeckt = new Set();
const ausgeklappt = new Set();
let daten = null;

// Alle Inhalte kommen aus fremden Quellen: nur textContent, nie innerHTML.
function el(tag, attribute = {}, ...kinder) {
  const knoten = document.createElement(tag);
  for (const [k, v] of Object.entries(attribute)) if (v !== null && v !== undefined) knoten.setAttribute(k, v);
  knoten.append(...kinder.filter((k) => k !== null && k !== undefined && k !== false && k !== ''));
  return knoten;
}

const link = (url, text) => {
  const ziel = sichereUrl(url);
  return ziel ? el('a', { href: ziel, target: '_blank', rel: 'noopener noreferrer' }, text) : null;
};
const datum = (iso) => (iso ? new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Berlin' }) : 'noch offen');
const uhrzeit = (iso) => (iso ? new Date(iso).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Berlin' }) : 'noch nie');
const badge = (status, vorlaeufig) =>
  el('span', { class: `badge ${status}`, title: vorlaeufig ? 'Vorläufig nach Regeln eingeordnet, ohne KI' : null }, STATUS[status] ?? STATUS.offen, vorlaeufig && status !== 'offen' ? ' (vorläufig)' : '');
const beispielMarke = () => el('span', { class: 'badge beispiel' }, 'Beispiel');

/** Verdeckt Inhalte mit Spoilern, bis man sie anklickt. */
function mitSpoilerschutz(id, spoiler, inhalt) {
  if (!spoiler || aufgedeckt.has(id)) return inhalt();
  const knopf = el('button', { type: 'button' }, 'Spoiler – zum Anzeigen klicken');
  knopf.addEventListener('click', () => {
    aufgedeckt.add(id);
    zeichne();
  });
  return [knopf];
}

function meldungKarte(m) {
  return el('article', { class: 'karte' },
    el('div', { class: 'zeile' }, badge(m.status, m.vorlaeufig), el('span', {}, datum(m.datum)), m.sprache === 'en' && !m.titelDe ? el('span', {}, 'Englisch') : null),
    ...mitSpoilerschutz(m.id, m.spoiler, () => [
      el('h4', {}, m.titelDe ?? m.titel),
      m.zusammenfassung ? el('p', {}, m.zusammenfassung) : null,
      el('p', { class: 'leise' }, m.grundlage),
      el('div', { class: 'links' }, ...m.links.map((l) => link(l.url, `${l.quelle} ↗`))),
    ].filter(Boolean)),
  );
}

function titelKarte(e) {
  return el('article', { class: 'karte' },
    e.bild && sichereUrl(e.bild)
      ? el('img', { class: 'cover', src: sichereUrl(e.bild), alt: '', loading: 'lazy' })
      : el('div', { class: 'cover', 'aria-hidden': 'true' }, e.titel),
    el('div', { class: 'zeile' }, e.beispiel ? beispielMarke() : null, el('span', {}, `Start: ${datum(e.start)}`), e.staffel ? el('span', {}, `Staffel ${e.staffel}`) : null),
    el('h4', {}, e.titel),
    el('p', {}, e.beschreibung || 'Beschreibung noch offen.'),
    e.art === 'streaming' ? el('p', { class: 'leise' }, `Anbieter: ${e.anbieter.join(', ') || 'noch offen'}`) : null,
    el('div', { class: 'links' }, link(e.trailer, 'Trailer ↗'), link(e.url, 'Details ↗')),
  );
}

/** Füllt einen Behälter; lange Listen lassen sich ausklappen. */
function fuelle(behaelter, schluessel, karten, anfang = 9) {
  const offen = ausgeklappt.has(schluessel);
  behaelter.replaceChildren(...(offen ? karten : karten.slice(0, anfang)));
  if (!karten.length) behaelter.append(el('p', { class: 'leise' }, 'Nichts gefunden.'));
  if (!offen && karten.length > anfang) {
    const knopf = el('button', { type: 'button', class: 'mehr' }, `Alle ${karten.length} anzeigen`);
    knopf.addEventListener('click', () => {
      ausgeklappt.add(schluessel);
      zeichne();
    });
    behaelter.append(knopf);
  }
}

function kopfzeile(id, stand) {
  const titel = $(`#${id} .titel`);
  titel.replaceChildren($('h2', titel), el('span', { class: 'leise' }, `Zuletzt aktualisiert: ${uhrzeit(stand.aktualisiert)}${stand.simuliert ? ' · Simulationsdaten' : ''}`));
  if (stand.hinweis) titel.append(el('p', { class: 'hinweis' }, stand.hinweis));
}

function zeichne() {
  const news = daten.news.filter((m) => !m.verworfen);
  const sichtbar = news.filter((m) => passt(m, filter));
  const nachId = new Map(sichtbar.map((m) => [m.id, m]));
  const tag = heute();

  kopfzeile('heute', daten.stand.news);
  fuelle($('#heute .raster'), 'heute', daten.heute.map((id) => nachId.get(id)).filter(Boolean).map(meldungKarte));

  // Titel aus TMDB gehören zu keiner Reihe: beim Reihenfilter über den Namen suchen.
  const titelFilter = { suche: filter.suche || (daten.reihen.find((r) => r.id === filter.reihe)?.name ?? '') };
  for (const [id, bereich] of [['filme', daten.filme], ['serien', daten.serien]]) {
    const medium = id === 'filme' ? 'film' : 'serie';
    $(`#${id}`).hidden = Boolean(filter.art) && filter.art !== medium;
    kopfzeile(id, bereich);
    const { neu, demnaechst } = teileStarts(bereich.items.filter((e) => passt(e, titelFilter)), tag);
    const listen = id === 'filme'
      ? { kino: neu.filter((e) => e.art === 'kino'), streaming: neu.filter((e) => e.art === 'streaming'), bald: demnaechst }
      : { neu, bald: demnaechst };
    for (const [name, eintraege] of Object.entries(listen)) {
      fuelle($(`#${id} [data-liste="${name}"]`), `${id}-${name}`, eintraege.map(titelKarte), 8);
    }
  }

  kopfzeile('branche', daten.stand.news);
  fuelle($('#branche .raster'), 'branche', sichtbar.filter((m) => m.kategorie === 'branche').map(meldungKarte));

  kopfzeile('fantalk', daten.fantalk);
  $('#fantalk .reihen').replaceChildren(
    ...daten.reihen.filter((r) => !filter.reihe || r.id === filter.reihe).map((r) => {
      const themen = daten.fantalk.items.filter((t) => t.reihe === r.id && passt(t, { suche: filter.suche }));
      const artikel = sichtbar.filter((m) => m.reihen.includes(r.id));
      const themenBox = el('div', { class: 'reihe' });
      const artikelBox = el('div', { class: 'reihe' });
      fuelle(themenBox, `fan-${r.id}`, themen.map((t) => el('article', { class: 'karte' },
        el('div', { class: 'zeile' }, badge('fantheorie'), t.beispiel ? beispielMarke() : null, el('span', {}, `${t.quelle} · ${datum(t.datum)}`)),
        el('h4', {}, t.titel),
        ...mitSpoilerschutz(t.id, t.spoiler, () => [el('p', {}, t.text)]),
        el('div', { class: 'links' }, link(t.url, t.beispiel ? 'Zur Community ↗' : 'Zur Diskussion ↗')),
      )), 3);
      fuelle(artikelBox, `art-${r.id}`, artikel.map(meldungKarte), 3);
      return el('div', { class: 'reihe' },
        el('h3', {}, r.name),
        el('div', { class: 'links' }, ...r.einstiege.map((e) => link(e.url, `${e.titel} ↗`))),
        themenBox,
        el('p', { class: 'leise' }, 'Aktuelle Artikel'),
        artikelBox,
      );
    }),
  );

  kopfzeile('ausblick', daten.ausblick);
  fuelle($('#ausblick .raster'), 'ausblick', daten.ausblick.items.filter((a) => passt(a, filter)).map((a) =>
    el('article', { class: 'karte' },
      el('div', { class: 'zeile' }, badge(a.status, a.vorlaeufig), a.beispiel ? beispielMarke() : null, el('span', {}, `${a.quelle} · ${datum(a.datum)}`)),
      el('h4', {}, a.titel),
      a.text ? el('p', {}, a.text) : null,
      el('p', { class: 'leise' }, a.grundlage),
      el('div', { class: 'links' }, ...a.links.map((l) => link(l.url, `${l.quelle} ↗`))),
    )), 12);

  $('#stand').textContent = `Stand: ${uhrzeit(daten.erstellt)}`;
  $('#quellen').textContent = `Nachrichtenquellen: ${daten.quellen.map((q) => `${q.name}${q.ok ? '' : ' (nicht erreichbar)'}`).join(', ')}`;

  const simuliert = [daten.filme.simuliert && 'Filme', daten.serien.simuliert && 'Serien', daten.fantalk.simuliert && 'Fan-Talk-Themen'].filter(Boolean);
  const demo = $('#demo');
  demo.hidden = !simuliert.length && daten.ki;
  demo.textContent = [
    simuliert.length ? `Demo-Betrieb: ${simuliert.join(', ')} sind erfundene Beispieldaten.` : '',
    daten.ki ? '' : 'Meldungen sind echt, aber ohne KI-Schlüssel nur vorläufig eingeordnet und in der Originalsprache.',
  ].join(' ').trim();
}

async function lade() {
  try {
    // Eingebettete Daten werden nur für die Vorschau-Datei genutzt.
    const neu = window.VORSCHAU_DATEN ?? (await (await fetch('data/data.json', { cache: 'no-store' })).json());
    daten = neu;
    const auswahl = $('#reihe');
    if (auswahl.length === 1) auswahl.append(...daten.reihen.map((r) => el('option', { value: r.id }, r.name)));
    zeichne();
  } catch (e) {
    console.error(e);
    $('#stand').textContent = daten ? `Aktualisierung fehlgeschlagen. Stand: ${uhrzeit(daten.erstellt)}` : 'Daten konnten nicht geladen werden.';
  }
}

for (const id of ['suche', 'art', 'reihe']) {
  $(`#${id}`).addEventListener('input', (e) => {
    filter[id] = e.target.value;
    zeichne();
  });
}
lade();
// Offene Seite bleibt aktuell.
setInterval(lade, 5 * 60_000);
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && lade());
