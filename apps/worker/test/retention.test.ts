// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

import { runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { RETENTION_MS } from "@pulsebeam/shared";
import { ask, createTeam, join, resync, settle, stubOf } from "./helpers.js";

const DAY = 24 * 60 * 60 * 1000;

/** What the team has stored about its own end: the deadline and the alarm. */
function deadline(teamId: string): Promise<{ deleteAt: number; alarm: number | null }> {
  return runInDurableObject(stubOf(teamId), async (_instance, state) => {
    const row = state.storage.sql.exec("SELECT value FROM meta WHERE key = 'deleteAt'").toArray()[0];
    return { deleteAt: Number(row?.value), alarm: await state.storage.getAlarm() };
  });
}

function setDeadline(teamId: string, deleteAt: number): Promise<void> {
  return runInDurableObject(stubOf(teamId), (_instance, state) => {
    state.storage.sql.exec("UPDATE meta SET value = ? WHERE key = 'deleteAt'", String(deleteAt));
  });
}

function tables(teamId: string): Promise<string[]> {
  return runInDurableObject(stubOf(teamId), (_instance, state) =>
    state.storage.sql
      .exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'meta'")
      .toArray()
      .map((row) => String(row.name)),
  );
}

describe("the day a team deletes itself", () => {
  it("is 180 days after it was made, and the alarm is set for it", async () => {
    const before = Date.now();
    const { teamId } = await createTeam();
    const { deleteAt, alarm } = await deadline(teamId);
    expect(deleteAt).toBeGreaterThanOrEqual(before + RETENTION_MS);
    expect(deleteAt).toBeLessThanOrEqual(Date.now() + RETENTION_MS);
    expect(alarm).toBe(deleteAt);
  });

  it("moves when somebody comes in, but at most once a day", async () => {
    const { teamId } = await createTeam();
    const made = await deadline(teamId);
    await join(teamId);
    expect((await deadline(teamId)).deleteAt).toBe(made.deleteAt);
    // as if made two days ago
    await setDeadline(teamId, made.deleteAt - 2 * DAY);
    const before = Date.now();
    await join(teamId);
    const moved = await deadline(teamId);
    expect(moved.deleteAt).toBeGreaterThanOrEqual(before + RETENTION_MS);
    expect(moved.alarm).toBe(moved.deleteAt);
  });

  it("„Behalten“ moves it always and tells everybody", async () => {
    const { teamId, adminToken } = await createTeam();
    const admin = await join(teamId, { adminToken });
    const made = await deadline(teamId);
    await settle();
    expect(await ask(admin.socket, { type: "admin.team.keep" })).toBe("ack");
    const kept = await deadline(teamId);
    expect(kept.deleteAt).toBeGreaterThan(made.deleteAt);
    expect(kept.alarm).toBe(kept.deleteAt);
    expect((await resync(admin.socket)).team.deleteAt).toBe(kept.deleteAt);
  });

  it("an alarm that fires early changes nothing and is set again", async () => {
    const { teamId } = await createTeam();
    const made = await deadline(teamId);
    expect(await runDurableObjectAlarm(stubOf(teamId))).toBe(true);
    expect(await deadline(teamId)).toEqual(made);
  });

  it("deletes the team when the day has come: everyone is told, nothing is left", async () => {
    const { teamId } = await createTeam();
    const member = await join(teamId);
    await setDeadline(teamId, Date.now() - 1);
    expect(await runDurableObjectAlarm(stubOf(teamId))).toBe(true);
    await member.socket.waitFor((event) => event.type === "team.deleted");
    expect(await tables(teamId)).toEqual([]);
    expect((await stubOf(teamId).info()) ?? null).toBeNull();
  });
});

describe("a team its moderation deletes", () => {
  it("leaves nothing in the storage: no table, no alarm", async () => {
    const { teamId, adminToken } = await createTeam();
    const admin = await join(teamId, { adminToken });
    expect(await ask(admin.socket, { type: "admin.team.delete" })).toBe("ack");
    await admin.socket.waitFor((event) => event.type === "team.deleted");
    expect(await tables(teamId)).toEqual([]);
    expect(await runInDurableObject(stubOf(teamId), (_instance, state) => state.storage.getAlarm())).toBeNull();
  });
});
