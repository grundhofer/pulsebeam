// prerender.ts: the files the build writes for the pages meant to be found (lib/site.ts). The app is one page that
// draws every address with its script; a reader that does not run the script (a search engine's first look, a link
// preview, a browser without JavaScript) would find the same empty shell and the same title at every address. So the
// build copies the shell once per address of a public page and writes into the copy what the page says: its
// language, its title, its sentence for the search result, its canonical address and the address of its other
// language, and its text as plain markup in the app's root. When the script runs, it draws the page in its place
// (createRoot replaces what stands in the root). The text comes from public-content.ts, which the page in the app
// draws as well: one source, two readers. Pure functions on strings, called by vite.config.ts after the build.
import { CATALOGUES } from "@pulsebeam/catalogs";
import { docOf, type ListWords, type PublicDoc, type Translate } from "./public-content.ts";
import { fileOf, PUBLIC_PAGES, PUBLIC_PATHS, SITE_LANGS, SITE_ORIGIN, type PublicPage, type SiteLang } from "./site.ts";

/** The locales src/i18n.ts names for the two languages (prerender.test.ts keeps them equal). */
export const LOCALES: Record<SiteLang, string> = { de: "de-DE", en: "en-US" };

type Words = { [key: string]: string | Words };

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A string of the tables by its dotted key, with {{name}} filled in from `values` and {{app}} from the product's
 *  name, as i18n.ts does it. A key that is missing fails the build. */
export function translator(words: Words, product: string): Translate {
  return (key, values = {}) => {
    let found: string | Words | undefined = words;
    for (const part of key.split(".")) found = typeof found === "object" ? found[part] : undefined;
    if (typeof found !== "string") throw new Error(`prerender: no string „${key}“`);
    const all: Record<string, string | number> = { app: product, ...values };
    return found.replace(/\{\{(\w+)\}\}/g, (whole, name: string) => (name in all ? String(all[name]) : whole));
  };
}

const listWords =
  (lang: SiteLang): ListWords =>
  (items) =>
    new Intl.ListFormat(LOCALES[lang], { style: "long", type: "conjunction" }).format(items);

/** The text of a page as plain markup, in the classes of the page the app draws, so the moment between the two is
 *  quiet. */
export function bodyOf(doc: PublicDoc): string {
  const e = escapeHtml;
  const sections = doc.sections.map((section) => {
    const parts = [`<h2 class="sb-section__title" id="${e(section.id)}">${e(section.title)}</h2>`];
    for (const paragraph of section.paragraphs ?? []) parts.push(`<p>${e(paragraph)}</p>`);
    if (section.items?.look === "rows") {
      const rows = section.items.list.map(
        (item) =>
          `<li class="sb-list-row"><div class="sb-list-row__main"><p class="sb-list-row__title">${e(item.title)}` +
          (item.tag ? ` <span class="sb-tag">${e(item.tag)}</span>` : "") +
          `</p>${item.lines.map((line) => `<p class="sb-list-row__meta">${e(line)}</p>`).join("")}</div></li>`,
      );
      parts.push(`<ul class="sb-list app-cards">${rows.join("")}</ul>`);
    }
    if (section.items?.look === "prose") {
      const prose = section.items.list.map(
        (item) => `<h3>${e(item.title)}</h3>${item.lines.map((line) => `<p>${e(line)}</p>`).join("")}`,
      );
      parts.push(`<div class="sb-prose">${prose.join("")}</div>`);
    }
    for (const link of section.links ?? []) parts.push(`<p><a href="${e(link.to)}">${e(link.text)}</a></p>`);
    return `<section class="app-public__part" aria-labelledby="${e(section.id)}">${parts.join("")}</section>`;
  });
  const action = doc.action
    ? `<section class="app-public__part"><p><a href="${e(doc.action.to)}">${e(doc.action.text)}</a></p>` +
      `<p>${e(doc.action.note)}</p></section>`
    : "";
  return (
    `<div class="sb-view app-page" data-app-prerendered><main class="app-main" id="inhalt">` +
    `<h1 class="app-title">${e(doc.title)}</h1><div class="sb-view__content">` +
    `<div class="sb-container sb-stack sb-stack--group"><p class="sb-page-lead__text">${e(doc.lead)}</p>` +
    `${sections.join("")}${action}</div></div></main></div>`
  );
}

/** Replaces `from` in `html` once, or fails the build: a shell that changed shape must not ship half written. */
function swap(html: string, from: string | RegExp, to: string): string {
  const next = html.replace(from, () => to);
  if (next === html) throw new Error(`prerender: the shell has no ${String(from)}`);
  return next;
}

/** A <meta> of the shell by its name or property, on one line or several. */
const META = (attribute: "name" | "property", value: string) =>
  new RegExp(`<meta\\s+${attribute}="${value}"\\s+content="[^"]*"\\s*/>`);

/** The shell of the built app (dist/client/index.html) as the file of one page in one language. */
export function pageHtml(shell: string, doc: PublicDoc, page: PublicPage, lang: SiteLang, t: Translate): string {
  const e = escapeHtml;
  const paths = PUBLIC_PATHS[page];
  const head = [
    `<link rel="canonical" href="${e(SITE_ORIGIN + paths[lang])}" />`,
    ...SITE_LANGS.map(
      (other) => `<link rel="alternate" hreflang="${other}" href="${e(SITE_ORIGIN + paths[other])}" />`,
    ),
    `<link rel="alternate" hreflang="x-default" href="${e(SITE_ORIGIN + paths.de)}" />`,
  ].join("\n    ");
  let html = shell;
  // the address decides the language: the page has no stored language (theme-init.js of the copy leaves its lang)
  html = swap(html, /<html lang="[^"]*" data-sb-language="stored"/, `<html lang="${lang}"`);
  // the shell's title, sentence and link preview are the start's: the page puts its own in their place
  const title = e(t("app.title", { view: doc.tab }));
  html = swap(html, /<title>[^<]*<\/title>/, `<title>${title}</title>`);
  html = swap(html, META("name", "description"), `<meta name="description" content="${e(doc.description)}" />`);
  html = swap(html, META("property", "og:title"), `<meta property="og:title" content="${title}" />`);
  html = swap(
    html,
    META("property", "og:description"),
    `<meta property="og:description" content="${e(doc.description)}" />`,
  );
  if (lang === "en") {
    // the shell's link preview names German first
    html = swap(html, META("property", "og:locale"), '<meta property="og:locale" content="en_US" />');
    html = swap(
      html,
      META("property", "og:locale:alternate"),
      '<meta property="og:locale:alternate" content="de_DE" />',
    );
  }
  html = swap(html, "</head>", `    ${head}\n  </head>`);
  html = swap(html, '<div id="app"></div>', `<div id="app">${bodyOf(doc)}</div>`);
  return html;
}

/** Every file of every public page in every language, from the built shell and the two string tables. */
export function prerender(shell: string, words: Record<SiteLang, Words>, product: string) {
  // the catalogues the router knows are the catalogues there are
  for (const id of Object.keys(CATALOGUES)) if (!(id in PUBLIC_PATHS)) throw new Error(`prerender: no page for ${id}`);
  return PUBLIC_PAGES.flatMap((page) =>
    SITE_LANGS.map((lang) => {
      const t = translator(words[lang], product);
      return {
        file: fileOf(PUBLIC_PATHS[page][lang]),
        html: pageHtml(shell, docOf(page, t, listWords(lang), lang), page, lang, t),
      };
    }),
  );
}
