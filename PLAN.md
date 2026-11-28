# PulseBeam: Umsetzungsplan

Stand: 27.11.2026 · Status: Plan angenommen, Etappe 1 in Arbeit · Ordner `pulsebeam` · Name „PulseBeam“ (Inhaber, 27.11.2026)

Ein anonymer Team-Check ohne Konto. Ein Team bekommt einen festen Link und nutzt ihn in zwei Takten: ein kurzer
**Puls** in jedem Sprint, beantwortet wann es jedem passt, und ein geführter **Check** im Quartal, live, Karte für
Karte, blind abgestimmt und gemeinsam aufgedeckt. Gezeigt wird vor allem, **wo das Team uneinig ist**. Einzelne
Stimmen speichert der Server nie dauerhaft, nur die Summen, und erst ab drei Antworten. Mehrere Fragenkataloge:
zum Start ein allgemeiner Team-Check und ein DevEx-Check für Entwicklerteams. Schwester von RetroBeam und IdeaBeam.

**Grundlagen dieses Plans**

- Auftrag des Inhabers vom 27.11.2026: Richtung „Team-Gesundheitscheck“, Name PulseBeam, Variante C (mehrere
  Kataloge, Team-Check und DevEx von Anfang an).
- Die Tiefenanalyse „Teamcheck / PulseBeam“ aus der Beam-Radar-Analyse vom 20.09.2026 und das Urteil ihrer Prüfer
  (`~/Projects/beam-radar-rohdaten`). Der Prüfer zur Nachfrage hat die Idee damals widerlegt (7.1, R1). Dieser Plan
  antwortet darauf mit den drei Hebeln aus 1.3.
- IdeaBeam gelesen: `PLAN.md`, `AGENTS.md`, `docs/sebaro-luecken.md` (Stand 27.11.2026). IdeaBeam wurde nicht
  verändert.
- sebaro: Blueprint `5d75969` (Sichten, Kernregeln), Foundry-Release v3.1.3 vom 27.11.2026.
- Eine Recherche vom 27.11.2026 zu Konkurrenz, Namen und Domain (Abschnitt 1). Ihre Ergebnisse habe ich nicht ein
  zweites Mal gegengeprüft.
- **Gemessen ist nichts.** Alle Zahlen sind Rechnungen oder Zielwerte.

## Kurzfassung

| Thema | Entscheidung oder Vorschlag |
|---|---|
| Winkel | Anonymität, die der Server garantiert, ohne Konto, in der EU. Zwei Takte an einem Link. Die Uneinigkeit steht vorn, nicht der Durchschnitt |
| v0.1 | Team anlegen → Puls starten und beantworten → Ergebnis ab 3 Antworten → Check live Karte für Karte → Verlauf → Markdown |
| Kataloge | Team-Check (10 Karten) und DevEx-Check (8 Karten), eigene Formulierungen, Deutsch und Englisch |
| Skala | Drei Stufen für alles: gut, geht so, schlecht. Immer mit Zeichen und Wort, nie nur Farbe |
| Anonymität | Stimmen im Live-Check nur im Anhang des Sockets, nie in der Datenbank. Puls-Stimmen bis zum Schluss der Runde, dann gelöscht. Unter 3 Antworten wird nichts gezeigt und nichts gespeichert |
| KI | Keine in v0.1 |
| Erinnerung | Kalenderdatei (.ics) mit Serientermin und Link. Keine E-Mail-Adressen |
| Daten | Ein Team-Raum je Team, Durable Object in der EU. Löschung 180 Tage nach der letzten Runde, sofort durch die Moderation |
| Kosten | 0 $. Ein Check schreibt rund 40 Zeilen, das Free-Tier trägt über 1.000 Checks am Tag (3.5) |
| Wiederverwendung | Kopieren aus IdeaBeam mit Herkunftsnachweis, wie IdeaBeam aus RetroBeam. Ein geteiltes Paket ist deine Entscheidung (7.2, Nr. 3) |
| Lizenz | AGPL-3.0-or-later mit CLA, wie RetroBeam und IdeaBeam |
| Aufwand v0.1 | 17 Arbeitstage geschätzt, 29 geplant (×1,7) |

---

## 1 Konkurrenz und unser Winkel

### 1.1 Konkurrenz

Stand wie am 27.11.2026 auf den Anbieterseiten gezeigt (meist USD). Ein Recherche-Durchgang, nicht gegengeprüft.

| Produkt | Gratis | Konto | Trend | Puls und Live-Check | EU, Deutsch | DevEx |
|---|---|---|---|---|---|---|
| **Echometer** (Münster) | 1 Team, 1 Retro im Monat; ob Health Checks gratis sind, steht nicht da. Pro ab 29 €/Team/Monat, geplante Umfragen erst Business 49 € | Umfrage per Link ohne Konto | Heatmap, Radar | beides, bezahlt | Telekom in Deutschland, Deutsch | nein |
| **Neatro** | „$0 forever“, Radars unbegrenzt, bis 10 Mitglieder, **30 Tage Verlauf** | Mitglieder ja, Gäste nein | nur 30 Tage | Radar | Azure, EU ungenannt; EN, FR | nein |
| **TeamRetro** | nein, ab 250 $/Team/Jahr | Teilnehmer ohne | ja | ja | nein | nein |
| **Parabol** | Team Health nicht im Starter; Team 8 $ je aktivem Nutzer | ja | ja | nur Stimmungsabfrage | nein | nein |
| **Retrium** | 30 Tage Test, dann rund 39 $/Team/Monat | ja | ja | Radar | nein | nein |
| **TeamMood** | nein, rund 2 $/Nutzer/Monat | per E-Mail | ja | nur Stimmung | nicht geprüft | nein |
| **Mentimeter** | neue Konten seit 4.11.2026 ohne Teilnehmergrenze, aber mit eingeschränkter Ergebnisansicht | Moderation ja, Teilnehmer nein | nein | nur Abstimmung | nicht geprüft | nein |
| **DX** (seit Nov. 2025 Atlassian) | nur Enterprise; eine Umfragevorlage als PDF | ja | ja | Umfragen | nein | ja |
| **Swarmia** | unter 10 Entwicklern; Umfragen rund 9 $/Entwickler/Monat | ja, mit Git-Anbindung | ja | Umfragen | nicht geprüft | ja |
| **scrumly.tools** | gratis, ohne Anmeldung | nein | nein | Health Check mit 3 Bereichen | Englisch | nein |

Dazu: Atlassians Health Monitor bleibt eine Workshop-Vorlage. Auf GitHub gibt es fünf kleine Health-Check-Projekte
zum Selbsthosten (2 bis 37 Sterne, eines mit Live-Sitzung, eines einer Genfer Behörde), keines mit Puls und Live-Check
zusammen. Officevibe, GoRetro, LinearB und Jellyfish: Gratisumfang widersprüchlich oder unklar, nicht verifiziert.

**Die Lücke:** Kein Produkt verbindet gratis und ohne Konto, auch für die Moderation, einen Verlauf über Sprints,
Puls und Live-Check, vom Server erzwungene Anonymität, EU und Deutsch, und einen DevEx-Katalog. DevEx-Umfragen gibt
es nur in Enterprise-Werkzeugen mit Git-Anbindung. Fachlich am nächsten ist Echometer, das außerhalb der Testphase
Geld kostet.

**Nachfrage:** Belege für einen Sog fehlen weiter. Keine Threads auf Reddit oder HN gefunden. Die deutsche Suche nach
„team health check kostenlos“ führt zu Gesundheitschecks von Krankenkassen. Es entstehen laufend kleine Gratis-Werkzeuge
mit kaum Resonanz, eines ist schon wieder eingestellt.

### 1.2 Der Einwand vom September

Der Prüfer zur Nachfrage hat die Idee am 20.09.2026 mit 0,7 Zuversicht widerlegt:

1. **Zu selten.** Ein Check im Quartal bildet keine Gewohnheit und erzeugt keine Mundpropaganda.
2. **Kostenlos gelöst.** Mentimeter fragt im Gratisplan anonym und ohne Konto der Teilnehmer ab. Für den Verlauf
   reicht ein Foto der Ergebnisse. (Seit 4.11.2026 zeigt Mentimeter neuen Gratiskonten nur noch eingeschränkte
   Ergebnisse, 1.1.)
3. **Kein Suchkanal.** Die einzige Quelle wäre RetroBeam.

### 1.3 Unser Winkel: drei Hebel gegen den Einwand

1. **Zwei Takte an einem Link.** Der Puls kommt in jedem Sprint, also alle zwei bis drei Wochen, fünf Fragen in
   zwei Minuten. Das ist die Gewohnheit. Der große Check im Quartal ist das Ereignis. Beide füllen denselben Verlauf.
   Gegen Einwand 1.
2. **Uneinigkeit statt Durchschnitt.** Jede Auswertung sortiert nach Streuung: „4× gut, 3× schlecht“ steht vor
   „7× geht so“, obwohl beide denselben Mittelwert haben. Im Live-Check ist die uneinigste Karte die erste, über die
   gesprochen wird. Eine Abstimmung in Mentimeter zeigt das nicht, ein Foto auch nicht. Gegen Einwand 2.
3. **Anonymität als Bauart, nicht als Versprechen.** Kein Konto, keine Namen an Stimmen, keine Einzelstimme auf der
   Platte, nichts unter drei Antworten. Für Teams in DACH mit Betriebsrat kann das der Grund sein, überhaupt einen
   Check zu machen. Dazu eine Landingpage je Katalog („Team-Check kostenlos“, „DevEx-Umfrage kostenlos“) als
   Suchkanal. Gegen Einwand 2 und 3.

Ehrliche Grenzen: Der Bedarf ist nicht belegt (R1). Einwand 3 bleibt teilweise stehen, ein neues Werkzeug ohne
Budget lebt von RetroBeam und von Suchmaschinen. In sehr kleinen Teams kann man aus drei Stimmen trotzdem auf
Einzelne schließen (3.4).

---

## 2 Umfang

### 2.1 Schnittlinie v0.1

**Ein Team kommt vom Link zum ersten Verlauf aus zwei Pulsen und einem Check, und niemand musste sich anmelden.**

