# Vorspann – Filme & Serien im Überblick

Was ist neu, was kommt, was geht in der Branche ab und worüber reden die Fans.
Der ursprüngliche Auftrag steht in [PROMPT.md](PROMPT.md).

## Stand

| Bereich | Ohne Schlüssel | Mit Schlüssel |
|---|---|---|
| Heute wichtig, Branche, Ausblick | **echte** Meldungen aus 5 RSS-Feeds, vorläufig nach Regeln eingeordnet, Originalsprache | Claude: deutsche Zusammenfassung, Einordnung, Dubletten auch über Sprachen |
| Filme, Serien | Simulation (erfundene Titel, "Beispiel") | TMDB: Termine, Trailer, Anbieter in Deutschland |
| Fan-Talk | Simulation, dazu echte Einstiegslinks und Artikel | Reddit und/oder YouTube |

Ohne Claude-Schlüssel stehen im Ausblick zusätzlich vier erfundene Beispiele, damit alle Kennzeichnungen sichtbar sind.

Die Anbindungen an TMDB, Claude, Reddit und YouTube sind nur mit nachgestellten Antworten getestet, noch nicht mit echten Schlüsseln.

## Starten

```bash
npm ci
npm run update   # holt die Daten nach site/data/data.json
npm start        # http://localhost:8080
npm test
```

Schlüssel: `.env.example` nach `.env` kopieren und ausfüllen.

## Konten, Schlüssel und Kosten

| Name | Wo | Kosten |
|---|---|---|
| `TMDB_API_KEY` | themoviedb.org → Einstellungen → API | kostenlos für nicht kommerzielle Nutzung |
| `ANTHROPIC_API_KEY` | platform.claude.com | nach Verbrauch, siehe unten |
| `YOUTUBE_API_KEY` | Google Cloud Console → YouTube Data API v3 | kostenlos im Tageskontingent |
| `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET` | reddit.com/prefs/apps, Zugang muss ggf. beantragt werden | kostenlos für nicht kommerzielle Nutzung |

**Schätzung Claude** (nicht gemessen, Annahme: rund 150 neue Meldungen am Tag):
mit `claude-opus-5-6` etwa 25 bis 45 US-Dollar im Monat, mit `claude-haiku-5-5` etwa 1 US-Dollar.
Das Modell steht in `config.json` unter `claude.modell`. Jede Meldung wird nur einmal verarbeitet.
Ein Ausgabenlimit lässt sich im Konto unter platform.claude.com setzen.

## Online stellen (GitHub Pages)

1. Den Branch nach `main` übernehmen (Zeitpläne laufen nur vom Standard-Branch).
2. Settings → Pages → Source: **GitHub Actions**.
3. Settings → Secrets and variables → Actions: die Schlüssel als Secrets anlegen.
4. Actions → "Aktualisieren und veröffentlichen" → Run workflow.

Danach aktualisiert sich die Seite stündlich. GitHub startet Zeitpläne teils verspätet und
pausiert sie in öffentlichen Repositories nach 60 Tagen ohne Aktivität (dann wieder einschalten).

## Vor einer öffentlichen Nutzung

- `site/impressum.html` ausfüllen (Platzhalter).
- Nutzungsbedingungen der Feeds prüfen. Die Seite zeigt nur Überschrift, eigene Zusammenfassung und Link;
  viele Verlage erlauben Feeds aber nur für private, nicht kommerzielle Nutzung.

## Anpassen

Reihen, Stichwörter, Feeds und Grenzen stehen in `config.json`.
