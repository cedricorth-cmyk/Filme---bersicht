import { createHash } from 'node:crypto';
import { XMLParser } from 'fast-xml-parser';
import { sichereUrl } from '../../site/logik.js';

const parser = new XMLParser({ ignoreAttributes: true, processEntities: true, htmlEntities: true });
const liste = (x) => (x === undefined ? [] : Array.isArray(x) ? x : [x]);

export const kurzId = (text) => createHash('sha256').update(text).digest('hex').slice(0, 12);

export function reinerText(html = '') {
  const zeichen = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
  return String(html)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, n) => String.fromCodePoint(parseInt(n, hex ? 16 : 10)))
    .replace(/&(\w+);/g, (alles, n) => zeichen[n] ?? alles)
    .replace(/\s+/g, ' ')
    .trim();
}

export function leseFeed(xml, feed) {
  const kanal = parser.parse(xml)?.rss?.channel;
  if (!kanal) throw new Error('Kein RSS-Feed');
  return liste(kanal.item)
    .map((item) => {
      const url = sichereUrl(String(item.link ?? '').trim());
      const titel = reinerText(item.title);
      const zeit = new Date(item.pubDate);
      if (!url || !titel || Number.isNaN(zeit.getTime())) return null;
      return {
        id: kurzId(url),
        titel,
        url,
        datum: zeit.toISOString(),
        kategorien: liste(item.category).map((k) => reinerText(k)),
        // Der Anrisstext dient nur der Einordnung und wird nie gespeichert.
        anriss: reinerText(item.description).slice(0, 500),
        quelle: feed.name,
        quellenTyp: feed.typ,
        sprache: feed.sprache,
      };
    })
    .filter(Boolean);
}

// Werbung, Rückblick-Füller, Podcasts sowie Politik und Theater.
const RAUSCHEN =
  /schnäppchen|geschenk|zum (best|tiefst)?preis|subwoofer|soundbar|beamer|heimkino|\blego\b|gewinnspiel|podcast|sendetermine|^"?.{0,90}\bvor \d+ jahren\b|white house|congress|senate|\bbroadway\b|west end/i;

export const istRauschen = (titel) => RAUSCHEN.test(titel);

export function istFilmOderSerie(meldung, ausgeschlossen) {
  if (istRauschen(meldung.titel)) return false;
  if (meldung.sprache === 'de') return !meldung.kategorien.includes('Reportagen');
  const pfad = new URL(meldung.url).pathname;
  if (/\/(music|sports|politics|lifestyle|lists\/best-concerts)/.test(pfad)) return false;
  return !meldung.kategorien.some((k) => ausgeschlossen.includes(k));
}

export function reihenVon(meldung, reihen) {
  const text = `${meldung.titel} ${(meldung.kategorien || []).join(' ')}`.toLowerCase();
  return reihen
    .filter((r) => r.stichwoerter.some((s) => new RegExp(`(^|[^\\p{L}])${s}($|[^\\p{L}])`, 'u').test(text)))
    .map((r) => r.id);
}

const SPOILER = /spoiler|ending explained|post-credits|post-credit|credits scene|ende erklärt|finale erklärt|abspann|wirklich überlebt|who dies|wer stirbt|death scene/i;
const GERUECHT = /rumou?r|reportedly|allegedly|in talks|eyeing|circling|gerücht|angeblich|offenbar|soll(en)? /i;
const BRANCHE = /box office|kinokasse|milliarde|billion|\$\d+(\.\d+)?[mb]\b|merger|acqui|übernahme|layoffs|buyout|\bceo\b|rights|oscar|golden globe|emmy|critics|award|release date|verschoben|strike|ratings|zuschauer|views\b|casting|\bjoins\b|besetzung|lionsgate|paramount|skydance|warner bros/i;
const SERIE = /\/tv\/|\bseries\b|\bseason\b|serie|staffel|folgen|showrunner|sitcom/i;
const FILM = /\/film\/|\/movies\/|\bfilm|kino|movie|box office/i;

