# Ansichten

Jede Ansicht mit ihrem Sichttyp aus sebaros `design/views.md` und ihrer Hauptaktion. Stand: Etappe 5 (PLAN.md 5), im
Aussehen von sebaro v5 (unten).
Der Grund, warum es das Produkt gibt, ist der **Check live** (Kernsicht, PLAN.md 3.6), gebaut mit Etappe 3.

| Ansicht | Adresse | Typ | Hauptaktion | Gebaut |
|---|---|---|---|---|
| Start | `/` | `overview` als Startseite | „Team anlegen“ | Etappe 1 |
| Team anlegen | `/neu` | `form` | „Team anlegen“, ohne Namen wartend „Erst Namen eingeben“ | Etappe 1 |
| **Team-Raum** | `/t/:id` | `state-empty` („Noch keine Runde“), sonst `overview` | je Rolle und Stand, siehe unten; nach neuer Fassung „Neu laden“ | Etappe 1, Puls in Etappe 2 |
| Team-Raum lädt | `/t/:id` | `state-loading` | keine | Etappe 1 |
| Unbekanntes oder gelöschtes Team, Raum voll | `/t/:id` | `state-error` | keine | Etappe 1 |
| Team-Raum ließ sich nicht öffnen | `/t/:id` | `state-error` | „Noch mal versuchen“ | Etappe 1 |
| Meine Teams | `/teams` | `list`, leer: `state-empty` | „Team anlegen“ | Etappe 1 |
| Einstellungen | `/einstellungen` | `settings` | keine | Etappe 1 (Starter) |
| Lizenzen | `/lizenzen` | `about` | keine | Etappe 1 (Starter) |
| Impressum, Datenschutz, Barrierefreiheit | `/impressum`, `/datenschutz`, `/barrierefreiheit` | `read` | keine | Etappe 1, Texte als Entwurf |
| Unbekannte Adresse | jede andere | `state-error` | keine | Etappe 1 (Starter) |
| Katalog-Seiten | `/team-check`, `/devex-check`, englisch `/en/team-check`, `/en/devex-check` | `overview` als Startseite eines Katalogs (nicht `read`: eine Lese-Seite hat keine Hauptaktion, und sebaros Prüfung der Sicht lehnt eine ab) | „Team mit dem Team-Check anlegen“ (`/neu?katalog=team`) | Etappe 5 |
| Puls beantworten | `/t/:id/puls` | `flow` | „Weiter: Frage 2“, am Ende „Absenden“, ohne Wahl wartend „Erst eine Stufe wählen“ | Etappe 2 |
| Danke nach dem Beantworten | `/t/:id/puls` | `result` | „Zurück zum Team“ | Etappe 2 |
| Kein Puls läuft | `/t/:id/puls` | `state-empty` | „Zurück zum Team“ | Etappe 2 |
| Puls starten | `/t/:id/puls/neu` | `form` | „Puls starten“ | Etappe 2 |
| Puls starten, nicht möglich (Mitglied, oder es läuft schon einer) | `/t/:id/puls/neu` | `state-error` | „Zurück zum Team“ | Etappe 2 |
| **Check live** (Kernsicht) | `/t/:id/check` | eigene Form aus sebaro-Teilen (Bauteil „Collaboration“), als `tool` ausgewiesen | Mitglied: keine (wählen ist die Handlung, `noPrimary`); Moderation: „Aufdecken“, dann „Nächste Karte“, nach der letzten Karte „Check beenden“ | Etappe 3 |
| Kein Check läuft | `/t/:id/check` | `state-empty` | „Zurück zum Team“ | Etappe 3 |
| Ergebnis einer Runde (Puls oder Check) | `/t/:id/runde/:round` | `result` | „Als Markdown sichern“ | Etappe 2, für den Check erweitert in Etappe 3 |
| Runde unbekannt oder mit zu wenigen Antworten | `/t/:id/runde/:round` | `state-error` | „Zurück zum Team“ | Etappe 2 |
| Verlauf | `/t/:id/verlauf` | `history` | keine (`noPrimary`); „Verlauf als Markdown sichern“ als zweite Taste | Etappe 4 |
| Noch kein Verlauf | `/t/:id/verlauf` | `state-empty` | „Zurück zum Team“ | Etappe 4 |
| Takt festlegen | `/t/:id/takt` | `form` | „Sichern“ | Etappe 4 |
| Takt festlegen, nicht möglich (Mitglied) | `/t/:id/takt` | `state-error` | „Zurück zum Team“ | Etappe 4 |
| Wie PulseBeam anonym bleibt | `/anonym`, englisch `/en/anonymity` | `read` | keine (`noPrimary`) | Etappe 5 |

