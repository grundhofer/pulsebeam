// Stage 4 in real browsers against the built app and the Worker in workerd (PLAN.md 5, Etappe 4): two pulses and a
// check stand in the history as one row per question, a card of the check outside the pulse only at its date; the
// history goes out as Markdown with sums only; the moderation sets the rhythm of the pulse, every member sees it at
// once, and the calendar file carries the team's link and never the moderation's.
import { readFile } from "node:fs/promises";
import { test, expect, type Page } from "@playwright/test";
import { enter, makeHistory, makeTeam } from "./app";

test.use({ reducedMotion: "reduce" });

const sentence = (page: Page) => page.locator(".app-state__sentence");
const primary = (page: Page) => page.locator(".sb-bottom-block .sb-primary-action");
const DATE = String.raw`\d\d\.\d\d\.\d{4}`;

test("two pulses and a check stand in the history as one row per question", async ({ page }) => {
  const { teamId } = await makeHistory(page);
  await enter(page, teamId);
  await page.getByRole("link", { name: "Verlauf ansehen" }).click();
  await expect(page.locator("[data-sb-view] h1")).toHaveText("Verlauf");
  await expect(sentence(page)).toHaveText(new RegExp(`^3 Runden seit ${DATE}$`));
  const table = page.getByRole("table", { name: "Verlauf je Frage" });
  await expect(table.locator("thead .app-history__round")).toHaveText([
    new RegExp(`^Check vom ${DATE}$`),
    new RegExp(`^Puls vom ${DATE}$`),
    new RegExp(`^Puls vom ${DATE}$`),
  ]);
  await expect(table.locator("tbody th")).toHaveText([
    "Ziel",
    "Tempo",
    "Qualität",
    "Offen reden",
    "Unterstützung",
    "Belastung",
  ]);
  const row = (card: string) => table.locator("tbody tr").filter({ has: page.getByRole("rowheader", { name: card }) });
  // „Qualität“: only at the check's date
  await expect(row("Qualität").locator("td")).toHaveText([/^3 · 1 · 0/, /^–/, /^–/]);
  // „Tempo“: two votes in the check, too few
  await expect(row("Tempo").locator("td").first()).toHaveText("zu wenige");
  // „Ziel“: in every round, the newest first
  await expect(row("Ziel").locator(".app-history__counts")).toHaveText(["1 · 1 · 2", "1 · 2 · 1", "2 · 1 · 1"]);
  await expect(row("Ziel").locator(".app-history__spread")).toHaveText(["uneinig", "uneinig", "uneinig"]);
  // the action with its state
  await expect(page.getByText("Ziele im Planning vorlesen").locator("xpath=ancestor::li")).toContainText("Offen");
  // nothing but sums came in: the page holds no step of anybody, and a history has no primary action
  await expect(page.locator(".sb-primary-action")).toHaveCount(0);

  // with the keyboard: the table's box takes the focus and scrolls
  const box = page.getByRole("region", { name: "Verlauf je Frage" });
  await box.focus();
  await expect(box).toBeFocused();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Verlauf als Markdown sichern" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^pulsebeam-verlauf-\d{4}-\d\d-\d\d\.md$/);
  const text = await readFile((await download.path()) ?? "", "utf8");
  expect(text).toMatch(/^# Team Nord · Verlauf\n\n3 Runden seit \d\d\.\d\d\.\d{4}, die neueste zuerst\.\n/);
  expect(text).toMatch(
    new RegExp(`## Qualität\\n\\n- Check vom ${DATE}: 3 gut, 1 geht so, 0 schlecht · gemischt\\n\\n`),
  );
  expect(text).toMatch(new RegExp(`## Tempo\\n\\n- Check vom ${DATE}: zu wenige Antworten, nichts gespeichert\\n`));
  expect(text).toContain("- [ ] Ziele im Planning vorlesen (Ziel · Check vom");
  expect(text).toContain("Aus PulseBeam: nur Summen, keine einzelnen Antworten.");
});

test("a team without a round that is over has no history yet", async ({ page }) => {
  const { teamId } = await makeTeam(page);
  await page.goto(`/t/${teamId}/verlauf`);
  await expect(sentence(page)).toHaveText("Noch kein Verlauf");
  await expect(primary(page)).toHaveText("Zurück zum Team");
});

test("the moderation sets the rhythm, a member sees it at once, and the calendar file carries the team's link", async ({
  page,
  browser,
}) => {
  const { teamId, adminToken } = await makeTeam(page);
  const other = await browser.newContext({ reducedMotion: "reduce" });
  const memberPage = await other.newPage();
  await enter(memberPage, teamId);
  await expect(memberPage.getByRole("heading", { level: 2, name: "Takt" })).toHaveCount(0);

  await enter(page, teamId, adminToken);
  await page.getByRole("link", { name: "Takt festlegen" }).click();
  await expect(page.locator("[data-sb-view] h1")).toHaveText("Takt des Pulses");
  await page.getByLabel("Wochentag").selectOption({ label: "Montag" });
  await page.getByLabel("Wie oft").selectOption({ label: "Alle 2 Wochen" });
  await page.getByLabel("Uhrzeit").fill("10:00");
  await expect(page.getByText(/^In der Zeitzone .+\. Der erste Termin: Montag, /)).toBeVisible();
  await primary(page).click();
  await expect(sentence(page)).toHaveText("Noch keine Runde");
  const area = (p: Page) => p.getByRole("heading", { level: 2, name: "Takt" }).locator("xpath=ancestor::section");
  await expect(area(page)).toContainText("Alle 2 Wochen am Montag um 10:00");
  await expect(area(memberPage)).toContainText("Alle 2 Wochen am Montag um 10:00");
  await expect(memberPage.locator(".app-state")).toContainText(/Nächster Puls: Montag, \d+\. \w+ um 10:00/);

  const [download] = await Promise.all([
    memberPage.waitForEvent("download"),
    memberPage.getByRole("button", { name: "Kalenderdatei sichern" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("pulsebeam-team-nord.ics");
  const file = test.info().outputPath("pulsebeam-team-nord.ics");
  await download.saveAs(file);
  const ics = await readFile(file, "utf8");
  const lines = ics.replace(/\r\n /g, "").split("\r\n");
  const origin = new URL(test.info().project.use.baseURL ?? "").origin;
  expect(lines).toContain(`URL:${origin}/t/${teamId}`);
  expect(lines).toContain("RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO");
  expect(lines.find((line) => line.startsWith("DTSTART;TZID="))).toMatch(/T100000$/);
  expect(ics).not.toContain(adminToken);
  expect(ics).not.toMatch(/admin/i);
  for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);

  // the moderation changes it, and takes it away
  await page.getByRole("link", { name: "Takt ändern" }).click();
  await page.getByLabel("Wie oft").selectOption({ label: "Jede Woche" });
  await primary(page).click();
  await expect(area(memberPage)).toContainText("Jede Woche am Montag um 10:00");
  await page.getByRole("link", { name: "Takt ändern" }).click();
  await page.getByRole("button", { name: "Takt entfernen" }).click();
  await expect(page.getByRole("link", { name: "Takt festlegen" })).toBeVisible();
  await expect(memberPage.getByRole("heading", { level: 2, name: "Takt" })).toHaveCount(0);
  // „Rückgängig“ brings it back, for everybody
  await page.getByRole("button", { name: "Rückgängig" }).click();
  await expect(area(memberPage)).toContainText("Jede Woche am Montag um 10:00");
  await other.close();
});
