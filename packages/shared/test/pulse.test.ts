// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from "vitest";
import {
  answerFits,
  answerRoomLeft,
  applyServerEvent,
  byDisagreement,
  changeOf,
  closingState,
  decidePulse,
  deviationOf,
  initialTeamState,
  lastRound,
  MAX_PULSE_ANSWERS,
  MAX_ROUNDS,
  meanOf,
  MIN_ANSWERS,
  overCount,
  pulseCardsOf,
  pulseDeadline,
  readClientFrame,
  spreadOf,
  sumsOf,
  type CardResult,
  type ClosedRound,
  type OpenRound,
  type PulseCommand,
  type PulseContext,
  type TeamState,
} from "../src/index.js";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2026, 10, 27, 11, 47);
const CATALOGUE = ["purpose", "pace", "quality", "speak-up", "support", "collaboration", "workload"];
const op = "0".repeat(32);
const roundA = "a".repeat(32);
const roundB = "b".repeat(32);

const open: OpenRound = {
  id: roundA,
  kind: "pulse",
  cards: ["purpose", "pace"],
  openedAt: NOW,
  deadline: NOW + DAY,
  answers: 2,
};

function closed(id: string, results: CardResult[], state: ClosedRound["state"] = "closed"): ClosedRound {
  return {
    id,
    kind: "pulse",
    state,
    cards: results.map((result) => result.card),
    openedAt: NOW,
    closedAt: NOW + DAY,
    answers: 5,
    results: state === "closed" ? results : [],
  };
}

const result = (card: string, good: number, meh: number, bad: number): CardResult => ({
  card,
  good,
  meh,
  bad,
  spread: spreadOf({ good, meh, bad }),
});

const context = (over: Partial<PulseContext> = {}): PulseContext => ({
  role: "admin",
  catalogue: CATALOGUE,
  open: null,
  closed: [],
  now: NOW,
  ...over,
});

const start = (over: Partial<Extract<PulseCommand, { type: "admin.pulse.start" }>> = {}): PulseCommand => ({
  type: "admin.pulse.start",
  opId: op,
  roundId: roundA,
  days: 3,
  cards: ["pace", "purpose"],
  ...over,
});

describe("when a pulse ends", () => {
  it("at the next full hour after its days", () => {
    expect(pulseDeadline(NOW, 3)).toBe(Date.UTC(2026, 10, 30, 12));
    // a start on the full hour ends on the full hour
    expect(pulseDeadline(Date.UTC(2026, 10, 27, 12), 1)).toBe(Date.UTC(2026, 10, 28, 12));
  });
});

describe("which cards a pulse asks", () => {
  it("those the catalogue has, in its order", () => {
    expect(pulseCardsOf(["workload", "purpose"], CATALOGUE)).toEqual(["purpose", "workload"]);
  });

  it("refuses none, more than five, a card twice and a card from elsewhere", () => {
    expect(pulseCardsOf([], CATALOGUE)).toBeNull();
    expect(pulseCardsOf(CATALOGUE.slice(0, 6), CATALOGUE)).toBeNull();
    expect(pulseCardsOf(["pace", "pace"], CATALOGUE)).toBeNull();
    expect(pulseCardsOf(["focus"], CATALOGUE)).toBeNull();
  });
});