## Das Aussehen (sebaro v5)

- **Flächen statt Linien:** Listen, Karten, Tabelle und jeder Bereich des Raums stehen auf einer Kachel, die Überschrift
  darüber. Keine Haarlinien zwischen Zeilen.
- **Hauptaktion unten rechts,** am Ende der Spalte des Inhalts, auf dem Handy über die ganze Breite; die Fußzeile bleibt
  das Letzte. Nur sie trägt Licht: ruhig, solange noch Antworten ausstehen („Jetzt schließen“, „Aufdecken“), sonst
  bereit, nach dem Absenden kurz stark. Fehlt etwas, wartet sie ohne Licht und sagt, was fehlt; ein Druck führt dorthin.
- **Die Spur** (`sb-spur`, die eine Linie in der App-Farbe) steht nur im Team-Raum, während ein Puls läuft: „3 von 7“
  mit „haben geantwortet“. Ihr Ganzes ist die Teamgröße und steht fest. Bei mehr Antworten als Personen und im Check
  live, wo das Ganze die gerade Anwesenden sind, steht nur der Satz, keine Linie.
- **Ergebnisse und Stufen** bleiben grau auf der ruhigen Spur, nie in der App-Farbe und nie in einer Farbe für gut
  oder schlecht.
- **Entfernen mit „Rückgängig“:** „Aus der Liste entfernen“ (Meine Teams) und „Takt entfernen“ wirken sofort, die Meldung
  bringt alles zurück. „Team löschen“, „Jetzt schließen“ und „Check beenden“ fragen weiter zuerst.

## Die Seiten, die gefunden werden sollen (Etappe 5)

- **Eine Adresse je Sprache** (`src/lib/site.ts`), anders als jede andere Seite der App: Die Adresse entscheidet die
  Sprache der ganzen Seite, Kopf und Fußzeile eingeschlossen, ohne die gespeicherte Wahl zu ändern
  (`PathLanguage.tsx`). „DE / EN“ im Kopf sind dort Links zur anderen Adresse. Der Build schreibt für jede Adresse eine
  eigene Datei mit Sprache, Titel, Beschreibung, canonical, hreflang und dem Text (`src/lib/prerender.ts`); mit Skript
  zeichnet die App dieselbe Seite an ihre Stelle.
- **Katalog-Seite** (eine Spalte, Kopf der Seite): oben der Name groß, darunter wofür der Katalog ist und wie eine Karte
  aufgebaut ist; „Die 10 Karten“ als Zeilen wie im Team-Raum (Titel, Marke „im Puls“, die zwei Pole); „So nutzt ihr den
  Team-Check“ mit den fünf Karten des Pulses, dem Check und der Schwelle, Link zu „Wie PulseBeam anonym bleibt“; „Der
  andere Katalog“ mit Link. Hauptaktion „Team mit dem Team-Check anlegen“, darunter „Kein Konto nötig …“.
- **Wie PulseBeam anonym bleibt** (`read`, eine Spalte): ein Satz vorweg, dann „Was der Server garantiert“ (acht
  Garantien als Überschrift und Satz), „Was er nicht garantieren kann“ (vier Grenzen), „Keine Rechtsberatung“ mit dem
  Satz zum Betriebsrat und dem Link zur Datenschutzerklärung. Keine Hauptaktion.
