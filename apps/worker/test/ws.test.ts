// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

import { evictAllDurableObjects, runInDurableObject } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { generateSessionKey, MAX_FRAME_BYTES, MAX_ONLINE, PROTOCOL_VERSION, type ServerEvent } from "@pulsebeam/shared";
import { answer, ask, connect, createTeam, join, resync, settle, stubOf } from "./helpers.js";

const ofType = (events: ServerEvent[], type: ServerEvent["type"]) => events.filter((event) => event.type === type);

/** Every row the team's storage holds, as text: to see what is and what is not stored. */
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

describe("coming in", () => {
  it("answers with the whole team and the role", async () => {
    const { teamId } = await createTeam();
    const { sync } = await join(teamId);
    expect(sync).toMatchObject({
      type: "sync",
      protocolVersion: PROTOCOL_VERSION,
      team: { id: teamId, name: "Team Nord", catalogue: "team", size: 7 },
      here: 1,
      you: { role: "member" },
      seq: 0,
    });
  });

  it("needs no name, and stores nothing about the person, a given name neither", async () => {
    const { teamId } = await createTeam();
    const { sessionKey } = await join(teamId, { name: "Anna Unverwechselbar" });
    const stored = await storage(teamId);
    expect(stored).not.toContain("Anna Unverwechselbar");
    expect(stored).not.toContain(sessionKey);
  });

  it("makes whoever holds the admin token the moderation, and nobody else", async () => {
    const { teamId, adminToken } = await createTeam();
    expect((await join(teamId, { adminToken })).sync.you.role).toBe("admin");
    expect((await join(teamId)).sync.you.role).toBe("member");
    expect((await join(teamId, { adminToken: "0".repeat(32) })).sync.you.role).toBe("member");
  });

  it("tells the others how many are here and the names given, nothing else", async () => {
    const { teamId } = await createTeam();
    const first = await join(teamId);
    const ben = await join(teamId, { name: "Ben" });
    const told = await first.socket.waitFor((event) => event.type === "room.occupancy");
    // a name is given to say who is here in a live check (PLAN.md 3.2): it is told, with no key beside it
    expect(told).toEqual({ type: "room.occupancy", here: 2, names: ["Ben"] });
    expect(first.socket.raw.join("")).not.toContain(ben.sessionKey);
  });

  it("counts a browser once, however many tabs it has open, and tells of leaving when its last tab closes", async () => {
    const { teamId } = await createTeam();
    const watcher = await join(teamId);
    const sessionKey = generateSessionKey();
    const tab1 = await join(teamId, { sessionKey });
    await watcher.socket.waitFor((event) => event.type === "room.occupancy" && event.here === 2);
    const tab2 = await join(teamId, { sessionKey });
    expect(tab2.sync.here).toBe(2);
    await settle();
    expect(ofType(watcher.socket.events, "room.occupancy")).toHaveLength(1);
    tab1.socket.ws.close();
    await settle();
    expect(ofType(watcher.socket.events, "room.occupancy")).toHaveLength(1);
    tab2.socket.ws.close();
    await watcher.socket.waitFor((event) => event.type === "room.occupancy" && event.here === 1);
  });

  it("updates names when a named tab closes while another unnamed tab of the same browser stays open", async () => {
    const { teamId } = await createTeam();
    const watcher = await join(teamId);
    const sessionKey = generateSessionKey();
    const named = await join(teamId, { sessionKey, name: "Anna" });
    await watcher.socket.waitFor(
      (event) => event.type === "room.occupancy" && event.here === 2 && event.names.includes("Anna"),
    );
    const unnamed = await join(teamId, { sessionKey });
    expect(unnamed.sync.names).toEqual(["Anna"]);
    named.socket.ws.close();
    await watcher.socket.waitFor(
      (event) => event.type === "room.occupancy" && event.here === 2 && event.names.length === 0,
    );
    unnamed.socket.ws.close();
  });

  it("is one person per socket", async () => {
    const { teamId } = await createTeam();
    const { socket } = await join(teamId);
    socket.send({ type: "join", sessionKey: generateSessionKey() });
    await socket.waitForNext((event) => event.type === "error" && event.code === "BAD_MESSAGE");
  });

  it(`lets ${MAX_ONLINE} people in at once and tells the next that the room is full`, async () => {
    const { teamId } = await createTeam();
    for (let i = 0; i < MAX_ONLINE; i++) await join(teamId);
    const late = await connect(teamId);
    late.send({ type: "join", sessionKey: generateSessionKey() });
    await late.waitFor((event) => event.type === "error" && event.code === "ROOM_FULL");
  });
});

