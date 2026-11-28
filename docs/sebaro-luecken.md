# sebaro: Lücken und entschiedene Abweichungen

Was sebaro für PulseBeam fehlt, wo eine Regel nicht passt, und was der Inhaber dazu entschieden hat. Gebaut wird hier
nichts in sebaro: Ein fehlendes Bauteil entsteht neben der Kopie und bekommt hier eine Zeile. Was zurück in Blueprint
oder Starter soll, wird erst mit dem Inhaber besprochen. Die Nummern der übernommenen Abweichungen sind IdeaBeams
(`docs/sebaro-luecken.md` bei `1aa7e4c`), damit sie sich vergleichen lassen.

## Entschiedene Abweichungen

| Nr. | Regel | Abweichung | Entschieden |
|---|---|---|---|
| A1 | Bauplan der Web-App, „When it does not fit“: kein eigener Server, keine geteilten Daten | PulseBeam hat einen Worker und ein Durable Object je Team, nach der Bauart von RetroBeam und IdeaBeam | Inhaber, mit dem Plan vom 2026-11-27 (PLAN.md 3.1, „ja, lass loslegen“). Bei IdeaBeam: Inhaber, Auftrag vom 2026-11-21 |
| A2 | Bauplan der Web-App: jede weitere Abhängigkeit braucht ein OK | Benutzt werden `partysocket`, `zod`, `hono`, `wrangler`, `@cloudflare/vite-plugin`, `@cloudflare/vitest-pool-workers`, dieselben wie bei IdeaBeam und mit dem Plan freigegeben (PLAN.md 3.7: „Neu gegenüber IdeaBeam: nichts geplant“). Jede darüber hinaus braucht wieder ein OK | Inhaber, mit dem Plan vom 2026-11-27. Bei IdeaBeam: Inhaber, mit dem Plan (IdeaBeams PLAN.md 3.2, 3.8) |
| A6 | Web-App (`design/platforms/webapp.md`): der App-Rahmen mit der Navigation am Rand und „Mehr“ in der Kopfleiste; die Hauptaktion nur in der Aktionszone | Ein Rahmen wie eine Website, nach RetroBeams Bauart, übernommen von IdeaBeam (dort von FokusBeam): Jede Seite, die kein Team-Raum ist, trägt sebaros Kopf der Seite und ihren Inhalt in einer Spalte in der Mitte; der Team-Raum hat einen eigenen Kopf mit „Mehr“. Die Fußzeile ist immer das Letzte, die Aktionszone steht über ihr. Der Start ist eine Startseite mit der Hauptaktion im Text; dieselbe Aktion steht am Ende noch einmal als Umriss | Inhaber, 2026-11-22, zu FokusBeams erster Oberfläche: „der Button muss über dem Footer sein. Diese Zeile muss eigentlich immer ganz unten sein mit Datenschutz und Impressum. Sollte es nicht eine Start- oder Landingpage wie bei RetroBeam geben?“ Für PulseBeam übernommen mit PLAN.md 3.6 |
| A7 | Zusammenarbeit: der Zustandssatz steht in der Aktionszone | Der Stand des Teams steht oben im Team-Raum, in der Größe einer Überschrift. Die Aktionszone trägt nur eine Hauptaktion | abgeleitet aus dem Wort des Inhabers vom 2026-11-22 zu FokusBeam („irgendwie gibt es keine Möglichkeit zu starten … wenig durchdachte UI“); für PulseBeam übernommen mit PLAN.md 3.6 („Stand groß oben“) |
| A11 | A6: die Fußzeile steht bei wenig Inhalt am unteren Rand des Fensters | Bei IdeaBeam folgt die Fußzeile auf der Wand direkt unter dem Fenster, einen Scroll weit, damit die Fläche Höhe bekommt. **In PulseBeam gilt A11 noch nicht:** Der Team-Raum hat keine Fläche und ist eine Spalte wie jede andere Seite; die Fußzeile steht bei wenig Inhalt am unteren Fensterrand. Die Zeile ist übernommen, weil der Check live (Etappe 3) eine Fläche bekommen kann | IdeaBeam: abgeleitet aus dem Auftrag zu Etappe 2; dem Inhaber noch nicht vorgelegt |

## Fehlende Bauteile

