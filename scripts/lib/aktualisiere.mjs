import { heute } from '../../site/logik.js';
import * as beispiele from './beispiele.mjs';
import { holeReddit, holeYoutube, redditToken } from './fans.mjs';
import { holeText } from './http.mjs';
import { ordneEin } from './ki.mjs';
import { fuehreZusammen, heuteWichtig, istFilmOderSerie, leseFeed, reihenVon } from './news.mjs';
import { holeFilme, holeSerien, tmdbClient } from './tmdb.mjs';

const AUSBLICK_WOERTER =
  /release date|sets? .{0,30}date|renewed|renews|sequel|season \d|first trailer|in talks|eyeing|kinostart|erste[rn]? trailer|fortsetzung|verlängert|verschoben|staffel \d|(startet|kommt) .{0,20}(2027|2028)/i;

/**
 * Holt einen Bereich neu. Ohne Schlüssel: Simulation. Bei Fehler bleibt der
 * letzte echte Stand mit Hinweis sichtbar.
 */
async function bereich({ aktiv, holen, simuliere, alt, jetzt, name }) {
  if (!aktiv) {
    return { simuliert: true, aktualisiert: jetzt.toISOString(), hinweis: null, items: simuliere() };
  }
  try {
    return { simuliert: false, aktualisiert: jetzt.toISOString(), hinweis: null, items: await holen() };
  } catch (e) {
    console.warn(`${name}: ${e.message}`);
    const letzter = alt && !alt.simuliert ? alt : { aktualisiert: null, items: [] };
    return {
      simuliert: false,
      aktualisiert: letzter.aktualisiert,
      hinweis: `${name} gerade nicht erreichbar, gezeigt wird der letzte Stand.`,
      items: letzter.items,
    };
  }
}

export async function aktualisiere({ config, env, alt, jetzt = new Date(), fetchImpl = fetch }) {
  const tag = heute(jetzt);

  // --- News ---
  const quellen = [];
  const neu = [];
  await Promise.all(
    config.feeds.map(async (feed) => {
      const vorher = alt?.quellen?.find((q) => q.name === feed.name);
      try {
        const meldungen = leseFeed(await holeText(feed.url, {}, fetchImpl), feed);
        neu.push(...meldungen.filter((m) => istFilmOderSerie(m, config.news.ausgeschlosseneKategorien)));
        quellen.push({ name: feed.name, ok: true, zuletztOk: jetzt.toISOString() });
      } catch (e) {
        console.warn(`${feed.name}: ${e.message}`);
        quellen.push({ name: feed.name, ok: false, zuletztOk: vorher?.zuletztOk ?? null });
      }
    }),
  );
  quellen.sort((a, b) => a.name.localeCompare(b.name));
  neu.sort((a, b) => a.datum.localeCompare(b.datum) || a.url.localeCompare(b.url));

  const quellenTypen = new Map(config.feeds.map((f) => [f.name, f.typ]));
  const meldungen = fuehreZusammen(alt?.news ?? [], neu, { ...config.news, reihen: config.reihen, quellenTypen, jetzt });
  const konto = env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const token = env.CLOUDFLARE_API_TOKEN?.trim();
  const kiAktiv = Boolean(konto && token);
  let kiHinweis = null;
  if (kiAktiv) {
    const { fehler, status } = await ordneEin(meldungen, config.ki, { konto, token }, fetchImpl);
    if (fehler) {
      console.warn(fehler);
      // Verbrauchtes Tageskontingent ist kein Fehler: morgen geht es weiter.
      if (status !== 429) kiHinweis = 'Die KI-Einordnung ist gerade nicht möglich.';
    }
  }
  const sichtbar = meldungen.filter((m) => !m.verworfen);
  const ausgefallen = quellen.filter((q) => !q.ok).map((q) => q.name);
  const alleAusgefallen = ausgefallen.length === config.feeds.length;

  // --- Filme & Serien ---
  const tmdb = env.TMDB_API_KEY ? tmdbClient(env.TMDB_API_KEY, fetchImpl) : null;
  const filme = await bereich({
    name: 'TMDB (Filme)', aktiv: Boolean(tmdb), alt: alt?.filme, jetzt,
    holen: () => holeFilme(tmdb, tag), simuliere: () => beispiele.beispielFilme(tag),
  });
  const serien = await bereich({
    name: 'TMDB (Serien)', aktiv: Boolean(tmdb), alt: alt?.serien, jetzt,
    holen: () => holeSerien(tmdb, tag), simuliere: () => beispiele.beispielSerien(tag),
  });

  // Reihen auch bei Titeln erkennen ("Avengers" gehört zu Marvel).
  for (const eintrag of [...filme.items, ...serien.items]) {
    eintrag.reihen = reihenVon({ titel: `${eintrag.titel} ${eintrag.originaltitel ?? ''}` }, config.reihen);
  }

  // --- Fan-Talk ---
  const reddit = Boolean(env.REDDIT_CLIENT_ID && env.REDDIT_CLIENT_SECRET);
  const youtube = Boolean(env.YOUTUBE_API_KEY);
  const fantalk = await bereich({
    name: 'Fan-Talk', aktiv: reddit || youtube, alt: alt?.fantalk, jetzt,
    // Ohne Zugang keine erfundenen Beiträge, die Oberfläche zeigt einen Hinweis.
    simuliere: () => [],
    holen: async () => {
      const token = reddit ? await redditToken(env.REDDIT_CLIENT_ID, env.REDDIT_CLIENT_SECRET, fetchImpl) : null;
      const teile = [];
      for (const reihe of config.reihen) {
        if (reddit) teile.push(...(await holeReddit(token, reihe, fetchImpl)));
        if (youtube) teile.push(...(await holeYoutube(env.YOUTUBE_API_KEY, reihe, jetzt.getTime(), fetchImpl)));
      }
      return teile;
    },
  });

  // --- Ausblick ---
  const ausblick = sichtbar
    .filter((m) => (m.vorlaeufig ? AUSBLICK_WOERTER.test(m.titel) : m.ausblick))
    .slice(0, 18)
    .map((m) => ({
      id: `ausblick-${m.id}`,
      status: m.status,
      vorlaeufig: m.vorlaeufig,
      titel: m.titelDe ?? m.titel,
      text: m.ausblick ?? '',
      grundlage: m.grundlage,
      quelle: m.links[0].quelle,
      datum: m.datum,
      links: m.links,
      reihen: m.reihen,
      medium: m.medium,
    }));

  return {
    erstellt: jetzt.toISOString(),
    ki: kiAktiv,
    quellen,
    reihen: config.reihen.map(({ id, name, einstiege }) => ({ id, name, einstiege })),
    heute: heuteWichtig(sichtbar, jetzt),
    stand: {
      news: {
        aktualisiert: alleAusgefallen ? alt?.stand?.news?.aktualisiert ?? null : jetzt.toISOString(),
        hinweis:
          [ausgefallen.length ? `Nicht erreichbar: ${ausgefallen.join(', ')}. Ältere Meldungen bleiben sichtbar.` : null, kiHinweis]
            .filter(Boolean)
            .join(' ') || null,
      },
    },
    // Anrisstexte werden nicht veröffentlicht.
    news: meldungen.map(({ anriss, ...m }) => m),
    filme,
    serien,
    fantalk,
    ausblick: { aktualisiert: jetzt.toISOString(), items: ausblick },
  };
}