| Bereich | In v0.1 |
|---|---|
| Zugang | Team anlegen ohne Konto: Name des Teams, Katalog, Teamgröße. Team-Link und QR-Code für alle, Moderationslink mit Admin-Token, wie die Geschwister |
| Puls | Moderation startet einen Puls mit Frist (1 bis 7 Tage). Fünf Fragen aus dem Katalog, voreingestellt, abwählbar. Beantworten als Schritte, eine Frage je Schritt. Ändern bis zur Frist. Die Moderation kann früher schließen |
| Check | Live, geführt von der Moderation: Karte zeigen → alle stimmen verdeckt → aufdecken → Verteilung und Streuung → besprechen → optional eine Maßnahme → nächste Karte. Am Ende die Karten nach Uneinigkeit, höchstens drei Maßnahmen festhalten |
| Anonymität | Ergebnisse erst ab 3 Antworten. Nie eine Stimme an einem Namen. Während einer Runde sieht niemand Zwischenstände, nur „4 von 7 haben geantwortet“. Mehr Antworten als die Teamgröße werden angezeigt |
| Verlauf | Je Frage die Stufen über alle Runden, Puls und Check gemeinsam, mit Markierung „uneinig“. Die Maßnahmen mit „erledigt“ |
| Kataloge | Team-Check und DevEx-Check (2.5), fest, Deutsch und Englisch |
| Erinnerung | Kalenderdatei mit dem Takt des Pulses (zum Beispiel jeden zweiten Montag) und dem Team-Link |
| Export | Markdown einer Runde und des Verlaufs. Die Maßnahmen im Format, das man in eine Retro mitnimmt |
| Grundlagen | Deutsch und Englisch, sebaro mit dem Rahmen der Geschwister, Tastaturbedienung, EU-Speicherung, Impressum, Datenschutz, Barrierefreiheit, Löschung |

### 2.2 v0.2

| Idee | Anmerkung |
|---|---|
| Eigene Fragen | Eigene Karten neben den Katalogen. Braucht Grenzen und einen Blick auf Missbrauch |
| Freitext | Anonymer Kommentar je Karte. Schreibstil verrät Personen, darum nicht in v0.1 (7.2, Nr. 2) |
| Weitere Kataloge | Remote-Arbeit, Onboarding neuer Kolleginnen und Kollegen, Zusammenarbeit zweier Teams |
| Team-Link erneuern | Wenn der Link in falsche Hände kam. Alte Stimmen bleiben, der alte Link stirbt |
| Brücke zu RetroBeam | Maßnahmen als Import für RetroBeam. Braucht eine Änderung an RetroBeam, also dein Wort |
| Mehrere Teams vergleichen | Für Bereiche mit mehreren Teams. Heikel für die Anonymität, erst mit klaren Schwellen |
| Browser-Benachrichtigung | Statt oder neben der Kalenderdatei |

### 2.3 Bewusst nicht

Konten, E-Mail-Adressen, Einzelauswertungen, Rangfolgen von Personen oder Teams, Export von Rohdaten, Tracking, KI,
die Antworten liest.

### 2.4 Die beiden Takte im Ablauf

**Puls** (asynchron)

1. Die Moderation drückt „Puls starten“, wählt die Frist, bestätigt die fünf Fragen.
2. Der Team-Raum zeigt allen groß: „Puls läuft bis Donnerstag, 12 Uhr · 3 von 7 haben geantwortet“.
3. Wer antwortet, geht fünf Schritte durch, je eine Frage mit drei Stufen. Zum Schluss: „Danke. Das Ergebnis kommt
   am Donnerstag um 12 Uhr.“
4. Zur Frist (Alarm des Team-Raums) oder auf „Jetzt schließen“: ab 3 Antworten werden die Summen gespeichert und die
   Stimmen gelöscht. Unter 3 wird alles gelöscht, und der Raum sagt „Zu wenige Antworten, nichts gespeichert“.
5. Das Ergebnis zeigt die fünf Fragen nach Uneinigkeit sortiert, daneben die letzte Runde.

**Check** (live, im Call oder im Raum)

1. Die Moderation startet den Check. Alle öffnen den Team-Link, die Moderation sieht „6 sind da“.
2. Je Karte: Titel und zwei Pole („gut sieht so aus … / schlecht sieht so aus …“), alle wählen verdeckt. Angezeigt
   wird nur „5 von 6 haben gewählt“.
3. „Aufdecken“: die Verteilung als Balken mit Zahlen und die Streuung als Wort („einig“, „gemischt“, „uneinig“).
4. Die Moderation hält auf Wunsch eine Maßnahme fest und geht zur nächsten Karte.
5. Zum Schluss alle Karten nach Uneinigkeit, höchstens drei Maßnahmen, Export.

### 2.5 Die Kataloge (Entwurf)

Jede Karte hat einen Titel und zwei Pole. Die Formulierungen sind eigene. Die Themen ähneln bekannten Modellen, deren
Wortlaut und Namen übernehmen wir nicht (8). Der Puls nimmt je Katalog fünf Karten (★).

**Team-Check**

| Karte | Gut sieht so aus | Schlecht sieht so aus |
|---|---|---|
| ★ Ziel | Wir wissen, wofür wir arbeiten, und finden es sinnvoll | Wir arbeiten ab, ohne zu wissen wozu |
| ★ Tempo | Wir liefern regelmäßig, ohne zu hetzen | Wir kommen kaum voran oder rennen dauernd |
| Qualität | Wir sind stolz auf das, was wir abgeben | Wir schieben Mängel vor uns her |
| ★ Offen reden | Ich kann Fehler und Bedenken ansprechen, ohne Folgen zu fürchten | Manches sagt man hier besser nicht |
| ★ Unterstützung | Wenn ich feststecke, hilft mir jemand | Mit Problemen bin ich allein |
| Zusammenarbeit | Wir arbeiten miteinander, nicht nebeneinander | Jeder kämpft für sich |
| Mitsprache | Wir entscheiden mit, wie wir arbeiten | Andere entscheiden über unseren Kopf hinweg |
| Lernen | Ich lerne hier ständig dazu | Ich trete auf der Stelle |
| ★ Belastung | Das Pensum ist auf Dauer gut zu schaffen | Ich bin dauerhaft am Limit |
| Spaß | Ich arbeite gern in diesem Team | Ich zähle die Stunden |

**DevEx-Check**

| Karte | Gut sieht so aus | Schlecht sieht so aus |
|---|---|---|
| ★ Fokus | Ich habe lange Strecken ohne Unterbrechung | Mein Tag zerfällt in Schnipsel |
| ★ Rückmeldung | Build, Tests und Review antworten schnell | Ich warte ständig auf Maschinen oder Menschen |
| ★ Verständlichkeit | Ich verstehe den Code, an dem ich arbeite | Jede Änderung ist eine Expedition |
| Werkzeuge | Meine Umgebung läuft und hilft mir | Ich kämpfe mit Setup und Werkzeugen |
| ★ Ausliefern | Ein Release ist Routine | Ein Release ist ein Risiko mit Herzklopfen |
| Testvertrauen | Wenn die Tests grün sind, glaube ich ihnen | Grün heißt hier wenig |
| Wissen finden | Was ich wissen muss, finde ich schnell | Wissen steckt in Köpfen |
| ★ Bereitschaft | Störungen und Bereitschaft sind fair verteilt und selten | Störungen fressen meine Woche |

---

## 3 Architektur, Daten, Anonymität

### 3.1 Architektur

```
Browser (React-SPA, sebaro, Rahmen der Geschwister)
 └─ WebSocket (partysocket) für Team-Raum und Check, HTTP für das Beantworten eines Pulses
        ▼
Cloudflare Worker (Hono)
 ├─ POST /api/teams              Team anlegen, Admin-Token prägen (Bremse je IP, Tagesbudget)
 ├─ GET  /api/teams/:id          Name, Katalog, laufende Runde für die Seite
 ├─ POST /api/teams/:id/pulse    eine Antwort auf den laufenden Puls (ein Aufruf, kein Socket nötig)
 ├─ GET  /api/teams/:id/export   Markdown, nur Summen
 ├─ GET  /api/teams/:id/ical     Kalenderdatei für den Takt
 └─ GET  /api/teams/:id/ws       WebSocket-Upgrade
        ▼
TeamRoom Durable Object (eines je Team, SQLite, Jurisdiktion „eu“)
 ├─ WebSocket Hibernation API, Ping/Pong per Auto-Response
 ├─ ein Alarm-Platz: die frühere von Frist des Pulses und Löschfrist
 └─ kein setTimeout, kein setInterval, keine ausgehenden Aufrufe
RateLimiter Durable Object (Bremse je IP, Tagesbudget des Produkts)
```

Aufteilung wie die Geschwister: `apps/web`, `apps/worker`, `packages/shared` (zod/mini-Protokoll und alle Regeln als
reine Funktionen: Runden, Schwelle, Summen, Streuung, Verlauf). Neu ist `packages/catalogs`: die Kataloge als Daten
in beiden Sprachen, mit einem Test, dass jede Karte in jeder Sprache beide Pole hat.

### 3.2 Datenmodell (SQLite im TeamRoom)

```
meta        key, value        Teamname, Katalog, Teamgröße, Takt, Sprache, Löschfrist, Schema-Version, seq
rounds      id, kind ('pulse' | 'check'), cards (JSON), opened_at, deadline, closed_at, answers, state
pulse_votes round_id, voter_hash, values (JSON)        nur solange der Puls läuft
results     round_id, card_id, good, meh, bad, spread   die Summen, sonst nichts
actions     id, round_id, card_id, text, done, created_at
```

- **Keine Tabelle für Personen.** Wer im Check da ist, steht in den offenen Sockets. Ein Anzeigename ist freiwillig
  und lebt nur im Anhang des Sockets (7.2, Nr. 5).
- **Puls:** eine Zeile je Person und Runde, alle fünf Antworten als JSON. `voter_hash` ist der Hash aus dem
  Sitzungsschlüssel des Browsers und der Runde, damit eine Person ändern, aber nicht doppelt zählen kann. Beim
  Schließen werden die Zeilen gelöscht.
- **Check:** die Stimme zur aktuellen Karte steht nur im Anhang des Sockets (`serializeAttachment`). Beim Aufdecken
  liest der Raum alle Anhänge, schreibt eine Zeile `results` und leert die Anhänge. Eine Einzelstimme berührt die
  Datenbank nie. Ob das trägt, prüft Etappe 3 zuerst (7.1, R6).
- Grenzen: 30 Personen zugleich im Check, 100 Antworten je Puls, 200 Runden je Team, Maßnahme 200 Zeichen.

### 3.3 Sync

Wie die Geschwister: Befehle mit `opId`, der Server prüft, vergibt `seq`, verteilt. `ack` oder `reject` mit Grund.
Wiederverbinden heißt vollständiger, je Empfänger gefilterter Schnappschuss. Der Filter ist hier einfacher als bei
RetroBeam: **Es gibt keine fremde Stimme, die je verschickt wird.** Verschickt werden nur Zähler („5 von 6“) und
nach dem Aufdecken die Summen. Die eigene Stimme bekommt nur der eigene Socket zurück.

