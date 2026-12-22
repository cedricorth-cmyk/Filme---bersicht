import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { aktualisiere } from '../scripts/lib/aktualisiere.mjs';
import { ordneEin, schemaFuer } from '../scripts/lib/ki.mjs';
import { aehnlich, fuehreZusammen, istRauschen, leseFeed, regelEinordnung, reihenVon } from '../scripts/lib/news.mjs';
import { heute, passt, sichereUrl, teileStarts, wann } from '../site/logik.js';

const config = JSON.parse(await readFile(new URL('../config.json', import.meta.url), 'utf8'));
const JETZT = new Date('2026-12-22T12:00:00Z');

const rss = (...items) =>
  `<?xml version="1.0"?><rss version="2.0"><channel>${items
    .map(([titel, url, anriss = 'Anriss']) => `<item><title>${titel}</title><link>${url}</link><description>${anriss}</description><pubDate>Tue, 22 Dec 2026 10:00:00 +0000</pubDate></item>`)
    .join('')}</channel></rss>`;

const antwort = (body, ok = true, status = 200) => ({ ok, status, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) });
const nurFeeds = async (url) => antwort(rss(['&#8216;Dune: Part Three&#8217; Box Office Record Weekend', `https://${new URL(url).host}/film/a`, 'GEHEIMER ANRISS']));

test('Feed wird gelesen, Zeichen werden dekodiert, unsichere Links fallen weg', () => {
  const m = leseFeed(rss(['&#8216;Dune&#8217; &amp; mehr', 'https://x.test/a'], ['Böse', 'javascript:alert(1)']), config.feeds[0]);
  assert.equal(m.length, 1);
  assert.equal(m[0].titel, '‘Dune’ & mehr');
});

test('gleiche Geschichte aus zwei Quellen erscheint einmal mit beiden Links', () => {
  assert.ok(aehnlich('Avengers Doomsday box office record weekend', 'Box office record weekend for Avengers Doomsday'));
  const neu = ['a.test', 'b.test'].flatMap((h) =>
    leseFeed(rss(['Avengers Doomsday breaks box office record', `https://${h}/1`]), { name: h, typ: 'fachpresse', sprache: 'en' }));
  const liste = fuehreZusammen([], neu, { ...config.news, reihen: config.reihen, jetzt: JETZT });
  assert.equal(liste.length, 1);
  assert.equal(liste[0].links.length, 2);
  assert.deepEqual(liste[0].reihen, ['marvel']);
});

test('Regeln vergeben nie "Bestätigt"', () => {
  const basis = { url: 'https://x.test/film/a', quelle: 'Variety', quellenTyp: 'fachpresse' };
  assert.equal(regelEinordnung({ ...basis, titel: 'Actor reportedly in talks' }).status, 'geruecht');
  assert.equal(regelEinordnung({ ...basis, titel: 'Studio confirms sequel' }).status, 'berichtet');
  assert.deepEqual(reihenVon({ titel: 'Sand dunes of Namibia' }, config.reihen), []);
});

test('vergangene Termine wandern von "Demnächst" zu "Neu"', () => {
  const e = [{ start: '2026-12-25' }, { start: null }];
  assert.equal(teileStarts(e, '2026-12-22').neu.length, 0);
  assert.equal(teileStarts(e, '2026-12-25').neu.length, 1);
  assert.equal(teileStarts(e, '2026-12-25').demnaechst.length, 1);
  assert.equal(heute(new Date('2026-12-22T23:30:00Z')), '2026-12-23');
});

test('Filter und URL-Prüfung', () => {
  assert.ok(passt({ titel: 'Dune', reihen: ['dune'] }, { reihe: 'dune', suche: 'dun' }));
  assert.ok(!passt({ titel: 'Dune', reihen: ['dune'] }, { reihe: 'marvel' }));
  assert.equal(wann('2026-12-23', '2026-12-22'), 'Morgen');
  assert.equal(wann('2026-12-27', '2026-12-22'), 'in 5 Tagen');
  assert.equal(sichereUrl('data:text/html,x'), null);
});

test('ohne Schlüssel: Simulation ist markiert, nichts Erfundenes im Fan-Talk, Anrisstexte werden nicht veröffentlicht', async () => {
  const d = await aktualisiere({ config, env: {}, alt: null, jetzt: JETZT, fetchImpl: nurFeeds });
  for (const b of [d.filme, d.serien]) {
    assert.equal(b.simuliert, true);
    assert.ok(b.items.length && b.items.every((i) => i.beispiel));
  }
  assert.deepEqual(d.fantalk.items, []);
  assert.ok(d.ausblick.items.every((i) => !i.beispiel));
  assert.equal(d.news.length, 1);
  assert.ok(!JSON.stringify(d).includes('GEHEIMER ANRISS'));
});

