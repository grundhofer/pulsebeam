// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

// The live check (PLAN.md 2.4, 3.2 to 3.4, stage 3): votes live in the voters' socket attachments and never in the
// storage; the others hear how many have chosen; a card's sums come with „Aufdecken“, and nothing below three votes.

import { evictAllDurableObjects, runInDurableObject } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { CATALOGUES } from "@pulsebeam/catalogs";
import { generateHexId, MAX_ACTIONS, type Level, type ServerEvent, type Sync } from "@pulsebeam/shared";
import { ask, createTeam, join, resync, settle, stubOf, type TestSocket } from "./helpers.js";

const CARDS = CATALOGUES.team.cards.map((card) => card.id);

/** Every row the team's storage holds, as text. */
function storage(teamId: string): Promise<string> {
  return runInDurableObject(stubOf(teamId), (_instance, state) => {
    const tables = state.storage.sql
      .exec("SELECT name FROM sqlite_master WHERE type = 'table'")
      .toArray()
      .map((row) => String(row.name))
      .filter((name) => !name.startsWith("_cf") && !name.startsWith("sqlite"));
    return JSON.stringify(tables.map((name) => [name, state.storage.sql.exec(`SELECT * FROM ${name}`).toArray()]));
  });
}

async function startCheck(count = 0) {
  const { teamId, adminToken } = await createTeam();
  const admin = await join(teamId, { adminToken });
  const people = [];
  for (let index = 0; index < count; index += 1) people.push(await join(teamId));
  const roundId = generateHexId();
  expect(await ask(admin.socket, { type: "admin.check.start", roundId })).toBe("ack");
  return { teamId, adminToken, admin, people, roundId };
}

const vote = (socket: TestSocket, roundId: string, card: string, level: Level) =>
  ask(socket, { type: "check.vote", roundId, card, level });

const levelsIn = (frames: string[]) => frames.filter((frame) => /"level"|"good"|"meh"|"bad"/.test(frame));

describe("R6: a vote in the socket's attachment", () => {
  it("survives the object being evicted and counts at the reveal", async () => {
    const { teamId, admin, people, roundId } = await startCheck(3);
    const card = CARDS[0]!;
    for (const [index, person] of people.entries()) {
      expect(await vote(person.socket, roundId, card, (["good", "bad", "bad"] as const)[index]!)).toBe("ack");
    }
    // the instance goes; storage and the hibernated sockets stay
    await evictAllDurableObjects();
    const after = await resync(people[0]!.socket);
    expect(after.round?.answers).toBe(3);
    expect(after.you.vote).toBe("good");
    expect(await ask(admin.socket, { type: "admin.check.reveal", roundId, card })).toBe("ack");
    const revealed = (await admin.socket.waitFor((event) => event.type === "card.revealed")) as Extract<
      ServerEvent,
      { type: "card.revealed" }
    >;
    expect(revealed.card).toEqual({ card, result: { card, good: 1, meh: 0, bad: 2, spread: "split" } });
    expect(await storage(teamId)).toContain('"good":1');
  });

  it("goes with a socket that closes: the count goes down, and back in the person chooses again", async () => {
    const { teamId, admin, people, roundId } = await startCheck(2);
    const card = CARDS[0]!;
    await vote(people[0]!.socket, roundId, card, "good");
    await vote(people[1]!.socket, roundId, card, "meh");
    await admin.socket.waitFor((event) => event.type === "round.progress" && event.answers === 2);
    const key = people[0]!.sessionKey;
    people[0]!.socket.ws.close();
    await admin.socket.waitFor((event) => event.type === "round.progress" && event.answers === 1);
    const back = await join(teamId, { sessionKey: key });
    expect(back.sync.round?.answers).toBe(1);
    expect(back.sync.you.vote).toBeUndefined();
    expect(await vote(back.socket, roundId, card, "bad")).toBe("ack");
    await admin.socket.waitFor((event) => event.type === "round.progress" && event.answers === 2);
  });

  it("is one per person: a second tab knows it, and a vote in either tab replaces it", async () => {
    const { teamId, admin, people, roundId } = await startCheck(1);
    const card = CARDS[0]!;
    const second = await join(teamId, { sessionKey: people[0]!.sessionKey });
    await vote(people[0]!.socket, roundId, card, "good");
    await second.socket.waitFor((event) => event.type === "check.voted" && event.level === "good");
    await vote(second.socket, roundId, card, "bad");
    expect((await resync(admin.socket)).round?.answers).toBe(1);
    // closing one tab keeps the vote: the other one holds it
    second.socket.ws.close();
    await settle();
    expect((await resync(admin.socket)).round?.answers).toBe(1);
  });
});

