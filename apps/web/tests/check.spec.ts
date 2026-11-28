// The live check of stage 3 in real browsers against the built app and the Worker in workerd (PLAN.md 5, Etappe 3):
// six browsers play a check over several cards; the sums appear for all at once and only after „Aufdecken“; a card with
// two votes says that there were too few; the end leads everybody to the result, the least agreed card first; and no
// request goes to a foreign host.
import { test, expect, type Browser, type Page } from "@playwright/test";
import { enter, makeTeam } from "./app";

test.use({ reducedMotion: "reduce" });

const sentence = (page: Page) => page.locator(".app-state__sentence");
const primary = (page: Page) => page.locator(".sb-bottom-block .sb-primary-action");
const heading = (page: Page) => page.locator("[data-sb-view] h2.app-flow__title");

async function member(browser: Browser, teamId: string) {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await enter(page, teamId);
  return { context, page };
}

test("six browsers play a check: sums only after the reveal, too few votes said, the end sorted", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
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
  const members = [];
  for (let index = 0; index < 5; index += 1) {
    const one = await member(browser, teamId);
    watch(one.page);
    members.push(one);
  }
  // the moderation starts the check from its area in the room and is taken to it
  await page.getByRole("button", { name: "Check starten", exact: true }).click();
  await expect(heading(page)).toHaveText("Ziel");
  for (const one of members) {
    await expect(primary(one.page)).toHaveText("Zum Check");
    await primary(one.page).click();
    await expect(heading(one.page)).toHaveText("Ziel");
  }
  await expect(sentence(page)).toHaveText("Karte 1 von 10 · 0 von 6 haben gewählt");

  // card 1: five choose; nobody sees anything but the count before the reveal
  const steps = ["Gut", "Gut", "Schlecht", "Schlecht", "Geht so"];
  for (const [index, one] of members.entries()) {
    await one.page.getByRole("radio", { name: steps[index], exact: true }).check();
  }
  await expect(sentence(page)).toHaveText("Karte 1 von 10 · 5 von 6 haben gewählt");
  for (const one of members) {
    await expect(sentence(one.page)).toHaveText("Karte 1 von 10 · 5 von 6 haben gewählt");
    await expect(one.page.locator(".app-share")).toHaveCount(0);
  }
  await expect(primary(page)).toHaveText("Aufdecken");
  await primary(page).click();
  for (const p of [page, ...members.map((one) => one.page)]) {
    await expect(sentence(p)).toHaveText("Aufgedeckt: uneinig");
    await expect(p.locator(".app-share__count")).toHaveText(["2", "1", "2"]);
  }
  await page.getByLabel(/Maßnahme zu dieser Karte/).fill("Ziel im nächsten Planning klären");
  await page.getByRole("button", { name: "Maßnahme festhalten" }).click();
  await expect(members[0]!.page.getByText("Festgehalten: Ziel im nächsten Planning klären")).toBeVisible();

  // card 2: two choose, then the reveal says too few
  await primary(page).click();
  for (const p of [page, ...members.map((one) => one.page)]) await expect(heading(p)).toHaveText("Tempo");
  await members[0]!.page.getByRole("radio", { name: "Gut", exact: true }).check();
  await members[1]!.page.getByRole("radio", { name: "Schlecht", exact: true }).check();
  await expect(sentence(page)).toHaveText("Karte 2 von 10 · 2 von 6 haben gewählt");
  await primary(page).click();
  for (const p of [page, ...members.map((one) => one.page)]) {
    await expect(sentence(p)).toHaveText("Aufgedeckt: zu wenige Stimmen");
    await expect(p.locator(".app-share")).toHaveCount(0);
  }

  // card 3: everybody agrees, the key N went on to it
  await page.keyboard.press("n");
  for (const p of [page, ...members.map((one) => one.page)]) await expect(heading(p)).toHaveText("Qualität");
  for (const one of members) await one.page.getByRole("radio", { name: "Gut", exact: true }).check();
  await page.getByRole("radio", { name: "Gut", exact: true }).check();
  await expect(sentence(page)).toHaveText("Karte 3 von 10 · 6 von 6 haben gewählt");
  await page.keyboard.press("a");
  await expect(sentence(page)).toHaveText("Aufgedeckt: einig");

  // the end: everybody lands on the result, the least agreed card first
  await page.getByRole("button", { name: "Check beenden", exact: true }).click();
  await page.locator('#app-dlg-end button[value="confirm"]').click();
  for (const p of [page, ...members.map((one) => one.page)]) {
    await expect(p.locator("[data-sb-view] h1")).toHaveText("Ergebnis");
    await expect(p.locator(".app-result__head")).toHaveText(/^Check vom \d\d\.\d\d\.\d{4}$/);
    await expect(p.locator(".app-result__title").first()).toHaveText(/^Ziel\s*uneinig$/);
    await expect(p.locator(".app-result__title").nth(1)).toHaveText(/^Qualität\s*einig$/);
    await expect(p.getByText("Zu wenige Stimmen: Tempo")).toBeVisible();
  }
  // the action can be ticked off by a member; the tick shows once the team has taken it, for everybody
  await members[2]!.page.getByRole("checkbox", { name: /Ziel im nächsten Planning klären/ }).click();
  await expect(members[2]!.page.getByRole("checkbox", { name: /Ziel im nächsten Planning klären/ })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: /Ziel im nächsten Planning klären/ })).toBeChecked();
  for (const one of members) await one.context.close();
  expect(foreign).toEqual([]);
});
