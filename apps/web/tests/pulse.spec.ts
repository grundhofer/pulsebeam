// The pulse of stage 2 in real browsers against the built app and the Worker in workerd (PLAN.md 5, Etappe 2): the
// moderation starts it, three browsers answer it, the moderation closes it, and everybody sees the sums; with two
// answers nothing is kept; the result goes out as Markdown; and no request goes to a foreign host.
import { readFile } from "node:fs/promises";
import { test, expect, type Browser, type Page } from "@playwright/test";
import { answerPulse, enter, makeTeam, startPulse } from "./app";

test.use({ reducedMotion: "reduce" });

const sentence = (page: Page) => page.locator(".app-state__sentence");
/** How many have answered: the room's one Spur. */
const answered = (page: Page) => page.locator(".sb-spur");
const primary = (page: Page) => page.locator(".sb-bottom-block .sb-primary-action");

/** A member's browser in the team's room. */
async function member(browser: Browser, teamId: string) {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await enter(page, teamId);
  return { context, page };
}

/** Walks a member through the pulse's five cards, one step each, and sends. */
async function answer(page: Page, steps: string[]) {
  await primary(page).click();
  await expect(page.locator("[data-sb-view] h1")).toHaveText("Puls beantworten");
  for (const [index, step] of steps.entries()) {
    // the steps' name, which both forms carry: whether the words or the line below shows depends on the font's width
    await expect(page.getByRole("list", { name: `Frage ${index + 1} von ${steps.length}`, exact: true })).toBeVisible();
    await page.getByRole("radio", { name: step, exact: true }).check();
    await primary(page).click();
  }
  await expect(page.locator("[data-sb-view] h1")).toHaveText("Danke");
  await page.getByRole("link", { name: "Zurück zum Team" }).click();
  await expect(primary(page)).toHaveText("Antwort ändern");
}

test("the moderation starts a pulse, three browsers answer it, it closes, and everybody sees the sums", async ({
  page,
  browser,
}) => {
  const foreign: string[] = [];
  const own = new URL(test.info().project.use.baseURL ?? "").origin;
  const watch = (p: Page) =>
    p.on("request", (request) => {
      const url = new URL(request.url());
      if (url.origin !== own && !url.protocol.startsWith("data") && !url.protocol.startsWith("blob")) {
        foreign.push(request.url());
      }
    });
  watch(page);
  const { teamId, adminToken } = await makeTeam(page);
  await enter(page, teamId, adminToken);
  await expect(primary(page)).toHaveText("Puls starten");
  await primary(page).click();
  await expect(page.locator("[data-sb-view] h1")).toHaveText("Puls starten");
  await page.getByLabel("Läuft").selectOption("2");
  await primary(page).click();
  await expect(sentence(page)).toHaveText(/^Puls läuft bis /);
  await expect(answered(page)).toHaveText("0 von 7 haben geantwortet");

  const members = [];
  for (let index = 0; index < 3; index += 1) {
    const one = await member(browser, teamId);
    watch(one.page);
    members.push(one);
  }
  const [a, b, c] = members;
  if (!a || !b || !c) throw new Error("three members");
  await expect(sentence(a.page)).toHaveText(/^Puls läuft bis /);
  await answer(a.page, ["Gut", "Gut", "Gut", "Schlecht", "Gut"]);
  await answer(b.page, ["Gut", "Geht so", "Schlecht", "Gut", "Gut"]);
  await answer(c.page, ["Geht so", "Schlecht", "Schlecht", "Gut", "Gut"]);
  // the room hears how many, never who or what
  await expect(answered(page)).toHaveText("3 von 7 haben geantwortet");
  await expect(answered(a.page)).toHaveText("3 von 7 haben geantwortet");

  await primary(page).click();
  await page.locator('#app-dlg-close button[value="confirm"]').click();
  for (const p of [page, a.page, b.page, c.page]) {
    await expect(sentence(p)).toHaveText(/^Letzter Puls vom \d\d\.\d\d\.\d{4}$/);
  }
  await expect(a.page.getByText(/3 Antworten · Am uneinigsten: /)).toBeVisible();
  await a.page.getByRole("link", { name: "Ergebnis ansehen" }).click();
  await expect(a.page.locator("[data-sb-view] h1")).toHaveText("Ergebnis");
  // „Offen reden“: 1 good, 0 so-so, 2 bad, the least agreed card, first
  const first = a.page.locator(".app-result__card").first();
  await expect(first.locator(".app-result__title")).toHaveText(/^Offen reden\s*uneinig$/);
  await expect(first.locator(".app-share__count")).toHaveText(["1", "0", "2"]);
  await expect(first.locator(".app-result__change")).toHaveText("zum ersten Mal gefragt");
  for (const one of members) await one.context.close();
  expect(foreign).toEqual([]);
});

test("with two answers the pulse keeps nothing, and everybody hears so", async ({ page, browser }) => {
  const { teamId, adminToken } = await makeTeam(page);
  const roundId = await startPulse(page, teamId, adminToken);
  await answerPulse(page, teamId, roundId, "good");
  await answerPulse(page, teamId, roundId, "bad");
  await enter(page, teamId, adminToken);
  await expect(answered(page)).toHaveText("2 von 7 haben geantwortet");
  const other = await member(browser, teamId);
  await primary(page).click();
  await expect(page.locator("#app-dlg-close")).toContainText("Bisher haben erst 2 geantwortet.");
  await page.locator('#app-dlg-close button[value="confirm"]').click();
  await expect(sentence(page)).toHaveText("Zu wenige Antworten, nichts gespeichert");
  await expect(sentence(other.page)).toHaveText("Zu wenige Antworten, nichts gespeichert");
  // the round has no result to open
  await expect(other.page.getByRole("link", { name: "Ergebnis ansehen" })).toHaveCount(0);
  await other.context.close();
});

test("a result goes out as Markdown: sums only", async ({ page }) => {
  const { teamId, adminToken } = await makeTeam(page);
  const roundId = await startPulse(page, teamId, adminToken);
  for (const level of ["good", "meh", "bad", "good"] as const) await answerPulse(page, teamId, roundId, level);
  await enter(page, teamId, adminToken);
  await primary(page).click();
  await page.locator('#app-dlg-close button[value="confirm"]').click();
  await page.getByRole("link", { name: "Ergebnis ansehen" }).click();
  await expect(page.locator("[data-sb-view] h1")).toHaveText("Ergebnis");
  const [download] = await Promise.all([page.waitForEvent("download"), primary(page).click()]);
  expect(download.suggestedFilename()).toMatch(/^pulsebeam-\d{4}-\d\d-\d\d\.md$/);
  const text = await readFile((await download.path()) ?? "", "utf8");
  expect(text).toMatch(/^# Team Nord · Puls vom \d\d\.\d\d\.\d{4}\n/);
  expect(text).toContain("4 Antworten, die uneinigsten Karten zuerst.");
  expect(text).toContain("- 2 gut, 1 geht so, 1 schlecht");
  expect(text).toContain("Aus PulseBeam: nur Summen, keine einzelnen Antworten.");
});