describe("starting and ending a pulse", () => {
  it("the moderation starts one: the cards in the catalogue's order, the deadline on the full hour, no answers", () => {
    expect(decidePulse(start(), context())).toEqual({
      kind: "start",
      round: {
        id: roundA,
        kind: "pulse",
        cards: ["purpose", "pace"],
        openedAt: NOW,
        deadline: Date.UTC(2026, 10, 30, 12),
        answers: 0,
      },
    });
  });

  it("a member may not", () => {
    expect(decidePulse(start(), context({ role: "member" }))).toEqual({ kind: "refused", code: "NOT_ADMIN" });
    expect(
      decidePulse({ type: "admin.pulse.close", opId: op, roundId: roundA }, context({ open, role: "member" })),
    ).toEqual({ kind: "refused", code: "NOT_ADMIN" });
  });

  it("one at a time; the same start again changes nothing", () => {
    expect(decidePulse(start({ roundId: roundB }), context({ open }))).toEqual({ kind: "refused", code: "ROUND_OPEN" });
    expect(decidePulse(start(), context({ open }))).toEqual({ kind: "unchanged" });
    expect(decidePulse(start(), context({ closed: [{ id: roundA }] }))).toEqual({ kind: "unchanged" });
  });

  it("refuses cards the catalogue does not have, and more rounds than a team keeps", () => {
    expect(decidePulse(start({ cards: ["focus"] }), context())).toEqual({ kind: "refused", code: "UNKNOWN_CARD" });
    const full = Array.from({ length: MAX_ROUNDS }, (_, index) => ({ id: index.toString(16).padStart(32, "0") }));
    expect(decidePulse(start(), context({ closed: full }))).toEqual({ kind: "refused", code: "ROUND_LIMIT" });
  });

  it("the protocol refuses a pulse of no days, of more than seven, and without cards", () => {
    for (const wrong of [{ days: 0 }, { days: 8 }, { days: 1.5 }, { cards: [] }, { cards: CATALOGUE.slice(0, 6) }]) {
      expect(readClientFrame(JSON.stringify(start(wrong))).kind, JSON.stringify(wrong)).toBe("invalid");
    }
    expect(readClientFrame(JSON.stringify(start())).kind).toBe("command");
  });

  it("ends the pulse that runs; one that is over or unknown", () => {
    const close = { type: "admin.pulse.close", opId: op, roundId: roundA } as const;
    expect(decidePulse(close, context({ open }))).toEqual({ kind: "close", round: open });
    expect(decidePulse(close, context({ closed: [{ id: roundA }] }))).toEqual({ kind: "unchanged" });
    expect(decidePulse(close, context())).toEqual({ kind: "refused", code: "NO_ROUND" });
  });
});

describe("an answer", () => {
  it("names a step for every card of the pulse and nothing else", () => {
    expect(answerFits(open, { purpose: "good", pace: "bad" })).toBe(true);
    expect(answerFits(open, { purpose: "good" })).toBe(false);
    expect(answerFits(open, { purpose: "good", pace: "bad", quality: "meh" })).toBe(false);
    expect(answerFits(open, { purpose: "good", quality: "meh" })).toBe(false);
  });

  it("the pulse takes at most its number of answers; one that replaces another always", () => {
    expect(answerRoomLeft(MAX_PULSE_ANSWERS - 1, false)).toBe(true);
    expect(answerRoomLeft(MAX_PULSE_ANSWERS, false)).toBe(false);
    expect(answerRoomLeft(MAX_PULSE_ANSWERS, true)).toBe(true);
  });
});

describe("the threshold", () => {
  it("a round counts from three answers; below, nothing is kept", () => {
    expect(MIN_ANSWERS).toBe(3);
    expect(closingState(0)).toBe("discarded");
    expect(closingState(2)).toBe("discarded");
    expect(closingState(3)).toBe("closed");
  });
});

describe("the sums and how they spread", () => {
  it("count each card's steps", () => {
    const sums = sumsOf(
      ["purpose", "pace"],
      [
        { purpose: "good", pace: "bad" },
        { purpose: "good", pace: "meh" },
        { purpose: "bad", pace: "meh" },
      ],
    );
    expect(sums).toEqual([
      { card: "purpose", good: 2, meh: 0, bad: 1, spread: "split" },
      { card: "pace", good: 0, meh: 2, bad: 1, spread: "mixed" },
    ]);
  });

  it.each([
    // [good, meh, bad, spread]
    [4, 0, 3, "split"],
    [3, 3, 1, "mixed"], // a quarter of seven is 1.75: one „schlecht“ is not yet a quarter …
    [6, 0, 2, "split"], // … two of eight are
    [0, 7, 0, "agreed"],
    [5, 1, 1, "agreed"],
    [4, 4, 0, "mixed"],
    [0, 3, 3, "mixed"],
    [0, 0, 0, "agreed"],
  ] as const)("%i gut, %i geht so, %i schlecht is %s", (good, meh, bad, spread) => {
    expect(spreadOf({ good, meh, bad })).toBe(spread);
  });

  it("the mean runs from 1 (all good) to 3 (all bad), the deviation is the group's", () => {
    expect(meanOf({ good: 2, meh: 0, bad: 0 })).toBe(1);
    expect(meanOf({ good: 0, meh: 0, bad: 3 })).toBe(3);
    expect(meanOf({ good: 0, meh: 0, bad: 0 })).toBeNull();
    expect(deviationOf({ good: 1, meh: 0, bad: 1 })).toBe(1);
    expect(deviationOf({ good: 0, meh: 7, bad: 0 })).toBe(0);
  });

  it("sorts the least agreed first, then by „schlecht“, then as asked", () => {
    const calm = result("pace", 0, 7, 0);
    const split = result("speak-up", 3, 0, 3);
    const leaning = result("purpose", 5, 0, 2);
    const leaningBad = result("support", 2, 0, 5);
    expect(byDisagreement([calm, leaning, split, leaningBad]).map((card) => card.card)).toEqual([
      "speak-up",
      "support",
      "purpose",
      "pace",
    ]);
    // same sums: the order the round asked them
    const twin = result("quality", 0, 7, 0);
    expect(byDisagreement([calm, twin]).map((card) => card.card)).toEqual(["pace", "quality"]);
  });
});