| Richtung | Nachrichten in v0.1 |
|---|---|
| Client → Server | `join`, `resync`, `check.vote`, `admin.check.start`, `admin.check.card`, `admin.check.reveal`, `admin.check.end`, `admin.pulse.start`, `admin.pulse.close`, `admin.action.set`, `action.done`, `admin.team.update`, `admin.team.keep`, `admin.team.delete` |
| Server → Client | `sync`, `ack`, `reject`, `room.occupancy`, `round.started`, `round.progress`, `card.shown`, `card.revealed`, `round.closed`, `round.discarded`, `action.updated`, `team.updated`, `team.deleted`, `error` |

### 3.4 Anonymität und Datenschutz

**Was der Server garantiert**

- Keine Stimme ist je mit einem Namen verbunden. Namen sind freiwillig und nur für die Anwesenheit im Check.
- Einzelstimmen im Check liegen nie in der Datenbank, im Puls nur bis zum Schluss der Runde.
- Zwischenstände gibt es nicht, nur die Zahl der Antworten. Wer zusieht, wie der Zähler springt, erfährt nichts
  über den Inhalt.
- Unter 3 Antworten: keine Anzeige, keine Speicherung, auch nicht für die Moderation.
- Die Moderation sieht nicht mehr als alle anderen. Sie steuert nur den Ablauf.
- Aufruf-Protokolle des Workers aus, keine Analyse, keine Cookies, Durable Objects in der EU.

**Was er nicht garantieren kann, und das sagt die App offen**

- **Kleine Teams.** Bei drei Antworten und „2× gut, 1× schlecht“ wissen zwei Personen, wer schlecht gewählt hat.
  Die Schwelle 3 schützt vor der Moderation, nicht vor Kolleginnen und Kollegen, die ihre eigene Stimme kennen. Bei
  Teams unter 5 sagt die App das beim Anlegen.
- **Doppelt antworten** mit einem zweiten Browser geht. Gegenmittel: die Teamgröße und der Hinweis „8 Antworten bei
  7 im Team“.
- **Wer den Team-Link hat, kann abstimmen.** Wie bei den Geschwistern ist der Link das Recht. Erneuern kommt in
  v0.2.

**Fähigkeits-Links** wie die Geschwister: Team-Kennung aus dem Namensraum (64 Hex-Zeichen), Admin-Token (128 Bit)
im Fragment des Moderationslinks.

**Löschung:** 180 Tage nach der letzten Runde per Alarm, jede Runde verlängert. Die Moderation kann sofort löschen.
Nach der Löschung ist nichts mehr da, auch kein Verlauf.

**Aussage für den Betriebsrat:** Eine Seite „Wie PulseBeam anonym bleibt“ erklärt die Garantien und Grenzen in
einfachen Sätzen. Sie ist keine Rechtsberatung, und ob ein Betriebsrat mitbestimmen muss, entscheidet nicht das
Werkzeug. Der Text wird vor dem Start vom Inhaber gelesen (7.3).

### 3.5 Kosten

Annahmen: ein Check mit 8 Personen, 10 Karten, 45 Minuten. Ein Puls mit 7 Antworten.

| Größe | Check | Puls | Herleitung |
|---|---|---|---|
| Worker-Anfragen | 20 | 25 | Seite, Upgrade je Person, Export. Puls: Aufruf je Antwort und je Ansicht |
| DO-Anfragen | 25 | 20 | 8 Verbindungen, rund 300 Nachrichten ÷ 20 |
| Zeilen geschrieben | 40 | 25 | Check: Runde, 10 Summen, Maßnahmen, Zähler. Stimmen 0. Puls: 7 Stimmen, 7 Löschungen (Annahme: Löschen zählt), 5 Summen |
| Speicher | < 5 KB je Runde | | Nur Summen |

Gegen das Free-Tier (100.000 Zeilen, 100.000 DO-Anfragen am Tag, je Konto): rund 2.500 Checks oder 4.000 Pulse am
Tag, minus was RetroBeam und IdeaBeam im selben Konto verbrauchen. **Die Kosten sind hier kein Thema**, solange die
Stimmen im Check nicht in die Datenbank wandern. Ein Kostentest wie RetroBeams `cost.test.ts` hält die Zahl fest.
Tagesbudget je Produkt wie bei IdeaBeam entschieden (IdeaBeam 7.2, Nr. 5).

### 3.6 sebaro, Sprache, Barrierefreiheit

**Rahmen:** der der Geschwister, nicht der App-Rahmen des Starters: Startseite mit Hauptaktion, Kopf der Seite,
eine Spalte, Aktionszone über der Fußzeile, Fußzeile immer zuletzt, Stand groß oben. Übernommen werden die
entschiedenen Abweichungen A6, A7 und A11 aus IdeaBeams `docs/sebaro-luecken.md`. Abweichung vom Bauplan wie bei
IdeaBeam A1: eigener Worker und Durable Object.

**Sichten**

| Sicht | Typ | Primäraktion |
|---|---|---|
| Start `/` | `overview` als Startseite | „Team anlegen“ |
| Katalog-Seiten `/team-check`, `/devex-check` | `read` | „Team anlegen“ mit diesem Katalog |
| Team anlegen | `form` | „Team anlegen“ |
| **Team-Raum `/t/:id`** | `overview` | Mitglied: „Puls beantworten“ oder „Zum Check“. Moderation: „Puls starten“ oder „Check starten“ |
| Puls beantworten | `flow` | „Weiter: Frage 2“, am Ende „Absenden“ |
| **Check live** (Kernsicht) | eigene Form aus sebaro-Teilen (Bauteil „Collaboration“) | Mitglied: wählen. Moderation: „Aufdecken“, danach „Nächste Karte“ |
| Ergebnis einer Runde | `result` | „Als Markdown sichern“ |
| Verlauf | `history` | keine |
| Wie PulseBeam anonym bleibt | `read` | keine |
| Einstellungen, Über | `settings`, `about` | keine |
| Impressum, Datenschutz, Barrierefreiheit | `read` | keine |
| Leer und Fehler | `state-empty` (noch keine Runde), `state-error` (unbekanntes Team) | erster Schritt |

**Farbe:** Die drei Stufen tragen immer Zeichen und Wort. Die Balken der Verteilung sind Zahlen mit Balken, keine
farbige Fläche hinter Text. Wo das mit sebaros Regeln zu Farbe kollidiert, kommt es nach `docs/sebaro-luecken.md`.

**Tastatur:** Die drei Stufen sind eine Radiogruppe (Pfeiltasten, Leertaste). Die Moderation hat Tasten für
„Aufdecken“ und „Nächste Karte“. Ansagen gebündelt: „Aufgedeckt: 4 gut, 3 schlecht, uneinig.“ Nie eine Ansage, die
verrät, wer gerade gewählt hat.

**Sprache:** Deutsch und Englisch ab v0.1, die Kataloge eingeschlossen.

### 3.7 Lizenz

AGPL-3.0-or-later, alleiniger Rechteinhaber, CLA, REUSE-Kopfzeilen, wie RetroBeam und IdeaBeam. Abhängigkeiten nur
permissiv. Neu gegenüber IdeaBeam: nichts geplant. Die Kalenderdatei schreibt eine kleine eigene Funktion.

---

## 4 Wiederverwendung

**Vorschlag: kopieren aus IdeaBeam, mit Herkunftsnachweis** (`docs/HERKUNFT.md`, Quellpfad, Commit). IdeaBeam ist der
jüngste Stand: sebaro-Starter, Rahmen der Geschwister, zod/mini, Tests. RetroBeam und IdeaBeam werden nicht
verändert.

| Baustein | Quelle in IdeaBeam | Wie |
|---|---|---|
| Arbeitsbereich, CI, Vorschau-Deploy | Wurzel, `.github/workflows`, `scripts/` | kopieren, anpassen |
| Worker-Routen, Bremsen, Tagesbudget, `noindex` | `apps/worker/src` | kopieren, anpassen |
| RateLimiter, EU-Stub | `apps/worker/src` | 1:1 |
| DO-Gerüst: Hibernation, Anhang, Ping, Token-Bucket, Alarm, Löschen | `WallRoom` | Muster, die Fachlogik ist neu |
| Kennungen, Sitzungsschlüssel, Protokoll-Umschlag | `packages/shared` | 1:1 oder Muster |
| Socket, Sitzung, Admin-Link, QR | `apps/web/src/lib` | 1:1 |
| Rahmen: `View.tsx`, `SiteHeader.tsx`, Startseite, Rechtsseiten, Betreiberdaten | `apps/web/src` | kopieren, anpassen |
| Testhelfer, Hibernation-Test, Kostentest, Test auf fremde Hosts, a11y | `apps/worker/test`, `apps/web/tests` | kopieren, anpassen |
| Fläche, Zettel, Gruppen, KI, eigener Schlüssel | | nicht |

`apps/web` beginnt trotzdem mit dem Starter v3.1.3, damit sebaro auf dem neuesten Stand ist. IdeaBeams Rahmen
kommt darüber, wie er bei IdeaBeam über v3.0.0 kam.

**Ein geteiltes Paket?** IdeaBeams Plan sagt: lohnt, sobald ein drittes Produkt dieselben Teile braucht. Das ist
jetzt der Fall (RetroBeam, IdeaBeam, FokusBeam, PulseBeam). Herauslösen fasst aber laufende Produkte an. Deine
Entscheidung: 7.2, Nr. 3.

---

## 5 Etappen

Ein Arbeitstag (AT) ist ein Tag, an dem Agenten-Sitzungen bauen und du am Ende abnimmst.

| Etappe | Inhalt | Schätzung | ×1,7 |
|---|---|---|---|
| 1 | Gerüst: Team anlegen, Team-Raum, Moderationslink, EU, CI, Vorschau | 2 AT | 3,5 AT |
| 2 | Puls: Kataloge, starten, beantworten, Frist per Alarm, Summen, Schwelle, Ergebnis | 4 AT | 7 AT |
| 3 | Check live: Karten, verdeckt wählen im Socket-Anhang, aufdecken, Streuung, Maßnahmen | 5 AT | 8,5 AT |
| 4 | Verlauf, Markdown, Kalenderdatei | 3 AT | 5 AT |
| 5 | Startseite, Katalog-Seiten, Seite zur Anonymität, Rechtstexte, Feinschliff, Start | 3 AT | 5 AT |
| | **v0.1 gesamt** | **17 AT** | **29 AT** |

### Etappe 1: Gerüst

Abnahme:

- Zwei Browser öffnen denselben Team-Link auf der Vorschau. Der Moderationslink zeigt die Moderation, der Team-Link
  nicht.
