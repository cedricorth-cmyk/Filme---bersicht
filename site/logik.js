// Gemeinsame Regeln für Browser und Aktualisierungsskript.

export const STATUS = {
  bestaetigt: 'Bestätigt',
  berichtet: 'Berichtet',
  geruecht: 'Gerücht',
  fantheorie: 'Fan-Theorie',
  offen: 'Nicht eingeordnet',
};

/** Kalendertag in Deutschland als JJJJ-MM-TT. */
export function heute(jetzt = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(jetzt);
}

export function plusTage(tag, n) {
  const d = new Date(`${tag}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const kurz = (tag) => `${tag.slice(8, 10)}.${tag.slice(5, 7)}.${tag.slice(0, 4)}`;

/** "Heute", "Morgen", "in 5 Tagen", sonst das Datum. */
export function wann(start, tag = heute()) {
  if (!start) return 'Termin offen';
  const tage = Math.round((Date.parse(`${start}T12:00:00Z`) - Date.parse(`${tag}T12:00:00Z`)) / 86_400_000);
  if (tage === 0) return 'Heute';
  if (tage === 1) return 'Morgen';
  if (tage > 1 && tage <= 14) return `in ${tage} Tagen`;
  return tage < 0 ? `seit ${kurz(start)}` : kurz(start);
}

/** Wie lange eine Meldung her ist. */
export function vor(iso, jetzt = new Date()) {
  const minuten = Math.max(0, Math.round((jetzt - new Date(iso)) / 60_000));
  if (minuten < 60) return `vor ${Math.max(1, minuten)} Min.`;
  if (minuten < 24 * 60) return `vor ${Math.round(minuten / 60)} Std.`;
  const tage = Math.round(minuten / 1440);
  return tage === 1 ? 'vor 1 Tag' : `vor ${tage} Tagen`;
}

/** Teilt Starts in "neu" und "demnächst". Vergangene Termine wandern so von selbst. */
export function teileStarts(eintraege, tag = heute(), neuTage = 60) {
  const grenze = plusTage(tag, -neuTage);
  const neu = eintraege
    .filter((e) => e.start && e.start <= tag && e.start >= grenze)
    .sort((a, b) => b.start.localeCompare(a.start));
  const demnaechst = eintraege
    .filter((e) => !e.start || e.start > tag)
    .sort((a, b) => (a.start || '9999').localeCompare(b.start || '9999'));
  return { neu, demnaechst };
}

export function sichereUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

export function passt(eintrag, { suche = '', reihe = '' } = {}) {
  if (reihe && !(eintrag.reihen || [eintrag.reihe]).includes(reihe)) return false;
  if (!suche) return true;
  const text = [eintrag.titel, eintrag.titelDe, eintrag.originaltitel, eintrag.zusammenfassung, eintrag.beschreibung, eintrag.text]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return text.includes(suche.toLowerCase());
}