/** Vorläufige Einordnung nach Regeln, solange keine KI verbunden ist. */
export function regelEinordnung(meldung) {
  const { titel, url = '' } = meldung;
  const geruecht = GERUECHT.test(titel);
  const medium = SERIE.test(titel)
    ? 'serie'
    : FILM.test(titel) || FILM.test(url)
      ? 'film'
      : SERIE.test(url) || /\/serien\//.test(url)
        ? 'serie'
        : 'film';
  return {
    status: geruecht ? 'geruecht' : meldung.quellenTyp === 'fachpresse' ? 'berichtet' : 'offen',
    vorlaeufig: true,
    grundlage: geruecht ? `Die Überschrift von ${meldung.quelle} klingt nach Unbestätigtem.` : `Meldung von ${meldung.quelle}.`,
    kategorie: BRANCHE.test(titel) ? 'branche' : medium,
    medium,
    spoiler: SPOILER.test(titel),
  };
}

const FUELLWOERTER = new Set(
  'der die das und ein eine einen im in am an auf mit für von zu the a an and of to in on for with at from as is new neue neuer'.split(' '),
);

export function woerter(titel) {
  return new Set(
    titel
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length > 2 && !FUELLWOERTER.has(w)),
  );
}

// Kommen in vielen verschiedenen Geschichten vor und beweisen allein nichts.
const HAEUFIG = new Set('box office avengers doomsday dune marvel netflix disney amazon prime video sci trailer film movie series season staffel serie record weekend christmas kino bei auf kommt heute abend free jahren endlich erstmals neue neuen'.split(' '));

// Sammel- und Tipp-Artikel klingen gleich, handeln aber von Verschiedenem.
const SAMMEL = /watchlist|serienstarts|ranking|^neu (bei|auf|im)|diese \d+|^the best|\d+ (best|performances)/i;

export function aehnlich(a, b) {
  if (a !== b && (SAMMEL.test(a) || SAMMEL.test(b))) return false;
  const x = woerter(a);
  const y = woerter(b);
  const gemeinsam = [...x].filter((w) => y.has(w));
  const schnitt = gemeinsam.length;
  const eigene = gemeinsam.filter((w) => !HAEUFIG.has(w)).length;
  if (schnitt >= 4 && eigene >= 2 && schnitt / Math.min(x.size, y.size) >= 0.4) return true;
  return x.size >= 3 && y.size >= 3 && schnitt / (x.size + y.size - schnitt) >= 0.5;
}

/** Nennen beide mindestens zwei gleiche, aussagekräftige Wörter und liegen nah beieinander? */
export function gleicheNamen(a, b) {
  if (!nahBeieinander(a, b)) return false;
  return a.links.some((l) => b.links.some((k) => {
    const y = woerter(k.titel);
    return [...woerter(l.titel)].filter((w) => y.has(w) && !HAEUFIG.has(w)).length >= 2;
  }));
}

export function verschmelze(ziel, weitere) {
  for (const link of weitere.links) {
    if (!ziel.links.some((l) => l.url === link.url)) ziel.links.push(link);
  }
}

const nahBeieinander = (a, b) => Math.abs(new Date(a.datum) - new Date(b.datum)) < 48 * 3600_000;
const gleicheGeschichte = (a, b) =>
  nahBeieinander(a, b) && a.links.some((l) => b.links.some((k) => aehnlich(l.titel, k.titel)));

/**
 * Wendet die aktuellen Regeln auch auf den gespeicherten Stand an: Füller raus,
 * vorläufige Einordnung neu, Dubletten zusammen.
 */
function bereinige(liste, reihen, quellenTypen) {
  const behalten = [];
  for (const m of liste) {
    if (m.vorlaeufig) {
      if (istRauschen(m.titel)) continue;
      m.quellenTyp = quellenTypen.get(m.links[0].quelle) ?? m.quellenTyp;
      m.reihen = reihenVon(m, reihen);
      Object.assign(m, regelEinordnung({ ...m, url: m.links[0].url, quelle: m.links[0].quelle }));
      // Früher falsch Zusammengelegtes lösen; der nächste Abruf legt es einzeln wieder an.
      m.links = m.links.filter((l, i) => i === 0 || m.links.slice(0, i).some((k) => aehnlich(k.titel, l.titel)));
    }
    const gleich = !m.verworfen && behalten.find((b) => !b.verworfen && gleicheGeschichte(b, m));
    if (gleich) {
      verschmelze(gleich, m);
      gleich.reihen = [...new Set([...gleich.reihen, ...m.reihen])];
    } else {
      behalten.push(m);
    }
  }
  return behalten;
}

