// The pages meant to be found (stage 5): the page of each catalogue and how the product stays anonymous, each at one
// address per language (src/lib/site.ts). What a reader without the script gets is the file the build wrote for the
// address (src/lib/prerender.ts): its language, title, sentence, canonical address, both languages and the page's
// text. With the script the app draws the same page in the address's language, without touching the stored choice.
// And the sitemap of the product's domain. The screens of these pages are in tests/screens.spec.ts.
import { expect, test } from "@playwright/test";

const ORIGIN = "https://pulsebeam.de";

test("each address of a public page answers with its own file: language, title, links and text, without the script", async ({
  request,
}) => {
  const pages = [
    ["/team-check", "de", "Team-Check: alle Karten und ihre Pole · PulseBeam", "Team-Check"],
    ["/en/team-check", "en", "Team check: all cards and their poles · PulseBeam", "Team check"],
    ["/devex-check", "de", "DevEx-Check: alle Karten und ihre Pole · PulseBeam", "DevEx-Check"],
    ["/en/devex-check", "en", "DevEx check: all cards and their poles · PulseBeam", "DevEx check"],
    ["/anonym", "de", "Anonymität · PulseBeam", "Wie PulseBeam anonym bleibt"],
    ["/en/anonymity", "en", "Anonymity · PulseBeam", "How PulseBeam stays anonymous"],
  ] as const;
  for (const [path, lang, title, heading] of pages) {
    const response = await request.get(path, { headers: { accept: "text/html" } });
    expect(response.status(), path).toBe(200);
    // the address itself, no detour over a redirect
    expect(response.url(), path).toMatch(new RegExp(`${path}$`));
    expect(response.headers()["x-robots-tag"], path).toBeUndefined();
    const html = await response.text();
    expect(html, path).toContain(`<html lang="${lang}" data-sb-start>`);
    expect(html, path).toContain(`<title>${title}</title>`);
    expect(html, path).toMatch(/<meta name="description" content="[^"]{60,}" \/>/);
    expect(html, path).toContain(`<link rel="canonical" href="${ORIGIN}${path}" />`);
    expect(html.match(/<link rel="alternate" hreflang=/g), path).toHaveLength(3);
    expect(html, path).toContain(`<h1 class="app-title">${heading}</h1>`);
    // the app's own script still comes, and the policy is the same
    expect(html, path).toMatch(/<script type="module" crossorigin src="\/assets\/index-[^"]+\.js"><\/script>/);
    expect(response.headers()["content-security-policy"], path).toContain("default-src 'self'");
  }
  // the shell every other address gets names no canonical address and no text: a team's room must never claim one
  const shell = await (
    await request.get(`/t/${"0123456789abcdef".repeat(4)}`, { headers: { accept: "text/html" } })
  ).text();
  expect(shell).not.toContain('rel="canonical"');
  expect(shell).toContain('<div id="app"></div>');
  expect(shell).toContain('data-sb-language="stored"');
});

test("a reader without the script reads every card of a catalogue and finds the way to make a team", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/devex-check");
  await expect(page.locator("h1")).toHaveText("DevEx-Check");
  await expect(page.locator(".sb-list-row")).toHaveCount(8);
  await expect(page.getByText("Gut: Ich habe lange Strecken ohne Unterbrechung.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Team mit dem DevEx-Check anlegen" })).toHaveAttribute(
    "href",
    "/neu?katalog=devex",
  );
  await context.close();
});

test("with the script the address decides the language, the switch leads to the other address, nothing is stored", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("sb-lang", "de"));
  await page.goto("/en/team-check");
  await expect(page.locator("[data-sb-view] h1")).toHaveText("Team check");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("link", { name: "My teams" })).toBeVisible();
  // the links of the head are there once, not twice: the file's and the app's
  await expect(page.locator('head link[rel="canonical"]')).toHaveCount(1);
  await expect(page.locator('head link[rel="alternate"][hreflang]')).toHaveCount(3);
  await page.getByRole("group", { name: "Language" }).getByRole("link", { name: "DE" }).click();
  await expect(page).toHaveURL(/\/team-check$/);
  await expect(page.locator("[data-sb-view] h1")).toHaveText("Team-Check");
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  expect(await page.evaluate(() => localStorage.getItem("sb-lang"))).toBe("de");
  // the app around such a page is in the stored language
  await page.goto("/en/anonymity");
  await page.getByRole("link", { name: "My teams" }).click();
  await expect(page.locator("[data-sb-view] h1")).toHaveText("Meine Teams");
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await expect(page.locator('head link[rel="canonical"]')).toHaveCount(0);
});

test("a catalogue's action makes a team with that catalogue", async ({ page }) => {
  await page.goto("/devex-check");
  await page.locator(".sb-bottom-block .sb-primary-action").click();
  await expect(page).toHaveURL(/\/neu\?katalog=devex$/);
  await expect(page.getByRole("radio", { name: /DevEx-Check/ })).toBeChecked();
});

test("the sitemap names the product's pages on its domain, both languages of each public page", async ({ request }) => {
  const response = await request.get("/sitemap.xml");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("xml");
  const xml = await response.text();
  for (const path of ["/", "/neu", "/team-check", "/en/team-check", "/devex-check", "/en/devex-check", "/anonym"])
    expect(xml).toContain(`<loc>${ORIGIN}${path}</loc>`);
  expect(xml).toContain(`<xhtml:link rel="alternate" hreflang="en" href="${ORIGIN}/en/anonymity"/>`);
  expect(xml).not.toContain("/t/");
});

test("by keyboard alone: the skip link, the switch to the other language and the page's action", async ({ page }) => {
  await page.goto("/team-check");
  await page.locator("[data-sb-view] h1").waitFor();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Zum Inhalt" })).toBeFocused();
  // through the head to „EN“, which opens the English address
  const english = page.getByRole("group", { name: "Sprache" }).getByRole("link", { name: "EN" });
  for (let step = 0; step < 10 && !(await english.evaluate((link) => link === document.activeElement)); step += 1)
    await page.keyboard.press("Tab");
  await expect(english).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/en\/team-check$/);
  await expect(page.locator("[data-sb-view] h1")).toBeFocused();
  // the action is a link like any other
  const action = page.locator(".sb-bottom-block .sb-primary-action");
  await action.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/neu\?katalog=team$/);
});
