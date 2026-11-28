// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

// Stage 4 (PLAN.md 5): the history and the rhythm of the pulse. The history needs nothing new of the team: every
// `sync` carries the rounds that are over with their sums, and the app builds the history from them
// (packages/shared/src/domain/history.ts). The rhythm is one row of `meta`, set by the moderation and told to all.

import { runInDurableObject, SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { CATALOGUES } from "@pulsebeam/catalogs";
import { generateHexId, generateSessionKey, historyOf, MAX_ROUNDS, type Cadence } from "@pulsebeam/shared";
import { answer, ask, createTeam, ipHeaders, join, resync, settle, stubOf, type TestSocket } from "./helpers.js";

const PULSE = ["purpose", "pace", "speak-up", "support", "workload"];
const CATALOGUE = CATALOGUES.team.cards.map((card) => card.id);
const rhythm: Cadence = { start: "2026-11-30", every: 2, at: 600, zone: "Europe/Berlin" };

async function runPulse(admin: TestSocket, teamId: string, levels: string[]) {
  const roundId = generateHexId();
  expect(await ask(admin, { type: "admin.pulse.start", roundId, days: 3, cards: PULSE })).toBe("ack");
  for (const level of levels) {
    const response = await SELF.fetch(`https://example.com/api/teams/${teamId}/pulse`, {
      method: "POST",
      headers: { "content-type": "application/json", ...ipHeaders() },
      body: JSON.stringify({
        sessionKey: generateSessionKey(),
        roundId,
        values: Object.fromEntries(PULSE.map((card) => [card, level])),
      }),
    });
    expect(response.status).toBe(200);
  }
  expect(await ask(admin, { type: "admin.pulse.close", roundId })).toBe("ack");
}

describe("the history (stage 4)", () => {
  it("two pulses and a check reach a browser that comes in later, as sums, one row per question", async () => {
    const { teamId, adminToken } = await createTeam();
    const admin = await join(teamId, { adminToken });
    await runPulse(admin.socket, teamId, ["good", "good", "bad"]);
    await runPulse(admin.socket, teamId, ["meh", "meh", "bad", "good"]);

    // a check of two cards: „quality“ is no card of the pulse
    const people = [await join(teamId), await join(teamId), await join(teamId)];
    const checkId = generateHexId();
    expect(await ask(admin.socket, { type: "admin.check.start", roundId: checkId })).toBe("ack");
    for (const [index, person] of people.entries()) {
      const level = index === 0 ? "bad" : "good";
      expect(await ask(person.socket, { type: "check.vote", roundId: checkId, card: "purpose", level })).toBe("ack");
    }
    expect(await ask(admin.socket, { type: "admin.check.reveal", roundId: checkId, card: "purpose" })).toBe("ack");
    expect(await ask(admin.socket, { type: "admin.check.card", roundId: checkId, card: "pace" })).toBe("ack");
    expect(await ask(admin.socket, { type: "admin.check.card", roundId: checkId, card: "quality" })).toBe("ack");
    for (const person of people) {
      expect(await ask(person.socket, { type: "check.vote", roundId: checkId, card: "quality", level: "meh" })).toBe(
        "ack",
      );
    }
    expect(await ask(admin.socket, { type: "admin.check.reveal", roundId: checkId, card: "quality" })).toBe("ack");
    expect(await ask(admin.socket, { type: "admin.check.end", roundId: checkId })).toBe("ack");

    const later = await join(teamId);
    const history = historyOf(later.sync.history, CATALOGUE);
    expect(history.columns.map((column) => column.kind)).toEqual(["check", "pulse", "pulse"]);
    expect(history.rows.map((row) => row.card)).toEqual([
      "purpose",
      "pace",
      "quality",
      "speak-up",
      "support",
      "workload",
    ]);
    const quality = history.rows.find((row) => row.card === "quality");
    expect(quality?.cells.map((cell) => cell.kind)).toEqual(["sums", "none", "none"]);
    const purpose = history.rows.find((row) => row.card === "purpose");
    expect(purpose?.cells).toEqual([
      { kind: "sums", result: { card: "purpose", good: 2, meh: 0, bad: 1, spread: "split" } },
      { kind: "sums", result: { card: "purpose", good: 1, meh: 2, bad: 1, spread: "split" } },
      { kind: "sums", result: { card: "purpose", good: 2, meh: 0, bad: 1, spread: "split" } },
    ]);
    // „pace“ was skipped in the check, without being revealed: the check did not ask it
    const pace = history.rows.find((row) => row.card === "pace");
    expect(pace?.cells[0]?.kind).toBe("none");
    // the pulse's votes are gone, nothing but sums is kept
    const votes = await runInDurableObject(stubOf(teamId), (_instance, state) =>
      Number(state.storage.sql.exec("SELECT COUNT(*) AS n FROM pulse_votes").one().n),
    );
    expect(votes).toBe(0);
  });
});

describe("the rhythm of the pulse (stage 4)", () => {
  it("the moderation sets it, everybody hears it, and a browser that comes in gets it", async () => {
    const { teamId, adminToken } = await createTeam();
    const admin = await join(teamId, { adminToken });
    const member = await join(teamId);
    expect(member.sync.team.cadence).toBeUndefined();
    expect(await ask(admin.socket, { type: "admin.team.update", update: { cadence: rhythm } })).toBe("ack");
    const heard = await member.socket.waitFor((event) => event.type === "team.updated");
    expect(heard).toMatchObject({ type: "team.updated", seq: 1, team: { cadence: rhythm } });
    const later = await join(teamId);
    expect(later.sync.team.cadence).toMatchObject(rhythm);
    expect(later.sync.team.cadence?.setAt).toBeGreaterThan(0);
    // the page's request for the team carries it too: the same capability, the team's link
    const response = await SELF.fetch(`https://example.com/api/teams/${teamId}`, { headers: ipHeaders() });
    expect(((await response.json()) as { team: { cadence?: unknown } }).team.cadence).toMatchObject(rhythm);
  });

  it("set again as it is, nothing is written or told; null takes it away", async () => {
    const { teamId, adminToken } = await createTeam();
    const admin = await join(teamId, { adminToken });
    const member = await join(teamId);
    expect(await ask(admin.socket, { type: "admin.team.update", update: { cadence: rhythm } })).toBe("ack");
    await member.socket.waitFor((event) => event.type === "team.updated");
    const again = await answer(admin.socket, { type: "admin.team.update", update: { cadence: rhythm } });
    expect(again).toMatchObject({ type: "ack", seq: 1 });
    expect(await ask(admin.socket, { type: "admin.team.update", update: { cadence: null } })).toBe("ack");
    expect((await resync(member.socket)).team.cadence).toBeUndefined();
    const row = await runInDurableObject(stubOf(teamId), (_instance, state) =>
      state.storage.sql.exec("SELECT COUNT(*) AS n FROM meta WHERE key = 'cadence'").one(),
    );
    expect(Number(row.n)).toBe(0);
  });

  it("a member may not set it; a zone nobody knows and a day that does not exist are refused", async () => {
    const { teamId, adminToken } = await createTeam();
    const admin = await join(teamId, { adminToken });
    const member = await join(teamId);
    expect(await ask(member.socket, { type: "admin.team.update", update: { cadence: rhythm } })).toBe("NOT_ADMIN");
    const odd = [
      { ...rhythm, zone: "Mars/Olympus_Mons" },
      { ...rhythm, start: "2026-02-30" },
    ];
    for (const cadence of odd) {
      expect(await ask(admin.socket, { type: "admin.team.update", update: { cadence } })).toBe("INVALID");
    }
    // the schema refuses the rest before the rules see it: no line breaks into the calendar file
    expect(
      await ask(admin.socket, { type: "admin.team.update", update: { cadence: { ...rhythm, zone: "UTC\r\nX:1" } } }),
    ).toBe("INVALID");
    await settle();
    expect((await resync(member.socket)).team.cadence).toBeUndefined();
  });
});

describe("the size of the history", () => {
  it("a team with as many rounds as it keeps, ten cards each, still comes in one sync well under a megabyte", async () => {
    const { teamId } = await createTeam();
    await runInDurableObject(stubOf(teamId), (_instance, state) => {
      const sql = state.storage.sql;
      for (let index = 0; index < MAX_ROUNDS; index += 1) {
        const id = index.toString(16).padStart(32, "0");
        const at = Date.UTC(2026, 0, 1) + index * 86_400_000;
        sql.exec(
          "INSERT INTO rounds (id, kind, cards, opened_at, deadline, closed_at, answers, state) VALUES (?, 'check', ?, ?, ?, ?, 30, 'closed')",
          id,
          JSON.stringify(CATALOGUE),
          at,
          at,
          at + 3600_000,
        );
        for (const card of CATALOGUE) {
          sql.exec("INSERT INTO results VALUES (?, ?, 10, 10, 10, 'split')", id, card);
        }
      }
    });
    const member = await join(teamId);
    expect(member.sync.history).toHaveLength(MAX_ROUNDS);
    const bytes = new TextEncoder().encode(JSON.stringify(member.sync)).byteLength;
    // a WebSocket message of Cloudflare may have 1 MiB
    expect(bytes).toBeLessThan(400 * 1024);
  });
});