- **Startseite:** neu der Abschnitt „Zwei Kataloge“ mit einem Link je Katalog-Seite, und unter der Antwort „Wie anonym
  ist es wirklich?“ der Link „Alle Garantien und Grenzen“. Die Sätze „folgt mit der nächsten Fassung“ sind weg.
- **Fußzeile jeder Seite:** nach den drei Rechtstexten „Anonymität“, zur Adresse in der Sprache der Seite; nach „GitHub“
  „Vom selben Entwickler“ mit RetroBeam und IdeaBeam.

## Verlauf und Takt (Etappe 4)

- **Verlauf** (`history`, eine Spalte mit dem Kopf der Seite und „Zurück“ zum Raum, wie das Ergebnis einer Runde): oben
  groß „3 Runden seit 05.10.2026“, darunter, wie viele davon ein Ergebnis haben, wenn eine zu wenige Antworten hatte,
  und ein Satz, wie die Tabelle zu lesen ist. Dann eine Tabelle (sebaros `sb-table` in `sb-table-wrap`, benannt,
  fokussierbar, scrollt auf dem Handy zur Seite): eine Zeile je Karte, die eine Runde gefragt hat, in der Reihenfolge
  des Katalogs; eine Spalte je Runde, die neueste links, Puls und Check gemeinsam. Eine Zelle zeigt „3 · 1 · 1“ (gut ·
  geht so · schlecht; ein Screenreader liest den Satz „3 gut, 1 geht so, 1 schlecht“) und die Streuung als Wort, „zu
  wenige“ oder einen Strich („nicht gefragt“). Die Frage bleibt beim Scrollen links stehen. Darunter die nie gefragten
  Karten, die Maßnahmen mit „Erledigt“ oder „Offen“ (nur lesen; abgehakt wird im Raum), und „Verlauf als Markdown
  sichern“ als zweite Taste: Ein Verlauf hat keine Hauptaktion.
- **Takt festlegen** (`form`, nur die Moderation): Wochentag, wie oft (jede Woche bis alle vier Wochen), Uhrzeit. Die
  Hilfe nennt die Zeitzone des Geräts und den ersten Termin. „Takt entfernen“ als Textaktion, wenn einer gesetzt ist; die
  Meldung danach bietet „Rückgängig“.
- **Im Team-Raum:** Ohne laufende Runde sagt der Stand „Nächster Puls: Montag, 30. November um 10:00“. Ein Bereich
  „Takt“ nennt den Rhythmus („Alle 2 Wochen am Montag um 10:00“, die Zeitzone nur, wenn sie nicht die des Geräts ist)
  und hat „Kalenderdatei sichern“ für alle; für die Moderation „Takt ändern“ als Textaktion. Ohne Takt sieht
  ein Mitglied den Bereich nicht, die Moderation sieht einen Satz und „Takt festlegen“. Unter „Runden“ steht
  „Verlauf ansehen“.

## Der Check live (Etappe 3)

- **Kopf:** der des Raums (A6), mit dem Namen des Teams als Titel; der Tab sagt „Check · Team Nord“.
- **Stand oben, groß (A7):** beim Wählen „Karte 3 von 10 · 5 von 6 haben gewählt“ (Zahlen, nie wer), nach dem
  Aufdecken „Aufgedeckt: uneinig“ oder „Aufgedeckt: zu wenige Stimmen“. Darunter wie viele da sind und, wer einen
  Namen gegeben hat, die Namen („Mit Namen: Anna und Ben“), nie neben einer Wahl. Für die Moderation die Tasten.
- **Die Karte:** die Schritte der Karten als Zahlen, der Titel, die zwei Pole.
- **Beim Wählen:** die drei Stufen als Radiogruppe mit Zeichen und Wort, darunter die eigene Wahl („Deine Wahl:
  Schlecht. Bis zum Aufdecken kannst du sie ändern.“) oder dass niemand sie sieht. Die Moderation hat als Textaktionen
  „Karte überspringen“ und „Check beenden“.
