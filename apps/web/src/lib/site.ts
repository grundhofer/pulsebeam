// site.ts: the pages of the product that are meant to be found (stage 5, PLAN.md 1.3: a page per catalogue is the
// search channel), each with one address per language. The address decides the language of such a page, whatever
// the reader chose elsewhere, as RetroBeam's legal pages do (docs/HERKUNFT.md): a search engine can list each
// language, and a link to the English page is English. Every other page of the app has one address and the stored
// language. The router (main.tsx), the pages themselves, the files the build writes for them (prerender.ts,
// vite.config.ts) and the sitemap all read this one table. Nothing here touches the document: the build imports it.

/** Where the product is at home. Canonical addresses, hreflang and the sitemap name it; a copy elsewhere (the
 *  preview on workers.dev, a build of somebody else) is kept out of search indexes by its header rules. */
export const SITE_ORIGIN = "https://pulsebeam.de";

export type SiteLang = "de" | "en";
export const SITE_LANGS: readonly SiteLang[] = ["de", "en"];

/** A page with one address per language: the two catalogues and how the product stays anonymous. */
export type PublicPage = "team" | "devex" | "anonymity";

export const PUBLIC_PATHS: Record<PublicPage, Record<SiteLang, string>> = {
  team: { de: "/team-check", en: "/en/team-check" },
  devex: { de: "/devex-check", en: "/en/devex-check" },
  anonymity: { de: "/anonym", en: "/en/anonymity" },
};

export const PUBLIC_PAGES = Object.keys(PUBLIC_PATHS) as PublicPage[];

/** The file the build writes for an address: `/en/team-check` is `en/team-check.html`, which the host serves at the
 *  address without the ending (Cloudflare's static assets, `html_handling` left at „auto-trailing-slash“). */
export function fileOf(path: string): string {
  return `${path.replace(/^\//, "")}.html`;
}

/** The pages of the sitemap: the start, making a team, and every language of every public page. The legal texts
 *  have one address and the stored language: listed once. A team's address never. */
export const SITEMAP_PATHS: readonly string[] = [
  "/",
  "/neu",
  ...PUBLIC_PAGES.flatMap((page) => SITE_LANGS.map((lang) => PUBLIC_PATHS[page][lang])),
  "/impressum",
  "/datenschutz",
  "/barrierefreiheit",
];

const escapeXml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** sitemap.xml: every address of SITEMAP_PATHS on SITE_ORIGIN; a page with an address per language names both, and
 *  German as the default, the same links its head carries. */
export function sitemap(): string {
  const pairs = new Map<string, Record<SiteLang, string>>();
  for (const page of PUBLIC_PAGES)
    for (const lang of SITE_LANGS) pairs.set(PUBLIC_PATHS[page][lang], PUBLIC_PATHS[page]);
  const urls = SITEMAP_PATHS.map((path) => {
    const pair = pairs.get(path);
    const links = pair
      ? [...SITE_LANGS.map((lang) => [lang, pair[lang]] as const), ["x-default", pair.de] as const]
          .map(
            ([hreflang, href]) =>
              `\n    <xhtml:link rel="alternate" hreflang="${hreflang}" href="${escapeXml(SITE_ORIGIN + href)}"/>`,
          )
          .join("")
      : "";
    return `  <url>\n    <loc>${escapeXml(SITE_ORIGIN + path)}</loc>${links}\n  </url>`;
  });
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
    `${urls.join("\n")}\n</urlset>\n`
  );
}