- Hibernation-Test: Objekt entfernen, derselbe Socket arbeitet weiter.
- Ein Test belegt: keine Anfrage an einen fremden Host.
- Prüfungen des Starters grün, Sprachprüfung schlägt bei fehlender Zeichenkette fehl.

**Stand 27.11.2026: gebaut, lokal, nicht eingecheckt, noch nicht abgenommen.**

| Abnahme | Stand |
|---|---|
| Zwei Browser öffnen denselben Team-Link auf der Vorschau; der Moderationslink zeigt die Moderation, der Team-Link nicht | **Lokal erfüllt, auf der Vorschau nicht.** Ende-zu-Ende gegen den Build mit dem Worker in workerd: `two browsers open the same team link and see each other arrive and go, as a number` und `the moderation link shows the moderation's controls, the team link does not` in `apps/web/tests/team.spec.ts`. **Vorschau deployt am 27.11.2026** auf dein Wort („2 ja“), Commit `77d21a1`, persönliches Cloudflare-Konto, workers.dev, Tagesbudget 5 Teams. Rauchtest per Skript gegen die Vorschau: Team anlegen und abrufen, Moderation und Mitglied treten bei, das Mitglied darf nicht löschen (`reject`), die Moderation löscht (`ack`, beide bekommen `team.deleted`), danach 404. Startseite antwortet mit `noindex` und eigener CSP. Nach Etappe 2 neu deployt (`6952006`), Rauchtest: Puls starten, drei Antworten per HTTP, nur Zähler in `round.progress`, Schließen liefert Summen, Team gelöscht. Zwei echte Browser auf zwei Geräten hat dort noch niemand benutzt |
| Hibernation-Test | Erfüllt: `role, presence and the team survive the Durable Object being evicted` in `apps/worker/test/ws.test.ts` |
| Keine Anfrage an einen fremden Host | Erfüllt: `no request goes to another origin while a team is made, opened by a second browser and deleted` in `apps/web/tests/team.spec.ts`. Die Content-Security-Policy erlaubt nur noch die eigene Herkunft (`src/headers.test.ts`) |
| Prüfungen des Starters grün, Sprachprüfung | Erfüllt: `CI=1 PW_PORT=4183 pnpm checks` an der Wurzel, Ausgang 0. Der Test `every language has the same keys` schlägt fehl, wenn eine Zeichenkette in einer Sprache fehlt |

Vier Testebenen: 37 Tests für die geteilten Regeln und die Kataloge (26 und 11), 53 für den Worker in echtem workerd,
65 für die App in jsdom, 81 Ende-zu-Ende gegen den Build (davon 39 Bildschirm-Prüfungen mit axe, hell bei 390 und dunkel bei
1440 px). Die Ansichten stehen in `docs/ANSICHTEN.md`, die Herkunft jeder übernommenen Datei in `docs/HERKUNFT.md`.

Gebaut:

- Team anlegen (Name, Katalog Team-Check oder DevEx-Check, Teamgröße, Satz zu kleinen Teams unter 5), Team-Raum mit
  großem Stand „Noch keine Runde“, Zahl der Anwesenden, Katalog, Größe, den Karten des Katalogs, „Link kopieren“ als
  Hauptaktion. Für die Moderation: „Behalten“, „Team löschen“ mit Rückfrage, „Moderationslink kopieren“ in „Mehr“.
  „Meine Teams“, Startseite, Einstellungen, Rechtsseiten als Entwurf, Deutsch und Englisch.
- TeamRoom in der EU-Jurisdiktion, SQLite, Hibernation-sauber, ein Alarm für die Löschfrist (180 Tage nach der letzten
  Aktivität, ein Besuch schiebt sie höchstens einmal am Tag, „Behalten“ immer). **Keine Tabelle für Personen:** Wer da
  ist, steht nur im Anhang der Sockets; ein Test belegt, dass weder ein Name noch ein Sitzungsschlüssel in der
  Datenbank landet. Ein Team schreibt beim Anlegen 9 Zeilen, Kommen, Gehen und `resync` schreiben keine
  (`apps/worker/test/cost.test.ts`).
- `packages/catalogs` mit den Karten aus 2.5 und einem Test, dass jede Karte in beiden Sprachen Titel und beide Pole
  hat und dass der Puls je Katalog fünf Karten fragt.

Anders als geplant:

- **Kein Name beim Betreten.** Der Plan sah einen freiwilligen Namen für den Check vor (7.2, Nr. 5); das Protokoll
  nimmt ihn an und legt ihn nur in den Anhang des Sockets, aber die App fragt in Etappe 1 nicht danach, weil ihn noch
  niemand zu sehen bekommt. Die Frage kommt mit dem Check (Etappe 3).
- **Die sebaro-Kopie ist v3.1.3,** IdeaBeams Rahmen kam darüber (4). Die Dateien des Starters außerhalb der Kopie
  sind zwischen IdeaBeams Stand und v3.1.3 gleich geblieben (verglichen).
- **Playwright nimmt `PW_PORT`,** wenn Port 4173 belegt ist. Beim Bau lief dort die ganze Zeit die Vorschau einer
  anderen Sitzung (IdeaBeam); sie wurde nicht angefasst.
- **Ein neues `pnpm-lock.yaml`.** IdeaBeams Sperrdatei wurde nicht übernommen; die direkten Versionen sind dieselben
  festen Nummern, die indirekten hat `pnpm install` am 27.11.2026 neu aufgelöst.
- **Zeichen:** eine vorläufige Pulslinie in der Kachelgruppe `collaboration`.
- **Ein unbekanntes Team** zeigt der Bildschirm-Test unter einer Adresse ohne gültige Kennung (`/t/kein-team`):
  Chromium schreibt jede 404-Antwort einer Anfrage in die Konsole, und die Prüfung der Bildschirme lehnt jede
  Konsolenzeile ab. Die 404 des Workers prüft `team.spec.ts`.

Nicht geprüft: ein anderer Browser als Chromium, ein echtes Handy, ein Screenreader, die EU-Bindung in Produktion,
die GitHub-Workflows (kein Remote), die beiden Deploy-Skripte (nie gelaufen), das Kopieren in die Zwischenablage. Die
Rechtstexte sind Entwürfe; der Satz zur Ausnahme vom BFSG ist IdeaBeams und für PulseBeam von dir nicht bestätigt.
Mehr in `apps/web/CHECKS.md`.

### Etappe 2: Puls

Abnahme:

- Drei Browser beantworten einen Puls. Zur Frist (im Test vorgezogen) erscheinen die Summen, `pulse_votes` ist leer.
- Mit zwei Antworten: Anzeige „Zu wenige Antworten“, keine Zeile in `results`.
- Ein Test auf Nachrichtenebene: kein Zwischenstand verlässt den Server, nur Zähler.
- Ändern einer Antwort zählt nicht doppelt.

**Stand 27.11.2026: gebaut, lokal, nicht committet, nicht deployt.** `CI=1 PW_PORT=4183 pnpm checks` an der Wurzel ist
grün (Exit 0, kein Test übersprungen): 56 Tests für die geteilten Regeln, 11 für die Kataloge, 69 für den Worker in
workerd, 78 für die App in jsdom, 103 Ende-zu-Ende gegen den Build.

| Abnahme | Stand |
|---|---|
| Drei Browser beantworten einen Puls, die Summen erscheinen, `pulse_votes` ist leer | Erfüllt. Ende-zu-Ende: `the moderation starts a pulse, three browsers answer it, it closes, and everybody sees the sums` (`apps/web/tests/pulse.spec.ts`), geschlossen über „Jetzt schließen“. Die Frist selbst: `stands on the pulse's end while it is the earlier one, closes the pulse, then goes back to the deletion` (`apps/worker/test/pulse.test.ts`, Frist vorgezogen, Alarm ausgelöst); dass `pulse_votes` danach leer ist und `results` die Summen hält: `with three answers: the sums are kept …` |
| Zwei Antworten: „Zu wenige Antworten“, keine Zeile in `results` | Erfüllt: `with fewer than 3 answers: nothing is kept …` im Worker, `with two answers the pulse keeps nothing, and everybody hears so` Ende-zu-Ende |
| Kein Zwischenstand verlässt den Server, nur Zähler | Erfüllt: `while a pulse runs, no frame carries a step; the answers of the Worker carry nothing about the others` liest jeden Rahmen zweier Sockets und jede HTTP-Antwort |
| Ändern zählt nicht doppelt | Erfüllt: `the same browser answering again replaces its answer and does not count twice` |

Gebaut:

- **Regeln** in `packages/shared/src/domain/pulse.ts`: Start und Schluss (`decidePulse`), Frist zur nächsten vollen
  Stunde, Karten gegen den Katalog, Passform einer Antwort, Schwelle 3, Summen, Streuung nach 6, Sortierung nach
  Uneinigkeit, Veränderung gegenüber der letzten geschlossenen Runde mit dieser Karte, Hinweis bei mehr Antworten als
  Personen. Protokollversion 2.
- **TeamRoom:** Tabellen `rounds`, `pulse_votes`, `results` (Schema 2; ältere Teams bekommen sie beim nächsten
  Öffnen). Ein Alarm für Frist und Löschfrist, auf dem früheren, in beiden Reihenfolgen getestet (R7). Eine Antwort
  nach der Frist, bevor der Alarm lief, schließt den Puls und wird nicht genommen.
- **Antworten über HTTP** `POST /api/teams/:id/pulse`, mit zweiter Bremse je Adresse (`ANSWER_LIMITER`, 30 in der
  Minute, Namensraum 4002) und dem RateLimiter-Objekt dahinter. Gespeichert wird ein SHA-256 aus Sitzungsschlüssel
  und Runde, nie der Schlüssel; ein Test sucht ihn in der ganzen Ablage.
- **Kosten:** Der Puls aus 3.5 (sieben Antworten, fünf Karten) schreibt gemessen 23 Zeilen, Löschen als Schreiben
  gezählt (`cost.test.ts`).
- **App:** Team-Raum mit dem Stand groß oben und der Hauptaktion je Rolle, „Puls starten“ (`form`), „Puls
  beantworten“ (`flow`, eine Karte je Schritt, drei Stufen als Radiogruppe mit Zeichen und Wort), Danke (`result`),
  Ergebnis einer Runde (`result`, Anteilszeilen, Streuung als Wort, Veränderung mit Zeichen, „Als Markdown sichern“
  im Browser gebaut). Ansichten in `docs/ANSICHTEN.md`, neue Lücken C38 bis C40 in `docs/sebaro-luecken.md`.
