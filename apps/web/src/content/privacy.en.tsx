// privacy.en.tsx: the English privacy notice, the counterpart of privacy.de.tsx (the German one is the reference).
// Adapted from IdeaBeam's at 1aa7e4c (docs/HERKUNFT.md); checked against stage 1. A draft until the operator has read
// it. Change it together with privacy.de.tsx.
import { Link } from "react-router";
import { name as app } from "../../sebaro.product.json";
import { CLOUDFLARE_SETTINGS_CHECKED, isPlaceholder, REPO_URL } from "./operator";
import { OperatorBlock, OperatorEmail, Out, PlaceholderField } from "./parts";

export function PrivacyEn() {
  return (
    <>
      <p>
        {app} is a free, non-commercial hobby project of a private person. There are no accounts, no ads and no
        analytics; the app sets no cookies. This notice still describes in full which data is processed when this app is
        opened and when a team room is used, where that happens, for how long, and which rights you have.
      </p>

      <h2>1. Controller</h2>
      <p>The controller within the meaning of the General Data Protection Regulation (GDPR) is:</p>
      <OperatorBlock emailLabel="E-mail:" />
      <p>There is no data protection officer; this private, non-commercial offer is not required to appoint one.</p>

      <h2>2. Hosting and technical operation</h2>
      <h3>2.1 Cloudflare</h3>
      <p>
        The app runs on the platform of <strong>Cloudflare, Inc.</strong>, 101 Townsend St, San Francisco, CA 94107,
        USA, in the products “Cloudflare Workers” (the app's code and the files of the interface) and “Durable Objects”
        (storage of the teams). A team's data is stored in a Durable Object with the jurisdiction “EU” (Cloudflare
        jurisdiction <em>eu</em>): the lasting storage and the logic of a team are pinned to data centres in the
        European Union. The Worker in front runs at the nearest Cloudflare location, outside the EU too, and processes
        content there in passing: when it takes a team's name at creation, when it asks for a team for the view of its
        room, and when it forwards the connection to a team. Nothing is stored there.
      </p>
      <p>Two limitations, named openly:</p>
      <ul>
        <li>
          The encrypted connection (TLS) ends at the nearest Cloudflare data centre. Full network residency in the EU is
          an enterprise product at Cloudflare that this hobby project does not use.
        </li>
        <li>
          Cloudflare is a US company and is subject to the US CLOUD Act wherever the data is stored. The EU-US Data
          Privacy Framework (Cloudflare is certified) and the European Commission's standard contractual clauses apply;
          and the data is kept to what is needed.
        </li>
      </ul>
      <p>
        As the operator of its network, Cloudflare processes technical data of its own for every request (among it IP
        address, address requested, time, browser identifier) to run the network, protect it against attacks and find
        faults. Details are in <Out href="https://www.cloudflare.com/privacypolicy/">Cloudflare's privacy policy</Out>.
        A data processing agreement with Cloudflare exists through Cloudflare's standard data processing addendum.
      </p>
      <p>
        Legal basis for the hosting: Art. 6(1)(f) GDPR (legitimate interest in a secure, free and stable operation of
        the offer).
      </p>

      <h3>2.2 What the app itself logs, and what not</h3>
      <ul>
        <li>
          The app writes <strong>no access logs</strong>. Cloudflare's “invocation logs”, which would keep the full
          address of every request for some days, are switched off on purpose: a team's address is its key (section
          3.4).
        </li>
        <li>
          The app <strong>stores no IP addresses</strong>. One exception: to keep a script from creating thousands of
          teams in a short time, the IP address is used as the key of a counter when <strong>a team is created</strong>.
          This counter lives only in the memory of a single Durable Object, is never written to disk and is dropped a
          few minutes after the last request. Cloudflare's own rate limiting runs in front with the same key; Cloudflare
          manages its fleeting counters.
        </li>
        <li>
          The same Durable Object stores one row for good: a day (UTC) and the number of teams created on that day. With
          it the app limits the teams per day; existing teams go on. The row says nothing about persons, teams or IP
          addresses.
        </li>
      </ul>
      <p>
        Legal basis for the brake against misuse and the daily budget: Art. 6(1)(f) GDPR (legitimate interest in
        protecting the free offer from overload).
      </p>

      <h2>3. What is processed when you use a team room</h2>
      <h3>3.1 The data</h3>
      <p>For a team, the server stores only:</p>
      <ul>
        <li>the team's name, the chosen question catalogue and the team size given;</li>
        <li>the facilitator key, a random string that proves that someone may facilitate the team;</li>
        <li>when the team was created and when it deletes itself, and a running number of its changes;</li>
        <li>
          for every pulse: which cards it asks, until when it runs and how it ended; after the end the sums per card
          (how many chose “good”, “so-so” and “bad”) and the number of answers;
        </li>
        <li>
          for every check: which cards it revealed, the sums of the cards with at least three votes, and the actions the
          facilitator noted for them (a short text per card, ticked off or not);
        </li>
        <li>
          when the facilitator sets a rhythm for the pulse: the day of the first one, every how many weeks, the time,
          the time zone of their device (such as “Europe/Berlin”) and when the rhythm was set.
        </li>
      </ul>
      <p>
        <strong>History and calendar file.</strong> Your browser builds a team's history and its calendar file itself,
        from these data; nothing new is stored for them. The calendar file holds the team's name and link and the
        rhythm, never the facilitator key. It is only downloaded, not subscribed to: no calendar service fetches an
        address of the team for it. Where you import the file is your choice; from then on the terms of your calendar
        service apply.
      </p>
      <p>
        <strong>The server stores nothing about persons.</strong> Whoever opens the team room is only counted while the
        connection is open: for that the server keeps, in the memory of the open connection, a random session key of
        your browser, so that two tabs count as one person, and whether the connection facilitates. You need not give a
        name. Everyone else in the room is shown a number only (“2 are here”), never who. In a check you may show a name
        of your own choosing: it lives only with the open connection, the others see it in the list of who is here,
        never beside a choice, and it is not stored. When the connection ends, that is dropped too.
      </p>
      <p>
        <strong>Answers to a pulse.</strong> Whoever answers a pulse sends one of the three steps for each card, without
        a name. While the pulse runs, the server stores these answers together with a check value (SHA-256) made from
        your browser's session key and the pulse, so that a second answer from the same browser replaces the first
        instead of counting twice; it does not store the session key itself. When the pulse ends, the single answers are
        deleted: with at least three answers only the sums per card remain, with fewer than three nothing remains but
        the fact that the pulse had too few answers. While a pulse runs, nobody sees interim results, not even the
        facilitator, only the number of answers. Your browser remembers that it answered a pulse, not what (section 4).
      </p>
      <p>
        <strong>Votes in a check.</strong> In a check everyone chooses one of the three steps per card. The server does
        not store that choice: it keeps it only with your browser's open connection until the card is revealed. Then it
        counts the votes, stores only the sums with at least three votes and nothing with fewer, and drops the single
        votes. If you close the connection before, your vote goes with it. Before the reveal nobody sees who chose what,
        not even the facilitator, only the number of votes; only your browser sees your own choice.
      </p>
      <p>
        Limits of anonymity: in very small teams one can infer individuals from the sums when one knows one's own
        answer; whoever has the team's link can answer, also several times from different browsers.
      </p>

      <h3>3.2 Where</h3>
      <p>
        A team's data lies in a Durable Object in the EU (section 2.1). The browser holds only the entries of section 4.
      </p>

      <h3>3.3 How long</h3>
      <p>
        A team deletes itself <strong>180 days after its last activity</strong>, with everything stored for it. Every
        visit to the team room moves this deadline, at most once a day; the facilitator can set it to 180 days from
        today with “Keep” at any time and delete the team at once with “Delete team”. Cloudflare keeps a restore history
        of the last days for Durable Objects that the app does not use and cannot switch off; deleted data may still be
        there technically for some days.
      </p>

      <h3>3.4 The link is the key: please read</h3>
      <p>
        A team has no access control but its link: the address contains a random, unguessable identifier, and{" "}
        <strong>whoever has the link can open the team room</strong> and sees the team's name, catalogue, size and
        rhythm, the sums of past rounds and the history. Give the link only to your team. The app asks search engines
        not to index team rooms.
      </p>
      <p>
        Whoever creates a team also holds the facilitator key in their browser (section 4). A facilitator link carries
        it behind the <code>#</code> of the address, a part browsers never send to a server; the app stores the key and
        takes it out of the address bar as soon as the link is opened. Whoever has the facilitator link facilitates the
        team and can delete it.
      </p>

      <h3>3.5 Legal basis</h3>
      <p>
        You use a team room because you or your team created it; the processing is exactly what is needed to provide it.
        The legal basis is Art. 6(1)(b) GDPR (a free relationship of use), in addition Art. 6(1)(f) GDPR. No consent is
        asked for or needed. If you use {app} at work, your employer may be responsible for the decision to use the
        tool.
      </p>

      <h2>4. Storage in your browser: no cookies</h2>
      <p>
        The app sets <strong>no cookies</strong>. It keeps a few entries in your browser's storage (localStorage, one in
        sessionStorage):
      </p>
      <ul>
        <li>
          <code>pulsebeam-teams</code>: the teams you created or opened, each with its address, the team's name, your
          session key and the time of your last visit; and, where you facilitate a team, its facilitator key, and the
          ids of the pulses you answered (without your answers). Without an account this is the only way back into a
          team room.
        </li>
        <li>
          <code>sb-lang</code>, <code>sb-theme</code>, <code>sb-motion</code>, <code>sb-light</code>,{" "}
          <code>sb-left-hand</code>: the language and your choice of light or dark, reduced motion, light and side of
          the main button.
        </li>
        <li>
          <code>sb-started</code> (sessionStorage, ends with the tab): that the start screen was shown in this tab.
        </li>
      </ul>
      <p>
        These entries stay until you delete them: a single team under “My teams” with “Remove from the list”, everything
        in your browser's settings. The app removes the entry of a team that no longer exists by itself. When a team
        room is opened and at every automatic reconnect, the app sends the session key and, where there is one, the
        facilitator key of this team to this team; with an answer to a pulse it sends the session key as well, so that
        the server can make the check value. Storing them is exempt from consent under § 25(2) no. 2 TDDDG because it is
        strictly necessary for the service you asked for. That is why there is no cookie banner.
      </p>

      <h2>5. What there is not</h2>
      <ul>
        <li>no web analytics, no tracking pixels, no fingerprinting;</li>
        <li>no fonts, scripts or stylesheets from other servers;</li>
        <li>no ads, no AI, no e-mail addresses;</li>
        <li>no profiling, no automated decisions within the meaning of Art. 22 GDPR;</li>
        <li>no linking of data across teams.</li>
      </ul>
      <p>
        The source code of {app} is published under the AGPL-3.0-or-later; what is said about the app itself can be
        checked there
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
        . The settings of the Cloudflare account (no web analytics beacon, no bot protection cookies, no challenge
        pages) are no part of the source; the operator checked them on{" "}
        <PlaceholderField value={CLOUDFLARE_SETTINGS_CHECKED} />.
      </p>

      <h2>6. Recipients and transfers to third countries</h2>
      <p>
        The recipient is <strong>Cloudflare, Inc. (USA)</strong> as processor: all data of sections 2 and 3, the teams'
        data stored in data centres in the EU, the connection data at the nearest location. Basis for the transfer: the
        EU-US Data Privacy Framework, in addition the standard contractual clauses. Nobody else.
      </p>

      <h2>7. Your rights</h2>
      <p>
        Under the GDPR you have the right of access (Art. 15), rectification (Art. 16), erasure (Art. 17), restriction
        of processing (Art. 18), data portability (Art. 20) and to object to processing based on legitimate interest
        (Art. 21), and you can complain to a data protection authority (Art. 77).
      </p>
      <p>
        In practice: the server stores nothing about persons that the operator could link to you. A request about a team
        must therefore name the <strong>team's link</strong> (Art. 11 GDPR). On a request to <OperatorEmail /> the
        operator deletes a team; the facilitator can delete it themselves.
      </p>

      <h2>8. Other matters</h2>
      <p>
        <strong>Children.</strong> The offer is meant for teams at work and in projects, not for children under 16.
      </p>
      <p>
        <strong>Address.</strong> Until its start, {app} runs only as a preview at an address of Cloudflare (it ends in
        workers.dev). This notice applies to it.
      </p>
      <p>
        <strong>When you write.</strong> If you e-mail the operator, he processes your address and message to answer
        (Art. 6(1)(f) GDPR) and deletes them once the matter is settled.
      </p>
      <p>
        <strong>Changes.</strong> This notice changes when the app changes. The current version is under{" "}
        <Link to="/datenschutz">“Privacy”</Link> in the footer of every view.
      </p>
    </>
  );
}
