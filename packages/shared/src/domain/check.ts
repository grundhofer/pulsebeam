// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

// The rules of the live check (PLAN.md 2.4, 3.2 to 3.4, 6): when the moderation may start one, which card it may show
// next, when a card may be revealed and what its sums are, when a vote counts, what a check leaves behind when it
// ends, and what may be done with its actions. Plain functions: the Durable Object asks them and stores what they
// decide, the app renders what they give. The votes themselves never reach this package as anybody's: what comes in
// is a list of steps, one per person who chose, without who.

import {
  CHECK_MAX_MS,
  MAX_ACTIONS,
  MAX_ROUNDS,
  MIN_ANSWERS,
  type Action,
  type ActionCommand,
  type CardResult,
  type CheckCommand,
  type CheckState,
  type ClosedRound,
  type Level,
  type OpenRound,
  type RejectCode,
  type RevealedCard,
  type Role,
  type VoteCommand,
} from "../protocol.js";
import { spreadOf } from "./pulse.js";

/** What the team knows when the moderation does something with a check. */
export type CheckContext = {
  role: Role;
  /** the ids of the cards of the team's catalogue, in its order */
  catalogue: readonly string[];
  /** the round that runs, a pulse or a check, or null */
  open: OpenRound | null;
  /** the rounds that are over */
  closed: readonly Pick<ClosedRound, "id">[];
  now: number;
};

/** What a command of the moderation about a check does. */
export type CheckDecision =
  | { kind: "refused"; code: RejectCode }
  /** the command finds its work done (a resend): answered, nothing written */
  | { kind: "unchanged" }
  | { kind: "start"; round: OpenRound }
  /** show `card`; `skipped`: the card that was shown goes without being revealed */
  | { kind: "show"; card: string; skipped: boolean }
  | { kind: "reveal"; card: string }
  | { kind: "end"; round: OpenRound };

/** A check of the whole catalogue, started at `now`: the first card is shown, nobody has chosen. */
export function newCheck(id: string, catalogue: readonly string[], now: number): OpenRound {
  return {
    id,
    kind: "check",
    cards: [...catalogue],
    openedAt: now,
    deadline: now + CHECK_MAX_MS,
    answers: 0,
    check: { card: catalogue[0] ?? "", phase: "voting", revealed: [] },
  };
}

export function decideCheck(command: CheckCommand, context: CheckContext): CheckDecision {
  if (context.role !== "admin") return { kind: "refused", code: "NOT_ADMIN" };
  const { open, closed } = context;
  const known = (id: string) => open?.id === id || closed.some((round) => round.id === id);
  if (command.type === "admin.check.start") {
    // the same start sent again after a reconnect: it started, or it is already over
    if (known(command.roundId)) return { kind: "unchanged" };
    // one round at a time, pulse or check
    if (open !== null) return { kind: "refused", code: "ROUND_OPEN" };
    if (closed.length >= MAX_ROUNDS) return { kind: "refused", code: "ROUND_LIMIT" };
    if (context.catalogue.length === 0) return { kind: "refused", code: "UNKNOWN_CARD" };
    return { kind: "start", round: newCheck(command.roundId, context.catalogue, context.now) };
  }
  const running = open !== null && open.id === command.roundId && open.kind === "check" ? open : null;
  if (running === null || running.check === undefined) {
    // already over: a resend of the last step, or the check ended by itself
    if (known(command.roundId)) return { kind: "unchanged" };
    return { kind: "refused", code: "NO_ROUND" };
  }
  const state = running.check;
  switch (command.type) {
    case "admin.check.end":
      return { kind: "end", round: running };
    case "admin.check.reveal":
      if (command.card !== state.card) {
        // a resend after the next card was already shown, or a reveal of a card that is not shown
        return revealedAlready(state, command.card) ? { kind: "unchanged" } : { kind: "refused", code: "NOT_NOW" };
      }
      return state.phase === "revealed" ? { kind: "unchanged" } : { kind: "reveal", card: command.card };
    case "admin.check.card": {
      if (command.card === state.card) return { kind: "unchanged" };
      const at = running.cards.indexOf(state.card);
      const to = running.cards.indexOf(command.card);
      if (to === -1) return { kind: "refused", code: "UNKNOWN_CARD" };
      // only forward: a card before the one shown was shown already (or skipped)
      if (to < at)
        return revealedAlready(state, command.card) ? { kind: "unchanged" } : { kind: "refused", code: "NOT_NOW" };
      return { kind: "show", card: command.card, skipped: state.phase === "voting" };
    }
  }
}

function revealedAlready(state: CheckState, card: string): boolean {
  return state.revealed.some((revealed) => revealed.card === card);
}

/** The card after the one a check shows, or null: it shows the last one. */
export function nextCard(round: Pick<OpenRound, "cards" | "check">): string | null {
  if (round.check === undefined) return null;
  const at = round.cards.indexOf(round.check.card);
  return at === -1 ? null : (round.cards[at + 1] ?? null);
}

