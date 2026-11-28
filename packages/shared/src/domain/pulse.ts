// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

// The rules of the pulse (PLAN.md 2.4, 3.2 to 3.4, 6): when one may start and with which cards, what an answer has
// to be, when a round counts, what its sums are, how they spread, and how a card moved since the round before.
// Plain functions: the Durable Object asks them and stores what they decide, the app renders what they give. The
// catalogue is handed in as the ids of its cards: this package knows no catalogue (packages/catalogs knows this one).

import {
  MAX_PULSE_ANSWERS,
  MAX_ROUNDS,
  MIN_ANSWERS,
  PULSE_CARDS_MAX,
  type CardResult,
  type ClosedRound,
  type Level,
  type OpenRound,
  type PulseCommand,
  type PulseValues,
  type RejectCode,
  type Role,
  type Spread,
} from "../protocol.js";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** A pulse of `days` days started at `now` ends at the next full hour after `now + days` (UTC hours): „bis
 *  Donnerstag, 12 Uhr“ reads better than „bis Donnerstag, 11:47“. */
export function pulseDeadline(now: number, days: number): number {
  return Math.ceil((now + days * DAY_MS) / HOUR_MS) * HOUR_MS;
}

/** The cards a pulse asks, checked against the team's catalogue: each one the catalogue has, none twice, between one
 *  and PULSE_CARDS_MAX, in the catalogue's order. null: not a set of cards the pulse can ask. */
export function pulseCardsOf(chosen: readonly string[], catalogue: readonly string[]): string[] | null {
  if (chosen.length < 1 || chosen.length > PULSE_CARDS_MAX) return null;
  if (new Set(chosen).size !== chosen.length) return null;
  if (!chosen.every((card) => catalogue.includes(card))) return null;
  return catalogue.filter((card) => chosen.includes(card));
}

/** What the team knows when the moderation starts or ends a pulse. */
export type PulseContext = {
  role: Role;
  /** the ids of the cards of the team's catalogue, in its order */
  catalogue: readonly string[];
  /** the pulse that runs, or null */
  open: OpenRound | null;
  /** the rounds that are over */
  closed: readonly Pick<ClosedRound, "id">[];
  now: number;
};

/** What a command of the moderation about a pulse does. */
export type PulseDecision =
  | { kind: "refused"; code: RejectCode }
  /** the command finds its work done (a resend): answered, nothing written */
  | { kind: "unchanged" }
  | { kind: "start"; round: OpenRound }
  | { kind: "close"; round: OpenRound };

export function decidePulse(command: PulseCommand, context: PulseContext): PulseDecision {
  if (context.role !== "admin") return { kind: "refused", code: "NOT_ADMIN" };
  const { open, closed } = context;
  const known = (id: string) => open?.id === id || closed.some((round) => round.id === id);
  if (command.type === "admin.pulse.start") {
    // the same start sent again after a reconnect: it started, or it is already over
    if (known(command.roundId)) return { kind: "unchanged" };
    if (open !== null) return { kind: "refused", code: "ROUND_OPEN" };
    if (closed.length >= MAX_ROUNDS) return { kind: "refused", code: "ROUND_LIMIT" };
    const cards = pulseCardsOf(command.cards, context.catalogue);
    if (cards === null) return { kind: "refused", code: "UNKNOWN_CARD" };
    return {
      kind: "start",
      round: {
        id: command.roundId,
        kind: "pulse",
        cards,
        openedAt: context.now,
        deadline: pulseDeadline(context.now, command.days),
        answers: 0,
      },
    };
  }
  // „Jetzt schließen“ is the pulse's: a running check ends with its own command
  if (open !== null && open.id === command.roundId) {
    return open.kind === "pulse" ? { kind: "close", round: open } : { kind: "refused", code: "NO_ROUND" };
  }
  // already over (a resend, or the deadline was first): nothing to do
  if (known(command.roundId)) return { kind: "unchanged" };
  return { kind: "refused", code: "NO_ROUND" };
}

/** Whether a person's answers fit the pulse: one step for each card it asks, and nothing else. */
export function answerFits(round: Pick<OpenRound, "cards">, values: PulseValues): boolean {
  const named = Object.keys(values);
  return named.length === round.cards.length && round.cards.every((card) => Object.hasOwn(values, card));
}

/** Whether one more answer may be taken: a person who answered already only replaces it. */
export function answerRoomLeft(answers: number, replaces: boolean): boolean {
  return replaces || answers < MAX_PULSE_ANSWERS;
}

