// Every view of stages 1 to 5 and their overlays, once in light at 390 px and once in dark at 1440 px, and the start in
// English at real 200 % text: the screen asked for (heading, view, open overlays), axe, no sideways scroll, no cut
// text or control value, no console or CSP error, and the copy's check of a view: its type, action levels and colours
// (tests/sebaro-checks.ts). A page that is no team room has the site's head and one column; a room has a head of its
// own. A team that a screen shows exists on the Worker behind the build. A new view gets its line here. After
// IdeaBeam's tests/screens.spec.ts (docs/HERKUNFT.md).
import { expect, type Page } from "@playwright/test";
import {
  answerPulse,
  checkDriver,
  enter,
  know,
  LONG_NAME,
  makeHistory,
  makeTeam,
  startPulse,
  TEAM_CARDS,
  TEAM_NAME,
} from "./app";
import { checkScreens, type Screen } from "./sebaro-checks";

// overlays fade in (200 ms, also under reduced motion): check them once every animation has ended
const settle = (page: Page) =>
  page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));

type Step = (page: Page) => Promise<unknown>;
const then =
  (...steps: Step[]) =>
  async (page: Page) => {
    for (const step of steps) await step(page);
    await settle(page);
  };
/** A browser that knows two teams, then the steps of the screen. */
const used = (...steps: Step[]) =>
  then(
    (page) => know(page),
    (page) => page.reload(),
    (page) => page.waitForLoadState("networkidle"),
    ...steps,
  );
const press = (name: string) => async (page: Page) => {
  const button = page.getByRole("button", { name, exact: true }).first();
  await button.scrollIntoViewIfNeeded();
  await button.click();
};
const item = (name: string) => (page: Page) => page.getByRole("menuitem", { name, exact: true }).click();

const CLAIM = "Wie geht es deinem Team wirklich?";
const view = (name: string) => `[data-sb-view="${name}"]`;

/** In a room of a team made for the screen: as a member, or as its moderation. */
const inRoom = (options: { admin?: boolean; name?: string; size?: number } = {}, ...steps: Step[]) =>
  then(
    async (page) => {
      const { teamId, adminToken } = await makeTeam(page, {
        name: options.name ?? TEAM_NAME,
        ...(options.size === undefined ? {} : { size: options.size }),
      });
      await enter(page, teamId, options.admin ? adminToken : undefined);
      await expect(page.locator(".app-state__sentence")).toHaveText("Noch keine Runde");
    },
    ...steps,
  );

/** In a room whose team has a pulse running, with `answers` answers given, as a member or as its moderation; with
 *  `close`, the moderation closes it before the screen. */
const withPulse = (
  options: { admin?: boolean; answers?: number; cards?: string[]; close?: boolean } = {},
  ...steps: Step[]
) =>
  then(
    async (page) => {
      const { teamId, adminToken } = await makeTeam(page);
      const roundId = await startPulse(page, teamId, adminToken, options.cards);
      const levels = ["good", "bad", "meh", "good", "bad"] as const;
      for (let index = 0; index < (options.answers ?? 0); index += 1) {
        await answerPulse(page, teamId, roundId, levels[index % levels.length] ?? "good");
      }
      if (options.close) {
        await enter(page, teamId, adminToken);
        await page.locator(".sb-bottom-block .sb-primary-action").click();
        await page.locator('#app-dlg-close button[value="confirm"]').click();
        await expect(page.locator(".app-state__sentence")).toHaveText(/^Letzter Puls vom /);
        // the moderation's token goes: the screen is the member's
        if (!options.admin) {
          await page.evaluate(() => localStorage.clear());
        }
      }
      await enter(page, teamId, options.admin ? adminToken : undefined);
    },
    ...steps,
  );
const pressPrimary = (page: Page) => page.locator(".sb-bottom-block .sb-primary-action").click();

/** In a team whose check runs: `votes` people chose on the first card from a page beside, the card is revealed with
 *  `reveal`, and the screen is the room's or the check's, as a member or as the moderation. With `end` the check
 *  ended with three revealed cards and an action, and the screen is the room. */
