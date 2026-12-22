import { STATUS, heute, passt, sichereUrl, teileStarts, vor, wann } from './logik.js';

const $ = (s, wo = document) => wo.querySelector(s);
const BEREICHE = ['heute', 'filme', 'serien', 'branche', 'fantalk', 'ausblick'];
const filter = { suche: '', reihe: '' };
const aufgedeckt = new Set();
const ausgeklappt = new Set();
let daten = null;

// Alle Inhalte kommen aus fremden Quellen: nur textContent, nie innerHTML.
function el(tag, attribute = {}, ...kinder) {
  const knoten = document.createElement(tag);
  for (const [k, v] of Object.entries(attribute)) {
    if (k === 'onclick') knoten.addEventListener('click', v);
    else if (v !== null && v !== undefined && v !== false) knoten.setAttribute(k, v);
  }
  knoten.append(...kinder.filter((k) => k !== null && k !== undefined && k !== false && k !== ''));
  return knoten;
}

const link = (url, ...text) => {
  const ziel = sichereUrl(url);
  return ziel ? el('a', { href: ziel, target: '_blank', rel: 'noopener noreferrer' }, ...text) : null;
};
const uhrzeit = (iso) => (iso ? new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' }) : 'noch nie');
const badge = (status, vorlaeufig) =>
  el('span', { class: `badge ${status}${vorlaeufig ? ' vorlaeufig' : ''}`, title: vorlaeufig ? 'Automatisch nach Regeln eingeordnet, ohne KI' : null }, STATUS[status] ?? STATUS.offen);

/** Verdeckt Inhalte mit Spoilern, bis man sie anklickt. */
function mitSpoilerschutz(id, spoiler, inhalt) {
  if (!spoiler || aufgedeckt.has(id)) return inhalt();
  return [el('button', { type: 'button', class: 'spoiler', onclick: () => { aufgedeckt.add(id); zeichne(); } }, 'Spoiler – zum Anzeigen tippen')];
}

function meldungKarte(m) {
  return el('article', { class: 'karte' },
    el('div', { class: 'zeile' },
      badge(m.status, m.vorlaeufig),
      el('span', {}, `${m.links[0].quelle}${m.links.length > 1 ? ` +${m.links.length - 1}` : ''}`),
      el('span', {}, vor(m.datum)),
      m.sprache === 'en' && !m.titelDe ? el('span', { title: 'Englischer Artikel' }, 'EN') : null),
    ...mitSpoilerschutz(m.id, m.spoiler, () => [
      el('h4', {}, link(m.links[0].url, m.titelDe ?? m.titel) ?? (m.titelDe ?? m.titel)),
      m.zusammenfassung ? el('p', {}, m.zusammenfassung) : null,
      // Bei Gerüchten und KI-Einordnung steht dabei, worauf sie sich stützt.
      !m.vorlaeufig || m.status === 'geruecht' ? el('p', { class: 'leise' }, m.grundlage) : null,
      m.links.length > 1 ? el('div', { class: 'links' }, ...m.links.map((l) => link(l.url, `${l.quelle} ↗`))) : null,
    ].filter(Boolean)),
  );
}

const cover = (e) =>
  e.bild && sichereUrl(e.bild)
    ? el('img', { class: 'cover', src: sichereUrl(e.bild), alt: '', loading: 'lazy', width: 342, height: 513 })
    : el('span', { class: 'cover', 'aria-hidden': 'true' }, e.titel);

const woSehen = (e) => {
  if (e.medium === 'film' && e.art === 'kino') return 'Kino';
  if (e.anbieter?.length) return e.anbieter.slice(0, 2).join(', ');
  return e.leihen?.length ? 'Kaufen / Leihen' : 'Anbieter offen';
};

function titelKachel(e) {
  return el('button', { type: 'button', class: 'titel', onclick: () => zeigeDetail(e) },
    cover(e),
    el('span', { class: 'wann' }, wann(e.start)),
    el('span', { class: 'name' }, e.titel),
    el('span', { class: 'wo' }, [e.staffel ? `Staffel ${e.staffel}` : '', woSehen(e), e.beispiel ? 'Beispiel' : ''].filter(Boolean).join(' · ')),
  );
}

function zeigeDetail(e) {
  const dialog = $('#detail');
  dialog.replaceChildren(
    el('button', { type: 'button', class: 'zu', 'aria-label': 'Schließen', onclick: () => dialog.close() }, '✕'),
    el('div', { class: 'detail' },
      cover(e),
      el('div', {},
        el('h2', {}, e.titel),
        el('p', { class: 'wann' }, [wann(e.start), e.staffel ? `Staffel ${e.staffel}` : ''].filter(Boolean).join(' · ')),
        el('p', {}, e.beschreibung || 'Beschreibung noch offen.'),
        e.anbieter?.length ? el('p', { class: 'leise' }, `Im Abo: ${e.anbieter.join(', ')}`) : null,
        e.leihen?.length ? el('p', { class: 'leise' }, `Kaufen oder leihen: ${e.leihen.join(', ')}`) : null,
        el('div', { class: 'links' }, link(e.trailer, '▶ Trailer'), link(e.url, 'Mehr bei TMDB ↗')),
      ),
    ),
  );
  dialog.showModal();
}

/** Füllt einen Behälter; lange Listen lassen sich ausklappen. */
function fuelle(behaelter, schluessel, karten, anfang = Infinity) {
  const offen = ausgeklappt.has(schluessel);
  behaelter.replaceChildren(...(offen ? karten : karten.slice(0, anfang)));
  if (!karten.length) behaelter.append(el('p', { class: 'leise' }, 'Gerade nichts dabei.'));
  if (!offen && karten.length > anfang) {
    behaelter.append(el('button', { type: 'button', class: 'mehr', onclick: () => { ausgeklappt.add(schluessel); zeichne(); } }, `Alle ${karten.length} anzeigen`));
  }
  return karten.length;
}

function hinweis(id, text) {
  const p = $(`#${id} .hinweis`);
  p.textContent = text ?? '';
  p.hidden = !text;
}

function fanTalk(sichtbar, titel) {
  return daten.reihen.filter((r) => !filter.reihe || r.id === filter.reihe).map((r) => {
    const filme = titel.filter((e) => e.reihen?.includes(r.id));
    const themen = daten.fantalk.items.filter((t) => t.reihe === r.id && passt(t, { suche: filter.suche }));
    const artikel = sichtbar.filter((m) => m.reihen.includes(r.id));
    const themenBox = el('div', { class: 'reihe' });
    const artikelBox = el('div', { class: 'reihe' });
    if (themen.length) {
      fuelle(themenBox, `fan-${r.id}`, themen.map((t) => el('article', { class: 'karte' },
        el('div', { class: 'zeile' }, el('span', { class: 'badge fantheorie' }, t.quelle === 'Reddit' ? 'Diskussion' : 'Video'), el('span', {}, t.quelle), el('span', {}, vor(t.datum))),
        ...mitSpoilerschutz(t.id, t.spoiler, () => [el('h4', {}, link(t.url, t.titel) ?? t.titel), el('p', {}, t.text)]),
      )), 3);
    } else if (!filter.suche) {
      themenBox.append(el('p', { class: 'karte platzhalter' }, 'Videos und Diskussionen erscheinen hier, sobald YouTube oder Reddit verbunden ist. Bis dahin führen die Links oben direkt hin.'));
    }
    fuelle(artikelBox, `art-${r.id}`, artikel.map(meldungKarte), 4);
    if (filter.suche && !themen.length && !artikel.length) return null;
    return el('div', { class: 'reihe' },
      el('h3', {}, r.name),
      el('div', { class: 'links' }, ...r.einstiege.map((e) => link(e.url, `${e.titel} ↗`))),
      filme.length ? el('div', { class: 'streifen' }, ...filme.map(titelKachel)) : null,
      themenBox,
      artikelBox,
    );
  }).filter(Boolean);
}

function zeichne() {
  const tag = heute();
  const sichtbar = daten.news.filter((m) => !m.verworfen && passt(m, filter));
  const nachId = new Map(sichtbar.map((m) => [m.id, m]));
  const filme = daten.filme.items.filter((e) => passt(e, filter));
  const serien = daten.serien.items.filter((e) => passt(e, filter));
  const f = teileStarts(filme, tag);
  const s = teileStarts(serien, tag);
  const gefiltert = Boolean(filter.suche || filter.reihe);

  // Heute
  const wichtig = gefiltert ? sichtbar.slice(0, 8) : daten.heute.map((id) => nachId.get(id)).filter(Boolean);
  const heuteTreffer = fuelle($('#heute [data-liste="wichtig"]'), 'wichtig', wichtig.map(meldungKarte));
  const einmalig = (liste) => [...new Map(liste.map((e) => [e.titel, e])).values()];
  fuelle($('#heute [data-liste="neu"]'), 'h-neu', einmalig([...f.neu, ...s.neu].sort((a, b) => Number(Boolean(b.reihen?.length)) - Number(Boolean(a.reihen?.length)) || b.start.localeCompare(a.start))).slice(0, 12).map(titelKachel));
  const bald = einmalig([...f.demnaechst, ...s.demnaechst].filter((e) => e.start).sort((a, b) => a.start.localeCompare(b.start)));
  fuelle($('#heute [data-liste="bald"]'), 'h-bald', bald.slice(0, 12).map(titelKachel));

  // Filme und Serien
  fuelle($('#filme [data-liste="kino"]'), 'f-kino', f.neu.filter((e) => e.art === 'kino').map(titelKachel), 12);
  fuelle($('#filme [data-liste="streaming"]'), 'f-streaming', f.neu.filter((e) => e.art === 'streaming').map(titelKachel), 12);
  fuelle($('#filme [data-liste="bald"]'), 'f-bald', f.demnaechst.map(titelKachel), 12);
  fuelle($('#serien [data-liste="neu"]'), 's-neu', s.neu.map(titelKachel), 12);
  fuelle($('#serien [data-liste="bald"]'), 's-bald', s.demnaechst.map(titelKachel), 12);
  hinweis('filme', daten.filme.hinweis ?? (daten.filme.simuliert ? 'Beispieldaten: TMDB ist noch nicht verbunden.' : null));
  hinweis('serien', daten.serien.hinweis ?? (daten.serien.simuliert ? 'Beispieldaten: TMDB ist noch nicht verbunden.' : null));

  // Branche
  const branche = sichtbar.filter((m) => m.kategorie === 'branche');
  fuelle($('#branche [data-liste="news"]'), 'branche', branche.map(meldungKarte), 18);

  // Fan-Talk
  hinweis('fantalk', daten.fantalk.hinweis);
  const reihen = fanTalk(sichtbar, [...filme, ...serien]);
  $('#fantalk .reihen').replaceChildren(...reihen);

  // Ausblick
  fuelle($('#ausblick [data-liste="termine"]'), 'termine', bald.map((e) => el('li', {},
    el('button', { type: 'button', onclick: () => zeigeDetail(e) },
      el('span', { class: 'wann' }, wann(e.start, tag)),
      el('span', {}, el('span', { class: 'name' }, e.titel), el('br'), el('span', { class: 'wo' }, [e.medium === 'serie' ? `Serie, Staffel ${e.staffel}` : 'Film', woSehen(e)].join(' · ')))))), 12);
  const zeichen = daten.ausblick.items.filter((a) => passt(a, filter));
  fuelle($('#ausblick [data-liste="news"]'), 'ausblick', zeichen.map((a) => el('article', { class: 'karte' },
    el('div', { class: 'zeile' }, badge(a.status, a.vorlaeufig), el('span', {}, a.quelle), el('span', {}, vor(a.datum))),
    el('h4', {}, link(a.links[0]?.url, a.titel) ?? a.titel),
    a.text ? el('p', {}, a.text) : null,
    !a.vorlaeufig || a.status === 'geruecht' ? el('p', { class: 'leise' }, a.grundlage) : null,
  )), 12);

  // Welche Bereiche sind sichtbar? Bei einer Suche alle mit Treffern, sonst der gewählte.
  const aktiv = BEREICHE.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'heute';
  const treffer = {
    heute: 0, // Die Suche findet dieselben Meldungen in den anderen Bereichen.
    filme: f.neu.length + f.demnaechst.length,
    serien: s.neu.length + s.demnaechst.length,
    branche: branche.length,
    fantalk: reihen.length,
    ausblick: zeichen.length,
  };
  const uebrige = sichtbar.length && filter.suche && !branche.length && !treffer.fantalk && !zeichen.length;
  for (const id of BEREICHE) $(`#${id}`).hidden = filter.suche ? !(treffer[id] || (id === 'heute' && uebrige && heuteTreffer)) : id !== aktiv;
  $('#heute h2').textContent = filter.suche ? 'Meldungen' : 'Heute wichtig';
  for (const knoten of document.querySelectorAll('#heute .zwischen, #heute .streifen')) knoten.hidden = Boolean(filter.suche);
  $('#leer').hidden = !filter.suche || BEREICHE.some((id) => !$(`#${id}`).hidden);

  for (const a of document.querySelectorAll('nav a')) {
    if (!filter.suche && a.hash === `#${aktiv}`) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }

  $('#chips').replaceChildren(...[{ id: '', name: 'Alle' }, ...daten.reihen].map((r) =>
    el('button', { type: 'button', class: 'chip', 'aria-pressed': String(filter.reihe === r.id), onclick: () => { filter.reihe = r.id; zeichne(); } }, r.name)));

  $('#stand').textContent = `Stand ${uhrzeit(daten.erstellt)}`;
  const alt = Date.now() - new Date(daten.erstellt) > 4 * 3600_000;
  const warnung = [alt ? `Seit ${uhrzeit(daten.erstellt)} wurde nicht aktualisiert.` : '', daten.stand.news.hinweis ?? ''].join(' ').trim();
  $('#warnung').textContent = warnung;
  $('#warnung').hidden = !warnung;
  $('#ki-hinweis').hidden = !daten.news.some((m) => m.vorlaeufig && !m.verworfen);
  $('#ki-herkunft').hidden = !daten.ki;
  $('#quellen').textContent = `Nachrichtenquellen: ${daten.quellen.map((q) => `${q.name}${q.ok ? '' : ' (nicht erreichbar)'}`).join(', ')}. Zuletzt geholt: ${uhrzeit(daten.stand.news.aktualisiert)}.`;
}

async function lade() {
  try {
    const neu = await (await fetch('data/data.json', { cache: 'no-store' })).json();
    // Nur bei neuem Stand neu zeichnen, damit beim Lesen nichts springt.
    if (neu.erstellt === daten?.erstellt) return;
    daten = neu;
    zeichne();
  } catch (e) {
    console.error(e);
    $('#stand').textContent = daten ? `Offline · Stand ${uhrzeit(daten.erstellt)}` : 'Daten konnten nicht geladen werden.';
  }
}

$('#suche').addEventListener('input', (e) => {
  filter.suche = e.target.value.trim();
  if (daten) zeichne();
});
window.addEventListener('hashchange', () => {
  filter.suche = '';
  $('#suche').value = '';
  if (daten) zeichne();
  window.scrollTo(0, 0);
});
// Erneutes Tippen auf den aktiven Reiter springt nach oben.
$('nav').addEventListener('click', (e) => e.target.closest('a[aria-current]') && window.scrollTo({ top: 0, behavior: 'smooth' }));
$('#detail').addEventListener('click', (e) => e.target === e.currentTarget && e.currentTarget.close());
lade();
// Offene Seite bleibt aktuell.
setInterval(lade, 5 * 60_000);
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && lade());
