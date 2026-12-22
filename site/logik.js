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

export function passt(eintrag, { suche = '', reihe = '', art = '' } = {}) {
  if (reihe && !(eintrag.reihen || [eintrag.reihe]).includes(reihe)) return false;
  if (art && eintrag.medium && eintrag.medium !== art) return false;
  if (!suche) return true;
  const text = [eintrag.titel, eintrag.titelDe, eintrag.zusammenfassung, eintrag.beschreibung, eintrag.text]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return text.includes(suche.toLowerCase());
}