describe("the check's way through the cards", () => {
  it("starts with the first card of the catalogue, tells everyone, and refuses a pulse meanwhile", async () => {
    const { admin, people, roundId } = await startCheck(1);
    const started = await people[0]!.socket.waitFor((event) => event.type === "round.started");
    expect(started).toMatchObject({ round: { id: roundId, kind: "check", cards: CARDS, check: { card: CARDS[0]! } } });
    expect(
      await ask(admin.socket, { type: "admin.pulse.start", roundId: generateHexId(), days: 1, cards: [CARDS[0]!] }),
    ).toBe("ROUND_OPEN");
    expect(await ask(people[0]!.socket, { type: "admin.check.reveal", roundId, card: CARDS[0]! })).toBe("NOT_ADMIN");
  });

  it("below three votes the card shows nothing and stores nothing", async () => {
    const { teamId, admin, people, roundId } = await startCheck(2);
    const card = CARDS[0]!;
    await vote(people[0]!.socket, roundId, card, "good");
    await vote(people[1]!.socket, roundId, card, "bad");
    expect(await ask(admin.socket, { type: "admin.check.reveal", roundId, card })).toBe("ack");
    const revealed = await people[0]!.socket.waitFor((event) => event.type === "card.revealed");
    expect(revealed).toMatchObject({ card: { card, result: null } });
    const stored = await storage(teamId);
    expect(stored).toContain('["results",[]]');
  });

  it("votes are taken only on the card shown while it is chosen on", async () => {
    const { admin, people, roundId } = await startCheck(1);
    expect(await vote(people[0]!.socket, roundId, CARDS[1]!, "good")).toBe("NOT_NOW");
    expect(await ask(admin.socket, { type: "admin.check.reveal", roundId, card: CARDS[0]! })).toBe("ack");
    expect(await vote(people[0]!.socket, roundId, CARDS[0]!, "good")).toBe("NOT_NOW");
    expect(await vote(people[0]!.socket, generateHexId(), CARDS[0]!, "good")).toBe("NO_ROUND");
  });

  it("goes forward card by card, skips a card, and ends with the sums of the cards that had enough votes", async () => {
    const { teamId, admin, people, roundId } = await startCheck(3);
    const watcher = people[0]!.socket;
    // card 1: three votes, revealed
    for (const person of people) await vote(person.socket, roundId, CARDS[0]!, "meh");
    expect(await ask(admin.socket, { type: "admin.check.reveal", roundId, card: CARDS[0]! })).toBe("ack");
    // card 2 shown, then skipped for card 3
    expect(await ask(admin.socket, { type: "admin.check.card", roundId, card: CARDS[1]! })).toBe("ack");
    await watcher.waitFor((event) => event.type === "card.shown" && event.card === CARDS[1]!);
    await vote(people[1]!.socket, roundId, CARDS[1]!, "bad");
    expect(await ask(admin.socket, { type: "admin.check.card", roundId, card: CARDS[2]! })).toBe("ack");
    // backwards is refused
    expect(await ask(admin.socket, { type: "admin.check.card", roundId, card: CARDS[1]! })).toBe("NOT_NOW");
    // card 3: one vote, revealed: too few
    await vote(people[2]!.socket, roundId, CARDS[2]!, "good");
    expect(await ask(admin.socket, { type: "admin.check.reveal", roundId, card: CARDS[2]! })).toBe("ack");
    expect(await ask(admin.socket, { type: "admin.check.end", roundId })).toBe("ack");
    const closed = await watcher.waitFor((event) => event.type === "round.closed");
    expect(closed).toMatchObject({
      round: {
        id: roundId,
        kind: "check",
        state: "closed",
        cards: [CARDS[0]!, CARDS[2]!],
        answers: 3,
        results: [{ card: CARDS[0]!, good: 0, meh: 3, bad: 0, spread: "agreed" }],
      },
    });
    const sync = await resync(watcher);
    expect(sync.round).toBeNull();
    expect(sync.history.at(-1)).toMatchObject({ id: roundId, kind: "check" });
    // the next round may start now
    expect(
      await ask(admin.socket, { type: "admin.pulse.start", roundId: generateHexId(), days: 1, cards: [CARDS[0]!] }),
    ).toBe("ack");
    expect(await storage(teamId)).not.toContain('"key":"check"');
  });

  it("a check without a single card with enough votes is discarded", async () => {
    const { admin, people, roundId } = await startCheck(1);
    expect(await ask(admin.socket, { type: "admin.check.reveal", roundId, card: CARDS[0]! })).toBe("ack");
    expect(await ask(admin.socket, { type: "admin.check.end", roundId })).toBe("ack");
    await people[0]!.socket.waitFor((event) => event.type === "round.discarded" && event.round.kind === "check");
  });

  it("ends by itself when its time is up", async () => {
    const { teamId, people, roundId } = await startCheck(1);
    await runInDurableObject(stubOf(teamId), async (instance, state) => {
      state.storage.sql.exec("UPDATE rounds SET deadline = ? WHERE id = ?", Date.now() - 1000, roundId);
      await (instance as unknown as { alarm(): Promise<void> }).alarm();
    });
    await people[0]!.socket.waitFor((event) => event.type === "round.discarded" && event.round.id === roundId);
  });

  it("a round that is a check takes no pulse answer", async () => {
    const { teamId, roundId } = await startCheck(0);
    const outcome = await runInDurableObject(stubOf(teamId), (instance) =>
      (instance as unknown as { answerPulse(request: unknown): Promise<unknown> }).answerPulse({
        sessionKey: generateHexId(),
        roundId,
        values: { [CARDS[0]!]: "good" },
      }),
    );
    expect(outcome).toEqual({ ok: false, error: "ROUND_NOT_OPEN" });
  });
});