const withCheck = (
  options: { admin?: boolean; votes?: number; reveal?: boolean; room?: boolean; end?: boolean } = {},
  ...steps: Step[]
) =>
  then(
    async (page) => {
      const { teamId, adminToken } = await makeTeam(page);
      const driver = await checkDriver(page, teamId, adminToken);
      const roundId = await driver.start();
      const levels = ["good", "bad", "meh", "good", "bad"] as const;
      const first = TEAM_CARDS[0]!;
      if ((options.votes ?? 0) > 0) await driver.vote(roundId, first, [...levels.slice(0, options.votes ?? 0)]);
      if (options.reveal || options.end) await driver.admin({ type: "admin.check.reveal", roundId, card: first });
      if (options.end) {
        await driver.admin({ type: "admin.action.set", roundId, card: first, text: "Ziele im Planning klären" });
        for (const card of TEAM_CARDS.slice(1, 3)) {
          await driver.admin({ type: "admin.check.card", roundId, card });
          await driver.vote(roundId, card, ["good", "good", "meh", "bad"]);
          await driver.admin({ type: "admin.check.reveal", roundId, card });
        }
        await driver.admin({ type: "admin.check.end", roundId });
      }
      await enter(page, teamId, options.admin ? adminToken : undefined);
      if (!options.room && !options.end) {
        await page.goto(`/t/${teamId}/check`);
        await page.locator(".app-state__sentence").waitFor();
      }
    },
    ...steps,
  );

/** A view under a team's room (stage 4): of a team with two pulses and a check behind it, or of a new one; with a
 *  rhythm of the pulse set by the moderation, as a member or as the moderation. */
const inTeam = (
  path: string,
  options: { history?: boolean; rhythm?: boolean; admin?: boolean } = {},
  ...steps: Step[]
) =>
  then(
    async (page) => {
      const { teamId, adminToken } = options.history ? await makeHistory(page) : await makeTeam(page);
      if (options.rhythm) {
        const driver = await checkDriver(page, teamId, adminToken);
        const cadence = { start: "2026-11-30", every: 2, at: 600, zone: "Europe/Berlin" };
        await driver.admin({ type: "admin.team.update", update: { cadence } });
        await driver.close();
      }
      await enter(page, teamId, options.admin ? adminToken : undefined);
      if (path !== "") {
        await page.goto(`/t/${teamId}/${path}`);
        await page.locator("[data-sb-view] h1").waitFor();
      }
    },
    ...steps,
  );