/** Where a check stands after the moderation showed `card`. */
export function showCard(state: CheckState, card: string): CheckState {
  return { card, phase: "voting", revealed: state.revealed };
}

/** Where a check stands after the card it shows was revealed with `result`. */
export function revealCard(state: CheckState, result: CardResult | null): CheckState {
  return { card: state.card, phase: "revealed", revealed: [...state.revealed, { card: state.card, result }] };
}

/** Whether a vote is taken: in the running check, on the card it shows, while that card is being chosen on. */
export function voteFits(command: VoteCommand, open: OpenRound | null): RejectCode | null {
  if (open === null || open.id !== command.roundId || open.kind !== "check" || open.check === undefined) {
    return "NO_ROUND";
  }
  if (open.check.card !== command.card || open.check.phase !== "voting") return "NOT_NOW";
  return null;
}

/** The sums of a card from the steps the people chose on it, one step per person; null below MIN_ANSWERS: then the
 *  card shows „zu wenige Stimmen“ and nothing of it is kept (PLAN.md 3.4). */
export function revealResult(card: string, votes: readonly Level[]): CardResult | null {
  if (votes.length < MIN_ANSWERS) return null;
  const counts = { good: 0, meh: 0, bad: 0 };
  for (const level of votes) counts[level] += 1;
  return { card, ...counts, spread: spreadOf(counts) };
}

/** What a check leaves behind when it ends: the cards it revealed, the sums of those that had enough votes, and as
 *  its number of answers the most votes any card had. With no card that had enough votes it is discarded: nothing of
 *  it is kept but that it was. */
export function checkClosing(revealed: readonly RevealedCard[]): {
  state: ClosedRound["state"];
  cards: string[];
  results: CardResult[];
  answers: number;
} {
  const results = revealed.flatMap((card) => (card.result === null ? [] : [card.result]));
  const answers = results.reduce((most, result) => Math.max(most, result.good + result.meh + result.bad), 0);
  return {
    state: results.length > 0 ? "closed" : "discarded",
    cards: revealed.map((card) => card.card),
    results,
    answers,
  };
}

/** The votes that count on a card: one per person, the last one each person gave. Votes on another card or round do
 *  not count. `person` is whatever tells two people apart; it goes no further than this function. */
export function countedVotes(
  votes: readonly { person: string; round: string; card: string; level: Level; at: number }[],
  round: string,
  card: string,
): Level[] {
  const last = new Map<string, { level: Level; at: number }>();
  for (const vote of votes) {
    if (vote.round !== round || vote.card !== card) continue;
    const before = last.get(vote.person);
    if (before === undefined || vote.at >= before.at) last.set(vote.person, { level: vote.level, at: vote.at });
  }
  return [...last.values()].map((vote) => vote.level);
}

/** What the team knows when somebody does something with an action. */
export type ActionContext = {
  role: Role;
  /** the round that runs, or null */
  open: OpenRound | null;
  /** the actions the team has */
  actions: readonly Action[];
  now: number;
};

export type ActionDecision =
  | { kind: "refused"; code: RejectCode }
  | { kind: "unchanged" }
  /** store `action` (new or changed) */
  | { kind: "set"; action: Action }
  /** take the action of `card` away */
  | { kind: "remove"; round: string; card: string };

export function decideAction(command: ActionCommand, context: ActionContext): ActionDecision {
  const existing = context.actions.find((action) => action.round === command.roundId && action.card === command.card);
  if (command.type === "action.done") {
    if (existing === undefined) return { kind: "refused", code: "NO_ACTION" };
    if (existing.done === command.done) return { kind: "unchanged" };
    return { kind: "set", action: { ...existing, done: command.done } };
  }
  if (context.role !== "admin") return { kind: "refused", code: "NOT_ADMIN" };
  const open = context.open;
  if (open === null || open.id !== command.roundId || open.kind !== "check" || open.check === undefined) {
    return { kind: "refused", code: "NO_ROUND" };
  }
  // an action belongs to a card the check has revealed
  if (!revealedAlready(open.check, command.card)) return { kind: "refused", code: "NOT_NOW" };
  const text = command.text.trim();
  if (text === "")
    return existing === undefined ? { kind: "unchanged" } : { kind: "remove", round: open.id, card: command.card };
  if (existing !== undefined) {
    return existing.text === text ? { kind: "unchanged" } : { kind: "set", action: { ...existing, text } };
  }
  const ofRound = context.actions.filter((action) => action.round === open.id).length;
  if (ofRound >= MAX_ACTIONS) return { kind: "refused", code: "ACTION_LIMIT" };
  return { kind: "set", action: { round: open.id, card: command.card, text, done: false, createdAt: context.now } };
}
