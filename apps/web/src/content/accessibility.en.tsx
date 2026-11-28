// accessibility.en.tsx: the English accessibility statement, the counterpart of accessibility.de.tsx (the German one
// is the reference, its head says where it comes from and what is not confirmed). Change the two together.
import { name as app } from "../../sebaro.product.json";
import { OperatorBlock } from "./parts";

export function AccessibilityEn() {
  return (
    <>
      <p>
        This page describes how {app} can be used without a mouse, with a screen reader, with large text or with less
        motion, what was checked for it and what was not. According to its operator, {app} falls under an exception of
        the German Accessibility Strengthening Act (BFSG). This statement is published voluntarily; you can still report
        barriers (see “Report a barrier”).
      </p>

      <h2>What {app} is</h2>
      <p>
        {app} is an anonymous team check. One person creates a team and shares the link; everyone else opens the team
        room without an account and without a name. In the team room everyone answers a pulse when it suits them and
        takes part in the live check card by card: everyone chooses in private, the facilitator reveals for all.
      </p>

      <h2>How to use it</h2>
      <ul>
        <li>
          Everything works with the keyboard: Tab and Shift-Tab, Enter and Space. A skip link leads to the content. The
          command palette opens with Ctrl or Command and K.
        </li>
        <li>
          When something is missing in a form, such as the name of a new team, the sentence stands at the field and the
          focus goes there.
        </li>
        <li>
          A status line announces how many are in the team room. {app} tells nobody who is there, no screen reader
          either.
        </li>
        <li>
          In the check, the three steps are a group of radio buttons with arrow keys, each with its sign and its word. A
          revealed card is announced once as its sums, never who chose what. The facilitator reveals with A and shows
          the next card with N.
        </li>
        <li>
          The history is a table with header cells for the rounds and the questions. On narrow screens it scrolls
          sideways inside a named area of its own that takes the focus; the question stays on the left. A screen reader
          reads the numbers of each cell as a sentence (“3 good, 1 so-so, 1 bad”).
        </li>
      </ul>

      <h2>Large text, colours and motion</h2>
      <p>
        {app} follows your browser's text size. On your first visit {app} follows your system's setting, light or dark;
        the “Light or dark” button in the page header or in the team room's “More” menu switches. In the settings you
        can always reduce motion.
      </p>

      <h2>Requirements and state of testing</h2>
      <p>
        The target is level AA of the Web Content Accessibility Guidelines (WCAG) 2.2. {app} is therefore{" "}
        <strong>partially conformant</strong>: the automatic checks below find nothing on the pages they check, but much
        is not checked, or not by hand. A full audit against the WCAG has not taken place.
      </p>
      <p>
        Every check below has one of four states: passed, open, skipped (with its reason) or failed. The automatic
        checks run at every change of the source, all in the Chromium browser.
      </p>

      <h3>Automatic checks</h3>
      <ul>
        <li>
          The tool axe-core 4.13.0 checks the rules for WCAG 2.0, 2.1 and 2.2 (levels A and AA): the start page, the
          pages of the two catalogues, “How {app} stays anonymous”, “Create team”, “My teams”, the team room as a member
          and as the facilitator, a pulse (starting, answering, result), the live check, the history, the rhythm of the
          pulse, the settings and the three legal texts, light at 390 pixels and dark at 1440 pixels wide. Result:
          passed. Such a tool finds only part of the possible barriers.
        </li>
        <li>
          Keyboard-only tests: creating a team (with the sentence at the field first), the command palette, switching
          the language on a catalogue's page and going on to “Create team”: passed. This is no walk through every task.
        </li>
      </ul>

      <h3>Open checks</h3>
      <ul>
        <li>Screen readers such as VoiceOver, NVDA or TalkBack: open.</li>
        <li>The browsers Firefox and Safari: open.</li>
        <li>Real phones and tablets with touch: open.</li>
        <li>Double text size and zooming to 400 %: open.</li>
        <li>A visible focus ring on every control: open.</li>
      </ul>

      <h2>Known limitations</h2>
      <p>Because no check by hand has run yet, this list is not complete.</p>
      <ul>
        <li>Screen readers, real devices, Firefox and Safari are not tested.</li>
      </ul>

      <h2>Report a barrier</h2>
      <p>If you meet a barrier in {app} or cannot use something, write to:</p>
      <OperatorBlock emailLabel="E-mail:" />
      <p>
        It helps to know which page it was, which browser and which assistive technology you use. No response time is
        promised.
      </p>
    </>
  );
}