describe("anonymity in the check (PLAN.md 3.4)", () => {
  it("before the reveal no frame carries a step but to its own voter; after it only sums", async () => {
    const { admin, people, roundId } = await startCheck(4);
    const card = CARDS[0]!;
    const levels: Level[] = ["good", "meh", "bad", "bad"];
    for (const [index, person] of people.entries()) await vote(person.socket, roundId, card, levels[index]!);
    await settle();
    // the moderation, which did not vote, heard numbers only
    expect(levelsIn(admin.socket.raw)).toEqual([]);
    // each voter heard no step but its own: the acks carry none, and no check.voted came from somebody else
    for (const person of people) {
      expect(person.socket.events.filter((event) => event.type === "check.voted")).toEqual([]);
      expect(levelsIn(person.socket.raw)).toEqual([]);
    }
    // a fresh sync carries the own vote and nothing else
    const sync = (await resync(people[2]!.socket)) as Sync;
    expect(sync.you.vote).toBe("bad");
    expect(JSON.stringify(sync.round)).not.toMatch(/"good"|"meh"|"bad"|"level"/);
    expect(await ask(admin.socket, { type: "admin.check.reveal", roundId, card })).toBe("ack");
    const revealed = await people[0]!.socket.waitFor((event) => event.type === "card.revealed");
    expect(revealed).toEqual({
      type: "card.revealed",
      seq: expect.any(Number),
      roundId,
      card: { card, result: { card, good: 1, meh: 1, bad: 2, spread: "split" } },
    });
  });

  it("the storage never holds a single vote, not while the people choose and not after", async () => {
    const { teamId, admin, people, roundId } = await startCheck(3);
    const card = CARDS[0]!;
    for (const person of people) await vote(person.socket, roundId, card, "bad");
    const during = await storage(teamId);
    expect(during).not.toContain('"bad"');
    expect(during).not.toContain('"level"');
    for (const person of people) expect(during).not.toContain(person.sessionKey);
    expect(await ask(admin.socket, { type: "admin.check.reveal", roundId, card })).toBe("ack");
    // the votes left the attachments with the reveal
    const attached = await runInDurableObject(stubOf(teamId), (_instance, state) =>
      state.getWebSockets().map((ws) => JSON.stringify(ws.deserializeAttachment())),
    );
    expect(attached.join("")).not.toContain('"vote"');
  });

  it("names say who is here, never beside a vote", async () => {
    const { teamId, adminToken } = await createTeam();
    const admin = await join(teamId, { adminToken });
    const anna = await join(teamId, { name: "Anna" });
    await admin.socket.waitFor((event) => event.type === "room.occupancy" && event.names.includes("Anna"));
    const roundId = generateHexId();
    expect(await ask(admin.socket, { type: "admin.check.start", roundId })).toBe("ack");
    await vote(anna.socket, roundId, CARDS[0]!, "bad");
    await settle();
    const frames = admin.socket.raw.filter((frame) => frame.includes("Anna"));
    for (const frame of frames) expect(frame).not.toMatch(/"bad"|"vote"|"level"/);
    expect(await storage(teamId)).not.toContain("Anna");
  });
});

