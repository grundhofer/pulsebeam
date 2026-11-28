// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

// What a team writes (PLAN.md 3.5): rows written are the free plan's limit that binds, shared with RetroBeam and
// IdeaBeam. Stage 1 writes the team once and then only what the moderation changes: coming in, a second tab, going
// and asking again are free. The counting wraps the object's SqlStorage, as IdeaBeam's and RetroBeam's cost tests do
// (docs/HERKUNFT.md).

import { runInDurableObject, SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { CATALOGUES } from "@pulsebeam/catalogs";
import { generateHexId, generateSessionKey } from "@pulsebeam/shared";
import { ask, createTeam, ipHeaders, join, resync, stubOf } from "./helpers.js";

type Holder = { sql: SqlStorage; written?: number };

/** Counts every row the object writes from now on, in `written` on the instance. */
function counted(instance: unknown): void {
  const holder = instance as Holder;
  if (holder.written !== undefined) return;
  holder.written = 0;
  const target = holder.sql;
  holder.sql = {
    exec: (query: string, ...bindings: unknown[]) => {
      const cursor = target.exec(query, ...bindings);
      const rows = cursor.toArray();
      holder.written = (holder.written ?? 0) + cursor.rowsWritten;
      return {
        toArray: () => rows,
        one: () => {
          if (rows.length !== 1) throw new Error(`one() of ${rows.length} rows`);
          return rows[0];
        },
        [Symbol.iterator]: () => rows[Symbol.iterator](),
      } as unknown as ReturnType<SqlStorage["exec"]>;
    },
  } as unknown as SqlStorage;
}

const writtenSoFar = (teamId: string) =>
  runInDurableObject(stubOf(teamId), (instance) => (instance as unknown as Holder).written ?? 0);

describe("what a team costs in rows", () => {
  it("coming in, a second tab, leaving and a resync write nothing once the team is made", async () => {
    const { teamId } = await createTeam();
    // a first visit moves nothing: the deadline was set a moment ago
    await runInDurableObject(stubOf(teamId), (instance) => counted(instance));
    const a = await join(teamId);
    await join(teamId, { sessionKey: a.sessionKey });
    const b = await join(teamId);
    await resync(a.socket);
    b.socket.ws.close();
    await resync(a.socket);
    expect(await writtenSoFar(teamId)).toBe(0);
  });

  it("a change of the moderation writes its fields and the number, no more", async () => {
    const { teamId, adminToken } = await createTeam();
    const admin = await join(teamId, { adminToken });
    await runInDurableObject(stubOf(teamId), (instance) => counted(instance));
    expect(await ask(admin.socket, { type: "admin.team.update", update: { size: 9 } })).toBe("ack");
    // size and seq
    expect(await writtenSoFar(teamId)).toBeLessThanOrEqual(2);
  });

  it("setting the rhythm of the pulse writes its row and the number; taking it away the same; reading costs nothing", async () => {
    const { teamId, adminToken } = await createTeam();
    const admin = await join(teamId, { adminToken });
    await runInDurableObject(stubOf(teamId), (instance) => counted(instance));
    const cadence = { start: "2026-11-30", every: 2, at: 600, zone: "Europe/Berlin" };
    expect(await ask(admin.socket, { type: "admin.team.update", update: { cadence } })).toBe("ack");
    expect(await writtenSoFar(teamId)).toBe(2);
    // the same again: nothing
    expect(await ask(admin.socket, { type: "admin.team.update", update: { cadence } })).toBe("ack");
    expect(await writtenSoFar(teamId)).toBe(2);
    // the history and the rhythm come with every sync: a browser coming in and asking again writes nothing
    const member = await join(teamId);
    await resync(member.socket);
    expect(await writtenSoFar(teamId)).toBe(2);
    expect(await ask(admin.socket, { type: "admin.team.update", update: { cadence: null } })).toBe("ack");
    expect(await writtenSoFar(teamId)).toBe(4);
  });

  it("making a team writes nine rows of meta", async () => {
    const { teamId } = await createTeam();
    const count = await runInDurableObject(stubOf(teamId), (_instance, state) =>
      Number(state.storage.sql.exec("SELECT COUNT(*) AS n FROM meta").one().n),
    );
    expect(count).toBe(9);
  });

  it("a pulse with seven answers, from its start to its sums, writes at most 25 rows (PLAN.md 3.5)", async () => {
    const { teamId, adminToken } = await createTeam();
    const admin = await join(teamId, { adminToken });
    await runInDurableObject(stubOf(teamId), (instance) => counted(instance));
    const roundId = generateHexId();
    const cards = ["purpose", "pace", "speak-up", "support", "workload"];
    expect(await ask(admin.socket, { type: "admin.pulse.start", roundId, days: 3, cards })).toBe("ack");
    const levels = ["good", "meh", "bad", "good", "good", "bad", "meh"];
    for (const level of levels) {
      const response = await SELF.fetch(`https://example.com/api/teams/${teamId}/pulse`, {
        method: "POST",
        headers: { "content-type": "application/json", ...ipHeaders() },
        body: JSON.stringify({
          sessionKey: generateSessionKey(),
          roundId,
          values: Object.fromEntries(cards.map((card) => [card, level])),
        }),
      });
      expect(response.status).toBe(200);
    }
    expect(await ask(admin.socket, { type: "admin.pulse.close", roundId })).toBe("ack");
    // start: the round and the number (2); seven answers (7); close: five sums, seven deletions, the round and the
    // number (14). Deleting counts as writing here, as the plan assumes (PLAN.md 8).
    const written = await writtenSoFar(teamId);
    expect(written).toBe(23);
    expect(written).toBeLessThanOrEqual(25);
  });

  it("a check of ten cards with eight people and three actions writes at most 50 rows, no vote among them (PLAN.md 3.5)", async () => {
    const { teamId, adminToken } = await createTeam();
    const admin = await join(teamId, { adminToken });
    const people = [];
    for (let index = 0; index < 7; index += 1) people.push(await join(teamId));
    await runInDurableObject(stubOf(teamId), (instance) => counted(instance));
    const roundId = generateHexId();
    const cards = CATALOGUES.team.cards.map((card) => card.id);
    expect(cards).toHaveLength(10);
    expect(await ask(admin.socket, { type: "admin.check.start", roundId })).toBe("ack");
    const levels = ["good", "meh", "bad"] as const;
    for (const [at, card] of cards.entries()) {
      if (at > 0) expect(await ask(admin.socket, { type: "admin.check.card", roundId, card })).toBe("ack");
      // eight votes, and two people change their mind
      for (const [index, person] of [admin, ...people].entries()) {
        expect(await ask(person.socket, { type: "check.vote", roundId, card, level: levels[(index + at) % 3] })).toBe(
          "ack",
        );
      }
      for (const person of people.slice(0, 2)) {
        expect(await ask(person.socket, { type: "check.vote", roundId, card, level: "bad" })).toBe("ack");
      }
      expect(await ask(admin.socket, { type: "admin.check.reveal", roundId, card })).toBe("ack");
      if (at < 3) {
        expect(await ask(admin.socket, { type: "admin.action.set", roundId, card, text: `Maßnahme ${at}` })).toBe(
          "ack",
        );
      }
    }
    expect(await ask(admin.socket, { type: "admin.check.end", roundId })).toBe("ack");
    // start 2 (the round, the check), per card the sums and the check (2) and per next card the check (1): 20 + 9;
    // three actions with their number (6); the end: the round, the check gone, the number (3). Votes: none.
    const written = await writtenSoFar(teamId);
    expect(written).toBe(40);
    expect(written).toBeLessThanOrEqual(50);
  });
});