test('fällt alles aus, bleibt der letzte Stand mit Hinweis sichtbar', async () => {
  const env = { TMDB_API_KEY: 'geheim123' };
  const alt = await aktualisiere({ config, env: {}, alt: null, jetzt: JETZT, fetchImpl: nurFeeds });
  alt.filme = { simuliert: false, aktualisiert: JETZT.toISOString(), items: [{ id: 'echt' }] };
  const d = await aktualisiere({ config, env, alt, jetzt: JETZT, fetchImpl: async () => antwort('', false, 500) });
  assert.equal(d.news.length, 1);
  assert.match(d.stand.news.hinweis, /Nicht erreichbar/);
  assert.deepEqual(d.filme.items.map((i) => i.id), ['echt']);
  assert.match(d.filme.hinweis, /letzte Stand/);
  assert.ok(!JSON.stringify(d).includes('geheim123'));
});

test('mit Schlüsseln werden TMDB, Reddit und YouTube abgefragt', async () => {
  const fetchImpl = async (url) => {
    const u = new URL(url);
    if (u.host === 'api.themoviedb.org') {
      if (u.pathname.startsWith('/3/discover')) return antwort({ results: [{ id: 1 }] });
      return antwort({
        title: 'Avengers: Doomsday', name: 'S', overview: 'o', seasons: [{ season_number: 2, air_date: '2026-12-30' }],
        release_dates: { results: [{ iso_3166_1: 'DE', release_dates: [{ type: 3, release_date: '2026-12-18T00:00:00Z' }] }] },
        videos: { results: [{ site: 'YouTube', type: 'Trailer', iso_639_1: 'de', key: 'k' }] },
        'watch/providers': { results: { DE: { flatrate: [{ provider_name: 'Netflix' }, { provider_name: 'Netflix Standard with Ads' }, { provider_name: 'Paramount Plus Apple TV channel' }, { provider_name: 'Paramount+' }] } } },
      });
    }
    if (u.pathname.endsWith('access_token')) return antwort({ access_token: 't' });
    if (u.host === 'oauth.reddit.com') return antwort({ data: { children: [{ data: { title: 'R', permalink: '/r/dune/1', num_comments: 3, created_utc: 1797900000 } }] } });
    if (u.host === 'www.googleapis.com') return antwort({ items: [{ id: { videoId: 'v' }, snippet: { title: 'Y', channelTitle: 'C', publishedAt: JETZT.toISOString() } }] });
    return nurFeeds(url);
  };
  const env = { TMDB_API_KEY: 'k', REDDIT_CLIENT_ID: 'i', REDDIT_CLIENT_SECRET: 's', YOUTUBE_API_KEY: 'y' };
  const d = await aktualisiere({ config, env, alt: null, jetzt: JETZT, fetchImpl });
  assert.equal(d.filme.hinweis, null);
  assert.equal(d.filme.items.find((f) => f.art === 'kino').start, '2026-12-18');
  assert.equal(d.serien.items[0].staffel, 2);
  assert.deepEqual(d.serien.items[0].anbieter, ['Netflix', 'Paramount+']);
  assert.deepEqual(d.filme.items[0].reihen, ['marvel']);
  assert.equal(d.fantalk.hinweis, null);
  assert.deepEqual([...new Set(d.fantalk.items.map((i) => i.quelle))].sort(), ['Reddit', 'YouTube']);
});

const kiAntwort = (felder) => ({
  zusammenfassung: 'Text.', status: 'bestaetigt', offiziell_von: '', grundlage: 'g', ausblick: '', kategorie: 'film',
  medium: 'film', wichtigkeit: 3, spoiler: false, verwerfen: false, doppelt_zu: '', titel_de: 'Titel', ...felder,
});
const ZUGANG = { konto: 'k', token: 't' };
const einzeln = (titel, url) =>
  fuehreZusammen([], leseFeed(rss([titel, url]), config.feeds[3]), { ...config.news, reihen: [], jetzt: JETZT });