- **Datenschutzerklärung** in beiden Sprachen um die Antworten, den Prüfwert, die Summen und die Grenzen der
  Anonymität ergänzt (AGENTS.md: was neu gespeichert wird, ändert die Erklärung im selben Commit).

Anders als geplant:

- **„Als Markdown sichern“ ist schon gebaut,** für eine Runde und im Browser. Der Export des ganzen Verlaufs bleibt
  Etappe 4 (2.1, 3.1 nannte dafür eine Route des Workers).
- **Der Browser merkt sich, welche Pulse er beantwortet hat** (nur die Kennung, nicht die Antwort), damit der Raum
  „Antwort ändern“ anbieten kann. Der Plan nannte das nicht.
- **„Selbst antworten“ der Moderation** steht als Textaktion im Bereich der Moderation: Ihre Hauptaktion ist bei
  laufendem Puls „Jetzt schließen“, und ein Bereich trägt höchstens eine umrandete Aktion.
- **Ein Moderationslink wirkt nur auf der Adresse des Raums** (`/t/<id>#admin=…`), wie in Etappe 1; die neuen
  Unteradressen nehmen keinen an.
- **Die Frist rundet auf die volle Stunde in UTC.** In Zeitzonen mit halber Stunde Versatz zeigt das Gerät dann
  „um 12:30“.
- **Die Regel „gemischt“ aus 6** zählt bei wenigen Antworten früh: „1× gut, 1× geht so, 3× schlecht“ ist „einig“,
  weil nur eine Stufe ein Viertel erreicht. So steht es in 6; ob sich das richtig anfühlt, zeigen echte Runden.

Nicht geprüft: Firefox, Safari, echte Handys, ein Screenreader, die Zwischenablage, das Herunterladen außerhalb von
Chromium, die Vorschau auf workers.dev mit diesem Stand (nicht deployt), ob Cloudflare gelöschte Zeilen wirklich als
geschriebene abrechnet (8), und eine echte Frist, die ohne vorgezogene Zeit abläuft.

### Etappe 3: Check live

Zuerst ein Test: Stimmen im Socket-Anhang überleben die Hibernation (R6). Fällt er, kommt der Plan zurück zu dir.

Abnahme:

- Sechs Browser spielen einen Check mit zehn Karten durch. Die Datenbank enthält danach keine Einzelstimme.
- Die Verteilung erscheint bei allen gleichzeitig, erst nach „Aufdecken“.
- Die Schlussansicht sortiert nach Uneinigkeit. Die Regel steht in `packages/shared` mit Tests.
- Der Kostentest zählt höchstens 50 geschriebene Zeilen für den Check aus 3.5.

**Stand 27.11.2026: gebaut, lokal, nicht committet.** `CI=1 PW_PORT=4186 pnpm checks` an der Wurzel endet mit Exit 0,
kein Test übersprungen: 76 Tests der geteilten Regeln, 11 der Kataloge, 84 des Workers in workerd, 87 der App in jsdom,
120 Ende-zu-Ende gegen den Build.

| Abnahme | Stand |
|---|---|
| R6 zuerst: Stimmen im Socket-Anhang überleben die Hibernation | **Erfüllt.** `apps/worker/test/check.test.ts`, „R6“: drei Stimmen, `evictAllDurableObjects()`, dieselben Sockets machen weiter, der Sync nennt drei Stimmen und die eigene Wahl, „Aufdecken“ zählt alle drei. Ein Socket, der schließt, nimmt seine Stimme mit (der Zähler sinkt, wieder drin wählt die Person neu); ein zweiter Tab derselben Person kennt die Stimme und behält sie. Plan B war nicht nötig |
| Sechs Browser spielen einen Check durch; keine Einzelstimme in der Datenbank | **Erfüllt mit drei Karten, nicht mit zehn.** `apps/web/tests/check.spec.ts`: Moderation und fünf Mitglieder, Karte 1 mit fünf Stimmen und einer Maßnahme, Karte 2 mit zwei Stimmen, Karte 3 über die Taste N und A, dann „Check beenden“. Dass keine Stimme in der Datenbank steht, prüft der Worker-Test „the storage never holds a single vote“ während des Wählens und nach dem Aufdecken (auch die Anhänge sind danach leer); alle zehn Karten spielt der Kostentest durch |
| Die Verteilung erscheint bei allen gleichzeitig, erst nach „Aufdecken“ | Erfüllt: im Ende-zu-Ende-Test vor dem Aufdecken bei allen fünf Mitgliedern keine Anteilszeilen, danach bei allen sechs dieselben Zahlen. Auf Nachrichtenebene: „before the reveal no frame carries a step but to its own voter; after it only sums“ |
| Die Schlussansicht sortiert nach Uneinigkeit; die Regel in `packages/shared` | Erfüllt: `byDisagreement` aus Etappe 2, im Ende-zu-Ende-Test steht „Ziel · uneinig“ vor „Qualität · einig“, „Zu wenige Stimmen: Tempo“ darunter |
| Der Kostentest zählt höchstens 50 Zeilen für den Check aus 3.5 | Erfüllt: **40 Zeilen** für zehn Karten, acht Personen (zwei ändern je Karte ihre Wahl) und drei Maßnahmen, davon null für Stimmen (`apps/worker/test/cost.test.ts`). Löschen zählt dort als Schreiben |

Gebaut:

- **Regeln** in `packages/shared/src/domain/check.ts`: Check starten (eine Runde zur Zeit, Puls oder Check), nur
  vorwärts durch die Karten des Katalogs, Überspringen, Aufdecken einmal, Schwelle 3 je Karte, Summen und Streuung,
  was beim Beenden bleibt (`checkClosing`), eine Stimme je Person (die letzte zählt), Maßnahmen. Protokollversion 3.
- **TeamRoom:** Stimmen nur im Socket-Anhang, in alle Sockets derselben Person geschrieben; beim Aufdecken gezählt,
  als Summe gespeichert (ab drei) und aus den Anhängen genommen. Der Stand des Checks steht in **einer** Zeile `meta`
  (`check`), samt der laufenden Nummer, solange er läuft; so schreibt eine neue Karte eine Zeile und das Aufdecken
  zwei. Neue Tabelle `actions` (Schema 3). Ein Check endet von selbst zwölf Stunden nach dem Start (derselbe Alarm).
- **App:** Kernsicht `/t/:id/check` (Typ `tool`, Rahmen des Raums), Team-Raum mit „Zum Check“, „Check starten“ im
  eigenen Bereich, Maßnahmen zum Abhaken, Ergebnis eines Checks mit den Karten mit zu wenigen Stimmen und seinen
  Maßnahmen, Markdown mit beidem. Datenschutzerklärung und Erklärung zur Barrierefreiheit in beiden Sprachen
  angepasst. `docs/ANSICHTEN.md` beschreibt die Sichten.

Anders als geplant:

- **„Puls starten“ bleibt die Hauptaktion der Moderation im Team-Raum,** „Check starten“ steht als umrandete Aktion
  in einem eigenen Bereich „Check im Quartal“. Der Auftrag nannte „Check starten“ als Hauptaktion; der Puls ist aber
  der häufige Takt (1.3), und eine Sicht hat eine Hauptaktion. Deine Entscheidung, ob es so bleibt.
- **Höchstens drei Maßnahmen je Check als harte Grenze,** nicht „je Karte eine, am Ende drei behalten“: Eine vierte
  wird abgelehnt, bis eine andere weggenommen ist.
- **Namen werden jetzt allen im Raum gesagt** (`room.occupancy` und `sync` tragen `names`), nicht nur im Check.
  Gespeichert wird keiner, neben einer Stimme steht nie einer. Der Worker-Test aus Etappe 1, der „Ben“ in keinem Rahmen
  sehen wollte, prüft jetzt, dass kein Sitzungsschlüssel neben dem Namen steht.
- **Ein Check endet nach zwölf Stunden von selbst,** damit ein vergessener Check keinen Puls blockiert. Der Plan
  nannte keine Frist.
- **Taste A und N wirken auch, wenn eine Stufe den Fokus hat,** nicht aber in Textfeldern.
- `answers` eines beendeten Checks ist die größte Zahl an Stimmen einer Karte, weil niemand gezählt wird, der über
  mehrere Karten wählte.

Nicht geprüft: Firefox, Safari, echte Handys, Screenreader, ein Check über alle zehn Karten mit echten Browsern (nur im
Worker), ob Cloudflare gelöschte Zeilen als geschrieben abrechnet, das Ende nach zwölf
Stunden ohne vorgezogene Zeit, und wie sich das Wort „einig“ bei „1× gut, 1× geht so, 3× schlecht“ anfühlt (unverändert
gelassen, deine Entscheidung steht aus).

**Vorschau (27.11.2026):** committet als `861cace` und auf das Wort des Inhabers („commit und deploy“) deployt. Rauchtest per
Skript gegen die Vorschau: Check starten, drei Stimmen auf der ersten Karte, die Moderation sah nur die Zähler 1, 2, 3,
kein Rahmen trug eine fremde Stufe; Aufdecken lieferte 1× gut, 2× schlecht, „uneinig“; Beenden schloss den Check; das
Team wurde gelöscht.

**Entschieden (28.11.2026):** Auf die beiden Empfehlungen sagte der Inhaber „alles wie empfohlen“: „Puls starten“ bleibt
die Hauptaktion der Moderation im Team-Raum, „Check starten“ die umrandete Aktion im eigenen Bereich. Über das Wort
„einig“ bei einer Mehrheit für „schlecht“ wird erst nach echten Runden entschieden; Regel 6 bleibt bis dahin, wie sie ist.

### Etappe 4: Verlauf, Export, Kalender

Abnahme:

- Zwei Pulse und ein Check stehen im Verlauf als eine Reihe je Frage, Check-Karten außerhalb des Pulses nur an ihren
  Terminen.
- Markdown einer Runde und des Verlaufs, nur Summen.
- Die Kalenderdatei öffnet sich in Apple Kalender, Google Kalender und Outlook als Serientermin mit dem Team-Link.
  Geprüft wird mit einem Validator und einmal von Hand in einem der drei.

**Stand 28.11.2026: gebaut, lokal, nicht committet, nicht deployt.** `CI=1 PW_PORT=4192 pnpm checks` an der Wurzel
endet mit Exit 0, kein Test übersprungen: 112 Tests der geteilten Regeln, 11 der Kataloge, 90 des Workers in workerd,
100 der App in jsdom, 135 Ende-zu-Ende gegen den Build (neu: drei in `history.spec.ts`, sechs Bildschirme hell bei
390 und dunkel bei 1440 px mit axe; dazu von Hand angesehen bei 390, 1440 und 2000 px, hell und dunkel, und auf Englisch).