/** Führt neue Meldungen mit dem letzten Stand zusammen, ohne Dubletten. */
export function fuehreZusammen(alt, neu, { jetzt = new Date(), maxAlterTage, maxEintraege, reihen, quellenTypen = new Map() }) {
  const ergebnis = structuredClone(alt);
  const bekannt = new Map(ergebnis.flatMap((m) => m.links.map((l) => [l.url, m])));
  for (const meldung of neu) {
    const vorhanden = bekannt.get(meldung.url);
    if (vorhanden) {
      // Anriss für noch nicht per KI eingeordnete Meldungen erneut mitgeben.
      if (vorhanden.vorlaeufig && !vorhanden.anriss) vorhanden.anriss = meldung.anriss;
      continue;
    }
    const eintrag = {
      id: meldung.id,
      titel: meldung.titel,
      sprache: meldung.sprache,
      datum: meldung.datum,
      quellenTyp: meldung.quellenTyp,
      reihen: reihenVon(meldung, reihen),
      links: [{ quelle: meldung.quelle, url: meldung.url, titel: meldung.titel, datum: meldung.datum }],
      anriss: meldung.anriss,
      ...regelEinordnung(meldung),
    };
    ergebnis.push(eintrag);
    bekannt.set(meldung.url, eintrag);
  }
  const grenze = jetzt.getTime() - maxAlterTage * 86_400_000;
  const aktuell = ergebnis
    .filter((m) => new Date(m.datum).getTime() >= grenze)
    // Deutsche Überschrift zuerst, damit sie beim Zusammenlegen gewinnt.
    .sort((a, b) => (a.sprache === 'de' ? 0 : 1) - (b.sprache === 'de' ? 0 : 1) || a.datum.localeCompare(b.datum));
  return bereinige(aktuell, reihen, quellenTypen)
    .sort((a, b) => b.datum.localeCompare(a.datum))
    .slice(0, maxEintraege);
}

const GEWICHTIG = /box office|milliarde|billion|rekord|record|erste[rn]? trailer|first trailer|release date|kinostart|verschoben|renew|verlängert|fortsetzung|sequel|acqui|übernahme|merger|oscar|golden globe|\bdies\b|verstorben|ist tot/i;
const BEILAEUFIG = /review|kritik:|^neu (bei|auf)|^i[’']|^i\b|exclusive|ranking|^the best|\d+ (best|performances)|geheimtipp|filmtipp|kostenlos|watchlist/i;

/** Die 8 wichtigsten Meldungen: mehrere Quellen, Gewicht der Nachricht, Aktualität. */
export function heuteWichtig(meldungen, jetzt = new Date(), anzahl = 8) {
  const punkte = (m) => {
    const stunden = (jetzt - new Date(m.datum)) / 3600_000;
    const titel = m.titelDe ?? m.titel;
    return (
      (m.wichtigkeit ?? (GEWICHTIG.test(titel) ? 4 : BEILAEUFIG.test(titel) ? 0 : 2)) * 2 +
      (m.links.length - 1) * 5 +
      (m.reihen.length ? 2 : 0) +
      Math.max(0, 36 - stunden) / 6
    );
  };
  const proQuelle = new Map();
  const proReihe = new Map();
  const zaehle = (karte, k) => karte.set(k, (karte.get(k) ?? 0) + 1).get(k);
  return [...meldungen]
    .sort((a, b) => punkte(b) - punkte(a))
    .filter((m) => {
      if ((proQuelle.get(m.links[0].quelle) ?? 0) >= 3) return false;
      if (m.reihen.some((r) => (proReihe.get(r) ?? 0) >= 3)) return false;
      zaehle(proQuelle, m.links[0].quelle);
      m.reihen.forEach((r) => zaehle(proReihe, r));
      return true;
    })
    .slice(0, anzahl)
    .map((m) => m.id);
}
