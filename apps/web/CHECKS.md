# Checks

What the checks of this product do not see, and every waiver with its reason (core rule 31). `pnpm checks` and `ci`
run the rest; their result is the run itself. Keep this file current. State: stage 5 (PLAN.md 5).

## Not checked

- Chromium only: WebKit, Firefox and a real screen reader never ran.
- Forced colours and the system's contrast modes, the browser's zoom to 400 % (a width of 320 px) and larger spacing of
  lines, paragraphs, words and letters were never checked. The 200 % check sets the text size, not the zoom, and runs
  for the start in English alone.
- Keyboard alone: making a team, deleting it through the dialog, the appearance and the language in the site's head
  and in a room's „Mehr“, and the command palette have tests. „Behalten“, „Meine Teams“ with its menu and the
  moderation link copied from „Mehr“ have none of their own.
- axe runs on every screen of `tests/screens.spec.ts` in light at 390 px and in dark at 1440 px, in German apart from
  the start; the three legal texts in all four pairings and both languages (`tests/legal.spec.ts`).
- A real phone: the views were seen only in Chromium at 390 px.
- Copying to the clipboard: „Link kopieren“ and „Moderationslink kopieren“ are pressed in no test that reads the
  clipboard.
- The product's deploy: the preview `pulsebeam-vorschau` runs stages 1 to 4 (deployed on the owner's word, smoke tests
  by script, PLAN.md 5); stage 5 is not on it. The product was never deployed: `scripts/production-deploy.sh` never
  ran; its configuration was checked with `wrangler deploy --dry-run` against the build (the Worker `pulsebeam`, the
  custom domain `pulsebeam.de`, 80 teams a day). The EU jurisdiction of the Durable Objects is in the code
  (`apps/worker/src/team-stub.ts`) and falls back to the plain namespace only in local workerd, which does not
  implement it: on Cloudflare it is unverified, on the preview too.
- The imprint, the privacy notice and the accessibility statement are drafts, read by neither their operator nor a
  lawyer. They were written against the code of stage 1 on 2026-11-27 and extended with stages 2 to 5; stage 5 stores
  nothing new. The sentence that PulseBeam falls under an
  exception of the BFSG is IdeaBeam's (the operator's statement there); the operator has not said it for PulseBeam.
  `pnpm release:check` fails today, on purpose, for `NOTICE_REVIEWED`, `CLOUDFLARE_SETTINGS_CHECKED` and `REPO_URL`.
- The start page's texts, the question catalogues, the catalogue pages and „Wie PulseBeam anonym bleibt“ are read by
  nobody but their author (the anonymity page goes to the operator before the start, PLAN.md 7.3).
- Stage 5: the file the build writes per address of a public page was served by `vite preview` (workerd's handling of
  static assets: `/team-check` answers with `team-check.html`, no redirect) and read by the end-to-end tests with and
  without the script. On Cloudflare itself, by a search engine, in a link preview or by an hreflang validator it was
  never read. The language switch as links passes axe in the screens; a screen reader never heard it.
- The sign is provisional (a pulse line); the owner has not chosen one.
- Stage 4: the calendar file was read by Mozilla's ical.js (60 occurrences across summer time, from the file's own
  VTIMEZONE), Python's `icalendar` and macOS Quick Look (Apple's parser, the date and time shown, no import), all
  outside the repository and once (PLAN.md 5, Etappe 4). Google Calendar and Outlook never read it. The time field of
  „Takt festlegen“ is the browser's own: Chromium in the tests shows it in 12 hours („10:00 AM“), a German browser in
  24; not seen in another browser.

## Waivers

None.
