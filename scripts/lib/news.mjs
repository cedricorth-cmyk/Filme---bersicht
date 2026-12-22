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

export function istFilmOderSerie(meldung, ausgeschlossen) {
  if (meldung.sprache === 'de') return true;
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

const SPOILER = /spoiler|ending explained|post-credits|credits scene|ende erklärt|abspann|who dies|wer stirbt|death scene/i;
const GERUECHT = /rumou?r|reportedly|allegedly|in talks|eyeing|circling|gerücht|angeblich|offenbar|soll(en)? /i;
const BRANCHE = /box office|kinokasse|milliarde|million(en)? dollar|merger|acqui|übernahme|layoffs|ceo|studio|streaming|ratings|quote|oscar|golden globe|emmy|release date|verschoben|casting|joins|besetzung/i;
const SERIE = /\/tv\/|\bseries\b|\bseason\b|\bserie\b|staffel|\/serien\//i;

/** Vorläufige Einordnung nach Regeln, solange kein Claude-Schlüssel hinterlegt ist. */
export function regelEinordnung(meldung) {
  const text = `${meldung.titel} ${meldung.url}`;
  const geruecht = GERUECHT.test(meldung.titel);
  const status = geruecht ? 'geruecht' : meldung.quellenTyp === 'fachpresse' ? 'berichtet' : 'offen';
  return {
    status,
    vorlaeufig: true,
    grundlage: geruecht
      ? `Formulierung der Überschrift von ${meldung.quelle} deutet auf Unbestätigtes hin.`
      : `Meldung von ${meldung.quelle}.`,
    kategorie: BRANCHE.test(text) ? 'branche' : SERIE.test(text) ? 'serie' : 'film',
    medium: SERIE.test(text) ? 'serie' : 'film',
    spoiler: SPOILER.test(meldung.titel),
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

export function aehnlich(a, b) {
  const x = woerter(a);
  const y = woerter(b);
  if (x.size < 3 || y.size < 3) return false;
  const schnitt = [...x].filter((w) => y.has(w)).length;
  return schnitt / (x.size + y.size - schnitt) >= 0.5;
}

export function verschmelze(ziel, weitere) {
  for (const link of weitere.links) {
    if (!ziel.links.some((l) => l.url === link.url)) ziel.links.push(link);
  }
}

/** Führt neue Meldungen mit dem letzten Stand zusammen, ohne Dubletten. */
export function fuehreZusammen(alt, neu, { jetzt = new Date(), maxAlterTage, maxEintraege, reihen }) {
  const ergebnis = structuredClone(alt);
  const bekannt = new Map(ergebnis.flatMap((m) => m.links.map((l) => [l.url, m])));
  for (const meldung of neu) {
    const vorhanden = bekannt.get(meldung.url);
    if (vorhanden) {
      // Anriss für noch nicht per KI eingeordnete Meldungen erneut mitgeben.
      if (vorhanden.vorlaeufig && !vorhanden.anriss) vorhanden.anriss = meldung.anriss;
      continue;
    }
    const link = { quelle: meldung.quelle, url: meldung.url, titel: meldung.titel, datum: meldung.datum };
    const gleich = ergebnis.find(
      (m) => Math.abs(new Date(m.datum) - new Date(meldung.datum)) < 48 * 3600_000 &&
        m.links.some((l) => aehnlich(l.titel, meldung.titel)),
    );
    if (gleich) {
      verschmelze(gleich, { links: [link] });
      bekannt.set(meldung.url, gleich);
      continue;
    }
    const eintrag = {
      id: meldung.id,
      titel: meldung.titel,
      sprache: meldung.sprache,
      datum: meldung.datum,
      quellenTyp: meldung.quellenTyp,
      reihen: reihenVon(meldung, reihen),
      links: [link],
      anriss: meldung.anriss,
      ...regelEinordnung(meldung),
    };
    ergebnis.push(eintrag);
    bekannt.set(meldung.url, eintrag);
  }
  const grenze = jetzt.getTime() - maxAlterTage * 86_400_000;
  return ergebnis
    .filter((m) => new Date(m.datum).getTime() >= grenze)
    .sort((a, b) => b.datum.localeCompare(a.datum))
    .slice(0, maxEintraege);
}

/** Die 8 wichtigsten Meldungen: mehrere Quellen, große Reihen, Aktualität. */
export function heuteWichtig(meldungen, jetzt = new Date(), anzahl = 8) {
  const punkte = (m) => {
    const stunden = (jetzt - new Date(m.datum)) / 3600_000;
    return (
      (m.wichtigkeit ?? (m.kategorie === 'branche' ? 3 : 2)) * 2 +
      (m.links.length - 1) * 4 +
      (m.reihen.length ? 3 : 0) +
      Math.max(0, 36 - stunden) / 6
    );
  };
  const proQuelle = new Map();
  return [...meldungen]
    .sort((a, b) => punkte(b) - punkte(a))
    .filter((m) => {
      const quelle = m.links[0].quelle;
      const n = proQuelle.get(quelle) ?? 0;
      proQuelle.set(quelle, n + 1);
      return n < 3;
    })
    .slice(0, anzahl)
    .map((m) => m.id);
}
