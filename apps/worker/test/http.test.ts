// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

import { env, listDurableObjectIds, SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { PROTOCOL_VERSION, TEAM_ID_PATTERN } from "@pulsebeam/shared";
import { createTeam, freshIp, postTeam, TEAM, upgrade } from "./helpers.js";

describe("GET /api/health", () => {
  it("says the worker runs and which protocol it speaks", async () => {
    const response = await SELF.fetch("https://example.com/api/health");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, protocolVersion: PROTOCOL_VERSION });
  });

  it("keeps API responses out of search indexes", async () => {
    const response = await SELF.fetch("https://example.com/api/health");
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
  });
});

describe("an unknown API path", () => {
  it("answers 404 as data, also kept out of search indexes", async () => {
    const response = await SELF.fetch("https://example.com/api/nothing");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "NOT_FOUND" });
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
  });
});

describe("POST /api/teams", () => {
  it("makes a team and returns its two capabilities", async () => {
    const made = await createTeam();
    expect(made.teamId).toMatch(TEAM_ID_PATTERN);
    expect(made.adminToken).toMatch(/^[0-9a-f]{32}$/);
  });

  it("gives every team an id and a token of its own", async () => {
    const [a, b] = [await createTeam(), await createTeam()];
    expect(a.teamId).not.toBe(b.teamId);
    expect(a.adminToken).not.toBe(b.adminToken);
  });

  it("refuses a body without a name, with an unknown catalogue or a size out of bounds", async () => {
    for (const body of [
      { ...TEAM, name: "" },
      { ...TEAM, catalogue: "other" },
      { ...TEAM, size: 1 },
      { ...TEAM, size: 51 },
      { name: "Team" },
      "not json",
    ]) {
      const response = await postTeam(body);
      expect(response.status, JSON.stringify(body)).toBe(400);
      expect(await response.json()).toEqual({ error: "INVALID_REQUEST" });
    }
  });

  it("refuses a body larger than anything a team needs", async () => {
    const response = await postTeam({ ...TEAM, name: "x".repeat(5000) });
    expect(response.status).toBe(413);
  });

  it("admits ten teams a minute from one address, refuses the eleventh, and lets other addresses through", async () => {
    const ip = freshIp();
    const statuses = [];
    for (let i = 0; i < 11; i++) statuses.push((await postTeam(TEAM, ip)).status);
    expect(statuses.slice(0, 10).every((status) => status === 200)).toBe(true);
    expect(statuses[10]).toBe(429);
    expect((await postTeam(TEAM)).status).toBe(200);
  });
});

describe("GET /api/teams/:id", () => {
  it("returns the team and nothing that is a secret", async () => {
    const { teamId, adminToken } = await createTeam({ name: "  Team Süd ", catalogue: "devex", size: 4 });
    const response = await SELF.fetch(`https://example.com/api/teams/${teamId}`);
    expect(response.status).toBe(200);
    const text = await response.text();
    expect(text).not.toContain(adminToken);
    const { team } = JSON.parse(text) as { team: Record<string, unknown> };
    expect(team).toMatchObject({ id: teamId, name: "Team Süd", catalogue: "devex", size: 4 });
    expect(Number(team.deleteAt) - Number(team.createdAt)).toBe(180 * 24 * 60 * 60 * 1000);
  });

  it("refuses an id of another shape", async () => {
    for (const id of ["abc", "0".repeat(63), "G".repeat(64)]) {
      const response = await SELF.fetch(`https://example.com/api/teams/${id}`);
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: "TEAM_NOT_FOUND" });
    }
  });

  it("refuses a made-up id without waking or making any object", async () => {
    const before = await listDurableObjectIds(env.TEAM_ROOM);
    const response = await SELF.fetch(`https://example.com/api/teams/${"a".repeat(64)}`);
    expect(response.status).toBe(404);
    expect((await listDurableObjectIds(env.TEAM_ROOM)).length).toBe(before.length);
  });
});

describe("GET /api/teams/:id/ws", () => {
  it("wants a WebSocket", async () => {
    const { teamId } = await createTeam();
    const response = await SELF.fetch(`https://example.com/api/teams/${teamId}/ws`);
    expect(response.status).toBe(426);
  });

  it("opens no socket to a team that was never made", async () => {
    const response = await upgrade("b".repeat(64));
    expect(response.status).toBe(404);
  });
});
