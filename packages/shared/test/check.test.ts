// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from "vitest";
import {
  applyServerEvent,
  CHECK_MAX_MS,
  checkClosing,
  countedVotes,
  decideAction,
  decideCheck,
  decidePulse,
  initialTeamState,
  MAX_ACTIONS,
  MAX_ROUNDS,
  newCheck,
  nextCard,
  revealCard,
  revealResult,
  showCard,
  voteFits,
  type Action,
  type CheckContext,
  type OpenRound,
  type Sync,
} from "../src/index.js";

const NOW = Date.UTC(2026, 10, 27, 10, 0);
const ROUND = "a".repeat(32);
const OTHER = "b".repeat(32);
const op = "c".repeat(32);
const CATALOGUE = ["focus", "feedback", "clarity", "tools"];

const context = (overrides: Partial<CheckContext> = {}): CheckContext => ({
  role: "admin",
  catalogue: CATALOGUE,
  open: null,
  closed: [],
  now: NOW,
  ...overrides,
});

const running = (check: Partial<NonNullable<OpenRound["check"]>> = {}): OpenRound => {
  const round = newCheck(ROUND, CATALOGUE, NOW);
  return { ...round, check: { card: "focus", phase: "voting", revealed: [], ...check } };
};

const pulse: OpenRound = {
  id: OTHER,
  kind: "pulse",
  cards: ["focus"],
  openedAt: NOW,
  deadline: NOW + 1000,
  answers: 0,
};

describe("starting a check", () => {
  it("only the moderation, with all the cards of the catalogue, the first one shown", () => {
    expect(decideCheck({ type: "admin.check.start", opId: op, roundId: ROUND }, context({ role: "member" }))).toEqual({
      kind: "refused",
      code: "NOT_ADMIN",
    });
    const decision = decideCheck({ type: "admin.check.start", opId: op, roundId: ROUND }, context());
    expect(decision).toEqual({
      kind: "start",
      round: {
        id: ROUND,
        kind: "check",
        cards: CATALOGUE,
        openedAt: NOW,
        deadline: NOW + CHECK_MAX_MS,
        answers: 0,
        check: { card: "focus", phase: "voting", revealed: [] },
      },
    });
  });

  it("one round at a time: no check while a pulse runs, and no pulse while a check runs", () => {
    expect(decideCheck({ type: "admin.check.start", opId: op, roundId: ROUND }, context({ open: pulse }))).toEqual({
      kind: "refused",
      code: "ROUND_OPEN",
    });
    const pulseStart = decidePulse(
      { type: "admin.pulse.start", opId: op, roundId: OTHER, days: 1, cards: ["focus"] },
      { role: "admin", catalogue: CATALOGUE, open: running(), closed: [], now: NOW },
    );
    expect(pulseStart).toEqual({ kind: "refused", code: "ROUND_OPEN" });
    // „Jetzt schließen“ is the pulse's: it does not end a check
    const pulseClose = decidePulse(
      { type: "admin.pulse.close", opId: op, roundId: ROUND },
      { role: "admin", catalogue: CATALOGUE, open: running(), closed: [], now: NOW },
    );
    expect(pulseClose).toEqual({ kind: "refused", code: "NO_ROUND" });
  });

  it("a resend changes nothing, and the team keeps no more than MAX_ROUNDS rounds", () => {
    expect(decideCheck({ type: "admin.check.start", opId: op, roundId: ROUND }, context({ open: running() }))).toEqual({
      kind: "unchanged",
    });
    const closed = Array.from({ length: MAX_ROUNDS }, (_, index) => ({ id: index.toString(16).padStart(32, "0") }));
    expect(decideCheck({ type: "admin.check.start", opId: op, roundId: ROUND }, context({ closed }))).toEqual({
      kind: "refused",
      code: "ROUND_LIMIT",
    });
  });
});

