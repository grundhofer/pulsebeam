// The team room of stage 1 in real browsers against the built app and the Worker in workerd (PLAN.md 5, Etappe 1):
// two browsers in one room, the moderation link against the team's link, and no request to a foreign host.
import { test, expect, type Page } from "@playwright/test";
import { enter, know, LONG_NAME, makeTeam, stored, storedTokens, TEAM_NAME } from "./app";

test.use({ reducedMotion: "reduce" });

const here = (page: Page) => page.locator(".app-state__note [role=status]");
const moderation = (page: Page) => page.getByRole("region", { name: "Moderation" });

test("two browsers open the same team link and see each other arrive and go, as a number", async ({
  page,
  browser,
}) => {
  const { teamId } = await makeTeam(page);
  await enter(page, teamId);
  await expect(here(page)).toHaveText("1 Person ist gerade da");
  const context = await browser.newContext();
  const other = await context.newPage();
  await enter(other, teamId);
  await expect(here(other)).toHaveText("2 Personen sind gerade da");
  await expect(here(page)).toHaveText("2 Personen sind gerade da");
  // nobody's name stands anywhere: there is none
  await expect(page.locator(".app-state")).not.toContainText("(du)");
  await context.close();
  await expect(here(page)).toHaveText("1 Person ist gerade da");
});

test("the moderation link shows the moderation's controls, the team's link does not", async ({ page, browser }) => {
  const { teamId, adminToken } = await makeTeam(page);
  await enter(page, teamId, adminToken);
  // the token is taken out of the address and kept
  await expect(page).toHaveURL(new RegExp(`/t/${teamId}$`));
  expect(await storedTokens(page)).toEqual({ [teamId]: adminToken });
  expect(await stored(page)).toEqual([TEAM_NAME]);
  await expect(moderation(page)).toBeVisible();
  await expect(moderation(page).getByRole("button", { name: "Behalten" })).toBeVisible();
  await expect(moderation(page).getByRole("button", { name: "Team löschen" })).toBeVisible();

  const context = await browser.newContext();
  const member = await context.newPage();
  await enter(member, teamId);
  await expect(member.locator(".app-state__sentence")).toHaveText("Noch keine Runde");
  await expect(moderation(member)).toHaveCount(0);
  await expect(member.getByRole("button", { name: "Team löschen" })).toHaveCount(0);
  await expect(member.getByRole("button", { name: "Behalten" })).toHaveCount(0);
  // the moderation deletes the team: the member's room says so at once
  await moderation(page).getByRole("button", { name: "Team löschen" }).click();
  await page.locator('#app-dlg-delete button[value="confirm"]').click();
  await expect(member.locator("[data-sb-view] h1")).toHaveText("Team gelöscht");
  await context.close();
});

test("no request goes to another origin and no cookie is set on the public pages, nor while a team is made, opened by a second browser and deleted", async ({
  page,
  browser,
}) => {
  const foreign: string[] = [];
  const own = new URL(test.info().project.use.baseURL ?? "").origin;
  const watch = (p: Page) =>
    p.on("request", (request) => {
      const url = new URL(request.url());
      if (url.origin !== own && !url.protocol.startsWith("data")) foreign.push(request.url());
    });
  watch(page);
  // the pages meant to be found, as their files arrive and as the app draws them (stage 5)
  for (const path of ["/", "/team-check", "/en/devex-check", "/anonym", "/en/anonymity"]) {
    await page.goto(path);
    await page.locator("[data-sb-view] h1").first().waitFor();
  }
  await page.goto("/neu");
  await page.getByLabel("Name des Teams").fill(TEAM_NAME);
  await page.getByRole("button", { name: "Team anlegen" }).click();
  await page.locator(".app-state__sentence").waitFor();
  const teamId = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  const context = await browser.newContext();
  const other = await context.newPage();
  watch(other);
  await enter(other, teamId);
  await page.getByRole("region", { name: "Moderation" }).getByRole("button", { name: "Team löschen" }).click();
  await page.locator('#app-dlg-delete button[value="confirm"]').click();
  await expect(other.locator("[data-sb-view] h1")).toHaveText("Team gelöscht");
  // and no cookie, from the app or the Worker, in either browser („Wie PulseBeam anonym bleibt“)
  expect(await context.cookies()).toEqual([]);
  await context.close();
  expect(foreign).toEqual([]);
  expect(await page.context().cookies()).toEqual([]);
});

test("a link of a team that does not exist says so", async ({ page }) => {
  await page.goto(`/t/${"0".repeat(64)}`);
  await expect(page.locator("[data-sb-view] h1")).toHaveText("Unbekanntes Team");
});

test("„Link kopieren“ puts the team's link on the clipboard, „Moderationslink kopieren“ the one with the token", async ({
  browser,
}) => {
  const context = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage();
  const { teamId, adminToken } = await makeTeam(page);
  await enter(page, teamId, adminToken);
  const origin = new URL(page.url()).origin;
  await page.getByRole("button", { name: "Link kopieren" }).first().click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`${origin}/t/${teamId}`);
  await page.getByRole("button", { name: "Mehr" }).click();
  await page.getByRole("menuitem", { name: "Moderationslink kopieren" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(`${origin}/t/${teamId}#admin=${adminToken}`);
  await context.close();
});

test("a team is taken off the list at once, and „Rückgängig“ brings back its place, its key and its token", async ({
  page,
}) => {
  await page.goto("/");
  await know(page);
  await page.goto("/teams");
  const names = page.locator(".sb-list-row__link");
  await expect(names).toHaveText([TEAM_NAME, LONG_NAME]);
  const kept = () =>
    page.evaluate(() => {
      const { state } = JSON.parse(localStorage.getItem("pulsebeam-teams") ?? "{}");
      return { teams: state.teams, adminTokens: state.adminTokens };
    });
  const before = await kept();
  await page.getByRole("button", { name: `Mehr zu „${LONG_NAME}“` }).click();
  await page.getByRole("menuitem", { name: "Aus der Liste entfernen" }).click();
  await expect(names).toHaveText([TEAM_NAME]);
  await expect(
    page.getByText(`„${LONG_NAME}“ ist aus der Liste entfernt. Dieses Gerät moderiert das Team nicht mehr.`),
  ).toBeVisible();
  // the message outlives a change of view
  await page.getByRole("link", { name: "Einstellungen" }).click();
  await page.getByRole("button", { name: "Rückgängig" }).click();
  await page.getByRole("link", { name: "Meine Teams" }).click();
  await expect(names).toHaveText([TEAM_NAME, LONG_NAME]);
  expect(await kept()).toEqual(before);
});