| Abnahme | Stand |
|---|---|
| Zwei Pulse und ein Check stehen im Verlauf als eine Reihe je Frage, Check-Karten außerhalb des Pulses nur an ihren Terminen | Erfüllt. Die Regel `historyOf` in `packages/shared/src/domain/history.ts` mit Tabellentests (`test/history.test.ts`, darunter genau dieser Fall). Im Worker: `two pulses and a check reach a browser that comes in later, as sums, one row per question` (`apps/worker/test/history.test.ts`, echte Pulse über HTTP und ein echter Check über Sockets). Ende-zu-Ende: `two pulses and a check stand in the history as one row per question` (`apps/web/tests/history.spec.ts`): „Qualität“ hat nur in der Spalte des Checks Zahlen, „Tempo“ sagt dort „zu wenige“, „Ziel“ steht in allen drei Spalten |
| Markdown einer Runde und des Verlaufs, nur Summen | Erfüllt. Die Runde seit Etappe 2/3; der Verlauf neu: je Karte die Runden, die sie gefragt haben, die neueste zuerst, mit Summen und Streuung oder „zu wenige Antworten, nichts gespeichert“, dann alle Maßnahmen als `- [x]`/`- [ ]` mit Karte und Datum (das Format für die Retro, 2.1). Geprüft im Ende-zu-Ende-Test über den echten Download und in `src/pages/History.test.tsx` |
| Die Kalenderdatei öffnet sich in Apple Kalender, Google Kalender und Outlook als Serientermin mit dem Team-Link; Validator und einmal von Hand | **Teilweise.** In CI: `packages/shared/test/calendar.test.ts` (RFC 5545: CRLF, Faltung bei 75 Oktetten ohne zerschnittene Zeichen, Komponenten geschlossen, UID, DTSTAMP, RRULE, TZID mit VTIMEZONE, Maskierung; die Jahresregeln der Zeitzone treffen 2027 bis 2031 die echten Umstellungen für Berlin, New York, Sydney und Santiago) und der Ende-zu-Ende-Test liest die heruntergeladene Datei (Team-Link, kein Moderationsschlüssel, keine Zeile über 75 Oktette). **Validator, einmal, außerhalb des Repos:** Mozillas `ical.js` 2.2.1 (der Parser von Thunderbird) las sechs Dateien (Berlin aus dem Ende-zu-Ende-Lauf, dazu Berlin, New York, Sydney, Kolkata, Santiago) mit der VTIMEZONE der Datei selbst und fand für je 60 Termine über zwei Jahre und alle Umstellungen jedes Mal Montag 10:00 Ortszeit, Dauer 15 Minuten, den Alarm und die Adresse; Pythons `icalendar` 6.3.1 las sie ohne Fehler. **Von Hand:** macOS Quick Look (Apples Kalender-Parser, ohne Import in einen Kalender des Inhabers) zeigt „30. Nov., PulseBeam: Puls von Team Nord, 10:00 bis 10:15“, die Datei aus New York auf diesem Mac richtig als 16:00 bis 16:15. Google Kalender und Outlook haben die Datei **nie** gelesen; die Wiederholung zeigt Quick Look nicht an |

Gebaut:

- **Regeln** in `packages/shared`: `domain/history.ts` (der Verlauf aus den Runden, die jede `sync` schon trägt) und
  `domain/calendar.ts` (der Takt: erster Tag aus Wochentag und heute, nächster Puls, die Kalenderdatei mit VTIMEZONE
  aus den Zeitzonendaten der Laufzeit). Protokollversion 4: `TeamInfo` trägt den Takt, `admin.team.update` nimmt ihn
  (null nimmt ihn weg); ein Tag, den es nicht gibt, oder eine unbekannte Zone wird abgelehnt.
- **TeamRoom:** der Takt als eine Zeile `meta` (`cadence`). Setzen schreibt zwei Zeilen (Takt und Nummer), derselbe Takt
  noch einmal nichts, Wegnehmen zwei; der Verlauf schreibt nichts, er kommt mit jeder `sync` (`cost.test.ts`). Ein Team
  mit 200 Runden zu zehn Karten passt in eine `sync` von unter 400 KB (`history.test.ts`; eine Nachricht darf 1 MiB).
- **App:** Verlauf `/t/:id/verlauf` (Typ `history`, ohne Hauptaktion), „Takt festlegen“ `/t/:id/takt` (`form`), im
  Raum „Nächster Puls: …“ im Stand, ein Bereich „Takt“ mit „Kalenderdatei sichern“ und „Verlauf ansehen“ unter den
  Runden. Datenschutzerklärung und Erklärung zur Barrierefreiheit in beiden Sprachen ergänzt, `docs/ANSICHTEN.md`,
  neue Lücken C41 und C42 in `docs/sebaro-luecken.md`, `apps/web/CHECKS.md`.

Anders als geplant:

- **Keine Routen `/api/teams/:id/export` und `/ical`** (3.1). Markdown und Kalenderdatei baut der Browser und gibt sie
  als Download, wie schon das Markdown einer Runde. Ein abonnierter Kalender (webcal) würde von den Servern des
  Kalenderdienstes abgerufen, mit der Kennung des Teams in der Adresse; als Download verlässt sie das Gerät nur dorthin,
  wohin die Person sie importiert. Folge: Ändert die Moderation den Takt, muss jede Person die Datei neu sichern (die
  Datei sagt das, und ihre SEQUENCE steigt, damit ein Kalender, der das beachtet, den Termin ersetzt statt verdoppelt).
- **Der Takt hat einen ersten Tag statt eines Wochentags,** weil „alle zwei Wochen“ eine Woche braucht, von der an
  gezählt wird; der Wochentag folgt aus ihm. Gespeichert wird auch die Zeitzone des Geräts der Moderation, damit
  10:00 nach der Umstellung 10:00 bleibt und für jemanden in einer anderen Zone derselbe Moment ist.
- **Zeitzone in der Datei:** TZID mit einer VTIMEZONE, die aus den Zeitzonendaten des Browsers abgeleitet ist (für das
  Jahr des ersten Termins, die Jahresregel gegen die folgenden zehn Jahre geprüft). Grund: RFC 5545 verlangt sie für
  jede TZID, Outlook liest die Definition statt des Namens, Google und Apple kennen den Namen ohnehin. Eine Zone, die
  ihre Regeln dauerhaft geändert hat, bekommt nur den Versatz des ersten Termins.
- **Der Verlauf liegt nicht im Team-Raum** (so stand es in `docs/ANSICHTEN.md`), sondern unter einer eigenen Adresse:
  Eine Tabelle über viele Runden braucht die Breite, und der Raum ist schon lang. Die neueste Runde steht links, damit
  das Handy sie ohne Scrollen zeigt.
- **Nie gefragte Karten** stehen nicht als leere Reihen in der Tabelle, sondern in einem Satz darunter.
- **Der Verlauf zeigt die Maßnahmen nur zum Lesen** mit „Erledigt“ oder „Offen“; abgehakt wird im Raum.
- **Kein Prüfwerkzeug als Abhängigkeit** (A2: jede weitere braucht dein OK). `ical.js` und `icalendar` liefen einmal
  im Scratchpad; im Repo prüfen eigene Tests die Form und die Zeitzonenregeln.

Nicht geprüft: Google Kalender und Outlook (die Datei wurde dort nie importiert), die Wiederholung in Apples Kalender
selbst (Quick Look zeigt nur den ersten Termin), Firefox, Safari, echte Handys, Screenreader, das Zeitfeld außerhalb von
Chromium (Chromium zeigt es in den Tests in 12 Stunden, „10:00 AM“, weil der Testbrowser englisch eingestellt ist),
Zeitzonen mit Regeln, die sich nicht als „n-ter Wochentag“ oder „erster Wochentag ab Tag x“ schreiben lassen, ein Team
mit 200 echten Runden im Browser (nur die Größe der `sync` im Worker), und der Verlauf auf der Vorschau (nicht deployt).

**Vorschau (28.11.2026):** Auf die Frage nach Commit und Deploy sagte der Inhaber zuerst „nein, vorerst nicht“, dann „mach
weiter. committe und deploy, dann auch mit etappe 5“. Committet als `60c6fbd` und deployt. Rauchtest per Skript gegen die
Vorschau: Puls mit drei Antworten, nur Zähler unterwegs, Schließen liefert die Summen; Takt gesetzt (`ack`,
`team.updated`); ein neuer `sync` trägt den Takt und eine Runde im Verlauf, nur Summen, kein Prüfwert und kein
Sitzungsschlüssel; Team gelöscht, danach 404. Die Frage nach `ical.js` als Testabhängigkeit ist unbeantwortet, es
bleibt ohne.

### Etappe 5: Start

Abnahme:

- Startseite und Katalog-Seiten bei 390, 1440 und 2000 px angesehen, hell und dunkel.
- Seite „Wie PulseBeam anonym bleibt“ in beiden Sprachen.
- Rechtstexte mit Platzhaltern, `release:check` verweigert, bis der Inhaber sie füllt.
- Deploy nur auf dein Wort.

**Stand 28.11.2026: gebaut, lokal, nicht committet, nicht deployt** (auch nicht auf die Vorschau). Auftrag des Inhabers:
„mach weiter. committe und deploy, dann auch mit etappe 5“; das deckt den Bau, nicht Commit, Deploy oder die Domain.
`CI=1 PW_PORT=4196 pnpm checks` an der Wurzel endet mit Exit 0, kein Test übersprungen: 112 Tests der geteilten
Regeln, 11 der Kataloge, 90 des Workers in workerd, 116 der App in jsdom (vorher 100), 150 Ende-zu-Ende gegen den Build
(vorher 135).

