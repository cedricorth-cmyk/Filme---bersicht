Baue mir eine Webanwendung, die mich auf einen Blick darüber informiert, was bei Filmen und Serien gerade los ist. Sprache: Deutsch. Markt: Deutschland (Kinostarts und Streaming-Verfügbarkeit). Sie muss auf dem Handy genauso gut funktionieren wie am Rechner.

## Ziel
In zwei Minuten weiß ich: Was ist neu, was kommt bald, was ist wichtig, was passiert in der Branche und worüber reden die Fans. Von jedem Thema komme ich mit einem Klick zur Originalquelle.

## Bereiche
1. **Heute wichtig**: die 5 bis 8 relevantesten Meldungen, je mit 2 bis 3 Sätzen Zusammenfassung und Link.
2. **Filme**: neu im Kino, neu im Streaming, demnächst (mit Startdatum, Trailer, Anbieter).
3. **Serien**: neue Serien und Staffeln, kommende Starts.
4. **Branche**: Box-Office, Studios, Streaming-Anbieter, Übernahmen, Verschiebungen, Besetzungen, Preisverleihungen.
5. **Fan-Talk**: worüber zu großen Reihen gerade diskutiert wird, zum Start Dune (inkl. Part Three) und Marvel (inkl. Avengers: Doomsday und Secret Wars). Mit Links zu den Diskussionen, Videos und Artikeln.
6. **Ausblick**: was als Nächstes wahrscheinlich passiert.

## Spekulationen: bodenständig, nicht vage
Jede Meldung bekommt genau eine sichtbare Kennzeichnung:
- **Bestätigt**: offiziell von Studio, Sender oder Beteiligten.
- **Berichtet**: von etablierter Fachpresse, noch nicht offiziell.
- **Gerücht**: einzelne oder unsichere Quelle.
- **Fan-Theorie**: Diskussion aus der Community.

Regeln:
- Jede Spekulation nennt Quelle, Datum und in einem Satz, worauf sie sich stützt.
- Gerüchte ohne nachvollziehbare Grundlage fliegen raus.
- Keine tiefen Lore- oder Multiversum-Analysen. Fan-Talk soll kurz, verständlich und unterhaltsam sein, auch für Leute, die nicht jeden Teil kennen.
- Spoiler sind standardmäßig verdeckt und erst per Klick sichtbar.

## Immer aktuell
- Alle Inhalte werden automatisch aktualisiert, ohne dass ich etwas pflegen muss: News mindestens stündlich, Starttermine und Streaming-Angebote mindestens täglich.
- Jeder Bereich zeigt "Zuletzt aktualisiert: …".
- Fällt eine Quelle aus, bleibt der letzte Stand sichtbar, mit Hinweis.
- Vergangene Starttermine rutschen von selbst von "Demnächst" zu "Neu".
- Dieselbe Geschichte aus mehreren Quellen erscheint nur einmal, mit allen Links.

## Datenquellen
- Filme, Serien, Termine, Trailer, Streaming-Anbieter: TMDB-API (Anbieterdaten von JustWatch), mit den vorgeschriebenen Quellenangaben.
- News und Branche: RSS-Feeds, z. B. von Variety, Deadline, The Hollywood Reporter und deutschen Filmportalen. Prüfe vorher, welche Feeds wirklich erreichbar sind und was ihre Nutzungsbedingungen erlauben.
- Fan-Talk: offizielle Schnittstellen, z. B. Reddit und YouTube. Kein Scraping gegen Nutzungsbedingungen. Ist eine Schnittstelle nicht verfügbar, sag es mir und schlage eine Alternative vor.
- Von Artikeln nur Überschrift, eigene Kurzzusammenfassung und Link übernehmen, keine Volltexte oder Pressefotos.
- Erfinde niemals Inhalte, Termine oder Zitate. Wenn etwas unbekannt ist, steht da "noch offen".

## Zusammenfassungen und Kennzeichnung
Nutze die Claude API, um Meldungen auf Deutsch zusammenzufassen, Dubletten zu erkennen und die Kennzeichnung vorzuschlagen. "Bestätigt" nur, wenn eine offizielle Quelle vorliegt. Halte die Kosten niedrig (jede Meldung nur einmal verarbeiten) und nenne mir vorab eine Schätzung pro Monat. Ohne API-Schlüssel läuft die App trotzdem, dann mit Originalüberschriften und dem Hinweis "nicht eingeordnet".

## Technik
- Möglichst einfach und günstig zu betreiben. Vorschlag: statische Website, deren Daten ein zeitgesteuerter Job (z. B. GitHub Actions) aktualisiert.
- API-Schlüssel nur als Secrets, nie im Code oder im Browser.
- Themen und Quellen stehen in einer Konfigurationsdatei, damit ich leicht neue Reihen ergänzen kann.

## Design
Modern, dunkel, kinoartig, aber übersichtlich: Karten, klare Kennzeichnungen, Filter nach Film, Serie und Reihe, Suche.

## Vorgehen
1. Zeig mir zuerst kurz deinen Plan, welche Konten und Schlüssel ich anlegen muss und was das kostet.
2. Baue dann eine erste Version mit "Heute wichtig", Filmen und Serien.
3. Danach Branche, Fan-Talk und Ausblick.
4. Teste mit echten Daten und zeig mir Screenshots. Beispieldaten müssen als solche markiert sein.
