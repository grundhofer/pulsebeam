// public-content.ts: what the pages meant to be found say (stage 5): the page of a catalogue and how the product
// stays anonymous. Each is a plain document of title, lead, sections and the one action, built from the string
// tables and the catalogues (packages/catalogs), never from a second copy of their words. Two readers draw it: the
// page in the app (pages/Catalogue.tsx, pages/Anonymity.tsx) and the build, which writes the same text into a file
// per address for whoever reads the page without running its script (prerender.ts). Nothing here touches the
// document or the app's i18n instance: vite.config.ts imports it.
import { CATALOGUES, pulseCards } from "@pulsebeam/catalogs";
import type { CatalogueId } from "@pulsebeam/shared";
import { PUBLIC_PATHS, type PublicPage, type SiteLang } from "./site.ts";

/** A string of the tables by its key, with its values filled in ({{app}} included). */
export type Translate = (key: string, values?: Record<string, string | number>) => string;
/** A list as the language writes it: „Ziel, Tempo und Belastung“. */
export type ListWords = (items: readonly string[]) => string;

export type Link = { to: string; text: string };
export type Item = { title: string; lines: string[]; tag?: string };
export type Section = {
  /** the heading's id, for aria-labelledby */
  id: string;
  title: string;
  paragraphs?: string[];
  /** `rows`: sebaro's list rows (the cards); `prose`: a heading and its sentence each (the guarantees) */
  items?: { look: "rows" | "prose"; list: Item[] };
  links?: Link[];
};
export type PublicDoc = {
  /** the page's heading */
  title: string;
  /** what the tab and the search result name before the product's name */
  tab: string;
  /** the search result's sentence */
  description: string;
  lead: string;
  sections: Section[];
  /** the page's one action; none on a page that is only read */
  action?: Link & { note: string };
};

const OTHER: Record<CatalogueId, CatalogueId> = { team: "devex", devex: "team" };

/** The page of a catalogue: what it is for, every card with its two poles, which five the pulse asks, how a team
 *  uses it, and making a team with it. */
export function catalogueDoc(t: Translate, list: ListWords, lang: SiteLang, id: CatalogueId): PublicDoc {
  const catalogue = CATALOGUES[id];
  const name = catalogue.name[lang];
  const count = catalogue.cards.length;
  const other = CATALOGUES[OTHER[id]];
  return {
    title: name,
    tab: t("public.catalogue.tab", { name }),
    description: t("public.catalogue.description", { name, count }),
    lead: `${catalogue.summary[lang]} ${t("public.catalogue.lead")}`,
    sections: [
      {
        id: "app-h-catalogue-cards",
        title: t("public.catalogue.cardsTitle", { count }),
        paragraphs: [t("team.cardsLead")],
        items: {
          look: "rows",
          list: catalogue.cards.map((card) => ({
            title: card.text[lang].title,
            lines: [`${t("team.good")} ${card.text[lang].good}`, `${t("team.bad")} ${card.text[lang].bad}`],
            ...(card.pulse ? { tag: t("team.pulseMark") } : {}),
          })),
        },
      },
      {
        id: "app-h-catalogue-use",
        title: t("public.catalogue.useTitle", { name }),
        paragraphs: [
          t("public.catalogue.usePulse", { cards: list(pulseCards(catalogue).map((card) => card.text[lang].title)) }),
          t("public.catalogue.useCheck", { count }),
          t("public.catalogue.useResult"),
        ],
        links: [{ to: PUBLIC_PATHS.anonymity[lang], text: t("public.anonymity.title") }],
      },
      {
        id: "app-h-catalogue-other",
        title: t("public.catalogue.otherTitle"),
        paragraphs: [other.summary[lang]],
        links: [
          { to: PUBLIC_PATHS[other.id][lang], text: t("public.catalogue.otherLink", { name: other.name[lang] }) },
        ],
      },
    ],
    action: {
      to: `/neu?katalog=${id}`,
      text: t("public.catalogue.start", { name }),
      note: t("public.catalogue.startNote"),
    },
  };
}

/** What the server of the product guarantees, each as the code holds it, and what it cannot guarantee (PLAN.md 3.4).
 *  Each guarantee has a test that holds it; PLAN.md 5, stage 5, names them. The page is read by the operator before
 *  the product starts (PLAN.md 7.3). */
export const GUARANTEES = [
  "names",
  "check",
  "pulse",
  "progress",
  "threshold",
  "moderation",
  "data",
  "deletion",
] as const;
export const LIMITS = ["small", "twice", "link", "talk"] as const;

export function anonymityDoc(t: Translate): PublicDoc {
  const items = (group: "guarantees" | "limits", keys: readonly string[]): Item[] =>
    keys.map((key) => ({
      title: t(`public.anonymity.${group}.${key}.title`),
      lines: [t(`public.anonymity.${group}.${key}.text`)],
    }));
  return {
    title: t("public.anonymity.title"),
    tab: t("public.anonymity.tab"),
    description: t("public.anonymity.description"),
    lead: t("public.anonymity.lead"),
    sections: [
      {
        id: "app-h-anonymity-guarantees",
        title: t("public.anonymity.guaranteesTitle"),
        items: { look: "prose", list: items("guarantees", GUARANTEES) },
      },
      {
        id: "app-h-anonymity-limits",
        title: t("public.anonymity.limitsTitle"),
        items: { look: "prose", list: items("limits", LIMITS) },
      },
      {
        id: "app-h-anonymity-legal",
        title: t("public.anonymity.legalTitle"),
        paragraphs: [t("public.anonymity.legal"), t("public.anonymity.privacy")],
        links: [{ to: "/datenschutz", text: t("public.anonymity.privacyLink") }],
      },
    ],
  };
}

/** The document of a public page in a language. */
export function docOf(page: PublicPage, t: Translate, list: ListWords, lang: SiteLang): PublicDoc {
  return page === "anonymity" ? anonymityDoc(t) : catalogueDoc(t, list, lang, page);
}
