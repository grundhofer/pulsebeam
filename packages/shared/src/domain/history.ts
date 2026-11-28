// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

// The history of a team (PLAN.md 2.1, „Verlauf“): every card over all rounds, pulse and check together. One row per
// card that a round asked, in the catalogue's order; one column per round that is over, the newest first. A cell
// holds the sums of that card in that round, or says that it had too few answers, or that the round did not ask it:
// a card of the check outside the pulse stands only at the checks' dates. Cards no round asked are left out; the app
// names them below. Plain functions over what the team already sends: only sums, nothing below three answers.

import type { CardResult, ClosedRound } from "../protocol.js";

/** What a cell of the history holds. */
export type HistoryCell =
  /** the sums of the card in this round */
  | { kind: "sums"; result: CardResult }
  /** the round asked the card and kept nothing of it: fewer than three answers */
  | { kind: "few" }
  /** the round did not ask the card */
  | { kind: "none" };

/** A round as a column of the history. */
export type HistoryColumn = Pick<ClosedRound, "id" | "kind" | "state" | "closedAt" | "answers">;

export type HistoryRow = { card: string; cells: HistoryCell[] };

export type History = {
  /** the rounds that are over, the newest first */
  columns: HistoryColumn[];
  /** one per card a round asked, in the catalogue's order */
  rows: HistoryRow[];
  /** the cards of the catalogue no round asked yet, in its order */
  unasked: string[];
  /** how many of the rounds kept sums */
  kept: number;
};

/** The history of `rounds` (the team's rounds that are over, in any order) for a catalogue of `catalogue` (the ids
 *  of its cards, in its order). A card a round asked that the catalogue does not have is left out. */
export function historyOf(rounds: readonly ClosedRound[], catalogue: readonly string[]): History {
  const ordered = rounds
    .map((round, index) => ({ round, index }))
    .sort((a, b) => b.round.closedAt - a.round.closedAt || b.index - a.index)
    .map((entry) => entry.round);
  const asked = new Set(ordered.flatMap((round) => round.cards));
  const rows = catalogue
    .filter((card) => asked.has(card))
    .map((card) => ({
      card,
      cells: ordered.map((round): HistoryCell => {
        if (!round.cards.includes(card)) return { kind: "none" };
        const result = round.state === "closed" ? round.results.find((sums) => sums.card === card) : undefined;
        return result === undefined ? { kind: "few" } : { kind: "sums", result };
      }),
    }));
  return {
    columns: ordered.map(({ id, kind, state, closedAt, answers }) => ({ id, kind, state, closedAt, answers })),
    rows,
    unasked: catalogue.filter((card) => !asked.has(card)),
    kept: ordered.filter((round) => round.state === "closed").length,
  };
}

/** The cells of a row that a round asked, with their column, the newest first: what the Markdown of the history
 *  lists under a card. */
export function askedCells(history: History, row: HistoryRow): { column: HistoryColumn; cell: HistoryCell }[] {
  return row.cells.flatMap((cell, index) => {
    const column = history.columns[index];
    return column === undefined || cell.kind === "none" ? [] : [{ column, cell }];
  });
}
