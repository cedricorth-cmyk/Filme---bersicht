# Vorspann – Filme & Serien im Überblick

Was ist neu, was kommt, was geht in der Branche ab und worüber reden die Fans.
Der ursprüngliche Auftrag steht in [PROMPT.md](PROMPT.md).

## Stand

| Bereich | Ohne Schlüssel | Mit Schlüssel |
|---|---|---|
| Heute wichtig, Branche, Ausblick | **echte** Meldungen aus 5 RSS-Feeds, vorläufig nach Regeln eingeordnet, Originalsprache | Cloudflare Workers AI (Llama): deutsche Zusammenfassung, Einordnung, Dubletten auch über Sprachen |
| Filme, Serien | Simulation (erfundene Titel, "Beispiel") | TMDB: Termine, Trailer, Anbieter in Deutschland |
| Fan-Talk | Einstiegslinks, Filme und Artikel je Reihe, keine erfundenen Beiträge | Reddit und/oder YouTube |

TMDB und YouTube laufen mit echten Schlüsseln. Cloudflare und Reddit sind nur mit nachgestellten Antworten getestet.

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
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | Cloudflare Dashboard → Workers AI → "Use REST API" | kostenlos im Tageskontingent |
| `YOUTUBE_API_KEY` | Google Cloud Console → YouTube Data API v3 | kostenlos im Tageskontingent |
| `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET` | reddit.com/prefs/apps, Zugang muss ggf. beantragt werden | kostenlos für nicht kommerzielle Nutzung |

**Cloudflare:** 10.000 "Neurons" pro Tag sind gratis, nach Schätzung genug für rund 150 Meldungen
(nicht gemessen). Ist das Kontingent verbraucht, bleiben neue Meldungen bis zum nächsten Tag
(00:00 UTC) im Original. Modell und Grenzen stehen in `config.json` unter `ki`. Jede Meldung wird
nur einmal verarbeitet. Built with Llama.

## Online stellen (GitHub Pages)

1. Den Branch nach `main` übernehmen (Zeitpläne laufen nur vom Standard-Branch).
2. Settings → Pages → Source: **GitHub Actions**.
3. Settings → Secrets and variables → Actions: die Schlüssel als Secrets anlegen.
4. Actions → "Aktualisieren und veröffentlichen" → Run workflow.

Danach aktualisiert sich die Seite stündlich. GitHub startet Zeitpläne teils verspätet und
pausiert sie in öffentlichen Repositories nach 60 Tagen ohne Aktivität (dann wieder einschalten).

## Vor einer öffentlichen Nutzung

- `site/impressum.html` rechtlich prüfen lassen.
- Nutzungsbedingungen der Feeds prüfen. Die Seite zeigt nur Überschrift, eigene Zusammenfassung und Link;
  viele Verlage erlauben Feeds aber nur für private, nicht kommerzielle Nutzung.

## Anpassen

Reihen, Stichwörter, Feeds und Grenzen stehen in `config.json`.