| Abnahme | Stand |
|---|---|
| Startseite und Katalog-Seiten bei 390, 1440 und 2000 px angesehen, hell und dunkel | **Erfüllt.** Startseite, Team-Check, DevEx-Check, Team-Check englisch, die Seite zur Anonymität deutsch und englisch, je bei 390, 1440 und 2000 px, hell und dunkel, als ganze Seite aufgenommen und angesehen (Scratchpad `pulsebeam-screens-e5/`), dazu der Team-Check ohne Skript. Keine Konsolenzeile, keine fremde Anfrage. In den Bildschirm-Prüfungen (`tests/screens.spec.ts`) mit axe, hell bei 390 und dunkel bei 1440 px: `katalog-team`, `katalog-devex-englisch`, `anonym`, `anonym-englisch` |
| Seite „Wie PulseBeam anonym bleibt“ in beiden Sprachen | **Erfüllt.** `/anonym` und `/en/anonymity`, Typ `read`, ohne Hauptaktion. Acht Garantien, vier Grenzen, der Satz „keine Rechtsberatung“ mit dem Betriebsrat. Liest der Inhaber vor dem Start (7.3). Die Tests je Garantie stehen unten |
| Rechtstexte mit Platzhaltern, `release:check` verweigert | **Erfüllt, mit einer Abweichung (unten).** `pnpm --filter @pulsebeam/web release:check` endet mit Exit 1 und nennt drei Platzhalter: `NOTICE_REVIEWED`, `CLOUDFLARE_SETTINGS_CHECKED`, `REPO_URL`. Die Seiten sagen „Entwurf“ (`tests/legal.spec.ts`) |
| Deploy nur auf dein Wort | **Erfüllt.** Nichts deployt. `scripts/production-deploy.sh` ist für pulsebeam.de fertig und lief nie; geprüft mit `wrangler deploy --dry-run` gegen den Build: Worker `pulsebeam`, Route `pulsebeam.de` als Custom Domain, `DAILY_TEAMS` 80, die Bindungen. Der Build der Vorschau hat weiter keine Route |

**Die Garantien der Seite zur Anonymität und die Tests, die sie halten** (Text in `public.anonymity.guarantees`):

| Garantie | Test |
|---|---|
| Keine Antwort an einem Namen | `apps/worker/test/ws.test.ts` „needs no name, and stores nothing about the person, a given name neither“; `check.test.ts` „names say who is here, never beside a vote“ |
| Im Check keine einzelne Stimme auf dem Server | `check.test.ts` „the storage never holds a single vote, not while the people choose and not after“; `cost.test.ts` „… no vote among them“ |
| Im Puls einzelne Antworten nur bis zum Schluss | `pulse.test.ts` „with three answers: the sums are kept, the answers are gone …“ und „stores a hash under the round, never the session key“ |
| Keine Zwischenstände | `pulse.test.ts` „while a pulse runs, no frame carries a step …“; `check.test.ts` „before the reveal no frame carries a step but to its own voter; after it only sums“ |
| Unter drei Antworten nichts | `pulse.test.ts` „with fewer than 3 answers: nothing is kept …“; `check.test.ts` „below three votes the card shows nothing and stores nothing“ |
| Die Moderation sieht nicht mehr | dieselben beiden Rahmen-Tests: Sie lesen jeden Rahmen auch des Sockets der Moderation |
| Wenig Daten, in der EU, keine Cookies, keine Analyse | Was gespeichert wird: die Tests oben und `cost.test.ts`. Keine Cookies und keine fremde Anfrage: `apps/web/tests/team.spec.ts` „no request goes to another origin and no cookie is set …“ (neu in Etappe 5). **Die EU hält kein Test:** `apps/worker/src/team-stub.ts` fragt die Jurisdiktion „eu“, lokales workerd kann sie nicht; auf Cloudflare ungeprüft |
| Ein Team geht wieder | `retention.test.ts` „deletes the team when the day has come: everyone is told, nothing is left“ und „leaves nothing in the storage: no table, no alarm“; `ws.test.ts` „deletes the team for everyone“. Dass Cloudflares Sicherung einige Tage hält, sagt die Seite, wie die Datenschutzerklärung |

Gebaut:

- **Eine Adresse je Sprache** für die Seiten, die gefunden werden sollen (`apps/web/src/lib/site.ts`): `/team-check`,
  `/devex-check`, `/anonym`, englisch `/en/team-check`, `/en/devex-check`, `/en/anonymity`. Die Adresse entscheidet die
  Sprache der ganzen Seite über einen Klon der i18n-Instanz (`PathLanguage.tsx`, nach RetroBeam); die gespeicherte Wahl
  bleibt, wie sie war. „DE / EN“ im Kopf sind dort Links zur anderen Adresse.
- **Eine Datei je Adresse beim Bau** (`apps/web/src/lib/prerender.ts`, aus `vite.config.ts`): die Hülle der App mit
  Sprache, Titel, Beschreibung, canonical, hreflang (de, en, x-default) und dem Text der Seite. Wer kein Skript ausführt,
  liest alle Karten und findet den Weg zum Anlegen; mit Skript zeichnet die App dieselbe Seite. Text aus einer Quelle
  (`lib/public-content.ts`), App und Bau lesen sie beide. Die Hülle aller anderen Adressen hat weder canonical noch
  Text.
- **Sitemap** für pulsebeam.de beim Bau aus derselben Tabelle, `robots.txt` nennt sie. noindex bleibt für `/t/*` und
  jede workers.dev-Adresse.
- **Katalog-Seiten** mit allen Karten und beiden Polen aus `packages/catalogs`, den fünf des Pulses markiert, wie ein
  Team den Katalog nutzt, dem anderen Katalog; Hauptaktion „Team mit dem Team-Check anlegen“ führt zu
  `/neu?katalog=team`, der Katalog ist dort gewählt.
- **Startseite:** „Zwei Kataloge“ mit Links, „Alle Garantien und Grenzen“ unter der Antwort zur Anonymität; die Sätze
  „folgt mit der nächsten Fassung“ und der Hinweis „Diese Fassung ist der Anfang“ sind weg.
- **Fußzeile:** „Anonymität“ nach den drei Rechtstexten.
- **Produktion:** `wrangler.jsonc` nennt `pulsebeam.de` als Custom Domain (`workers_dev` bleibt an, wie bei IdeaBeam);
  `production-deploy.sh` prüft nach dem Bau zusätzlich Worker, Domain, Tagesbudget, die Dateien der öffentlichen Seiten
  und die Sitemap.
- **Feinschliff:** Ein Test drückt „Link kopieren“ und „Moderationslink kopieren“ und liest die Zwischenablage
  (Chromium); die Erklärung zur Barrierefreiheit nennt alle geprüften Ansichten (bisher nur die aus Etappe 1),
  `STATEMENT_DATE` 2026-11-28; `apps/web/CHECKS.md` auf Etappe 5.
- `docs/ANSICHTEN.md`, `docs/sebaro-luecken.md` (C43 bis C45), `docs/HERKUNFT.md` (RetroBeam `2a5e9bb`, IdeaBeam
  `935fe5a`), `AGENTS.md`.

Anders als geplant:

- **Die Katalog-Seiten haben den Typ `overview`, nicht `read`** (wie `docs/ANSICHTEN.md` sie plante): Eine Lese-Seite
  hat keine Hauptaktion, und sebaros Prüfung der Sicht lehnt eine ab. Die Seite ist die Startseite eines Katalogs.
- **Die Seiten werden beim Bau als Dateien geschrieben,** obwohl RetroBeam und IdeaBeam nur eine Hülle ausliefern (Retro
  Beam setzt hreflang erst per Skript). Grund: Die Katalog-Seiten sind der Suchkanal aus 1.3, und ohne Datei sähe jeder
  Leser ohne Skript an jeder Adresse denselben Titel und keinen Text. Keine neue Abhängigkeit: Zeichenketten statt
  React auf dem Server. Preis: Ein Leser mit Skript sieht beim ersten Laden ohne Startbildschirm kurz den reinen Text,
  bis die App zeichnet.
- **Kein Quellenhinweis auf bekannte Modelle** auf den Katalog-Seiten (8 erlaubte „höchstens eine Quellenangabe“): Die
  Formulierungen sind eigene, und ein Name wie der des bekannten Health-Check-Modells brächte eine fremde Marke auf die
  Seite.
- **Die Angaben des Betreibers in `operator.ts` sind keine Platzhalter.** Name, c/o-Zeile, Straße, Ort und E-Mail
  stehen seit Etappe 1 dort, aus IdeaBeam übernommen (derselbe Betreiber, `docs/HERKUNFT.md`), und zwei Tests lesen
  die E-Mail. Der Auftrag für Etappe 5 sagte, sie als Platzhalter zu führen; geändert habe ich sie nicht (Entscheidung
  an dich, 7.2). `release:check` verweigert trotzdem, wegen der drei übrigen Platzhalter.
- **Die Datenschutzerklärung ist unverändert:** Etappe 5 speichert nichts Neues und sendet nichts Neues.
- **Ein echtes Team zum Probelauf** (7.3, „vor Etappe 5“) hat es nicht gegeben.

Nicht geprüft: Cloudflare selbst liefert die Dateien der Seiten aus (nur `vite preview` mit workerds Behandlung der
statischen Dateien), eine Suchmaschine, eine Linkvorschau, ein Validator für hreflang und Sitemap, Firefox, Safari,
echte Handys, ein Screenreader (auch nicht der Umschalter als Links), die EU-Bindung auf Cloudflare, ein Deploy auf
pulsebeam.de (das Anhängen der Domain kann scheitern; dann bleibt die workers.dev-Adresse), die Texte der neuen Seiten
von jemand anderem als ihrem Autor gelesen.

**Freigabe und Start (28.11.2026).** Antwort des Inhabers auf die Schritte zum Start: „1 ja ist gut / 2 deine empfehlung
setzt du um / 3 mach das bitte und fasse alles zu einem commit zusammen / 4 mach du das jetzt alles für heute / 5 mach
den test!“, zu den Entscheidungen „1 behalten / 2 mach das wie empfohlen“. So gelesen und umgesetzt:

- Die Rechtstexte samt Satz zur Ausnahme vom BFSG sind freigegeben (`NOTICE_REVIEWED` 2026-11-28). Die Angaben des
  Betreibers bleiben in `operator.ts`; die Seiten werden beim Bau als Dateien geschrieben.
- Zone pulsebeam.de: Browser-Integritätscheck ausgeschaltet (nach dem Neuladen geprüft); Bot Fight Mode, AI Labyrinth,
  E-Mail-Verschleierung aus; keine Web-Analytics-Site (`CLOUDFLARE_SETTINGS_CHECKED` 2026-11-28). Die immer aktiven
  Regelsätze von Cloudflare (DDoS, verwalteter Regelsatz) lassen sich im Free-Plan nicht abschalten.
- `REPO_URL` ist das öffentliche Repository `grundhofer/pulsebeam`: ein einziger Commit (Autor noreply), die
  Historie davor im privaten `grundhofer/pulsebeam-archiv` und im lokalen Zweig `historie-bis-start`, wie bei IdeaBeam.
- Zwei Tests umgedreht, die den Stand „noch nicht freigegeben“ festhielten (`src/release-check.test.ts`,
  `tests/legal.spec.ts`). `CI=1 PW_PORT=4197 pnpm checks` grün: 112, 11, 90, 116 und 150 Tests, keiner übersprungen.

---

## 6 Was die Streuung heißt (Vorschlag)

