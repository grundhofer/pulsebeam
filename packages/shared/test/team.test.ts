// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from "vitest";
import {
  applyServerEvent,
  applyUpdate,
  countHere,
  decideAdmin,
  initialTeamState,
  nextDeleteAt,
  RETENTION_MS,
  RETENTION_STEP_MS,
  type Sync,
  type TeamInfo,
} from "../src/index.js";

const NOW = Date.UTC(2026, 10, 27, 12);
const team: TeamInfo = {
  id: "a".repeat(64),
  name: "Team Nord",
  catalogue: "team",
  size: 7,
  createdAt: NOW - 1000,
  deleteAt: NOW + RETENTION_MS,
};
const op = "0".repeat(32);

describe("when a team deletes itself", () => {
  it("is 180 days after the last activity", () => {
    expect(RETENTION_MS).toBe(180 * 24 * 60 * 60 * 1000);
  });

  it("a visit moves the deadline only once it is more than a day old", () => {
    expect(nextDeleteAt(NOW + RETENTION_MS, NOW)).toBeNull();
    expect(nextDeleteAt(NOW + RETENTION_MS - RETENTION_STEP_MS + 1, NOW)).toBeNull();
    expect(nextDeleteAt(NOW + RETENTION_MS - RETENTION_STEP_MS - 1, NOW)).toBe(NOW + RETENTION_MS);
  });

  it("„Behalten“ moves it always", () => {
    expect(nextDeleteAt(NOW + RETENTION_MS, NOW + 5, true)).toBe(NOW + 5 + RETENTION_MS);
  });
});

describe("what the moderation may change", () => {
  it("a member is refused every command of the moderation", () => {
    for (const command of [
      { type: "admin.team.update", opId: op, update: { name: "X" } },
      { type: "admin.team.keep", opId: op },
      { type: "admin.team.delete", opId: op },
    ] as const) {
      expect(decideAdmin("member", command, team, NOW)).toEqual({ kind: "refused", code: "NOT_ADMIN" });
    }
  });

  it("an update changes what it names and leaves the rest", () => {
    const decision = decideAdmin("admin", { type: "admin.team.update", opId: op, update: { size: 9 } }, team, NOW);
    expect(decision).toEqual({ kind: "update", team: { ...team, size: 9 } });
  });

  it("an update that changes nothing writes nothing", () => {
    const update = { type: "admin.team.update", opId: op, update: { name: team.name, size: team.size } } as const;
    expect(decideAdmin("admin", update, team, NOW)).toEqual({ kind: "unchanged" });
    expect(applyUpdate(team, { name: "Team Süd" }, NOW)).toEqual({
      team: { ...team, name: "Team Süd" },
      changed: true,
    });
  });

  describe("the rhythm of the pulse (stage 4)", () => {
    const rhythm = { start: "2026-11-30", every: 2, at: 600, zone: "Europe/Berlin" };
    const update = (cadence: typeof rhythm | null) =>
      ({ type: "admin.team.update", opId: op, update: { cadence } }) as const;

    it("is kept with the moment it was set", () => {
      expect(decideAdmin("admin", update(rhythm), team, NOW + 5)).toEqual({
        kind: "update",
        team: { ...team, cadence: { ...rhythm, setAt: NOW + 5 } },
      });
    });

    it("set again as it is, it changes nothing and keeps its moment", () => {
      const set = { ...team, cadence: { ...rhythm, setAt: NOW } };
      expect(decideAdmin("admin", update(rhythm), set, NOW + 5)).toEqual({ kind: "unchanged" });
      expect(decideAdmin("admin", update({ ...rhythm, every: 1 }), set, NOW + 5)).toEqual({
        kind: "update",
        team: { ...team, cadence: { ...rhythm, every: 1, setAt: NOW + 5 } },
      });
    });

    it("null takes it away; without one, null changes nothing", () => {
      const set = { ...team, cadence: { ...rhythm, setAt: NOW } };
      expect(decideAdmin("admin", update(null), set, NOW)).toEqual({ kind: "update", team });
      expect(decideAdmin("admin", update(null), team, NOW)).toEqual({ kind: "unchanged" });
    });

    it("a day that does not exist or a zone nobody knows is refused; a member is refused anyway", () => {
      expect(decideAdmin("admin", update({ ...rhythm, start: "2026-02-30" }), team, NOW)).toEqual({
        kind: "refused",
        code: "INVALID",
      });
      expect(decideAdmin("admin", update({ ...rhythm, zone: "Mars/Olympus_Mons" }), team, NOW)).toEqual({
        kind: "refused",
        code: "INVALID",
      });
      expect(decideAdmin("member", update(rhythm), team, NOW)).toEqual({ kind: "refused", code: "NOT_ADMIN" });
    });
  });

  it("keeping moves the deadline to 180 days from now, deleting deletes", () => {
    expect(decideAdmin("admin", { type: "admin.team.keep", opId: op }, team, NOW + 10)).toEqual({
      kind: "keep",
      deleteAt: NOW + 10 + RETENTION_MS,
    });
    expect(decideAdmin("admin", { type: "admin.team.delete", opId: op }, team, NOW)).toEqual({ kind: "delete" });
  });
});

