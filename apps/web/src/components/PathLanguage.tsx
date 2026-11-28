// PathLanguage.tsx: a page whose address decides its language (lib/site.ts): /en/team-check is English for a reader
// whose app is German. The whole page follows the address, the site's head and the footer included, through a clone of
// the app's i18n instance fixed to that language. A clone shares the strings but has a language of its own, so the
// app's language is neither changed nor stored (reading a page writes nothing to the device), and every page after
// it is in the reader's own language again. <html lang> follows the page and is handed back on leaving (WCAG 3.1.1);
// the head names the canonical address and both languages for search engines, as the file the build wrote for the
// address does (lib/prerender.ts). The language switch of the site's head leads to the other address instead of
// changing the stored choice (SiteHeader.tsx). After RetroBeam's LegalPage.tsx (docs/HERKUNFT.md).
import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";
import { SITE_LANGS, SITE_ORIGIN, type SiteLang } from "../lib/site";

/** The addresses of the page in each language, while a page with one address per language is open. */
const Paths = createContext<Record<SiteLang, string> | null>(null);

export const usePathLanguages = () => useContext(Paths);

export function PathLanguage({
  lang,
  paths,
  children,
}: {
  lang: SiteLang;
  paths: Record<SiteLang, string>;
  children: ReactNode;
}) {
  const { i18n } = useTranslation();
  const pageI18n = useMemo(() => i18n.cloneInstance({ lng: lang }), [i18n, lang]);

  // handed back to the app's language, not to what stood before: the file of an address names the page's language
  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    return () => {
      root.lang = i18n.language;
    };
  }, [i18n, lang]);

  // the links the built file carries already are taken over, not doubled; the ones written here go when the page goes
  useEffect(() => {
    for (const old of document.head.querySelectorAll('link[rel="canonical"], link[rel="alternate"][hreflang]'))
      old.remove();
    const link = (rel: string, href: string, hreflang?: string) => {
      const element = document.createElement("link");
      element.rel = rel;
      element.href = SITE_ORIGIN + href;
      if (hreflang) element.hreflang = hreflang;
      document.head.append(element);
      return element;
    };
    const links = [
      link("canonical", paths[lang]),
      ...SITE_LANGS.map((other) => link("alternate", paths[other], other)),
      link("alternate", paths.de, "x-default"),
    ];
    return () => {
      for (const element of links) element.remove();
    };
  }, [lang, paths]);

  return (
    <I18nextProvider i18n={pageI18n}>
      <Paths.Provider value={paths}>{children}</Paths.Provider>
    </I18nextProvider>
  );
}
