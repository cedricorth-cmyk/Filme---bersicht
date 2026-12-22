// Simulationsdaten für Bereiche ohne API-Schlüssel. Alle Titel sind erfunden
// und in der Oberfläche als "Beispiel" markiert.
import { plusTage } from '../../site/logik.js';

const film = (tag, nr, titel, art, versatz, beschreibung, anbieter = []) => ({
  id: `beispiel-film-${nr}`,
  medium: 'film',
  art,
  titel,
  start: versatz === null ? null : plusTage(tag, versatz),
  beschreibung,
  anbieter,
  bild: null,
  trailer: null,
  url: null,
  beispiel: true,
});

export const beispielFilme = (tag) => [
  film(tag, 1, 'Nordlicht über Altona', 'kino', -4, 'Eine Hafenlotsin findet ein Funksignal aus dem Jahr 1962.'),
  film(tag, 2, 'Die Sandläufer', 'kino', -12, 'Wüstenabenteuer um eine Karawane, die ihren Kompass verliert.'),
  film(tag, 3, 'Kaffee um Mitternacht', 'streaming', -7, 'Komödie über eine Nachtschicht, die nicht enden will.', ['Netflix (Beispiel)']),
  film(tag, 4, 'Das zweite Echo', 'streaming', -20, 'Thriller in einem verlassenen Tonstudio.', ['Prime Video (Beispiel)']),
  film(tag, 5, 'Sternenwerft', 'kino', 2, 'Science-Fiction über eine Werft im Orbit.'),
  film(tag, 6, 'Der letzte Vorführer', 'kino', 23, 'Ein altes Kino kämpft um seine letzte Spielzeit.'),
  film(tag, 7, 'Gezeitenjäger', 'streaming', 40, 'Zwei Geschwister suchen ein gesunkenes Archiv.', ['Disney+ (Beispiel)']),
  film(tag, 8, 'Projekt Lindwurm', 'kino', null, 'Termin noch offen.'),
];

const serie = (tag, nr, titel, staffel, versatz, beschreibung, anbieter) => ({
  id: `beispiel-serie-${nr}`,
  medium: 'serie',
  art: 'streaming',
  titel,
  staffel,
  start: versatz === null ? null : plusTage(tag, versatz),
  beschreibung,
  anbieter,
  bild: null,
  trailer: null,
  url: null,
  beispiel: true,
});

export const beispielSerien = (tag) => [
  serie(tag, 1, 'Deichkommando', 1, -3, 'Küstenkrimi mit einem sehr eigenen Ermittlerteam.', ['ARD Mediathek (Beispiel)']),
  serie(tag, 2, 'Orbit 9', 3, -15, 'Die Crew muss sich zwischen Heimkehr und Auftrag entscheiden.', ['Netflix (Beispiel)']),
  serie(tag, 3, 'Die Archivarin', 2, 9, 'Jede Akte öffnet einen alten Fall.', ['Disney+ (Beispiel)']),
  serie(tag, 4, 'Kiezküche', 1, 31, 'Familiendrama zwischen Herd und Mietvertrag.', ['Prime Video (Beispiel)']),
];