describe("actions", () => {
  it("the moderation notes one per revealed card, at most three; anyone ticks one off", async () => {
    const { teamId, admin, people, roundId } = await startCheck(1);
    const member = people[0]!.socket;
    expect(await ask(admin.socket, { type: "admin.action.set", roundId, card: CARDS[0]!, text: "Früh" })).toBe(
      "NOT_NOW",
    );
    for (const [index, card] of CARDS.slice(0, MAX_ACTIONS + 1).entries()) {
      if (index > 0) expect(await ask(admin.socket, { type: "admin.check.card", roundId, card })).toBe("ack");
      expect(await ask(admin.socket, { type: "admin.check.reveal", roundId, card })).toBe("ack");
      const said = await ask(admin.socket, { type: "admin.action.set", roundId, card, text: `Maßnahme ${index}` });
      expect(said).toBe(index < MAX_ACTIONS ? "ack" : "ACTION_LIMIT");
    }
    expect(await ask(member, { type: "admin.action.set", roundId, card: CARDS[0]!, text: "x" })).toBe("NOT_ADMIN");
    expect(await ask(member, { type: "action.done", roundId, card: CARDS[0]!, done: true })).toBe("ack");
    await member.waitFor((event) => event.type === "action.updated" && event.action?.done === true);
    // an empty text takes it away
    expect(await ask(admin.socket, { type: "admin.action.set", roundId, card: CARDS[1]!, text: " " })).toBe("ack");
    await member.waitFor((event) => event.type === "action.updated" && event.action === null);
    expect(await ask(admin.socket, { type: "admin.check.end", roundId })).toBe("ack");
    const sync = await resync(member);
    expect(sync.actions.map((action) => [action.card, action.done])).toEqual([
      [CARDS[0]!, true],
      [CARDS[2]!, false],
    ]);
    // ticking off goes on after the check
    expect(await ask(member, { type: "action.done", roundId, card: CARDS[2]!, done: true })).toBe("ack");
    expect(await storage(teamId)).toContain("Maßnahme 2");
  });
});
