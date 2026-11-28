// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from "vitest";
import {
  createTeamRequestSchema,
  parseServerEvent,
  readClientFrame,
  TEAM_NAME_MAX,
  TEAM_SIZE_MAX,
  TEAM_SIZE_MIN,
} from "../src/index.js";

const key = "1".repeat(32);
const op = "2".repeat(32);

describe("making a team", () => {
  it("takes a name, a catalogue and a size", () => {
    const parsed = createTeamRequestSchema.safeParse({ name: "  Team Nord ", catalogue: "devex", size: 6 });
    expect(parsed.success && parsed.data).toEqual({ name: "Team Nord", catalogue: "devex", size: 6 });
  });

  it("refuses what is out of bounds", () => {
    const good = { name: "Team", catalogue: "team", size: 6 };
    for (const wrong of [
      { ...good, name: "" },
      { ...good, name: "   " },
      { ...good, name: "x".repeat(TEAM_NAME_MAX + 1) },
      { ...good, catalogue: "spotify" },
      { ...good, size: TEAM_SIZE_MIN - 1 },
      { ...good, size: TEAM_SIZE_MAX + 1 },
      { ...good, size: 6.5 },
    ]) {
      expect(createTeamRequestSchema.safeParse(wrong).success, JSON.stringify(wrong)).toBe(false);
    }
  });
});

describe("frames from a browser", () => {
  it("a join needs only the session key; name and token are optional", () => {
    expect(readClientFrame(JSON.stringify({ type: "join", sessionKey: key }))).toEqual({
      kind: "command",
      command: { type: "join", sessionKey: key },
    });
    expect(readClientFrame(JSON.stringify({ type: "join", sessionKey: key, name: " Anna ", adminToken: key }))).toEqual(
      { kind: "command", command: { type: "join", sessionKey: key, name: "Anna", adminToken: key } },
    );
  });

  it("an update must change something", () => {
    expect(readClientFrame(JSON.stringify({ type: "admin.team.update", opId: op, update: {} }))).toEqual({
      kind: "invalid",
      opId: op,
    });
    expect(readClientFrame(JSON.stringify({ type: "admin.team.update", opId: op, update: { size: 4 } })).kind).toBe(
      "command",
    );
  });

  it("an operation that is no command is answered under its id; anything else is unreadable", () => {
    expect(readClientFrame(JSON.stringify({ type: "note.create", opId: op }))).toEqual({ kind: "invalid", opId: op });
    for (const raw of ["", "{", "null", JSON.stringify({ type: "join" }), 42]) {
      expect(readClientFrame(raw).kind).toBe("unreadable");
    }
  });
});

describe("frames from the worker", () => {
  it("reads a sync and refuses a sync without the team", () => {
    const team = { id: "a".repeat(64), name: "T", catalogue: "team", size: 3, createdAt: 1, deleteAt: 2 };
    const sync = {
      type: "sync",
      protocolVersion: 2,
      serverNow: 5,
      team,
      here: 1,
      names: ["Anna"],
      you: { role: "member" },
      round: null,
      history: [],
      actions: [],
      seq: 0,
    };
    expect(parseServerEvent(JSON.stringify(sync))).toEqual(sync);
    expect(parseServerEvent(JSON.stringify({ ...sync, team: undefined }))).toBeNull();
    expect(parseServerEvent("not json")).toBeNull();
  });

  it("the frames about who is here carry a number and the names given, nothing else", () => {
    expect(parseServerEvent(JSON.stringify({ type: "room.occupancy", here: 3, names: ["Ben"] }))).toEqual({
      type: "room.occupancy",
      here: 3,
      names: ["Ben"],
    });
    expect(parseServerEvent(JSON.stringify({ type: "room.occupancy", here: -1, names: [] }))).toBeNull();
    expect(parseServerEvent(JSON.stringify({ type: "room.occupancy", here: 3 }))).toBeNull();
  });
});