describe("going through the cards", () => {
  it("the next card after a revealed one; skipping a card that is still being chosen on", () => {
    const revealed = running({ phase: "revealed", revealed: [{ card: "focus", result: null }] });
    expect(
      decideCheck(
        { type: "admin.check.card", opId: op, roundId: ROUND, card: "feedback" },
        context({ open: revealed }),
      ),
    ).toEqual({ kind: "show", card: "feedback", skipped: false });
    expect(
      decideCheck(
        { type: "admin.check.card", opId: op, roundId: ROUND, card: "clarity" },
        context({ open: running() }),
      ),
    ).toEqual({ kind: "show", card: "clarity", skipped: true });
  });

  it("never backwards, never a card the catalogue does not have; the card shown again is a resend", () => {
    const at = running({ card: "clarity", revealed: [{ card: "focus", result: null }] });
    expect(
      decideCheck({ type: "admin.check.card", opId: op, roundId: ROUND, card: "feedback" }, context({ open: at })),
    ).toEqual({ kind: "refused", code: "NOT_NOW" });
    // a card that was revealed before: a late resend
    expect(
      decideCheck({ type: "admin.check.card", opId: op, roundId: ROUND, card: "focus" }, context({ open: at })),
    ).toEqual({ kind: "unchanged" });
    expect(
      decideCheck({ type: "admin.check.card", opId: op, roundId: ROUND, card: "fun" }, context({ open: at })),
    ).toEqual({ kind: "refused", code: "UNKNOWN_CARD" });
    expect(
      decideCheck({ type: "admin.check.card", opId: op, roundId: ROUND, card: "clarity" }, context({ open: at })),
    ).toEqual({ kind: "unchanged" });
  });

  it("reveals the card that is shown, once", () => {
    expect(
      decideCheck(
        { type: "admin.check.reveal", opId: op, roundId: ROUND, card: "focus" },
        context({ open: running() }),
      ),
    ).toEqual({ kind: "reveal", card: "focus" });
    const revealed = running({ phase: "revealed", revealed: [{ card: "focus", result: null }] });
    expect(
      decideCheck({ type: "admin.check.reveal", opId: op, roundId: ROUND, card: "focus" }, context({ open: revealed })),
    ).toEqual({ kind: "unchanged" });
    expect(
      decideCheck(
        { type: "admin.check.reveal", opId: op, roundId: ROUND, card: "tools" },
        context({ open: running() }),
      ),
    ).toEqual({ kind: "refused", code: "NOT_NOW" });
  });

  it("only the moderation goes on, and nothing goes on in a check that is not running", () => {
    expect(
      decideCheck(
        { type: "admin.check.reveal", opId: op, roundId: ROUND, card: "focus" },
        context({ role: "member", open: running() }),
      ),
    ).toEqual({ kind: "refused", code: "NOT_ADMIN" });
    expect(decideCheck({ type: "admin.check.end", opId: op, roundId: ROUND }, context())).toEqual({
      kind: "refused",
      code: "NO_ROUND",
    });
    expect(
      decideCheck({ type: "admin.check.end", opId: op, roundId: ROUND }, context({ closed: [{ id: ROUND }] })),
    ).toEqual({ kind: "unchanged" });
    expect(decideCheck({ type: "admin.check.end", opId: op, roundId: ROUND }, context({ open: running() })).kind).toBe(
      "end",
    );
  });

  it("knows the next card, and moves its state on", () => {
    expect(nextCard(running())).toBe("feedback");
    expect(nextCard(running({ card: "tools" }))).toBeNull();
    const state = running().check!;
    const after = revealCard(state, null);
    expect(after).toEqual({ card: "focus", phase: "revealed", revealed: [{ card: "focus", result: null }] });
    expect(showCard(after, "feedback")).toEqual({
      card: "feedback",
      phase: "voting",
      revealed: [{ card: "focus", result: null }],
    });
  });
});

describe("votes", () => {
  it("are taken on the card that is shown while it is being chosen on, and nowhere else", () => {
    const vote = { type: "check.vote" as const, opId: op, roundId: ROUND, card: "focus", level: "good" as const };
    expect(voteFits(vote, running())).toBeNull();
    expect(voteFits({ ...vote, card: "tools" }, running())).toBe("NOT_NOW");
    expect(voteFits(vote, running({ phase: "revealed" }))).toBe("NOT_NOW");
    expect(voteFits(vote, pulse)).toBe("NO_ROUND");
    expect(voteFits(vote, null)).toBe("NO_ROUND");
  });

  it("count once per person, the last vote of each, on this card of this round only", () => {
    const votes = [
      { person: "p1", round: ROUND, card: "focus", level: "good" as const, at: 1 },
      { person: "p1", round: ROUND, card: "focus", level: "bad" as const, at: 2 },
      { person: "p2", round: ROUND, card: "focus", level: "meh" as const, at: 1 },
      { person: "p3", round: ROUND, card: "tools", level: "good" as const, at: 1 },
      { person: "p4", round: OTHER, card: "focus", level: "good" as const, at: 1 },
    ];
    expect(countedVotes(votes, ROUND, "focus").sort()).toEqual(["bad", "meh"]);
  });

  it("show sums from three votes; below three nothing", () => {
    expect(revealResult("focus", ["good", "bad"])).toBeNull();
    expect(revealResult("focus", ["good", "bad", "good", "bad"])).toEqual({
      card: "focus",
      good: 2,
      meh: 0,
      bad: 2,
      spread: "split",
    });
  });
});

describe("ending a check", () => {
  it("keeps the sums of the cards with enough votes, names the cards it revealed, counts the most votes", () => {
    const result = { card: "feedback", good: 3, meh: 1, bad: 0, spread: "mixed" as const };
    expect(
      checkClosing([
        { card: "focus", result: null },
        { card: "feedback", result },
      ]),
    ).toEqual({
      state: "closed",
      cards: ["focus", "feedback"],
      results: [result],
      answers: 4,
    });
  });

  it("without a single card with enough votes it is discarded", () => {
    expect(checkClosing([{ card: "focus", result: null }])).toEqual({
      state: "discarded",
      cards: ["focus"],
      results: [],
      answers: 0,
    });
    expect(checkClosing([]).state).toBe("discarded");
  });
});

