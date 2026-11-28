// markdown.ts: a closed round as Markdown, to take into the next retro: the team and the date as the title, the number
// of answers, then each card, the least agreed first, with its spread, its sums and how it moved; of a check also the
// cards with too few votes and its actions. Since stage 4 also the whole history: per card the rounds that asked it,
// the newest first, and all actions with their tick. Only sums: there is nothing else (PLAN.md 3.4).
import type { TFunction } from "i18next";
import {
  askedCells,
  byDisagreement,
  changeOf,
  historyOf,
  type Action,
  type CatalogueId,
  type ClosedRound,
  type HistoryColumn,
} from "@pulsebeam/shared";
import { CATALOGUES } from "@pulsebeam/catalogs";
import type { Lang } from "../i18n";
import { cardText } from "./cards";
import * as fmt from "./format";

export function roundMarkdown(
  t: TFunction,
  lang: Lang,
  team: { name: string; catalogue: CatalogueId },
  round: ClosedRound,
  history: readonly ClosedRound[],
  actions: readonly Action[] = [],
): string {
  const lines = [
    `# ${t(round.kind === "check" ? "check.md.title" : "pulse.md.title", { team: team.name, date: fmt.day(lang, round.closedAt) })}`,
    "",
    t("pulse.md.answers", { count: round.answers }),
    "",
  ];
  for (const result of byDisagreement(round.results)) {
    const change = changeOf(history, round.id, result);
    lines.push(
      `## ${cardText(team.catalogue, result.card, lang).title} · ${t(`pulse.spread.${result.spread}`)}`,
      "",
      `- ${t("pulse.counts", { good: result.good, meh: result.meh, bad: result.bad })}`,
      `- ${t(`pulse.trend.${change?.direction ?? "first"}`)}`,
      "",
    );
  }
  const few = round.cards.filter((card) => !round.results.some((result) => result.card === card));
  if (round.kind === "check" && few.length > 0) {
    const titles = few.map((card) => cardText(team.catalogue, card, lang).title);
    lines.push(t("check.fewCards", { cards: titles.join(", ") }), "");
  }
  const own = actions.filter((action) => action.round === round.id);
  if (own.length > 0) {
    lines.push(`## ${t("check.actions")}`, "");
    for (const action of own) {
      lines.push(
        `- [${action.done ? "x" : " "}] ${action.text} (${cardText(team.catalogue, action.card, lang).title})`,
      );
    }
    lines.push("");
  }
  lines.push(t("pulse.md.from"), "");
  return lines.join("\n");
}

/** How a round is named in the history: „Puls vom 20.11.2026“, „Check vom 04.12.2026“. */
export function roundName(t: TFunction, lang: Lang, round: Pick<HistoryColumn, "kind" | "closedAt">): string {
  return t(round.kind === "check" ? "check.roundRow" : "pulse.roundRow", { date: fmt.day(lang, round.closedAt) });
}

/** The team's history as Markdown: per card that a round asked, in the catalogue's order, the rounds that asked it,
 *  the newest first, with their sums and spread or „zu wenige“; then every action with its tick, the newest first. */
export function historyMarkdown(
  t: TFunction,
  lang: Lang,
  team: { name: string; catalogue: CatalogueId },
  rounds: readonly ClosedRound[],
  actions: readonly Action[] = [],
): string {
  const catalogue = CATALOGUES[team.catalogue].cards.map((card) => card.id);
  const history = historyOf(rounds, catalogue);
  const oldest = history.columns.at(-1);
  const lines = [`# ${t("history.md.title", { team: team.name })}`, ""];
  if (oldest !== undefined) {
    lines.push(t("history.md.lead", { count: history.columns.length, date: fmt.day(lang, oldest.closedAt) }), "");
  }
  for (const row of history.rows) {
    lines.push(`## ${cardText(team.catalogue, row.card, lang).title}`, "");
    for (const { column, cell } of askedCells(history, row)) {
      const round = roundName(t, lang, column);
      lines.push(
        cell.kind === "sums"
          ? `- ${t("history.md.line", {
              round,
              counts: t("pulse.counts", { good: cell.result.good, meh: cell.result.meh, bad: cell.result.bad }),
              spread: t(`pulse.spread.${cell.result.spread}`),
            })}`
          : `- ${t("history.md.few", { round })}`,
      );
    }
    lines.push("");
  }
  if (actions.length > 0) {
    lines.push(`## ${t("check.actions")}`, "");
    for (const action of [...actions].reverse()) {
      const from = rounds.find((round) => round.id === action.round);
      lines.push(
        `- [${action.done ? "x" : " "}] ${action.text} (${t("check.actionFrom", {
          card: cardText(team.catalogue, action.card, lang).title,
          date: fmt.day(lang, from?.closedAt ?? action.createdAt),
        })})`,
      );
    }
    lines.push("");
  }
  lines.push(t("pulse.md.from"), "");
  return lines.join("\n");
}

/** Hands a text to the browser as a file to save: Markdown, unless another type is named. */
export function saveText(fileName: string, text: string, type = "text/markdown;charset=utf-8"): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