describe("how a card moved since the round before", () => {
  const first = closed(roundA, [result("pace", 0, 2, 3), result("purpose", 4, 1, 0)]);
  const empty = closed("c".repeat(32), [result("pace", 0, 0, 0)], "discarded");
  const second = closed(roundB, [result("pace", 4, 1, 0), result("workload", 1, 1, 1)]);

  it("against the last closed round before it that asked the card; a discarded round does not count", () => {
    const history = [first, empty, second];
    const pace = second.results[0];
    if (pace === undefined) throw new Error("no card");
    const change = changeOf(history, roundB, pace);
    expect(change?.direction).toBe("better");
    expect(change?.before).toBeCloseTo(2.6);
    expect(change?.now).toBeCloseTo(1.2);
    // never asked before
    const workload = second.results[1];
    if (workload === undefined) throw new Error("no card");
    expect(changeOf(history, roundB, workload)).toBeNull();
    // the first round has nothing before it
    const firstPace = first.results[0];
    if (firstPace === undefined) throw new Error("no card");
    expect(changeOf(history, roundA, firstPace)).toBeNull();
  });

  it("a small move is none; a move to „schlecht“ is worse", () => {
    const later = (card: CardResult) => changeOf([first, closed(roundB, [card])], roundB, card)?.direction;
    expect(later(result("purpose", 4, 1, 0))).toBe("same");
    expect(later(result("purpose", 1, 1, 3))).toBe("worse");
  });

  it("the last round is the newest that is over", () => {
    expect(lastRound([])).toBeNull();
    expect(lastRound([first, second])?.id).toBe(roundB);
  });
});

describe("more answers than people", () => {
  it("is said when the answers pass the team's size", () => {
    expect(overCount(7, 7)).toBe(false);
    expect(overCount(8, 7)).toBe(true);
  });
});

describe("a browser's picture of the pulse", () => {
  const synced: TeamState = { ...initialTeamState, seq: 4, round: null, history: [] };

  it("a pulse begins, people answer, it closes: the sums join the history", () => {
    let state = applyServerEvent(synced, { type: "round.started", seq: 5, round: { ...open, answers: 0 } });
    expect(state.round?.id).toBe(roundA);
    state = applyServerEvent(state, { type: "round.progress", roundId: roundA, answers: 3 });
    expect(state.round?.answers).toBe(3);
    // another round's count is not this one's
    expect(applyServerEvent(state, { type: "round.progress", roundId: roundB, answers: 9 }).round?.answers).toBe(3);
    const over = closed(roundA, [result("purpose", 2, 1, 0)]);
    state = applyServerEvent(state, { type: "round.closed", seq: 6, round: over });
    expect(state.round).toBeNull();
    expect(state.history).toEqual([over]);
    expect(state.seq).toBe(6);
  });

  it("a discarded round joins the history without sums", () => {
    const state = applyServerEvent(
      { ...synced, round: open },
      { type: "round.discarded", seq: 5, round: closed(roundA, [result("purpose", 0, 0, 0)], "discarded") },
    );
    expect(state.round).toBeNull();
    expect(state.history[0]?.state).toBe("discarded");
    expect(state.history[0]?.results).toEqual([]);
  });

  it("a number it did not expect makes it ask again", () => {
    expect(applyServerEvent(synced, { type: "round.started", seq: 7, round: open }).gap).toBe(true);
  });
});