/** How a round ends with `answers` answers: with its sums kept, or with nothing kept (PLAN.md 3.4). */
export function closingState(answers: number): ClosedRound["state"] {
  return answers >= MIN_ANSWERS ? "closed" : "discarded";
}

const LEVELS: readonly Level[] = ["good", "meh", "bad"];

/** The steps as numbers (PLAN.md 6): gut 1, geht so 2, schlecht 3. */
const SCORE: Record<Level, number> = { good: 1, meh: 2, bad: 3 };

/** How the answers to a card spread (PLAN.md 6). „Uneinig“ when at least a quarter chose „gut“ and at least a
 *  quarter „schlecht“. „Gemischt“ when two steps have a quarter each, but not both ends. Else „einig“. */
export function spreadOf(counts: Pick<CardResult, "good" | "meh" | "bad">): Spread {
  const total = counts.good + counts.meh + counts.bad;
  if (total === 0) return "agreed";
  const quarter = (count: number) => count * 4 >= total;
  if (quarter(counts.good) && quarter(counts.bad)) return "split";
  const strong = LEVELS.filter((level) => quarter(counts[level])).length;
  return strong >= 2 ? "mixed" : "agreed";
}

/** The mean of a card's answers, 1 (all „gut“) to 3 (all „schlecht“); null without answers. */
export function meanOf(counts: Pick<CardResult, "good" | "meh" | "bad">): number | null {
  const total = counts.good + counts.meh + counts.bad;
  if (total === 0) return null;
  return (counts.good * SCORE.good + counts.meh * SCORE.meh + counts.bad * SCORE.bad) / total;
}

/** The standard deviation of a card's answers (of the whole group, not a sample). */
export function deviationOf(counts: Pick<CardResult, "good" | "meh" | "bad">): number {
  const mean = meanOf(counts);
  if (mean === null) return 0;
  const total = counts.good + counts.meh + counts.bad;
  const square = LEVELS.reduce((sum, level) => sum + counts[level] * (SCORE[level] - mean) ** 2, 0);
  return Math.sqrt(square / total);
}

/** The sums of a round: per card of the pulse, how many chose which step, and the spread. Answers to cards the pulse
 *  does not ask are not counted (the team takes none, answerFits). */
export function sumsOf(cards: readonly string[], answers: readonly PulseValues[]): CardResult[] {
  return cards.map((card) => {
    const counts = { good: 0, meh: 0, bad: 0 };
    for (const answer of answers) {
      const level = answer[card];
      if (level !== undefined) counts[level] += 1;
    }
    return { card, ...counts, spread: spreadOf(counts) };
  });
}

/** The cards of a round, the least agreed first (PLAN.md 6): by standard deviation, then by the share of
 *  „schlecht“, then as the round asked them. */
export function byDisagreement(results: readonly CardResult[]): CardResult[] {
  const share = (result: CardResult) => {
    const total = result.good + result.meh + result.bad;
    return total === 0 ? 0 : result.bad / total;
  };
  return results
    .map((result, index) => ({ result, index, deviation: deviationOf(result), bad: share(result) }))
    .sort((a, b) => b.deviation - a.deviation || b.bad - a.bad || a.index - b.index)
    .map((entry) => entry.result);
}

/** Below this, a change of the mean is no change. */
const SAME = 0.25;

/** How a card moved since the last closed round before `roundId` that asked it: the mean before and now, and the
 *  direction (lower is better). null: no such round. */
export type Change = { before: number; now: number; direction: "better" | "same" | "worse" };

export function changeOf(history: readonly ClosedRound[], roundId: string, result: CardResult): Change | null {
  const at = history.findIndex((round) => round.id === roundId);
  const earlier = at === -1 ? history : history.slice(0, at);
  for (let index = earlier.length - 1; index >= 0; index -= 1) {
    const round = earlier[index];
    if (round === undefined || round.state !== "closed") continue;
    const before = round.results.find((candidate) => candidate.card === result.card);
    if (before === undefined) continue;
    const then = meanOf(before);
    const nowMean = meanOf(result);
    if (then === null || nowMean === null) return null;
    const delta = nowMean - then;
    return { before: then, now: nowMean, direction: Math.abs(delta) < SAME ? "same" : delta < 0 ? "better" : "worse" };
  }
  return null;
}

/** More answers than the team says it has people: somebody answered twice, or the size is out of date (PLAN.md
 *  3.4). */
export function overCount(answers: number, teamSize: number): boolean {
  return answers > teamSize;
}

/** The round the room speaks of when no pulse runs: the last one that is over, or null. */
export function lastRound(history: readonly ClosedRound[]): ClosedRound | null {
  return history.at(-1) ?? null;
}