const screens: Screen[] = [
  // the start as a first visit reads it, and as a browser that knows two teams does: with the way back into one
  { name: "start-leer", path: "/", heading: CLAIM, view: view("start"), overlay: null },
  { name: "start", path: "/", heading: CLAIM, view: view("start"), overlay: null, prepare: used() },
  {
    // the start in English, and at 200 %: the head, the long sentences, the picture of a room, an answer
    name: "start-englisch",
    largeText: true,
    path: "/",
    heading: "How is your team really doing?",
    view: view("start"),
    overlay: null,
    prepare: then(
      (page) => page.evaluate(() => localStorage.setItem("sb-lang", "en")),
      (page) => page.reload(),
      (page) => page.locator("details.sb-faq__item").first().locator("summary").click(),
    ),
  },
  { name: "teams-leer", path: "/teams", heading: "Meine Teams", view: view("teams"), overlay: null },
  { name: "teams", path: "/teams", heading: "Meine Teams", view: view("teams"), overlay: null, prepare: used() },
  {
    name: "teams-entfernen",
    path: "/teams",
    heading: "Meine Teams",
    // taken off at once: the toast with „Rückgängig“ over the shorter list
    overlay: "app-toast",
    prepare: used(press(`Mehr zu „${LONG_NAME}“`), item("Aus der Liste entfernen")),
  },
  { name: "neu", path: "/neu", heading: "Team anlegen", view: view("neu"), overlay: null },
  {
    // the errors at the fields, and the sentence about small teams under the size
    name: "neu-fehler",
    path: "/neu",
    heading: "Team anlegen",
    overlay: null,
    prepare: then(
      (page) => page.getByLabel("Teamgröße").fill("3"),
      pressPrimary,
      (page) => expect(page.locator("#app-f-name-error")).toBeVisible(),
    ),
  },
  {
    name: "team-mitglied",
    path: "/",
    heading: TEAM_NAME,
    view: '[data-sb-view="team"][data-sb-view-type="state-empty"]',
    overlay: null,
    prepare: inRoom(),
  },
  {
    name: "team-moderation",
    path: "/",
    heading: LONG_NAME,
    view: '[data-sb-view="team"][data-sb-view-type="state-empty"]',
    overlay: null,
    prepare: inRoom({ admin: true, name: LONG_NAME, size: 4 }),
  },
  {
    name: "team-mehr",
    path: "/",
    heading: TEAM_NAME,
    overlay: "app-more",
    prepare: inRoom({ admin: true }, press("Mehr")),
  },
  {
    name: "team-loeschen",
    path: "/",
    heading: TEAM_NAME,
    overlay: "app-dlg-delete",
    prepare: inRoom({ admin: true }, press("Team löschen")),
  },
  {
    name: "team-puls-mitglied",
    path: "/",
    heading: TEAM_NAME,
    view: '[data-sb-view="team"][data-sb-view-type="overview"]',
    overlay: null,
    prepare: withPulse({ answers: 2 }),
  },
  {
    name: "team-puls-moderation",
    path: "/",
    heading: TEAM_NAME,
    view: '[data-sb-view="team"][data-sb-view-type="overview"]',
    overlay: null,
    prepare: withPulse({ admin: true, answers: 8 }),
  },
  {
    name: "team-puls-schliessen",
    path: "/",
    heading: TEAM_NAME,
    overlay: "app-dlg-close",
    prepare: withPulse({ admin: true, answers: 2 }, pressPrimary),
  },
  {
    name: "puls-starten",
    path: "/",
    heading: "Puls starten",
    view: '[data-sb-view="puls-neu"][data-sb-view-type="form"]',
    overlay: null,
    prepare: inRoom({ admin: true }, pressPrimary),
  },
  {
    name: "puls-beantworten",
    path: "/",
    heading: "Puls beantworten",
    view: '[data-sb-view="puls"][data-sb-view-type="flow"]',
    overlay: null,
    prepare: withPulse({}, pressPrimary, (page) =>
      expect(page.locator("[data-sb-view] h1")).toHaveText("Puls beantworten"),
    ),
  },
  {
    // no step chosen: the reason under the steps
    name: "puls-beantworten-fehler",
    path: "/",
    heading: "Puls beantworten",
    overlay: null,
    prepare: withPulse(
      {},
      pressPrimary,
      (page) => expect(page.locator("[data-sb-view] h1")).toHaveText("Puls beantworten"),
      pressPrimary,
      (page) => expect(page.getByText("Wähl eine der drei Stufen.")).toBeVisible(),
    ),
  },
  {
    name: "puls-danke",
    path: "/",
    heading: "Danke",
    view: '[data-sb-view="puls"][data-sb-view-type="result"]',
    overlay: null,
    prepare: withPulse(
      { cards: ["purpose"] },
      pressPrimary,
      (page) => expect(page.locator("[data-sb-view] h1")).toHaveText("Puls beantworten"),
      (page) => page.getByRole("radio", { name: "Gut", exact: true }).check(),
      pressPrimary,
    ),
  },
  {
    name: "team-letzter-puls",
    path: "/",
    heading: TEAM_NAME,
    view: '[data-sb-view="team"][data-sb-view-type="overview"]',
    overlay: null,
    prepare: withPulse({ answers: 4, close: true }),
  },
  {
    name: "runde-ergebnis",
    path: "/",
    heading: "Ergebnis",
    view: '[data-sb-view="runde"][data-sb-view-type="result"]',
    overlay: null,
    prepare: withPulse({ answers: 5, close: true }, (page) =>
      page.getByRole("link", { name: "Ergebnis ansehen" }).click(),
    ),
  },
  {
    name: "team-check-mitglied",
    path: "/",
    heading: TEAM_NAME,
    view: '[data-sb-view="team"][data-sb-view-type="overview"]',
    overlay: null,
    prepare: withCheck({ room: true, votes: 2 }),
  },
  {
    name: "team-check-moderation",
    path: "/",
    heading: TEAM_NAME,
    view: '[data-sb-view="team"][data-sb-view-type="overview"]',
    overlay: null,
    prepare: withCheck({ room: true, admin: true }),
  },
  {
    name: "check-mitglied",
    path: "/",
    heading: TEAM_NAME,
    view: '[data-sb-view="check"][data-sb-view-type="tool"]',
    overlay: null,
    prepare: withCheck({ votes: 3 }, (page) => page.getByRole("radio", { name: "Geht so", exact: true }).check()),
  },
  {
    name: "check-moderation",
    path: "/",
    heading: TEAM_NAME,
    view: '[data-sb-view="check"][data-sb-view-type="tool"]',
    overlay: null,
    prepare: withCheck({ admin: true, votes: 4 }),
  },
  {
    name: "check-aufgedeckt",
    path: "/",
    heading: TEAM_NAME,
    view: '[data-sb-view="check"][data-sb-view-type="tool"]',
    overlay: null,
    prepare: withCheck({ admin: true, votes: 5, reveal: true }),
  },
  {
    name: "check-wenige",
    path: "/",
    heading: TEAM_NAME,
    view: '[data-sb-view="check"][data-sb-view-type="tool"]',
    overlay: null,
    prepare: withCheck({ votes: 2, reveal: true }),
  },
  {
    name: "check-beenden",
    path: "/",
    heading: TEAM_NAME,
    overlay: "app-dlg-end",
    prepare: withCheck({ admin: true, votes: 3 }, press("Check beenden")),
  },
  {
    name: "check-ergebnis",
    path: "/",
    heading: "Ergebnis",
    view: '[data-sb-view="runde"][data-sb-view-type="result"]',
    overlay: null,
    prepare: withCheck({ end: true }, (page) => page.getByRole("link", { name: "Ergebnis ansehen" }).click()),
  },
  {
    name: "verlauf",
    path: "/",
    heading: "Verlauf",
    view: '[data-sb-view="verlauf"][data-sb-view-type="history"]',
    overlay: null,
    prepare: inTeam("verlauf", { history: true }),
  },
  {
    name: "verlauf-leer",
    path: "/",
    heading: "Verlauf",
    view: '[data-sb-view="verlauf"][data-sb-view-type="state-empty"]',
    overlay: null,
    prepare: inTeam("verlauf"),
  },
  {
    // the room with a history behind it and a rhythm: the next pulse in the state, the area of the rhythm
    name: "team-takt-mitglied",
    path: "/",
    heading: TEAM_NAME,
    view: '[data-sb-view="team"][data-sb-view-type="overview"]',
    overlay: null,
    prepare: inTeam("", { history: true, rhythm: true }),
  },
  {
    name: "team-takt-moderation",
    path: "/",
    heading: TEAM_NAME,
    view: '[data-sb-view="team"][data-sb-view-type="state-empty"]',
    overlay: null,
    prepare: inTeam("", { admin: true, rhythm: true }),
  },
  {
    name: "takt",
    path: "/",
    heading: "Takt des Pulses",
    view: '[data-sb-view="takt"][data-sb-view-type="form"]',
    overlay: null,
    prepare: inTeam("takt", { admin: true, rhythm: true }),
  },
  {
    name: "takt-fehler",
    path: "/",
    heading: "Takt des Pulses",
    overlay: null,
    prepare: inTeam(
      "takt",
      { admin: true },
      (page) => page.getByLabel("Uhrzeit").fill(""),
      press("Sichern"),
      (page) => expect(page.getByText("Uhrzeit fehlt.")).toBeVisible(),
    ),
  },
  // an address of no team's shape: the app says so without asking the Worker. A well-formed id the Worker answers
  // with 404 is tests/team.spec.ts's: Chromium writes every 404 of a request to the console, which this check refuses
  { name: "team-unbekannt", path: "/t/kein-team", heading: "Unbekanntes Team", overlay: null },
  {
    name: "einstellungen",
    path: "/einstellungen",
    heading: "Einstellungen",
    view: view("einstellungen"),
    overlay: null,
  },
  { name: "lizenzen", path: "/lizenzen", heading: "Lizenzen", overlay: null },
  // the pages meant to be found (stage 5), each in one of its two languages here; tests/public.spec.ts has the rest
  { name: "katalog-team", path: "/team-check", heading: "Team-Check", view: view("katalog-team"), overlay: null },
  {
    name: "katalog-devex-englisch",
    path: "/en/devex-check",
    heading: "DevEx check",
    view: view("katalog-devex"),
    overlay: null,
  },
  { name: "anonym", path: "/anonym", heading: "Wie PulseBeam anonym bleibt", view: view("anonym"), overlay: null },
  {
    name: "anonym-englisch",
    path: "/en/anonymity",
    heading: "How PulseBeam stays anonymous",
    view: view("anonym"),
    overlay: null,
  },
  { name: "impressum", path: "/impressum", heading: "Impressum", overlay: null },
  { name: "datenschutz", path: "/datenschutz", heading: "Datenschutz", overlay: null },
  { name: "barrierefreiheit", path: "/barrierefreiheit", heading: "Barrierefreiheit", overlay: null },
  { name: "unbekannt", path: "/gibt-es-nicht", heading: "Unbekannte Adresse", view: view("unbekannt"), overlay: null },
];

checkScreens(screens, { viewCheck: "src/sebaro/checks/sb-colour-count.js" });