describe("who is here", () => {
  it("counts persons, not sockets, and nobody who has not joined", () => {
    expect(countHere([])).toBe(0);
    expect(countHere(["a", "a", "b", null, null])).toBe(2);
  });
});

describe("a browser's picture of the team", () => {
  const sync: Sync = {
    type: "sync",
    protocolVersion: 2,
    serverNow: NOW,
    team,
    here: 2,
    names: [],
    you: { role: "admin" },
    round: null,
    history: [],
    actions: [],
    seq: 3,
  };

  it("a sync sets everything", () => {
    expect(applyServerEvent(initialTeamState, sync)).toEqual({
      team,
      here: 2,
      role: "admin",
      seq: 3,
      gap: false,
      deleted: false,
      round: null,
      history: [],
      names: [],
      vote: null,
      actions: [],
    });
  });

  it("an update with the next number is taken, another number is a gap", () => {
    const on = applyServerEvent(initialTeamState, sync);
    const next = applyServerEvent(on, { type: "team.updated", seq: 4, team: { ...team, size: 8 } });
    expect(next.team?.size).toBe(8);
    expect(next.seq).toBe(4);
    const skipped = applyServerEvent(on, { type: "team.updated", seq: 6, team: { ...team, size: 8 } });
    expect(skipped.gap).toBe(true);
    expect(skipped.team?.size).toBe(7);
  });

  it("occupancy and deletion", () => {
    const on = applyServerEvent(initialTeamState, sync);
    expect(applyServerEvent(on, { type: "room.occupancy", here: 5, names: ["Ben"] }).names).toEqual(["Ben"]);
    expect(applyServerEvent(on, { type: "room.occupancy", here: 5, names: [] }).here).toBe(5);
    expect(applyServerEvent(on, { type: "team.deleted" }).deleted).toBe(true);
    expect(applyServerEvent(on, { type: "ack", opId: op, seq: 3 })).toBe(on);
  });

  it("action.updated keeps the order of existing actions when updated, appends new ones and removes null", () => {
    const round = "1".repeat(32);
    const first = { round, card: "purpose", text: "Erste", done: false, createdAt: 1 };
    const second = { round, card: "pace", text: "Zweite", done: false, createdAt: 2 };
    const third = { round, card: "quality", text: "Dritte", done: false, createdAt: 3 };
    const on = applyServerEvent(initialTeamState, { ...sync, actions: [first, second] });
    const ticked = applyServerEvent(on, {
      type: "action.updated",
      seq: 4,
      round,
      card: "purpose",
      action: { ...first, done: true },
    });
    expect(ticked.actions).toEqual([{ ...first, done: true }, second]);
    const added = applyServerEvent(ticked, {
      type: "action.updated",
      seq: 5,
      round,
      card: "quality",
      action: third,
    });
    expect(added.actions).toEqual([{ ...first, done: true }, second, third]);
    const removed = applyServerEvent(added, {
      type: "action.updated",
      seq: 6,
      round,
      card: "pace",
      action: null,
    });
    expect(removed.actions).toEqual([{ ...first, done: true }, third]);
  });
});