Die Stufen zählen als 1, 2, 3. **Uneinig**, wenn mindestens ein Viertel „gut“ und mindestens ein Viertel
„schlecht“ gewählt hat. **Gemischt**, wenn zwei Stufen je mindestens ein Viertel haben, aber nicht beide Enden.
Sonst **einig**. Sortiert wird nach der Standardabweichung, bei Gleichstand nach dem Anteil „schlecht“. Die Regel
ist eine reine Funktion mit Tabellentests und kann sich nach echten Runden ändern.

---

## 7 Risiken und offene Fragen

### 7.1 Risiken

| Nr. | Risiko | Gegenmittel |
|---|---|---|
| R1 | **Niemand braucht es.** Der Prüfer vom September hat genau das gesagt | Die drei Hebel aus 1.3. Früh echte Teams: dein eigenes Umfeld, Hinweis in RetroBeam. Nach acht Wochen Betrieb zählen, wie viele Teams einen zweiten Puls machen |
| R2 | **Kleine Teams sind nicht anonym** | Offener Hinweis beim Anlegen unter 5 Personen, Schwelle nicht unter 3, keine Zwischenstände |
| R3 | **Doppelte Stimmen** | Hash je Browser und Runde, Teamgröße als Vergleich, Hinweis bei Überzahl |
| R4 | **Die Fragen taugen nicht.** Schlecht formulierte Karten machen jeden Verlauf wertlos | Kataloge als Daten, leicht zu ändern. Vor dem Start einmal mit einem echten Team durchspielen |
| R5 | **Versprechen zur Anonymität geht zu weit**, etwa gegenüber einem Betriebsrat | Garantien genau so formulieren, wie der Code sie hält. Ein Test je Garantie. Inhaber liest die Seite |
| R6 | **Stimmen im Socket-Anhang** tragen nicht (Größe, Hibernation, Wiederverbinden) | Test zu Beginn von Etappe 3. Plan B: eine Zeile je Person und Karte, gelöscht beim Aufdecken, rund 160 Zeilen mehr je Check |
| R7 | **Der Alarm hat nur einen Platz** | Frist und Löschfrist als gespeicherte Zeitpunkte, der Alarm auf den früheren, nach jedem Feuern neu gesetzt. Test mit beiden |
| R8 | **Name und Marke.** Registerrecherche vom 27.11.2026 (DPMA, EUIPO TMview, WIPO, USPTO): keine eingetragene Marke „PulseBeam“ oder „Pulse Beam“ mit Wirkung für Deutschland, die frühere „Pulse Beam“ (T & K, Kl. 9) ist abgelaufen bzw. gelöscht. Klanglich nah und lebend: Unionsmarke „PulseBeat“ (EM 018975464, Sportstech, Kl. 9/41/42). Das WebRTC-Projekt „PulseBeam“ hat keine Marke angemeldet | Restrisiko gering bis mittel. Keine eigene Markenanmeldung ohne Prüfung. Nicht geprüft: Werktitel, Firmennamen, unveröffentlichte Anmeldungen. Keine anwaltliche Kollisionsprüfung |
| R11 | **Der Verlauf hängt am Link.** Geht der Moderationslink verloren, ist die Moderation weg. Wer den Team-Link hat, sieht den ganzen Verlauf | „Meine Teams“ im Browser wie „Meine Wände“, Markdown-Export. Der Verlauf enthält nur Summen. Link erneuern in v0.2 |
| R9 | **Wiedererkennbarkeit an den Themen bekannter Modelle** | Eigene Formulierungen, kein fremder Name, keine fremden Karten (8) |
| R10 | **Das Konto teilt sich die Limits** mit RetroBeam und IdeaBeam | Tagesbudget je Produkt, Kostentest |

### 7.2 Fragen an dich

**Entschieden am 27.11.2026:** Auf die fünf Fragen hat der Inhaber mit „ja, lass loslegen“ geantwortet. So gelesen:
alle fünf Empfehlungen angenommen, Etappe 1 freigegeben. Die Domain kauft nur der Inhaber, nach der Prüfung der
Markenregister. Ein Deploy, auch die Vorschau, braucht weiter sein ausdrückliches Wort.

**Domain (27.11.2026):** Nach der Registerrecherche (7.1, R8) sagte der Inhaber „lass uns pulsebeam.de schnappen“.
Der Inhaber hat sie bei netcup bestellt (Inklusivdomain des Webhostings); DENIC meldet sie seit 27.11.2026, 22:54. Auf
sein Wort („1 ja mach das für mich, 2 ja mach das, 3 ja“): Zone `pulsebeam.de` im persönlichen Cloudflare-Konto (Free),
ohne DNS-Import; `www` als A 192.0.2.1 über Cloudflare mit der Weiterleitung „Redirect from WWW to root“ wie bei
ideabeam.de; E-Mail-Verschleierung aus, Bot Fight Mode aus, AI Labyrinth aus, Browser-Integritätscheck an, keine
Web-Analytics-Site; bei netcup das Nameserver-Set „Cloudflare“ (`meiling`, `ray`), DENIC meldet es. Keine Mail-Einträge.
Der Worker hängt noch nicht an der Domain: das ist Etappe 5 und braucht das Wort des Inhabers. Nachgesehen am
28.11.2026, nach der Aktivierung der Zone (die Nameserver antworten mit Cloudflare): Cloudflare hat keine
Web-Analytics-Site für pulsebeam.de angelegt. Offen für `CLOUDFLARE_SETTINGS_CHECKED`: Der Browser-Integritätscheck ist
an (wie bei ideabeam.de) und kann Challenge-Seiten zeigen, die Datenschutzerklärung sagt „keine Challenge-Seiten“.

| Nr. | Frage | Empfehlung | Pro | Contra |
|---|---|---|---|---|
| 1 | **Name und Adresse.** pulsebeam.de ist laut DENIC frei, pulsebeam.app laut RDAP vermutlich frei, .com (seit 2018, wohl Händler) und .io sind vergeben. **Es gibt ein aktives Open-Source-Projekt „PulseBeam“** (WebRTC-Server in Rust, pulsebeam.dev, 70 Sterne). Eine Marke „PulseBeam“ fand die Websuche nicht, die Register sind nicht durchsucht | Name behalten, Markenregister (DPMA, EUIPO) prüfen, dann pulsebeam.de kaufen. Bis dahin workers.dev | Anderer Markt (Video-Infrastruktur statt Team-Werkzeug), passt in die Beam-Reihe, .de frei | Wer „PulseBeam“ sucht, landet zuerst beim WebRTC-Projekt. Das ist schlecht für den Suchkanal aus 1.3 |
| 2 | **Freitext in v0.1?** Ein anonymer Kommentar je Karte | Nein, erst v0.2 | Schreibstil verrät niemanden, weniger Missbrauch, kleinerer Umfang | Ohne Text fehlt das „Warum“. Das kommt im Live-Check aus dem Gespräch, im Puls fehlt es |
| 3 | **Geteiltes Paket** für die Teile aller Beams | Jetzt kopieren, nach dem Start von PulseBeam entscheiden | Laufende Produkte bleiben unberührt, PulseBeam startet schneller | Vierte Kopie derselben Teile, Fehler müssen viermal behoben werden |
| 4 | **Schwelle**: ab wie vielen Antworten gibt es ein Ergebnis? | 3, mit Hinweis unter 5 | Auch kleine Teams können es nutzen | Bei 3 bis 4 Antworten können Kolleginnen und Kollegen auf Einzelne schließen |
| 5 | **Namen im Check?** | Freiwillig, nur als Anwesenheit | Man sieht, wer da ist, wie bei RetroBeam | Ein Name auf dem Bildschirm kann das Gefühl von Anonymität schwächen, auch wenn er an keiner Stimme hängt |

**Offen aus Etappe 5 (28.11.2026):**

| Nr. | Frage | Empfehlung | Pro | Contra |
|---|---|---|---|---|
| 6 | **Angaben des Betreibers in `operator.ts`:** sie stehen seit Etappe 1 aus IdeaBeam drin; der Auftrag für Etappe 5 wollte Platzhalter | Stehen lassen, beim Freigeben der Rechtstexte mitprüfen | Derselbe Betreiber, dieselbe Anschrift wie auf ideabeam.de; nichts doppelt zu tippen | Die Daten stehen im Repository (und seit `77d21a1` in seiner Geschichte); vor einem öffentlichen Repository gehört das geprüft |
| 7 | **Dateien je Adresse beim Bau** für die Katalog-Seiten und die Seite zur Anonymität | Behalten | Suchmaschinen und Linkvorschauen sehen Titel, Sprache und Text ohne Skript | Ein zweiter Zeichner des Textes (als Zeichenketten), den Tests gleich halten müssen; kurzer Wechsel vom reinen Text zur App beim Laden |

### 7.3 Noch offen

| Was | Wann |
|---|---|
| Dein Startzeichen für Etappe 1 | Gegeben am 27.11.2026 („ja, lass loslegen“) |
| Privates GitHub-Repository | Auf dein Wort |
| Die Seite „Wie PulseBeam anonym bleibt“ und die Rechtstexte liest der Inhaber | Vor dem Start. Seit Etappe 5 gebaut: `/anonym` und `/en/anonymity`, der Text in `apps/web/src/i18n/*.json` unter `public.anonymity`; **der Inhaber liest vor dem Start** |
| Die Katalog-Seiten (`/team-check`, `/devex-check`, englisch unter `/en/`) liest der Inhaber | Vor dem Start |
| Ein echtes Team zum Probelauf | Vor dem Start (geplant vor Etappe 5, nicht geschehen) |
| Das Zeichen des Produkts | Platzhalter zum Start, wie bei IdeaBeam |

---

## 8 Nicht geprüft

- Ob Cloudflare gelöschte Zeilen als geschriebene zählt (3.5, Annahme: ja).
- Ob Stimmen im Socket-Anhang die Hibernation und ein Wiederverbinden so überstehen, wie der Plan es braucht (R6).
- Rechte an bekannten Modellen: Am Squad-Health-Check-Modell (Kniberg und Lindwall, 2014) steht nur „© Spotify AB“,
  keine Lizenz, und „Spotify“ ist eine Marke. Die Fragen der DevEx- und SPACE-Artikel stehen unter ACM-Copyright.
  Frei sind die Ideen (Feedbackschleifen, kognitive Last, Flow). Darum eigene Formulierungen, kein fremder Name im
  Produkt, höchstens eine Quellenangabe auf der Katalog-Seite.
- Markenregister für „PulseBeam“.
- Ob die Kalenderdatei in allen drei großen Kalendern gleich ankommt.
- Bedarf: kein einziges Gespräch mit einem Team, das so ein Werkzeug sucht.