describe("the moderation", () => {
  it("changes the team's name and size, and everybody hears it under the next number", async () => {
    const { teamId, adminToken } = await createTeam();
    const admin = await join(teamId, { adminToken });
    const member = await join(teamId);
    expect(await ask(admin.socket, { type: "admin.team.update", update: { name: "Team Ost", size: 9 } })).toBe("ack");
    const heard = await member.socket.waitFor((event) => event.type === "team.updated");
    expect(heard).toMatchObject({ type: "team.updated", seq: 1, team: { name: "Team Ost", size: 9 } });
    expect((await resync(member.socket)).team).toMatchObject({ name: "Team Ost", size: 9 });
  });

  it("an update that changes nothing is answered, writes nothing and tells nobody", async () => {
    const { teamId, adminToken } = await createTeam();
    const admin = await join(teamId, { adminToken });
    const member = await join(teamId);
    const said = await answer(admin.socket, { type: "admin.team.update", update: { name: "Team Nord" } });
    expect(said).toMatchObject({ type: "ack", seq: 0 });
    await settle();
    expect(ofType(member.socket.events, "team.updated")).toHaveLength(0);
  });

  it("every command of the moderation is refused without the admin token", async () => {
    const { teamId } = await createTeam();
    const member = await join(teamId);
    for (const command of [
      { type: "admin.team.update", update: { size: 3 } },
      { type: "admin.team.keep" },
      { type: "admin.team.delete" },
    ]) {
      expect(await ask(member.socket, command), command.type).toBe("NOT_ADMIN");
    }
    expect((await resync(member.socket)).team.size).toBe(7);
  });

  it("deletes the team for everyone", async () => {
    const { teamId, adminToken } = await createTeam();
    const admin = await join(teamId, { adminToken });
    const member = await join(teamId);
    expect(await ask(admin.socket, { type: "admin.team.delete" })).toBe("ack");
    await member.socket.waitFor((event) => event.type === "team.deleted");
    await settle();
    expect(member.socket.closed()).toBe(true);
    expect((await stubOf(teamId).info()) ?? null).toBeNull();
  });
});

describe("frames the team does not take", () => {
  it("refuses a command before the join", async () => {
    const { teamId } = await createTeam();
    const socket = await connect(teamId);
    socket.send({ type: "resync" });
    await socket.waitFor((event) => event.type === "error" && event.code === "NOT_JOINED");
  });

  it("refuses what is no command, what is not text and what is too large", async () => {
    const { teamId } = await createTeam();
    const { socket } = await join(teamId);
    socket.sendRaw("{nonsense");
    await socket.waitForNext((event) => event.type === "error" && event.code === "BAD_MESSAGE");
    socket.sendRaw(new Uint8Array([1, 2, 3]).buffer);
    await socket.waitForNext((event) => event.type === "error" && event.code === "BAD_MESSAGE");
    socket.sendRaw("x".repeat(MAX_FRAME_BYTES + 1));
    await socket.waitForNext((event) => event.type === "error" && event.code === "BAD_MESSAGE");
  });

  it("answers an operation it does not know under its id", async () => {
    const { teamId } = await createTeam();
    const { socket } = await join(teamId);
    expect(await ask(socket, { type: "note.create", text: "hi" })).toBe("INVALID");
  });

  it("answers the heartbeat without spending anything", async () => {
    const { teamId } = await createTeam();
    const { socket } = await join(teamId);
    socket.sendRaw("ping");
    await socket.waitForOther("pong");
  });

  it("drops a flood of frames: a burst of forty, then two a second", async () => {
    const { teamId } = await createTeam();
    const { socket } = await join(teamId);
    for (let i = 0; i < 60; i++) socket.sendRaw("{");
    await socket.waitFor((event) => event.type === "error" && event.code === "RATE_LIMIT");
  });
});

describe("hibernation", () => {
  it("role, presence and the team survive the Durable Object being evicted", async () => {
    const { teamId, adminToken } = await createTeam();
    const admin = await join(teamId, { adminToken });
    const member = await join(teamId);
    expect(await ask(admin.socket, { type: "admin.team.update", update: { size: 8 } })).toBe("ack");
    // Something only the instance in memory holds, to see below that it really went.
    await runInDurableObject(stubOf(teamId), (instance) => {
      Reflect.set(instance, "markOfTheFirstInstance", true);
    });

    // Tear the instance down. Storage is kept and the sockets are hibernated: whatever the object held in memory is
    // gone. The SAME sockets go on.
    await evictAllDurableObjects();

    const after = await resync(admin.socket);
    expect(after).toMatchObject({ team: { id: teamId, size: 8 }, here: 2, you: { role: "admin" }, seq: 1 });
    expect((await resync(member.socket)).you.role).toBe("member");
    // still the moderation's: a command of the moderation goes through on the same socket, a member's is refused
    expect(await ask(admin.socket, { type: "admin.team.update", update: { size: 6 } })).toBe("ack");
    expect(await ask(member.socket, { type: "admin.team.keep" })).toBe("NOT_ADMIN");
    const mark = await runInDurableObject(stubOf(teamId), (instance) =>
      Reflect.get(instance, "markOfTheFirstInstance"),
    );
    expect(mark).toBeUndefined();
  });
});