describe("actions", () => {
  const revealed = running({ phase: "revealed", revealed: [{ card: "focus", result: null }] });
  const base = { round: ROUND, done: false, createdAt: NOW };
  const set = (card: string, text: string) => ({
    type: "admin.action.set" as const,
    opId: op,
    roundId: ROUND,
    card,
    text,
  });

  it("the moderation notes one per revealed card", () => {
    expect(
      decideAction(set("focus", "  Fokuszeit im Kalender  "), { role: "admin", open: revealed, actions: [], now: NOW }),
    ).toEqual({
      kind: "set",
      action: { ...base, card: "focus", text: "Fokuszeit im Kalender" },
    });
    expect(decideAction(set("focus", "x"), { role: "member", open: revealed, actions: [], now: NOW })).toEqual({
      kind: "refused",
      code: "NOT_ADMIN",
    });
    expect(decideAction(set("tools", "x"), { role: "admin", open: revealed, actions: [], now: NOW })).toEqual({
      kind: "refused",
      code: "NOT_NOW",
    });
  });

  it("an empty text takes it away; the same text again changes nothing", () => {
    const actions: Action[] = [{ ...base, card: "focus", text: "A" }];
    expect(decideAction(set("focus", " "), { role: "admin", open: revealed, actions, now: NOW })).toEqual({
      kind: "remove",
      round: ROUND,
      card: "focus",
    });
    expect(decideAction(set("focus", "A"), { role: "admin", open: revealed, actions, now: NOW })).toEqual({
      kind: "unchanged",
    });
  });

  it(`a check keeps at most ${MAX_ACTIONS}`, () => {
    const all = running({
      phase: "revealed",
      card: "tools",
      revealed: CATALOGUE.map((card) => ({ card, result: null })),
    });
    const actions: Action[] = ["focus", "feedback", "clarity"].map((card) => ({ ...base, card, text: card }));
    expect(decideAction(set("tools", "four"), { role: "admin", open: all, actions, now: NOW })).toEqual({
      kind: "refused",
      code: "ACTION_LIMIT",
    });
  });

  it("anyone ticks one off, also after the check", () => {
    const actions: Action[] = [{ ...base, card: "focus", text: "A" }];
    const done = { type: "action.done" as const, opId: op, roundId: ROUND, card: "focus", done: true };
    expect(decideAction(done, { role: "member", open: null, actions, now: NOW })).toEqual({
      kind: "set",
      action: { ...base, card: "focus", text: "A", done: true },
    });
    expect(decideAction({ ...done, done: false }, { role: "member", open: null, actions, now: NOW })).toEqual({
      kind: "unchanged",
    });
    expect(decideAction({ ...done, card: "tools" }, { role: "member", open: null, actions, now: NOW })).toEqual({
      kind: "refused",
      code: "NO_ACTION",
    });
  });
});

describe("a browser's picture of a check", () => {
  const team = { id: "d".repeat(64), name: "T", catalogue: "devex" as const, size: 6, createdAt: NOW, deleteAt: NOW };
  const sync: Sync = {
    type: "sync",
    protocolVersion: 3,
    serverNow: NOW,
    team,
    here: 3,
    names: [],
    you: { role: "member", vote: "meh" },
    round: running(),
    history: [],
    actions: [],
    seq: 4,
  };

  it("knows its own vote from the sync and from its other tab, and forgets it with the next card", () => {
    const on = applyServerEvent(initialTeamState, sync);
    expect(on.vote).toBe("meh");
    const voted = applyServerEvent(on, { type: "check.voted", roundId: ROUND, card: "focus", level: "bad" });
    expect(voted.vote).toBe("bad");
    // a vote for a card that is not shown is old news
    expect(applyServerEvent(on, { type: "check.voted", roundId: ROUND, card: "tools", level: "bad" }).vote).toBe("meh");
    const revealed = applyServerEvent(voted, {
      type: "card.revealed",
      seq: 5,
      roundId: ROUND,
      card: { card: "focus", result: null },
    });
    expect(revealed.round?.check).toEqual({
      card: "focus",
      phase: "revealed",
      revealed: [{ card: "focus", result: null }],
    });
    const next = applyServerEvent(revealed, { type: "card.shown", seq: 6, roundId: ROUND, card: "feedback" });
    expect(next.vote).toBeNull();
    expect(next.round?.check?.card).toBe("feedback");
    expect(next.round?.answers).toBe(0);
  });

  it("a number out of step is a gap", () => {
    const on = applyServerEvent(initialTeamState, sync);
    expect(applyServerEvent(on, { type: "card.shown", seq: 9, roundId: ROUND, card: "feedback" }).gap).toBe(true);
  });

  it("an action comes and goes", () => {
    const on = applyServerEvent(initialTeamState, sync);
    const action: Action = { round: ROUND, card: "focus", text: "A", done: false, createdAt: NOW };
    const added = applyServerEvent(on, { type: "action.updated", seq: 5, round: ROUND, card: "focus", action });
    expect(added.actions).toEqual([action]);
    const gone = applyServerEvent(added, { type: "action.updated", seq: 6, round: ROUND, card: "focus", action: null });
    expect(gone.actions).toEqual([]);
  });
});
