import { CATALOGUES } from "@pulsebeam/catalogs";
import { expect, test } from "vitest";
import { name } from "../../sebaro.product.json";
import de from "../i18n/de.json";
import en from "../i18n/en.json";
import { LANGUAGES } from "../i18n";
import { LOCALES, prerender, translator } from "./prerender";
import { SITE_ORIGIN } from "./site";

const SHELL =
  '<!doctype html>\n<html lang="de" data-sb-language="stored" data-sb-start>\n  <head>\n    <title>Start · PulseBeam</title>\n' +
  '    <meta\n      name="description"\n      content="The start"\n    />\n' +
  '    <meta property="og:title" content="Start · PulseBeam" />\n' +
  '    <meta\n      property="og:description"\n      content="The start"\n    />\n' +
  '    <meta property="og:locale" content="de_DE" />\n    <meta property="og:locale:alternate" content="en_US" />\n' +
  '    <script type="module" src="/assets/index.js"></script>\n  </head>\n  <body class="sb-page">\n' +
  '    <div id="app"></div>\n  </body>\n</html>\n';

const files = Object.fromEntries(prerender(SHELL, { de, en }, name).map(({ file, html }) => [file, html]));

test("the locales of the build are the app's", () => {
  expect(LOCALES).toEqual({ de: LANGUAGES.de.locale, en: LANGUAGES.en.locale });
});

test("a string of the tables, with its values and the product's name; a missing one fails the build", () => {
  const t = translator(de, name);
  expect(t("public.anonymity.title")).toBe("Wie PulseBeam anonym bleibt");
  expect(t("public.catalogue.start", { name: "DevEx-Check" })).toBe("Team mit dem DevEx-Check anlegen");
  expect(() => t("public.nothing")).toThrow("public.nothing");
});

test("one file per address and language, each in its language, with its title, sentence and links", () => {
  expect(Object.keys(files).sort()).toEqual([
    "anonym.html",
    "devex-check.html",
    "en/anonymity.html",
    "en/devex-check.html",
    "en/team-check.html",
    "team-check.html",
  ]);
  const english = files["en/team-check.html"]!;
  // the address decides the language: no stored language for theme-init.js to put in
  expect(english).toContain('<html lang="en" data-sb-start>');
  expect(english).not.toContain("data-sb-language");
  expect(english).toContain("<title>Team check: all cards and their poles · PulseBeam</title>");
  expect(english).toMatch(/<meta name="description" content="The Team check of PulseBeam: 10 cards/);
  expect(english).toContain(`<link rel="canonical" href="${SITE_ORIGIN}/en/team-check" />`);
  expect(english).toContain(`<link rel="alternate" hreflang="de" href="${SITE_ORIGIN}/team-check" />`);
  expect(english).toContain(`<link rel="alternate" hreflang="x-default" href="${SITE_ORIGIN}/team-check" />`);
  // the shell's own sentence and link preview make way for the page's
  for (const html of Object.values(files)) {
    expect(html).not.toContain("The start");
    expect(html.match(/<meta name="description"/g)).toHaveLength(1);
  }
  expect(english).toContain('<meta property="og:title" content="Team check: all cards and their poles · PulseBeam" />');
  expect(english).toMatch(/<meta property="og:description" content="The Team check of PulseBeam: 10 cards/);
  expect(english).toContain('<meta property="og:locale" content="en_US" />');
  expect(files["team-check.html"]).toContain('<meta property="og:locale" content="de_DE" />');
  // the app's script stays, and its root holds the text
  expect(english).toContain('<script type="module" src="/assets/index.js"></script>');
  expect(files["anonym.html"]).toContain('<html lang="de" data-sb-start>');
  expect(files["anonym.html"]).toContain('<h1 class="app-title">Wie PulseBeam anonym bleibt</h1>');
});

test("a catalogue's file holds every card with both poles, the five of the pulse marked, and making a team", () => {
  for (const catalogue of Object.values(CATALOGUES)) {
    const html = files[`${catalogue.id}-check.html`]!;
    for (const card of catalogue.cards) {
      const text = card.text.de;
      expect(html).toContain(
        `<p class="sb-list-row__title">${text.title}${card.pulse ? ' <span class="sb-tag">im Puls</span>' : ""}</p>`,
      );
      expect(html).toContain(`Gut: ${text.good}`);
      expect(html).toContain(`Schlecht: ${text.bad}`);
    }
    expect(html).toContain(`<a href="/neu?katalog=${catalogue.id}">`);
  }
});

test("the anonymity page's file has the guarantees, the limits and the sentence on legal advice, and no action", () => {
  const html = files["en/anonymity.html"]!;
  for (const heading of ["What the server guarantees", "What it cannot guarantee", "No legal advice", "Small teams"])
    expect(html).toContain(heading);
  expect(html).toContain("It is not legal advice.");
  expect(html).not.toContain("/neu");
});

test("text is escaped, and a shell of another shape fails the build instead of shipping half written", () => {
  const sneaky = { ...de, public: { ...de.public, anonymity: { ...de.public.anonymity, title: "<b>& „x“</b>" } } };
  const [anonym] = prerender(SHELL, { de: sneaky, en }, name).filter(({ file }) => file === "anonym.html");
  expect(anonym!.html).toContain("&lt;b&gt;&amp; „x“&lt;/b&gt;");
  expect(() => prerender(SHELL.replace('<div id="app"></div>', '<div id="root"></div>'), { de, en }, name)).toThrow(
    "prerender",
  );
});
