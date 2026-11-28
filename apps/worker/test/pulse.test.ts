// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

// The pulse in real workerd (PLAN.md 2.4, 3.2 to 3.4, 5 Etappe 2): starting and ending it, answering over HTTP, the
// threshold of three, what the storage holds before and after, the one alarm with two deadlines, and that no frame and
// no answer of the Worker ever carries a person's answer.

import { runDurableObjectAlarm, runInDurableObject, SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { generateHexId, generateSessionKey, MIN_ANSWERS, type ServerEvent, type Sync } from "@pulsebeam/shared";
import { answer, ask, createTeam, ipHeaders, join, resync, settle, stubOf, type TestSocket } from "./helpers.js";

const CARDS = ["purpose", "pace", "speak-up", "support", "workload"];

type Values = Record<string, string>;

function postAnswer(teamId: string, body: unknown): Promise<Response> {
  return SELF.fetch(`https://example.com/api/teams/${teamId}/pulse`, {
    method: "POST",
    headers: { "content-type": "application/json", ...ipHeaders() },
    body: JSON.stringify(body),
  });
}

/** One browser's answers: every card of the pulse the same step, unless `values` says otherwise. */
async function answerPulse(teamId: string, roundId: string, values: Values, sessionKey = generateSessionKey()) {
  const response = await postAnswer(teamId, { sessionKey, roundId, values });
  return { response, sessionKey };
}

const all = (level: string, cards = CARDS): Values => Object.fromEntries(cards.map((card) => [card, level]));

/** A team with its moderation in the room and a pulse running. */
async function withPulse(options: { days?: number; cards?: string[] } = {}) {
  const { teamId, adminToken } = await createTeam();
  const admin = await join(teamId, { adminToken });
  const roundId = generateHexId();
  const said = await answer(admin.socket, {
    type: "admin.pulse.start",
    roundId,
    days: options.days ?? 3,
    cards: options.cards ?? CARDS,
  });
  expect(said.type).toBe("ack");
  return { teamId, adminToken, admin, roundId };
}

/** Everything the team's storage holds, as text: to look for what must not be in it. */
function storageText(teamId: string): Promise<string> {
  return runInDurableObject(stubOf(teamId), (_instance, state) => {
    const tables = state.storage.sql
      .exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '_cf_%'")
      .toArray()
      .map((row) => String(row.name));
    return JSON.stringify(tables.map((table) => state.storage.sql.exec(`SELECT * FROM "${table}"`).toArray()));
  });
}

function count(teamId: string, table: string): Promise<number> {
  return runInDurableObject(stubOf(teamId), (_instance, state) =>
    Number(state.storage.sql.exec(`SELECT COUNT(*) AS n FROM ${table}`).one().n),
  );
}

const roundEvents = (socket: TestSocket) =>
  socket.events.filter((event) => event.type.startsWith("round.")) as Extract<
    ServerEvent,
    { type: `round.${string}` }
  >[];

describe("starting a pulse", () => {
  it("the moderation starts one: everybody hears what it asks and until when, on the full hour", async () => {
    const { teamId, adminToken } = await createTeam();
    const admin = await join(teamId, { adminToken });
    const member = await join(teamId);
    const roundId = generateHexId();
    const before = Date.now();
    expect(await ask(admin.socket, { type: "admin.pulse.start", roundId, days: 2, cards: ["pace", "purpose"] })).toBe(
      "ack",
    );
    const started = await member.socket.waitFor((event) => event.type === "round.started");
    if (started.type !== "round.started") throw new Error("no start");
    expect(started.round.cards).toEqual(["purpose", "pace"]);
    expect(started.round.answers).toBe(0);
    expect(started.round.deadline % (60 * 60 * 1000)).toBe(0);
    expect(started.round.deadline).toBeGreaterThanOrEqual(before + 2 * 24 * 60 * 60 * 1000);
    // a late joiner sees it in the sync
    const late = await join(teamId);
    expect(late.sync.round?.id).toBe(roundId);
  });

  it("a member may not; a second pulse waits; the same start again changes nothing", async () => {
    const { teamId, admin, roundId } = await withPulse();
    const member = await join(teamId);
    expect(
      await ask(member.socket, { type: "admin.pulse.start", roundId: generateHexId(), days: 1, cards: CARDS }),
    ).toBe("NOT_ADMIN");
    expect(
      await ask(admin.socket, { type: "admin.pulse.start", roundId: generateHexId(), days: 1, cards: CARDS }),
    ).toBe("ROUND_OPEN");
    const seq = (await resync(admin.socket)).seq;
    expect(await ask(admin.socket, { type: "admin.pulse.start", roundId, days: 1, cards: CARDS })).toBe("ack");
    expect((await resync(admin.socket)).seq).toBe(seq);
  });

  it("refuses a card the team's catalogue does not have", async () => {
    const { teamId, adminToken } = await createTeam();
    const admin = await join(teamId, { adminToken });
    expect(
      await ask(admin.socket, { type: "admin.pulse.start", roundId: generateHexId(), days: 1, cards: ["focus"] }),
    ).toBe("UNKNOWN_CARD");
  });
});

describe("answering", () => {
  it("is taken over HTTP; the answer says „taken“, and the room hears a number", async () => {
    const { teamId, admin, roundId } = await withPulse();
    const { response } = await answerPulse(teamId, roundId, all("good"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    const progress = await admin.socket.waitFor((event) => event.type === "round.progress");
    expect(progress).toEqual({ type: "round.progress", roundId, answers: 1 });
  });

  it("the same browser answering again replaces its answer and does not count twice", async () => {
    const { teamId, admin, roundId } = await withPulse();
    const first = await answerPulse(teamId, roundId, all("good"));
    await answerPulse(teamId, roundId, all("bad"), first.sessionKey);
    await settle();
    expect(roundEvents(admin.socket).filter((event) => event.type === "round.progress")).toHaveLength(1);
    expect(await count(teamId, "pulse_votes")).toBe(1);
    expect((await resync(admin.socket)).round?.answers).toBe(1);
  });

  it("refuses answers that do not fit the pulse, a round that does not run, and a team that does not exist", async () => {
    const { teamId, roundId } = await withPulse();
    expect((await answerPulse(teamId, roundId, all("good", CARDS.slice(1)))).response.status).toBe(400);
    expect((await answerPulse(teamId, roundId, { ...all("good"), quality: "good" })).response.status).toBe(400);
    expect((await answerPulse(teamId, roundId, all("excellent"))).response.status).toBe(400);
    const elsewhere = await answerPulse(teamId, generateHexId(), all("good"));
    expect(elsewhere.response.status).toBe(409);
    expect(await elsewhere.response.json()).toEqual({ error: "ROUND_NOT_OPEN" });
    expect((await answerPulse("f".repeat(64), roundId, all("good"))).response.status).toBe(404);
  });

  it("stores a hash under the round, never the session key", async () => {
    const { teamId, roundId } = await withPulse();
    const { sessionKey } = await answerPulse(teamId, roundId, all("meh"));
    const text = await storageText(teamId);
    expect(text).not.toContain(sessionKey);
    const hash = await runInDurableObject(stubOf(teamId), (_instance, state) =>
      String(state.storage.sql.exec("SELECT voter_hash FROM pulse_votes").one().voter_hash),
    );
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("closing a pulse", () => {
  it("with three answers: the sums are kept, the answers are gone, everybody sees the sums", async () => {
    const { teamId, admin, roundId } = await withPulse();
    const member = await join(teamId);
    await answerPulse(teamId, roundId, all("good"));
    await answerPulse(teamId, roundId, { ...all("good"), pace: "bad" });
    await answerPulse(teamId, roundId, { ...all("meh"), pace: "bad" });
    expect(await ask(admin.socket, { type: "admin.pulse.close", roundId })).toBe("ack");
    const closed = await member.socket.waitFor((event) => event.type === "round.closed");
    if (closed.type !== "round.closed") throw new Error("not closed");
    expect(closed.round.state).toBe("closed");
    expect(closed.round.answers).toBe(3);
    expect(closed.round.results.find((result) => result.card === "pace")).toEqual({
      card: "pace",
      good: 1,
      meh: 0,
      bad: 2,
      spread: "split",
    });
    expect(closed.round.results.map((result) => result.card)).toEqual(CARDS);
    expect(await count(teamId, "pulse_votes")).toBe(0);
    expect(await count(teamId, "results")).toBe(CARDS.length);
    const sync = await resync(member.socket);
    expect(sync.round).toBeNull();
    expect(sync.history.map((round) => round.id)).toEqual([roundId]);
    // closing again finds it closed
    expect(await ask(admin.socket, { type: "admin.pulse.close", roundId })).toBe("ack");
    // and nobody can answer it any more
    expect((await answerPulse(teamId, roundId, all("good"))).response.status).toBe(409);
  });

  it(`with fewer than ${MIN_ANSWERS} answers: nothing is kept, everybody hears it was discarded`, async () => {
    const { teamId, admin, roundId } = await withPulse();
    await answerPulse(teamId, roundId, all("good"));
    await answerPulse(teamId, roundId, all("bad"));
    expect(await ask(admin.socket, { type: "admin.pulse.close", roundId })).toBe("ack");
    const discarded = await admin.socket.waitFor((event) => event.type === "round.discarded");
    if (discarded.type !== "round.discarded") throw new Error("not discarded");
    expect(discarded.round.results).toEqual([]);
    expect(await count(teamId, "pulse_votes")).toBe(0);
    expect(await count(teamId, "results")).toBe(0);
    expect((await resync(admin.socket)).history[0]?.state).toBe("discarded");
  });

  it("a member may not close it", async () => {
    const { teamId, roundId } = await withPulse();
    const member = await join(teamId);
    expect(await ask(member.socket, { type: "admin.pulse.close", roundId })).toBe("NOT_ADMIN");
    expect(await ask(member.socket, { type: "admin.pulse.close", roundId: generateHexId() })).toBe("NOT_ADMIN");
  });
});

describe("nothing about a person leaves the team", () => {
  it("while a pulse runs, no frame carries a step; the answers of the Worker carry nothing about the others", async () => {
    const { teamId, admin, roundId } = await withPulse();
    const member = await join(teamId);
    const replies: string[] = [];
    for (const level of ["good", "bad", "meh", "bad"]) {
      const { response } = await answerPulse(teamId, roundId, all(level));
      replies.push(await response.text());
    }
    await settle();
    await resync(member.socket);
    for (const socket of [admin.socket, member.socket]) {
      for (const frame of socket.raw) {
        expect(frame).not.toMatch(/"(good|meh|bad)"/);
        expect(frame).not.toContain("vals");
        expect(frame).not.toContain("voter");
      }
    }
    expect(new Set(replies)).toEqual(new Set([JSON.stringify({ ok: true })]));
    // the room only ever heard how many
    const progress = roundEvents(member.socket).filter((event) => event.type === "round.progress");
    expect(progress.map((event) => (event.type === "round.progress" ? event.answers : -1))).toEqual([1, 2, 3, 4]);
  });
});

describe("one alarm, two deadlines", () => {
  const alarmOf = (teamId: string) =>
    runInDurableObject(stubOf(teamId), async (_instance, state) => state.storage.getAlarm());
  const deadlines = (teamId: string) =>
    runInDurableObject(stubOf(teamId), (_instance, state) => ({
      deleteAt: Number(state.storage.sql.exec("SELECT value FROM meta WHERE key = 'deleteAt'").one().value),
      deadline: Number(state.storage.sql.exec("SELECT deadline FROM rounds WHERE state = 'open'").one().deadline),
    }));

  it("stands on the pulse's end while it is the earlier one, closes the pulse, then goes back to the deletion", async () => {
    const { teamId, admin, roundId } = await withPulse({ days: 1 });
    const { deadline, deleteAt } = await deadlines(teamId);
    expect(deadline).toBeLessThan(deleteAt);
    expect(await alarmOf(teamId)).toBe(deadline);
    for (let index = 0; index < MIN_ANSWERS; index += 1) await answerPulse(teamId, roundId, all("good"));
    // as if the day were over
    await runInDurableObject(stubOf(teamId), (_instance, state) => {
      state.storage.sql.exec("UPDATE rounds SET deadline = ? WHERE id = ?", Date.now() - 1000, roundId);
    });
    expect(await runDurableObjectAlarm(stubOf(teamId))).toBe(true);
    await admin.socket.waitFor((event) => event.type === "round.closed");
    expect(await alarmOf(teamId)).toBe(deleteAt);
  });

  it("stands on the deletion when that is the earlier one, and deletes the team then", async () => {
    const { teamId, admin } = await withPulse({ days: 7 });
    const { deadline } = await deadlines(teamId);
    const soon = Date.now() - 1000;
    await runInDurableObject(stubOf(teamId), (_instance, state) => {
      state.storage.sql.exec("UPDATE meta SET value = ? WHERE key = 'deleteAt'", String(soon));
    });
    // a change of the moderation arms the alarm again from what is stored
    expect(await ask(admin.socket, { type: "admin.team.update", update: { size: 8 } })).toBe("ack");
    expect(deadline).toBeGreaterThan(soon);
    expect(await runDurableObjectAlarm(stubOf(teamId))).toBe(true);
    await admin.socket.waitFor((event) => event.type === "team.deleted");
    const info = await stubOf(teamId).info();
    expect(info).toBeNull();
  });

  it("an answer after the deadline, before the alarm ran, closes the pulse and is not taken", async () => {
    const { teamId, admin, roundId } = await withPulse();
    await runInDurableObject(stubOf(teamId), (_instance, state) => {
      state.storage.sql.exec("UPDATE rounds SET deadline = ? WHERE id = ?", Date.now() - 1000, roundId);
    });
    expect((await answerPulse(teamId, roundId, all("good"))).response.status).toBe(409);
    await admin.socket.waitFor((event) => event.type === "round.discarded");
  });
});

describe("a team made before the pulse", () => {
  it("gets the pulse's tables when it is next opened", async () => {
    const { teamId, adminToken } = await createTeam();
    await runInDurableObject(stubOf(teamId), (_instance, state) => {
      for (const table of ["rounds", "pulse_votes", "results"]) state.storage.sql.exec(`DROP TABLE ${table}`);
      state.storage.sql.exec("UPDATE meta SET value = '1' WHERE key = 'schemaVersion'");
    });
    const admin = await join(teamId, { adminToken });
    expect((admin.sync as Sync).history).toEqual([]);
    expect(
      await ask(admin.socket, { type: "admin.pulse.start", roundId: generateHexId(), days: 1, cards: CARDS }),
    ).toBe("ack");
  });
});
