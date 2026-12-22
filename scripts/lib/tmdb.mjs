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

async function details(tmdb, medium, id) {
  const d = await tmdb(`/${medium}/${id}`, {
    append_to_response: 'videos,watch/providers,release_dates',
    include_video_language: 'de,en',
  });
  const videos = d.videos?.results ?? [];
  const trailer = ['de', 'en']
    .map((s) => videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.iso_639_1 === s))
    .find(Boolean);
  return {
    d,
    trailer: trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null,
    anbieter: (d['watch/providers']?.results?.DE?.flatrate ?? []).map((p) => p.provider_name),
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
      for (const f of results.slice(0, 12)) {
        const { d, trailer, anbieter } = await details(tmdb, 'movie', f.id);
        filme.push({
          id: `film-${f.id}-${art}`,
          medium: 'film',
          art,
          titel: d.title,
          start: deutscherTermin(d, art),
          beschreibung: d.overview || '',
          bild: d.poster_path ? BILD + d.poster_path : null,
          anbieter: art === 'streaming' ? anbieter : [],
          trailer,
          url: `https://www.themoviedb.org/movie/${f.id}?language=de-DE`,
        });
      }
    }
  }
  return filme;
}

export async function holeSerien(tmdb, tag) {
  const von = plusTage(tag, -45);
  const bis = plusTage(tag, 120);
  const ids = new Set();
  for (const [a, b] of [[von, tag], [plusTage(tag, 1), bis]]) {
    const { results } = await tmdb('/discover/tv', {
      'air_date.gte': a,
      'air_date.lte': b,
      watch_region: 'DE',
      with_watch_monetization_types: 'flatrate',
      sort_by: 'popularity.desc',
    });
    results.slice(0, 20).forEach((s) => ids.add(s.id));
  }
  const serien = [];
  for (const id of ids) {
    const { d, trailer, anbieter } = await details(tmdb, 'tv', id);
    // Nur Serien- oder Staffelstarts, keine laufenden Folgen.
    const staffel = (d.seasons ?? [])
      .filter((s) => s.season_number > 0 && s.air_date >= von && s.air_date <= bis)
      .at(-1);
    if (!staffel) continue;
    serien.push({
      id: `serie-${id}-${staffel.season_number}`,
      medium: 'serie',
      art: 'streaming',
      titel: d.name,
      staffel: staffel.season_number,
      start: staffel.air_date,
      beschreibung: d.overview || '',
      bild: d.poster_path ? BILD + d.poster_path : null,
      anbieter,
      trailer,
      url: `https://www.themoviedb.org/tv/${id}?language=de-DE`,
    });
  }
  return serien;
}