| Nr. | Was fehlt | Hier gebaut |
|---|---|---|
| C2 | Eine Taste, die kopiert und „Kopiert“ zwei Sekunden lang in sich selbst zeigt (Kernregel 14) | `src/components/CopyKey.tsx` aus IdeaBeam; neu die Form als Hauptaktion (`primary`) für die Aktionszone des Team-Raums |
| C3 | Ein Rahmen für eine Web-App mit Startseite (A6) | `src/components/View.tsx` aus IdeaBeam |
| C4 | Ein Platz für den Stand einer gemeinsamen Ansicht, größer als der Zustandssatz der Aktionszone (A7) | die Klasse `app-state` aus IdeaBeam |
| C6 | Die segmentierte Auswahl hat Styles, aber kein React-Bauteil | `src/components/Segmented.tsx` aus IdeaBeam, für den Farbton in „Einstellungen“ |
| C7 | Das Bild eines Team-Raums auf der Startseite | die Klasse `app-preview` aus IdeaBeam, mit Beispieldaten eines Pulses |
| C8 | Eine Listenzeile, die als Ganzes ein Link ist, mit eigenem Menü am Ende | die Klasse `app-row-tool` aus IdeaBeam („Meine Teams“) |
| C36 | Eine Auswahl im Formular, deren Zeilen einen Satz unter dem Namen tragen (der Fragenkatalog) | die Klassen `app-catalogue*`, nach IdeaBeams Auswahl einer Methode |
| C38 | Anteilszeilen des Bauteils „Chart“ (`SbShareRows`): Die Kopie bringt das Paket der Diagramme nicht mit | die Klassen `app-share*` im Ergebnis einer Runde: Wort, Zahl als Text, grauer Balken auf grauer Spur, eckige Enden, feste Reihenfolge gut, geht so, schlecht. Die Breite setzt React über das CSSOM (kein `style`-Attribut, das die Content-Security-Policy verbietet) |
| C39 | Zeichen für die drei Stufen der Skala und für die Veränderung einer Karte | `src/lib/levels.ts`: Pfeil hoch, Strich, Pfeil runter aus dem Sprite der Kopie, immer neben dem Wort (Kernregel 17) |
| C40 | Der Ablauf in Schritten hat Styles für die Schritte (`sb-progress__steps`), aber kein React-Bauteil | die Liste in `src/pages/PulseAnswer.tsx`; bei mehr als vier Schritten Nummern statt Wörtern, wie das Bauteil „Steps“ es beschreibt. Das Skript, das bei Platzmangel nur das Wort des aktuellen Schritts zeigt, ist nicht eingebunden |
| C37 | Ein Bereich der Moderation in einer gemeinsamen Ansicht, mit Satz und zwei Aktionen (eine davon gefährlich) | die Klassen `app-moderation` und `app-moderation__actions`; die Aktionen sind die der Kopie (`sb-secondary-action`, `sb-danger-action--outlined`) |
| C41 | Eine Tabelle, deren erste Spalte beim seitlichen Scrollen stehen bleibt, mit Zellen aus zwei Zeilen (Zahlen und Wort) | die Klassen `app-history*` um sebaros `sb-table` und `sb-table-wrap` im Verlauf: die Zeilenköpfe `position: sticky` auf dem Hintergrund der Seite. Der scrollende Kasten ist `position: relative`, weil die unsichtbaren Wörter der Zellen (`sb-visually-hidden`, absolut positioniert) sonst die Seite verbreitern; das fand die Prüfung „page scrolls sideways“ bei 390 px |
| C42 | Ein Bereich mit Überschrift, Satz und einer umrandeten Aktion, der nicht der Moderation gehört | die Klasse `app-area`, dieselbe Form wie `app-moderation` (C37), für den Takt im Raum und „Verlauf als Markdown sichern“ |
| C43 | Eine Seite mit einer Adresse je Sprache in einer Web-App mit gespeicherter Sprache: die Kopie hat den Umschalter als Links und das Verhalten von `theme-init.js` ohne `data-sb-language`, aber kein Bauteil, das die Seite selbst in der Sprache der Adresse zeichnet | `src/components/PathLanguage.tsx` (nach RetroBeam) und die Links-Form von `.sb-language-switch` in `SiteHeader.tsx` |
| C44 | Text einer Seite für einen Leser ohne Skript (Suchmaschine, Linkvorschau): der Starter liefert eine leere Hülle für jede Adresse | `src/lib/prerender.ts`, vom Plugin in `vite.config.ts` beim Bau aufgerufen: je Adresse eine Kopie der Hülle mit Sprache, Titel, Beschreibung, canonical, hreflang und dem Text |
| C45 | Abstand zwischen den Teilen einer Lese-Seite in einer Spalte, ohne die Linie und das Polster von `sb-section` der breiten Startseite | die Klasse `app-public__part` |

## Das Zeichen

Vorläufig: eine Pulslinie als Strich, in der Kachelgruppe `collaboration` wie IdeaBeam. Der Inhaber hat kein Zeichen
gewählt (PLAN.md 7.3).
