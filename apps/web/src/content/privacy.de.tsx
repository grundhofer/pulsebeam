// privacy.de.tsx: the German privacy notice. Adapted from IdeaBeam's notice at 1aa7e4c, there from FokusBeam's and
// RetroBeam's (docs/HERKUNFT.md): the passages on the controller, hosting, logs, browser storage, rights and other
// matters follow it; what it says about teams is this product's, checked against the implementation of stage 1 (a
// team's name, catalogue and size, who is in its room as a count, nothing stored about persons, deletion 180 days
// after the last activity). No rounds and no votes exist yet: the notice changes with stage 2. It is a draft until the
// operator has read it (operator.ts, NOTICE_REVIEWED), and no lawyer has reviewed it. Change it together with
// privacy.en.tsx, and whenever what the app stores or sends changes.
import { Link } from "react-router";
import { name as app } from "../../sebaro.product.json";
import { CLOUDFLARE_SETTINGS_CHECKED, isPlaceholder, REPO_URL } from "./operator";
import { OperatorBlock, OperatorEmail, Out, PlaceholderField } from "./parts";

export function PrivacyDe() {
  return (
    <>
      <p>
        {app} ist ein kostenloses, nicht-kommerzielles Hobbyprojekt einer Privatperson. Es gibt keine Konten, keine
        Werbung und keine Analyse-Werkzeuge; die Anwendung setzt keine Cookies. Diese Erklärung beschreibt trotzdem
        vollständig, welche Daten beim Aufruf dieser Anwendung und bei der Nutzung eines Team-Raums verarbeitet werden,
        wo das geschieht, wie lange, und welche Rechte Sie haben.
      </p>

      <h2>1. Verantwortlicher</h2>
      <p>Verantwortlich im Sinne der Datenschutz-Grundverordnung (DSGVO) ist:</p>
      <OperatorBlock emailLabel="E-Mail:" />
      <p>
        Es gibt keinen Datenschutzbeauftragten; eine Benennungspflicht besteht für dieses private, nicht-kommerzielle
        Angebot nicht.
      </p>

      <h2>2. Hosting und technischer Betrieb</h2>
      <h3>2.1 Cloudflare</h3>
      <p>
        Die Anwendung läuft auf der Plattform von <strong>Cloudflare, Inc.</strong>, 101 Townsend St, San Francisco, CA
        94107, USA, in den Produkten „Cloudflare Workers“ (Anwendungscode und die Dateien der Oberfläche) und „Durable
        Objects“ (Speicherung der Teams). Die Daten eines Teams werden in einem Durable Object mit der Zuständigkeit
        „EU“ (Cloudflare-Jurisdiction <em>eu</em>) gespeichert: Die dauerhafte Speicherung und die Logik eines Teams
        sind auf Rechenzentren in der Europäischen Union festgelegt. Der vorgeschaltete Worker läuft am jeweils
        nächstgelegenen Cloudflare-Standort, auch außerhalb der EU, und verarbeitet Inhalte dort flüchtig: wenn er beim
        Anlegen den Namen eines Teams entgegennimmt, wenn er ein Team für die Ansicht des Team-Raums abfragt und wenn er
        die Verbindung zu einem Team weiterleitet. Gespeichert wird dort nichts.
      </p>
      <p>Zwei Einschränkungen dazu, offen benannt:</p>
      <ul>
        <li>
          Die verschlüsselte Verbindung (TLS) endet am jeweils nächstgelegenen Cloudflare-Rechenzentrum. Eine
          vollständige Netzwerk-Residenz in der EU ist bei Cloudflare ein Unternehmensprodukt, das dieses Hobbyprojekt
          nicht nutzt.
        </li>
        <li>
          Cloudflare ist ein US-Unternehmen und unterliegt unabhängig vom Speicherort dem US CLOUD Act. Ausgleichend
          gelten das EU-US Data Privacy Framework (Cloudflare ist zertifiziert) und die Standardvertragsklauseln der
          EU-Kommission; hinzu kommt, dass die Daten auf das Nötigste beschränkt sind.
        </li>
      </ul>
      <p>
        Cloudflare verarbeitet als Betreiber seines Netzes eigene technische Daten zu jeder Anfrage (u. a. IP-Adresse,
        aufgerufene Adresse, Zeitpunkt, Browser-Kennung), um das Netz zu betreiben, vor Angriffen zu schützen und Fehler
        zu erkennen. Einzelheiten stehen in der{" "}
        <Out href="https://www.cloudflare.com/privacypolicy/">Datenschutzerklärung von Cloudflare</Out>. Ein Vertrag zur
        Auftragsverarbeitung mit Cloudflare besteht über Cloudflares Standard-Datenverarbeitungszusatz.
      </p>
      <p>
        Rechtsgrundlage für das Hosting: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse am sicheren, kostenlosen und
        stabilen Betrieb des Angebots).
      </p>

      <h3>2.2 Was die Anwendung selbst protokolliert, und was nicht</h3>
      <ul>
        <li>
          Die Anwendung schreibt <strong>keine Zugriffsprotokolle</strong>. Cloudflares „Invocation Logs“, die die
          vollständige Adresse jeder Anfrage für einige Tage aufbewahren würden, sind ausdrücklich abgeschaltet: Die
          Adresse eines Teams ist zugleich der Schlüssel zu ihm (Abschnitt 3.4).
        </li>
        <li>
          Die Anwendung <strong>speichert keine IP-Adressen</strong>. Eine Ausnahme: Um zu verhindern, dass ein Skript
          in kurzer Zeit tausende Teams anlegt, wird beim <strong>Anlegen eines Teams</strong> die IP-Adresse als
          Zählschlüssel verwendet. Dieser Zähler lebt nur im Arbeitsspeicher eines einzelnen Durable Objects, wird nie
          auf einen Datenträger geschrieben und wird wenige Minuten nach der letzten Anfrage verworfen. Zusätzlich läuft
          Cloudflares eigene Rate-Limiting-Funktion mit demselben Schlüssel; deren flüchtige Zähler verwaltet
          Cloudflare.
        </li>
        <li>
          Dasselbe Durable Object speichert dauerhaft eine einzige Zeile: einen Tag (UTC) und die Zahl der Teams, die an
          diesem Tag angelegt wurden. Mit ihr begrenzt die Anwendung die Teams pro Tag; bestehende Teams laufen weiter.
          Die Zeile sagt nichts über Personen, Teams oder IP-Adressen.
        </li>
      </ul>
      <p>
        Rechtsgrundlage für die Missbrauchsbremse und das Tagesbudget: Art. 6 Abs. 1 lit. f DSGVO (berechtigtes
        Interesse, das kostenlose Angebot vor Überlastung zu schützen).
      </p>

      <h2>3. Was verarbeitet wird, wenn Sie einen Team-Raum nutzen</h2>
      <h3>3.1 Die Daten</h3>
      <p>Der Server speichert zu einem Team nur:</p>
      <ul>
        <li>den Namen des Teams, den gewählten Fragenkatalog und die angegebene Teamgröße;</li>
        <li>
          den Moderationsschlüssel, eine zufällige Zeichenfolge, die beweist, dass jemand das Team moderieren darf;
        </li>
        <li>wann das Team angelegt wurde und wann es sich löscht, dazu eine laufende Nummer der Änderungen;</li>
        <li>
          zu jedem Puls: welche Karten er fragt, bis wann er läuft und wie er endete; nach dem Ende die Summen je Karte
          (wie viele „gut“, „geht so“ und „schlecht“ gewählt haben) und die Zahl der Antworten;
        </li>
        <li>
          zu jedem Check: welche Karten er aufgedeckt hat, die Summen der Karten mit mindestens drei Stimmen, und die
          Maßnahmen, die die Moderation dazu festgehalten hat (ein kurzer Text je Karte, abgehakt oder nicht);
        </li>
        <li>
          wenn die Moderation einen Takt für den Puls festlegt: den Tag des ersten Termins, alle wie viele Wochen, die
          Uhrzeit, die Zeitzone ihres Geräts (etwa „Europe/Berlin“) und wann der Takt festgelegt wurde.
        </li>
      </ul>
      <p>
        <strong>Verlauf und Kalenderdatei.</strong> Den Verlauf eines Teams und seine Kalenderdatei baut Ihr Browser aus
        diesen Daten selbst; dafür wird nichts Neues gespeichert. Die Kalenderdatei enthält den Namen und den Link des
        Teams und den Takt, nie den Moderationsschlüssel. Sie wird nur heruntergeladen, nicht abonniert: Kein
        Kalenderdienst ruft dafür eine Adresse des Teams ab. Wohin Sie die Datei importieren, entscheiden Sie; ab dann
        gelten die Bedingungen Ihres Kalenderdienstes.
      </p>
      <p>
        <strong>Über Personen speichert der Server nichts.</strong> Wer den Team-Raum öffnet, wird nur gezählt, solange
        die Verbindung offen ist: Der Server hält dafür im Arbeitsspeicher der offenen Verbindung einen zufälligen
        Sitzungsschlüssel Ihres Browsers, damit zwei Tabs als eine Person zählen, und ob die Verbindung moderiert. Einen
        Namen müssen Sie nicht angeben. Allen anderen im Raum zeigt die Anwendung nur eine Zahl („2 sind da“), nie wer.
        Im Check können Sie freiwillig einen Namen zeigen: Er liegt nur bei der offenen Verbindung, die anderen sehen
        ihn in der Liste der Anwesenden, nie neben einer Wahl, und gespeichert wird er nicht. Endet die Verbindung, ist
        auch das verworfen.
      </p>
      <p>
        <strong>Antworten auf einen Puls.</strong> Wer einen Puls beantwortet, sendet für jede Karte eine der drei
        Stufen, ohne Namen. Solange der Puls läuft, speichert der Server diese Antworten zusammen mit einem Prüfwert
        (SHA-256) aus dem Sitzungsschlüssel Ihres Browsers und dem Puls, damit eine zweite Antwort desselben Browsers
        die erste ersetzt, statt doppelt zu zählen; den Sitzungsschlüssel selbst speichert er nicht. Endet der Puls,
        werden die einzelnen Antworten gelöscht: Bei mindestens drei Antworten bleiben nur die Summen je Karte, bei
        weniger als drei bleibt nichts außer der Angabe, dass der Puls zu wenige Antworten hatte. Während ein Puls
        läuft, sieht niemand Zwischenstände, auch die Moderation nicht, nur die Zahl der Antworten. Ihr Browser merkt
        sich, dass er einen Puls beantwortet hat, nicht was (Abschnitt 4).
      </p>
      <p>
        <strong>Stimmen im Check.</strong> Im Check wählt jede Person je Karte eine der drei Stufen. Diese Wahl
        speichert der Server nicht: Er hält sie nur bei der offenen Verbindung Ihres Browsers, bis die Karte aufgedeckt
        wird. Dann zählt er die Stimmen, speichert bei mindestens drei Stimmen nur die Summen, bei weniger nichts, und
        verwirft die einzelnen Stimmen. Schließen Sie die Verbindung vorher, geht Ihre Stimme mit ihr. Vor dem Aufdecken
        sieht niemand, wer was gewählt hat, auch die Moderation nicht, nur die Zahl der Stimmen; Ihre eigene Wahl sieht
        nur Ihr Browser.
      </p>
      <p>
        Grenzen der Anonymität: In sehr kleinen Teams kann man aus den Summen auf Einzelne schließen, wenn man die
        eigene Antwort kennt; wer den Link des Teams hat, kann antworten, auch mehrmals aus verschiedenen Browsern.
      </p>

      <h3>3.2 Wo</h3>
      <p>
        Die Daten eines Teams liegen in einem Durable Object in der EU (Abschnitt 2.1). Im Browser liegen nur die
        Einträge aus Abschnitt 4.
      </p>

      <h3>3.3 Wie lange</h3>
      <p>
        Ein Team löscht sich <strong>180 Tage nach der letzten Aktivität</strong> von selbst, mit allem, was dazu
        gespeichert ist. Jeder Besuch im Team-Raum schiebt diese Frist nach hinten, höchstens einmal am Tag; die
        Moderation kann sie mit „Behalten“ jederzeit auf 180 Tage ab heute setzen und das Team mit „Team löschen“ sofort
        löschen. Cloudflare hält für Durable Objects eine Wiederherstellungshistorie der letzten Tage vor, die die
        Anwendung nicht nutzt und nicht abschalten kann; dort können gelöschte Daten noch einige Tage technisch
        vorhanden sein.
      </p>

      <h3>3.4 Der Link ist der Schlüssel: bitte lesen</h3>
      <p>
        Ein Team hat keine Zugangskontrolle außer seinem Link: Die Adresse enthält eine zufällige, nicht erratbare
        Kennung, und <strong>wer den Link hat, kann den Team-Raum öffnen</strong> und sieht Namen, Katalog und Größe des
        Teams, seinen Takt sowie die Summen vergangener Runden und den Verlauf. Geben Sie den Link nur an Ihr Team
        weiter. Die Anwendung bittet Suchmaschinen, Team-Räume nicht aufzunehmen.
      </p>
      <p>
        Wer ein Team anlegt, besitzt zusätzlich den Moderationsschlüssel in seinem Browser (Abschnitt 4). Ein
        Moderationslink trägt ihn hinter dem <code>#</code> der Adresse, einem Teil, den Browser nie an einen Server
        senden; die Anwendung speichert den Schlüssel und entfernt ihn aus der Adresszeile, sobald der Link geöffnet
        wird. Wer den Moderationslink hat, moderiert das Team und kann es löschen.
      </p>

      <h3>3.5 Rechtsgrundlage</h3>
      <p>
        Sie nutzen einen Team-Raum, weil Sie oder Ihr Team ihn angelegt haben; die Verarbeitung ist genau das, was nötig
        ist, um ihn bereitzustellen. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (unentgeltliches
        Nutzungsverhältnis), ergänzend Art. 6 Abs. 1 lit. f DSGVO. Eine Einwilligung wird nicht eingeholt und nicht
        benötigt. Nutzen Sie {app} im Rahmen Ihrer Arbeit, ist gegebenenfalls Ihr Arbeitgeber für die Entscheidung
        verantwortlich, das Werkzeug einzusetzen.
      </p>

      <h2>4. Speicherung in Ihrem Browser: keine Cookies</h2>
      <p>
        Die Anwendung setzt <strong>keine Cookies</strong>. Sie legt wenige Einträge im Speicher Ihres Browsers ab
        (localStorage, einen im sessionStorage):
      </p>
      <ul>
        <li>
          <code>pulsebeam-teams</code>: die Teams, die Sie angelegt oder geöffnet haben, je mit Adresse, Name des Teams,
          Ihrem Sitzungsschlüssel und dem Zeitpunkt des letzten Besuchs; dazu, wenn Sie ein Team moderieren, sein
          Moderationsschlüssel, und die Kennungen der Pulse, die Sie beantwortet haben (ohne Ihre Antworten). Ohne Konto
          ist das der einzige Rückweg in einen Team-Raum.
        </li>
        <li>
          <code>sb-lang</code>, <code>sb-theme</code>, <code>sb-motion</code>, <code>sb-light</code>,{" "}
          <code>sb-left-hand</code>: die Sprache und Ihre Wahl für Hell oder Dunkel, reduzierte Bewegung, Licht und
          Seite des Hauptknopfs.
        </li>
        <li>
          <code>sb-started</code> (sessionStorage, endet mit dem Tab): dass der Startbildschirm in diesem Tab schon
          gezeigt wurde.
        </li>
      </ul>
      <p>
        Diese Einträge bleiben, bis Sie sie löschen: ein einzelnes Team unter „Meine Teams“ über „Aus der Liste
        entfernen“, alles über die Einstellungen Ihres Browsers. Den Eintrag eines Teams, das es nicht mehr gibt,
        entfernt die Anwendung selbst. Beim Öffnen eines Team-Raums und bei jeder automatischen Neuverbindung sendet die
        Anwendung den Sitzungsschlüssel und, falls vorhanden, den Moderationsschlüssel dieses Teams an dieses Team; mit
        einer Antwort auf einen Puls sendet sie den Sitzungsschlüssel ebenfalls, damit der Server den Prüfwert bilden
        kann. Das Speichern ist nach § 25 Abs. 2 Nr. 2 TDDDG von der Einwilligungspflicht ausgenommen, weil es für den
        gewünschten Dienst unbedingt erforderlich ist. Deshalb gibt es keinen Cookie-Banner.
      </p>

      <h2>5. Was es nicht gibt</h2>
      <ul>
        <li>keine Web-Analyse, keine Zählpixel, kein Fingerprinting;</li>
        <li>keine Schriftarten, Skripte oder Stylesheets von fremden Servern;</li>
        <li>keine Werbung, keine KI, keine E-Mail-Adressen;</li>
        <li>keine Profilbildung, keine automatisierten Entscheidungen im Sinne von Art. 22 DSGVO;</li>
        <li>keine Zusammenführung von Daten über mehrere Teams hinweg.</li>
      </ul>
      <p>
        Der Quelltext von {app} ist unter der AGPL-3.0-or-later veröffentlicht; die Aussagen zur Anwendung selbst lassen
        sich dort nachprüfen
        {isPlaceholder(REPO_URL) ? (
          <>
            {" "}
            (<PlaceholderField value={REPO_URL} />)
          </>
        ) : (
          <>
            : <Out href={REPO_URL}>GitHub</Out>
          </>
        )}
        . Die Einstellungen des Cloudflare-Kontos (kein Web-Analytics-Beacon, keine Bot-Schutz-Cookies, keine
        Challenge-Seiten) sind nicht Teil des Quelltexts; der Betreiber hat sie am{" "}
        <PlaceholderField value={CLOUDFLARE_SETTINGS_CHECKED} /> überprüft.
      </p>

      <h2>6. Empfänger und Übermittlung in Drittländer</h2>
      <p>
        Empfänger ist <strong>Cloudflare, Inc. (USA)</strong> als Auftragsverarbeiter: alle Daten aus den Abschnitten 2
        und 3, die Daten der Teams gespeichert in Rechenzentren in der EU, die Verbindungsdaten am nächstgelegenen
        Standort. Grundlage für die Übermittlung: das EU-US Data Privacy Framework, ergänzend die
        Standardvertragsklauseln. Sonst niemand.
      </p>

      <h2>7. Ihre Rechte</h2>
      <p>
        Sie haben nach der DSGVO das Recht auf Auskunft (Art. 15), Berichtigung (Art. 16), Löschung (Art. 17),
        Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch gegen Verarbeitungen
        auf Grundlage des berechtigten Interesses (Art. 21), und Sie können sich bei einer Datenschutz-Aufsichtsbehörde
        beschweren (Art. 77).
      </p>
      <p>
        Praktisch: Der Server speichert über Personen nichts, was der Betreiber Ihnen zuordnen könnte. Eine Anfrage zu
        einem Team muss deshalb den <strong>Link des Teams</strong> nennen (Art. 11 DSGVO). Auf Anfrage an{" "}
        <OperatorEmail /> löscht der Betreiber ein Team; die Moderation kann es selbst löschen.
      </p>

      <h2>8. Sonstiges</h2>
      <p>
        <strong>Kinder.</strong> Das Angebot richtet sich an Teams im Arbeits- und Projektkontext und nicht an Kinder
        unter 16 Jahren.
      </p>
      <p>
        <strong>Adresse.</strong> {app} läuft bis zum Start nur in einer Vorschau unter einer Adresse von Cloudflare
        (sie endet auf workers.dev). Für sie gilt diese Erklärung.
      </p>
      <p>
        <strong>Wenn Sie schreiben.</strong> Schreiben Sie dem Betreiber eine E-Mail, verarbeitet er Ihre Adresse und
        Ihre Nachricht, um zu antworten (Art. 6 Abs. 1 lit. f DSGVO), und löscht sie, sobald die Sache erledigt ist.
      </p>
      <p>
        <strong>Änderungen.</strong> Diese Erklärung wird angepasst, wenn sich die Anwendung ändert. Die aktuelle
        Fassung steht unter <Link to="/datenschutz">„Datenschutz“</Link> in der Fußzeile jeder Ansicht.
      </p>
    </>
  );
}
