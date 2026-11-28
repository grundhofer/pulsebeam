// The three legal texts: „Impressum“, „Datenschutz“ and „Barrierefreiheit“. The footer of every kind of page links
// all three; the accessibility statement renders in German and in English with its date, the draft's notice while
// operator.ts holds a placeholder, and the operator's contact for reporting a barrier; and the three texts pass axe
// light and dark at 390 and 1440 px in both languages. tests/screens.spec.ts checks them with everything else it
// looks at (light at 390 px, dark at 1440 px, German); here are the pairings and the language it leaves out, as the
// statement says they are checked.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { makeTeam } from "./app";
import { collectCut, sidewaysScroll } from "./sebaro-checks";

test.use({ reducedMotion: "reduce", colorScheme: "light" });

const LEGAL = { "/impressum": "imprint", "/datenschutz": "privacy", "/barrierefreiheit": "accessibility" } as const;
// and since stage 5 how the product stays anonymous, at the address of the page's language
const FOOTER = {
  de: ["Impressum", "Datenschutz", "Barrierefreiheit", "Anonymität"],
  en: ["Imprint", "Privacy", "Accessibility", "Anonymity"],
};
const heading = (page: Page) => page.locator("[data-sb-view] h1");
const footerLinks = (page: Page) => page.locator(".sb-site-footer__links a[href^='/']");

async function inEnglish(page: Page) {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("sb-lang", "en"));
}

test("the footer of every kind of page links the three legal texts and the anonymity page, each opens its page", async ({
  page,
}) => {
  const { teamId } = await makeTeam(page);
  // the start, a list, a form, a team room, an address of no team, settings, an about page, the legal texts
  // themselves and an unknown address
  for (const path of [
    "/",
    "/teams",
    "/neu",
    `/t/${teamId}`,
    "/t/kein-team",
    "/einstellungen",
    "/lizenzen",
    ...Object.keys(LEGAL),
    "/team-check",
    "/anonym",
    "/gibt-es-nicht",
  ]) {
    await page.goto(path);
    await expect(heading(page)).not.toHaveCount(0);
    await expect(footerLinks(page), path).toHaveText(FOOTER.de);
    expect(await footerLinks(page).evaluateAll((links) => links.map((a) => a.getAttribute("href"))), path).toEqual([
      "/impressum",
      "/datenschutz",
      "/barrierefreiheit",
      "/anonym",
    ]);
  }
  await page.goto(`/t/${teamId}`);
  await page.locator('.sb-site-footer a[href="/barrierefreiheit"]').click();
  await expect(page).toHaveURL(/\/barrierefreiheit$/);
  await expect(heading(page)).toHaveText("Barrierefreiheit");
  await expect(heading(page)).toBeFocused();

  // in English the same four, in the same order; the legal texts at the same addresses
  await page.evaluate(() => localStorage.setItem("sb-lang", "en"));
  await page.goto("/neu");
  await expect(footerLinks(page)).toHaveText(FOOTER.en);
});

test("the operator released the legal texts: none says it is a draft, none holds a placeholder", async ({ page }) => {
  // operator.ts is filled for the launch (2026-11-28); until then each text said „Entwurf“
  for (const path of Object.keys(LEGAL)) {
    await page.goto(path);
    await expect(heading(page), path).toBeVisible();
    await expect(page.locator(".sb-callout--warning"), path).toHaveCount(0);
    await expect(page.locator(".sb-prose mark"), path).toHaveCount(0);
  }
});

test("the accessibility statement in German: its date, the checks and how to report a barrier", async ({ page }) => {
  await page.goto("/barrierefreiheit");
  await expect(heading(page)).toHaveText("Barrierefreiheit");
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  const text = page.locator(".sb-prose");
  await expect(text.locator("h2")).toHaveText([
    "Was PulseBeam ist",
    "So lässt es sich bedienen",
    "Große Schrift, Farben und Bewegung",
    "Anforderungen und Prüfstand",
    "Bekannte Einschränkungen",
    "Barrieren melden",
  ]);
  // no conformance is claimed: the target, „teilweise“, and checks that never ran stand as „offen“
  await expect(text).toContainText("WCAG) 2.2");
  await expect(text).toContainText("teilweise vereinbar");
  await expect(text).toContainText("Screenreader, zum Beispiel VoiceOver, NVDA oder TalkBack: offen.");
  await expect(text).not.toContainText("Marktüberwachung");
  await expect(text).toContainText("info@sebaro-ventures.de");
});

test("the accessibility statement in English: the same page, its own language", async ({ page }) => {
  await inEnglish(page);
  await page.goto("/barrierefreiheit");
  await expect(heading(page)).toHaveText("Accessibility");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  const text = page.locator(".sb-prose");
  await expect(text.locator("h2")).toHaveText([
    "What PulseBeam is",
    "How to use it",
    "Large text, colours and motion",
    "Requirements and state of testing",
    "Known limitations",
    "Report a barrier",
  ]);
  await expect(text).toContainText("partially conformant");
  await expect(text).toContainText("info@sebaro-ventures.de");
});

// axe, sideways scrolling and cut text for the three legal texts, in the four pairings of light and dark, 390 and
// 1440 px, in both languages
for (const lang of ["de", "en"] as const) {
  for (const scheme of ["light", "dark"] as const) {
    for (const width of [390, 1440]) {
      test(`axe: the legal texts in ${lang}, ${scheme} at ${width} px`, async ({ browser }) => {
        const context = await browser.newContext({
          viewport: { width, height: width < 640 ? 844 : 900 },
          colorScheme: scheme,
          reducedMotion: "reduce",
        });
        const page = await context.newPage();
        const problems: string[] = [];
        page.on("console", (m) => {
          if (m.type() === "error") problems.push(m.text());
        });
        if (lang === "en") await inEnglish(page);
        for (const [path, name] of Object.entries(LEGAL)) {
          await page.goto(path);
          await expect(page.locator(`[data-sb-view="${name}"]`)).toHaveCount(1);
          await expect(page.locator("html")).toHaveAttribute("lang", lang);
          await page.evaluate(() => document.fonts.ready.then(() => true));
          expect(await page.evaluate(sidewaysScroll), path).toBeLessThanOrEqual(1);
          expect(await page.evaluate(collectCut), path).toEqual([]);
          const axe = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"])
            .analyze();
          expect(
            axe.violations.map((v) => `${path} ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
          ).toEqual([]);
        }
        expect(problems, "console errors").toEqual([]);
        await context.close();
      });
    }
  }
}
