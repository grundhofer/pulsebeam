// accessibility.de.tsx: the German accessibility statement. Its frame is IdeaBeam's statement at 1aa7e4c, there from
// RetroBeam's (docs/HERKUNFT.md): WCAG 2.2 AA as the target, not as a result (sebaro ZUG-01); every check with one of
// the four state words (sebaro HAL-04: bestanden, offen, übersprungen with its reason, nicht bestanden), only checks
// that ran say „bestanden“, screen readers and real devices stay „offen“ until they ran (ZUG-08); no conformance
// claimed, only „teilweise“ with the list. What it says about PulseBeam is stage 1's, held against tests/ and
// apps/web/CHECKS.md. The sentence on the BFSG exception is IdeaBeam's (the owner's statement there, 2026-11-26); for
// PulseBeam the owner has not said it yet, which is one more reason the page is a draft (NOTICE_REVIEWED). No lawyer
// has read it. Change it together with accessibility.en.tsx, and whenever a check is added or a limitation is found or
// removed (then STATEMENT_DATE too).
import { name as app } from "../../sebaro.product.json";
import { OperatorBlock } from "./parts";

export function AccessibilityDe() {
  return (
    <>
      <p>
        Diese Seite beschreibt, wie sich {app} ohne Maus, mit einem Screenreader, mit großer Schrift oder mit weniger
        Bewegung benutzen lässt, was dafür geprüft wurde und was nicht. Nach Angabe des Betreibers fällt {app} unter
        eine Ausnahme des Barrierefreiheitsstärkungsgesetzes (BFSG). Diese Erklärung wird freiwillig veröffentlicht;
        Barrieren kannst du trotzdem melden (siehe „Barrieren melden“).
      </p>

      <h2>Was {app} ist</h2>
      <p>
        {app} ist ein anonymer Team-Check. Eine Person legt ein Team an und teilt den Link; alle anderen öffnen den
        Team-Raum ohne Konto und ohne Namen. Im Team-Raum beantworten alle einen Puls, wann es ihnen passt, und machen
        im Check live Karte für Karte mit: Alle wählen verdeckt, die Moderation deckt gemeinsam auf.
      </p>

      <h2>So lässt es sich bedienen</h2>
      <ul>
        <li>
          Alles geht mit der Tastatur: Tab und Umschalt-Tab, Eingabe und Leertaste. Ein Sprunglink führt zum Inhalt. Die
          Befehlspalette öffnet sich mit Strg oder Befehl und K.
        </li>
        <li>
          Im Check sind die drei Stufen eine Gruppe von Optionsfeldern mit den Pfeiltasten, jede mit Zeichen und Wort.
          Eine aufgedeckte Karte wird einmal als Summe angesagt, nie wer was gewählt hat. Die Moderation deckt mit A auf
          und zeigt mit N die nächste Karte.
        </li>
        <li>
          Der Verlauf ist eine Tabelle mit Kopfzeilen für die Runden und die Fragen. Auf schmalen Bildschirmen scrollt
          sie in einem eigenen, benannten Bereich zur Seite, der den Fokus nimmt; die Frage bleibt dabei links stehen.
          Die Zahlen jeder Zelle liest ein Screenreader als Satz („3 gut, 1 geht so, 1 schlecht“).
        </li>
        <li>
          Fehlt in einem Formular etwas, etwa der Name eines neuen Teams, steht der Satz am Feld, und der Fokus geht
          dorthin.
        </li>
        <li>
          Wie viele im Team-Raum sind, sagt eine Statuszeile an. Wer da ist, sagt {app} niemandem, auch keinem
          Screenreader.
        </li>
      </ul>

      <h2>Große Schrift, Farben und Bewegung</h2>
      <p>
        {app} folgt der Schriftgröße deines Browsers. Beim ersten Besuch folgt {app} der Einstellung deines Systems,
        hell oder dunkel; die Taste „Hell oder Dunkel“ im Kopf der Seite oder im Menü „Mehr“ des Team-Raums wechselt. In
        den Einstellungen kannst du Bewegung immer reduzieren.
      </p>

      <h2>Anforderungen und Prüfstand</h2>
      <p>
        Als Ziel gilt die Stufe AA der Web Content Accessibility Guidelines (WCAG) 2.2. {app} ist damit{" "}
        <strong>teilweise vereinbar</strong>: Die automatischen Prüfungen unten finden auf den geprüften Seiten nichts,
        aber vieles ist nicht oder nicht von Hand geprüft. Eine vollständige Prüfung gegen die WCAG hat nicht
        stattgefunden.
      </p>
      <p>
        Jede Prüfung unten hat einen von vier Zuständen: bestanden, offen, übersprungen (mit Grund) oder nicht
        bestanden. Die automatischen Prüfungen laufen bei jeder Änderung am Quelltext, alle im Browser Chromium.
      </p>

      <h3>Automatische Prüfungen</h3>
      <ul>
        <li>
          Das Werkzeug axe-core 4.13.0 prüft die Regeln für WCAG 2.0, 2.1 und 2.2 (Stufen A und AA): die Startseite, die
          Seiten der beiden Kataloge, „Wie {app} anonym bleibt“, „Team anlegen“, „Meine Teams“, den Team-Raum als
          Mitglied und als Moderation, einen Puls (starten, beantworten, Ergebnis), den Check live, den Verlauf, den
          Takt des Pulses, die Einstellungen und die drei Rechtstexte, hell bei 390 Pixel und dunkel bei 1440 Pixel
          Breite. Ergebnis: bestanden. Ein solches Werkzeug findet nur einen Teil möglicher Barrieren.
        </li>
        <li>
          Tests nur mit der Tastatur: ein Team anlegen (mit dem Satz am Feld zuerst), die Befehlspalette, auf der Seite
          eines Katalogs die Sprache wechseln und zu „Team anlegen“ gehen: bestanden. Das ist kein Durchgang durch alle
          Aufgaben.
        </li>
      </ul>

      <h3>Offene Prüfungen</h3>
      <ul>
        <li>Screenreader, zum Beispiel VoiceOver, NVDA oder TalkBack: offen.</li>
        <li>Die Browser Firefox und Safari: offen.</li>
        <li>Echte Handys und Tablets mit Touch: offen.</li>
        <li>Doppelte Schriftgröße und Vergrößern auf 400 %: offen.</li>
        <li>Ein sichtbarer Fokusrahmen an jedem Bedienelement: offen.</li>
      </ul>

      <h2>Bekannte Einschränkungen</h2>
      <p>Weil noch keine Prüfung von Hand gelaufen ist, ist diese Liste nicht vollständig.</p>
      <ul>
        <li>Screenreader, echte Geräte, Firefox und Safari sind nicht getestet.</li>
      </ul>

      <h2>Barrieren melden</h2>
      <p>Wenn dir in {app} eine Barriere begegnet oder du etwas nicht benutzen kannst, schreib an:</p>
      <OperatorBlock emailLabel="E-Mail:" />
      <p>
        Hilfreich ist, welche Seite es war, welchen Browser und welche Hilfsmittel du benutzt. Eine Antwortzeit ist
        nicht zugesagt.
      </p>
    </>
  );
}
