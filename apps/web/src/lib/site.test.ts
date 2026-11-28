import { expect, test } from "vitest";
import { routes } from "../main";
import { fileOf, PUBLIC_PAGES, PUBLIC_PATHS, SITE_LANGS, SITE_ORIGIN, SITEMAP_PATHS, sitemap } from "./site";

const all = PUBLIC_PAGES.flatMap((page) => SITE_LANGS.map((lang) => PUBLIC_PATHS[page][lang]));

test("every public page has an address per language, none twice, the English ones under /en/", () => {
  expect(new Set(all).size).toBe(all.length);
  for (const page of PUBLIC_PAGES) {
    expect(PUBLIC_PATHS[page].de).toMatch(/^\/[a-z-]+$/);
    expect(PUBLIC_PATHS[page].en).toMatch(/^\/en\/[a-z-]+$/);
  }
});

test("each address is a route of the app, and its file is the address with .html", () => {
  const views = routes[0]!.children!.map((route) => route.path);
  for (const path of all) expect(views).toContain(path.slice(1));
  expect(fileOf("/team-check")).toBe("team-check.html");
  expect(fileOf("/en/anonymity")).toBe("en/anonymity.html");
});

test("the sitemap lists the start, the public pages with both languages, and no team", () => {
  const xml = sitemap();
  expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset')).toBe(true);
  for (const path of SITEMAP_PATHS) expect(xml).toContain(`<loc>${SITE_ORIGIN}${path}</loc>`);
  expect(xml.match(/<url>/g)).toHaveLength(SITEMAP_PATHS.length);
  // each language of a public page names both, and German as the default
  expect(xml.match(/hreflang="x-default"/g)).toHaveLength(all.length);
  expect(xml).toContain(`hreflang="en" href="${SITE_ORIGIN}/en/devex-check"`);
  expect(xml).not.toContain("/t/");
});
