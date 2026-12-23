// The main flows by keyboard alone: make a team with the form's error first, delete the team through the dialog,
// „Hell oder Dunkel“ and the language in the site's head and in a room's „Mehr“, and the command palette. After
// IdeaBeam's tests/keyboard.spec.ts (docs/HERKUNFT.md).
import { test, expect, type Locator, type Page } from "@playwright/test";
import { enter, makeTeam, ownAddress, startPulse, TEAM_NAME } from "./app";

test.use({ reducedMotion: "reduce", colorScheme: "light" });

/** Presses Tab until the element has the focus (at most 60 presses). */
async function tabTo(page: Page, target: Locator) {
  for (let i = 0; i < 60; i++) {
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`Tab never reached ${String(target)}`);
}

/** Presses the arrow down until the menu's row has the focus (at most 20 presses). */
async function downTo(page: Page, target: Locator) {
  for (let i = 0; i < 20; i++) {
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return;
    await page.keyboard.press("ArrowDown");
  }
  throw new Error(`the arrow never reached ${String(target)}`);
}

const main = (page: Page) => page.getByRole("main");
const heading = (page: Page) => page.locator("[data-sb-view] h1");
const more = (page: Page) => page.locator("[data-sb-web-app-head] [aria-haspopup=menu]");
const row = (page: Page, name: string) => page.getByRole("menuitemradio", { name, exact: true });
/** „Hell oder Dunkel“ in the site's head. */
const themeButton = (page: Page) => page.locator(".sb-site-header .sb-theme-button");

test("make a team by keyboard, with the error first, and arrive in its room as the moderation", async ({ page }) => {
  await page.goto("/");
  await ownAddress(page);
  await tabTo(page, page.locator('a.sb-primary-action[href="/neu"]'));
  await page.keyboard.press("Enter");
  await expect(heading(page)).toHaveText("Team anlegen");
  await expect(heading(page)).toBeFocused();
  // the primary action stays enabled; its press names what is missing and focuses the field
  await tabTo(page, page.locator('.sb-bottom-block button[type="submit"]'));
  await page.keyboard.press("Enter");
  await expect(page.locator("#app-f-name")).toBeFocused();
  await expect(page.locator("#app-f-name-error")).toHaveText("Name des Teams fehlt.");
  await page.keyboard.type(TEAM_NAME);
  // the catalogue is one stop, the arrow keys move the choice
  await tabTo(page, page.getByRole("radio", { name: "Team-Check" }));
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: "DevEx-Check" })).toBeChecked();
  await page.keyboard.press("Enter");
  // in the room: the team's name is the heading, and the heading has the focus
  await expect(heading(page)).toHaveText(TEAM_NAME);
  await expect(heading(page)).toBeFocused();
  await expect(main(page)).toContainText("Noch keine Runde");
  await expect(main(page)).toContainText("DevEx-Check · 6 Personen im Team");
  await expect(main(page).getByRole("button", { name: "Behalten" })).toBeVisible();
  // the moderation's next step is the primary action; the team's link waits in the room's head
  await tabTo(page, main(page).getByRole("link", { name: "Puls starten" }));
  await expect(page.locator("header").getByRole("button", { name: "Link kopieren" })).toBeVisible();
});

test("answer a pulse by keyboard: the three steps are one stop, the arrow keys choose, the action goes on", async ({
  page,
}) => {
  const { teamId, adminToken } = await makeTeam(page);
  await startPulse(page, teamId, adminToken, ["purpose", "pace"]);
  await enter(page, teamId);
  await tabTo(page, main(page).getByRole("link", { name: "Puls beantworten" }));
  await page.keyboard.press("Enter");
  await expect(heading(page)).toHaveText("Puls beantworten");
  await expect(heading(page)).toBeFocused();
  await tabTo(page, page.getByRole("radio", { name: "Gut", exact: true }));
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: "Geht so", exact: true })).toBeChecked();
  await tabTo(page, page.getByRole("button", { name: "Weiter: Frage 2" }));
  await page.keyboard.press("Enter");
  await expect(page.getByText("Frage 2 von 2", { exact: true })).toBeVisible();
  // the focus is back in the steps of the next card
  await expect(page.getByRole("radio", { name: "Gut", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: "Schlecht", exact: true })).toBeChecked();
  await tabTo(page, page.getByRole("button", { name: "Absenden" }));
  await page.keyboard.press("Enter");
  await expect(heading(page)).toHaveText("Danke");
});

test("delete the team through the dialog: Escape returns the focus, „Löschen“ deletes", async ({ page }) => {
  const { teamId, adminToken } = await makeTeam(page);
  await enter(page, teamId, adminToken);
  const remove = main(page).getByRole("button", { name: "Team löschen" });
  await tabTo(page, remove);
  await page.keyboard.press("Enter");
  const dialog = page.locator("#app-dlg-delete");
  await expect(dialog.locator('button[value="cancel"]')).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(remove).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(dialog.locator('button[value="confirm"]')).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(heading(page)).toHaveText("Team gelöscht");
  await expect(heading(page)).toBeFocused();
});

test("the site's head: „Hell oder Dunkel“ switches, says so and is stored; the language swaps without a reload", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => ((window as unknown as { marker: number }).marker = 1));
  await tabTo(page, themeButton(page));
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".sb-site-header [role=status]")).toHaveText("Dunkel ist an.");
  expect(await page.evaluate(() => localStorage.getItem("sb-theme"))).toBe("dark");
  await expect(themeButton(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", /./);
  expect(await page.evaluate(() => localStorage.getItem("sb-theme"))).toBeNull();
  await tabTo(page, page.getByRole("radio", { name: "Deutsch" }));
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "English" })).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(heading(page)).toHaveText("How is your team really doing?");
  expect(await page.evaluate(() => (window as unknown as { marker?: number }).marker)).toBe(1);
  await page.reload();
  await expect(heading(page)).toHaveText("How is your team really doing?");
});

test("a room's „Mehr“: the moderation's row first, then „Hell oder Dunkel“ and the language", async ({ page }) => {
  const { teamId, adminToken } = await makeTeam(page);
  await enter(page, teamId, adminToken);
  await tabTo(page, more(page));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Moderationslink kopieren", exact: true })).toBeFocused();
  await downTo(page, row(page, "Dunkel"));
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(more(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await downTo(page, row(page, "English"));
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator(".app-state__sentence")).toHaveText("No round yet");
});

test("the command palette opens with ⌘K or Strg+K, finds by typing and gives the focus back", async ({ page }) => {
  await page.goto("/");
  await themeButton(page).focus();
  await page.keyboard.press("ControlOrMeta+k");
  const palette = page.locator("#app-commands");
  await expect(palette.getByRole("combobox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(palette).toBeHidden();
  await expect(themeButton(page)).toBeFocused();
  await page.keyboard.press("ControlOrMeta+k");
  await page.keyboard.type("einst");
  await page.keyboard.press("Enter");
  await expect(heading(page)).toHaveText("Einstellungen");
  await expect(heading(page)).toBeFocused();
});
