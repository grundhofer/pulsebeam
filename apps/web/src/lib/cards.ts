// cards.ts: a card of the team's catalogue by its id, in the page's language. A round names its cards by id
// (packages/catalogs); a card a later catalogue no longer has shows its id, so a round of old never breaks the page.
import { CATALOGUES, type CardText } from "@pulsebeam/catalogs";
import type { CatalogueId } from "@pulsebeam/shared";
import type { Lang } from "../i18n";

export function cardText(catalogue: CatalogueId, card: string, lang: Lang): CardText {
  const found = CATALOGUES[catalogue].cards.find((candidate) => candidate.id === card);
  return found?.text[lang] ?? { title: card, good: "", bad: "" };
}