test('KI-Einordnung: jede Meldung nur einmal, "Bestätigt" nur mit Stelle aus dem Quelltext', async () => {
  let aufrufe = 0;
  const cloudflare = async (url, { body }) => {
    aufrufe++;
    assert.ok(url.endsWith(config.ki.modell));
    const anfrage = JSON.parse(body);
    const { meldungen } = JSON.parse(anfrage.messages[1].content);
    assert.deepEqual(anfrage.response_format.json_schema, schemaFuer(meldungen.length));
    const ergebnis = meldungen.map((m) => kiAntwort({ id: m.id, offiziell_von: 'Erfundenes Studio', ausblick: 'Der Film wird veröffentlicht.' }));
    return new Response(JSON.stringify({ result: { response: { meldungen: ergebnis } } }));
  };
  const liste = einzeln('Neuer Film angekündigt', 'https://x.test/a');
  await ordneEin(liste, config.ki, ZUGANG, cloudflare);
  await ordneEin(liste, config.ki, ZUGANG, cloudflare);
  assert.equal(aufrufe, 1);
  assert.equal(liste[0].status, 'berichtet');
  assert.equal(liste[0].ausblick, '');
  assert.equal(liste[0].titelDe, 'Titel');
  assert.equal(liste[0].vorlaeufig, false);
});

test('KI-Einordnung: verschiedene Geschichten bleiben getrennt, Kontingent-Ende lässt alles vorläufig', async () => {
  const liste = [...einzeln('Zelda Trailer veröffentlicht', 'https://x.test/1'), ...einzeln('Sheridan bleibt Premiere fern', 'https://x.test/2')];
  const falsch = async (url, { body }) => {
    const { meldungen } = JSON.parse(JSON.parse(body).messages[1].content);
    const ergebnis = meldungen.map((m, i) => kiAntwort({ id: m.id, doppelt_zu: i ? meldungen[0].id : '' }));
    return new Response(JSON.stringify({ result: { response: JSON.stringify({ meldungen: ergebnis }) } }));
  };
  const leer = async () => new Response(JSON.stringify({ errors: [{ message: 'limit' }] }), { status: 429 });
  const stand = structuredClone(liste);
  assert.equal((await ordneEin(stand, config.ki, ZUGANG, leer)).status, 429);
  assert.ok(stand.every((m) => m.vorlaeufig));
  await ordneEin(liste, config.ki, ZUGANG, falsch);
  assert.equal(liste.filter((m) => !m.verworfen).length, 2);
});

test('KI-Einordnung: leere Antworten blockieren die Warteschlange nicht', async () => {
  const liste = einzeln('Stumme Meldung', 'https://x.test/stumm');
  let aufrufe = 0;
  const leer = async () => {
    aufrufe++;
    return new Response(JSON.stringify({ result: { response: { meldungen: [] } } }));
  };
  for (let i = 0; i < 5; i++) await ordneEin(liste, config.ki, ZUGANG, leer);
  assert.equal(aufrufe, 3);
  assert.equal(liste[0].vorlaeufig, true);
});

test('Dubletten aus echten Überschriften werden erkannt, verschiedene Geschichten nicht', () => {
  assert.ok(aehnlich('Taylor Sheridan Refuses to Attend Premieres in Los Angeles Because of Hollywood’s ‘Corrupting’ Influence', 'Taylor Sheridan Refuses to Attend His Own L.A. Premieres Over City’s “Corrupting” Nature'));
  assert.ok(aehnlich('Lionsgate Used AI to Redub ‘Michael’ After Third Act Was Retooled', 'Revealed: Lionsgate Used AI Dubbing To Retune ‘Michael’ After Third Act Was Junked'));
  assert.ok(!aehnlich('Beliebte Sci-Fi-Serie: Staffel 7 kommt endlich ins Free-TV', 'Nach 2 Jahren kommt heute Abend erstmals die 5. Staffel der Sci-Fi-Serie im Free-TV'));
  assert.ok(!aehnlich('Box Office: Jumanji to Battle Avengers: Doomsday and Dune 3 at Christmas', 'Avengers: Doomsday Crosses $1B as Record Monday Box Office Tops Spider-Man'));
});

test('Füller fliegen raus, auch aus dem gespeicherten Stand', () => {
  assert.ok(istRauschen('Vor 33 Jahren brauchte Spielberg nur ein Glas Wasser'));
  assert.ok(istRauschen('Donald Trump Picks Next White House Communications Director'));
  assert.ok(!istRauschen('"Obsession"-Macher lehnte ein Millionen-Angebot ab'));
  const alt = [{ id: 'a', titel: 'Dieser Subwoofer lohnt sich', datum: JETZT.toISOString(), vorlaeufig: true, reihen: [], links: [{ quelle: 'FILMSTARTS', url: 'https://x.test/1', titel: 't' }] }];
  assert.deepEqual(fuehreZusammen(alt, [], { ...config.news, reihen: config.reihen, jetzt: JETZT }), []);
});
