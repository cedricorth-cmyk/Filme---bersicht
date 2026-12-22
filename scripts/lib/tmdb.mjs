import { plusTage } from '../../site/logik.js';
import { holeJson } from './http.mjs';

const API = 'https://api.themoviedb.org/3';
const BILD = 'https://image.tmdb.org/t/p/w342';

export function tmdbClient(schluessel, fetchImpl) {
  // v4-Token (lang, mit Punkten) kommt in den Header, v3-Schlüssel in die URL.
  const v4 = schluessel.includes('.');
  return (pfad, parameter = {}) => {
    const url = new URL(API + pfad);
    for (const [k, v] of Object.entries({ language: 'de-DE', ...parameter })) url.searchParams.set(k, v);
    if (!v4) url.searchParams.set('api_key', schluessel);
    return holeJson(url.href, v4 ? { headers: { Authorization: `Bearer ${schluessel}` } } : {}, fetchImpl);
  };
}

/** "Netflix Standard with Ads", "… Amazon Channel" usw. auf den Dienst zurückführen. */
export function dienste(liste = []) {
  const namen = liste.map((p) =>
    p.provider_name
      .replace(/ (Standard )?with Ads| Kids| (Amazon|Apple TV) Channel/gi, '')
      .replace(/^Paramount Plus$/, 'Paramount+')
      .replace(/^Disney Plus$/, 'Disney+')
      .replace(/^Amazon Prime Video$/, 'Prime Video')
      .trim(),
  );
  return [...new Set(namen)].slice(0, 4);
}

async function details(tmdb, medium, id) {
  const d = await tmdb(`/${medium}/${id}`, {
    append_to_response: 'videos,watch/providers,release_dates,translations',
    include_video_language: 'de,en',
  });
  const videos = d.videos?.results ?? [];
  const trailer = ['de', 'en']
    .map((s) => videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.iso_639_1 === s))
    .find(Boolean);
  const de = d['watch/providers']?.results?.DE ?? {};
  const englisch = d.translations?.translations?.find((t) => t.iso_639_1 === 'en')?.data;
  const titel = d.title ?? d.name;
  // Titel in fremder Schrift (z. B. Koreanisch) durch den englischen ersetzen.
  const lesbar = /^[\u0000-\u024F\u1E00-\u206F]*$/.test(titel) ? titel : englisch?.title || englisch?.name || titel;
  return {
    d,
    titel: lesbar,
    trailer: trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null,
    anbieter: dienste(de.flatrate),
    leihen: dienste([...(de.rent ?? []), ...(de.buy ?? [])]),
    beschreibung: d.overview || englisch?.overview || '',
  };
}

/** Deutscher Termin je Veröffentlichungsart: 3 = Kino, 4 = Digital. */
function deutscherTermin(d, art) {
  const de = d.release_dates?.results?.find((r) => r.iso_3166_1 === 'DE');
  const typen = art === 'kino' ? [3, 2] : [4];
  return de?.release_dates.filter((r) => typen.includes(r.type)).map((r) => r.release_date.slice(0, 10)).sort()[0] ?? null;
}

export async function holeFilme(tmdb, tag) {
  const filme = [];
  for (const [art, typen] of [['kino', '3|2'], ['streaming', '4']]) {
    const basis = { region: 'DE', with_release_type: typen, sort_by: 'popularity.desc' };
    const fenster = [[plusTage(tag, -45), tag], [plusTage(tag, 1), plusTage(tag, 180)]];
    for (const [von, bis] of fenster) {
      const { results } = await tmdb('/discover/movie', { ...basis, 'release_date.gte': von, 'release_date.lte': bis });
      for (const f of results.slice(0, 16)) {
        const { d, titel, trailer, anbieter, leihen, beschreibung } = await details(tmdb, 'movie', f.id);
        const start = deutscherTermin(d, art);
        // Wiederaufführungen alter Filme weglassen.
        if (start && start < plusTage(tag, -60)) continue;
        // "Neu für zu Hause" nur, wenn man den Film auch wirklich irgendwo sehen kann.
        if (art === 'streaming' && start && start <= tag && !anbieter.length && !leihen.length) continue;
        filme.push({
          id: `film-${f.id}-${art}`,
          medium: 'film',
          art,
          titel,
          originaltitel: d.original_title,
          start,
          beschreibung,
          bild: d.poster_path ? BILD + d.poster_path : null,
          anbieter: art === 'streaming' ? anbieter : [],
          leihen: art === 'streaming' ? leihen : [],
          trailer,
          url: `https://www.themoviedb.org/movie/${f.id}?language=de-DE`,
        });
      }
    }
  }
  return filme;
}

// Ohne Nachrichten, Reality, Seifenopern und Talkshows.
const OHNE_GENRES = '10763,10764,10766,10767';

export async function holeSerien(tmdb, tag) {
  const von = plusTage(tag, -45);
  const bis = plusTage(tag, 120);
  const ids = new Set();
  const basis = { watch_region: 'DE', with_watch_monetization_types: 'flatrate', without_genres: OHNE_GENRES, sort_by: 'popularity.desc' };
  for (const [a, b] of [[von, tag], [plusTage(tag, 1), bis]]) {
    // Neue Folgen (für neue Staffeln) und ganz neue Serien.
    for (const feld of ['air_date', 'first_air_date']) {
      const { results } = await tmdb('/discover/tv', { ...basis, [`${feld}.gte`]: a, [`${feld}.lte`]: b });
      results.slice(0, 20).forEach((s) => ids.add(s.id));
    }
  }
  const serien = [];
  for (const id of ids) {
    const { d, titel, trailer, anbieter, beschreibung } = await details(tmdb, 'tv', id);
    // Nur Serien- oder Staffelstarts, keine laufenden Folgen.
    const staffel = (d.seasons ?? [])
      .filter((s) => s.season_number > 0 && s.air_date >= von && s.air_date <= bis)
      .at(-1);
    // Ohne jede Beschreibung ist ein Eintrag für die Übersicht wertlos.
    if (!staffel || !beschreibung) continue;
    serien.push({
      id: `serie-${id}-${staffel.season_number}`,
      medium: 'serie',
      art: 'streaming',
      titel,
      originaltitel: d.original_name,
      staffel: staffel.season_number,
      start: staffel.air_date,
      beschreibung,
      bild: d.poster_path ? BILD + d.poster_path : null,
      anbieter,
      trailer,
      url: `https://www.themoviedb.org/tv/${id}?language=de-DE`,
    });
  }
  return serien;
}