- **Nach dem Aufdecken:** die Streuung als Wort und die Summen als Anteilszeilen (Bauteil „Chart“, wie im Ergebnis),
  unter drei Stimmen „Zu wenige Stimmen“. Eine Ansage sagt die Summen einmal („Aufgedeckt: 4 gut, 0 geht so, 3
  schlecht, uneinig“). Die Moderation hält eine Maßnahme zu dieser Karte fest (höchstens drei je Check).
- **Name:** freiwillig, „Zeigen“ schickt ihn mit dem nächsten Beitritt; er lebt nur im Socket.
- **Hauptaktion:** nur die Moderation, über der Fußzeile; Tasten A (Aufdecken) und N (Nächste Karte).
- **Ende:** „Check beenden“ fragt zuerst; danach geht die Ansicht zum Ergebnis der Runde, das die Karten mit zu wenigen
  Stimmen nennt und die Maßnahmen zum Abhaken zeigt.

## Der Team-Raum seit Etappe 3

- **Ein Check läuft:** Stand „Check läuft · Karte 3 von 10“, Hauptaktion für alle „Zum Check“.
- **„Check starten“** steht für die Moderation in einem eigenen Bereich „Check im Quartal“ als zweite Taste,
  solange keine Runde läuft; die Hauptaktion bleibt „Puls starten“, weil der Puls der häufige Takt ist (PLAN.md 1.3).
  Läuft ein Puls, sagt der Bereich, dass kein Check starten kann.
- **Maßnahmen:** die Maßnahmen der Checks, die neueste zuerst, mit einem Kästchen zum Abhaken für alle.
- **Runden:** „Check vom …“ neben „Puls vom …“.

## Der Team-Raum seit Etappe 2

- **Stand oben, groß (A7):** je nach Lage
  - es läuft ein Puls: „Puls läuft bis Freitag, 4. Dezember um 12:00“, darunter die Spur „3 von 7 haben geantwortet“
    (eine Zahl, nie wer), bei mehr Antworten als Personen der Hinweis dazu, dann je Rolle der nächste Schritt;
  - der letzte Puls ist vorbei: „Letzter Puls vom 20.11.2026“, darunter Antworten, die uneinigste Karte und
    „Ergebnis ansehen“;
  - der letzte Puls hatte zu wenige Antworten: „Zu wenige Antworten, nichts gespeichert“;
  - noch nichts: „Noch keine Runde“.
- **Hauptaktion je Rolle:** Mitglied mit laufendem Puls „Puls beantworten“, nach dem eigenen Beantworten „Antwort
  ändern“; Mitglied ohne Puls „Link kopieren“. Moderation ohne Puls „Puls starten“, mit Puls „Jetzt schließen“ (fragt
  zuerst, und sagt bei weniger als drei Antworten, dass nichts bleibt); „Selbst antworten“ steht dann im Bereich der
  Moderation. Wo „Link kopieren“ nicht die Hauptaktion ist, steht es im Kopf.
- **Runden:** die vergangenen Runden, die neueste zuerst; eine geschlossene führt zu ihrem Ergebnis.

## Der Team-Raum in Etappe 1

- **Kopf:** der des Raums (A6): Zeichen und Name als Weg zum Start, der Name des Teams als Titel, „Mehr“ mit
  „Hell oder Dunkel“, Sprache; für die Moderation zuerst „Moderationslink kopieren“, zuletzt „Team löschen“.
- **Stand oben, groß (A7):** „Noch keine Runde“, darunter Katalog, Teamgröße und wie viele gerade da sind, dann der
  nächste Schritt je Rolle. Bei weniger als fünf Personen der Satz zur Anonymität kleiner Teams.
- **Moderation** (nur mit dem Admin-Token): wann sich das Team löscht, „Behalten“, „Team löschen“ (fragt zuerst).
- **Die Karten** des Katalogs mit ihren zwei Polen; die fünf des Pulses markiert.
- **Aktionszone über der Fußzeile:** „Link kopieren“.

Die vier Zustände: lädt (`state-loading`), leer („Noch keine Runde“, `state-empty`), Fehler (unbekannt, gelöscht,
voll, ließ sich nicht öffnen), und der Inhalt selbst gibt es in Etappe 1 noch nicht: Er kommt mit dem ersten Puls.
