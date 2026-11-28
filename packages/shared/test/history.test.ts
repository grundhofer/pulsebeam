// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from "vitest";
import { askedCells, historyOf, type CardResult, type ClosedRound } from "../src/index.js";

const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.UTC(2026, 9, 5, 12);
const CATALOGUE = ["purpose", "pace", "quality", "speak-up", "support", "collaboration", "workload"];
const PULSE = ["purpose", "pace", "speak-up", "support", "workload"];

const sums = (card: string, good: number, meh: number, bad: number): CardResult => ({
  card,
  good,
  meh,
  bad,
  spread: "agreed",
});

function pulse(id: string, closedAt: number, state: ClosedRound["state"] = "closed"): ClosedRound {
  return {
    id: id.repeat(32),
    kind: "pulse",
    state,
    cards: PULSE,
    openedAt: closedAt - 3 * DAY,
    closedAt,
    answers: state === "closed" ? 5 : 2,
    results: state === "closed" ? PULSE.map((card) => sums(card, 3, 1, 1)) : [],
  };
}

// a check of four cards: „pace“ had too few votes, „quality“ and „collaboration“ are no pulse cards
const check: ClosedRound = {
  id: "c".repeat(32),
  kind: "check",
  state: "closed",
  cards: ["purpose", "pace", "quality", "collaboration"],
  openedAt: T0 + 20 * DAY,
  closedAt: T0 + 20 * DAY + 3600_000,
  answers: 6,
  results: [sums("purpose", 1, 2, 3), sums("quality", 4, 1, 1), sums("collaboration", 2, 2, 2)],
};

describe("the history of a team", () => {
  // the acceptance of stage 4: two pulses and one check, one row per question
  const history = historyOf([pulse("a", T0), pulse("b", T0 + 14 * DAY), check], CATALOGUE);

  it("has a column per round that is over, the newest first", () => {
    expect(history.columns.map((column) => column.id[0])).toEqual(["c", "b", "a"]);
    expect(history.columns[0]).toEqual({
      id: check.id,
      kind: "check",
      state: "closed",
      closedAt: check.closedAt,
      answers: 6,
    });
    expect(history.kept).toBe(3);
  });

  it("has one row per card a round asked, in the catalogue's order, pulse and check together", () => {
    expect(history.rows.map((row) => row.card)).toEqual([
      "purpose",
      "pace",
      "quality",
      "speak-up",
      "support",
      "collaboration",
      "workload",
    ]);
    expect(history.unasked).toEqual([]);
  });

  it("shows a card of the check outside the pulse only at the check's date", () => {
    const quality = history.rows.find((row) => row.card === "quality");
    expect(quality?.cells).toEqual([
      { kind: "sums", result: sums("quality", 4, 1, 1) },
      { kind: "none" },
      { kind: "none" },
    ]);
  });

  it("a card of the pulse has its sums at every pulse, and at the check if it was revealed there", () => {
    const purpose = history.rows.find((row) => row.card === "purpose");
    expect(purpose?.cells.map((cell) => cell.kind)).toEqual(["sums", "sums", "sums"]);
    const workload = history.rows.find((row) => row.card === "workload");
    expect(workload?.cells.map((cell) => cell.kind)).toEqual(["none", "sums", "sums"]);
  });

  it("says „too few“ where a round asked a card and kept nothing of it", () => {
    const pace = history.rows.find((row) => row.card === "pace");
    expect(pace?.cells[0]).toEqual({ kind: "few" });
  });

  it("a pulse with too few answers stands as a column whose cells all say „too few“", () => {
    const withDiscarded = historyOf([pulse("a", T0), pulse("d", T0 + 7 * DAY, "discarded")], CATALOGUE);
    expect(withDiscarded.columns.map((column) => column.state)).toEqual(["discarded", "closed"]);
    expect(withDiscarded.kept).toBe(1);
    for (const row of withDiscarded.rows) expect(row.cells[0]).toEqual({ kind: "few" });
  });

  it("leaves out the cards no round asked and names them", () => {
    const one = historyOf([pulse("a", T0)], CATALOGUE);
    expect(one.rows.map((row) => row.card)).toEqual(PULSE);
    expect(one.unasked).toEqual(["quality", "collaboration"]);
  });

  it("leaves out a card the catalogue does not have", () => {
    const odd: ClosedRound = { ...pulse("a", T0), cards: ["purpose", "gone"], results: [sums("purpose", 3, 0, 0)] };
    expect(historyOf([odd], CATALOGUE).rows.map((row) => row.card)).toEqual(["purpose"]);
  });

  it("is empty without rounds", () => {
    expect(historyOf([], CATALOGUE)).toEqual({ columns: [], rows: [], unasked: CATALOGUE, kept: 0 });
  });

  it("orders two rounds that closed at the same moment as they came, the later one first", () => {
    const same = historyOf([pulse("a", T0), pulse("b", T0)], CATALOGUE);
    expect(same.columns.map((column) => column.id[0])).toEqual(["b", "a"]);
  });

  it("holds nothing but sums: no cell carries more than a card's counts and spread", () => {
    for (const row of history.rows) {
      for (const cell of row.cells) {
        if (cell.kind === "sums")
          expect(Object.keys(cell.result).sort()).toEqual(["bad", "card", "good", "meh", "spread"]);
        else expect(Object.keys(cell)).toEqual(["kind"]);
      }
    }
  });

  it("lists under a card only the rounds that asked it, the newest first", () => {
    const quality = history.rows.find((row) => row.card === "quality");
    if (quality === undefined) throw new Error("no row");
    expect(askedCells(history, quality).map((entry) => entry.column.id[0])).toEqual(["c"]);
    const pace = history.rows.find((row) => row.card === "pace");
    if (pace === undefined) throw new Error("no row");
    expect(askedCells(history, pace).map((entry) => [entry.column.id[0], entry.cell.kind])).toEqual([
      ["c", "few"],
      ["b", "sums"],
      ["a", "sums"],
    ]);
  });
});
