// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

// The day's budget of teams (PLAN.md 3.5): a team that is made takes one, and when the day's are spent no new one is
// made until 00:00 UTC, while every team that exists goes on. Every test here sets the day's count itself: the
// counter is one object for the whole file. From IdeaBeam's test/budget.test.ts (docs/HERKUNFT.md).

import { env, evictAllDurableObjects, runInDurableObject } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { budgetResetsAt, budgetSpentSchema, DAILY_TEAMS, utcDay } from "@pulsebeam/shared";
import { dailyTeams, TEAM_BUDGET_KEY } from "../src/rate-limiter.js";
import { limiterStub } from "../src/team-stub.js";
import { ask, createTeam, join, postTeam, TEAM } from "./helpers.js";

/** The number the tests run with (vitest.config.ts). */
const LIMIT = dailyTeams(env);

/** Sets how many of the day's teams are taken, as of `day`. */
function setUsed(used: number, day = utcDay(Date.now())): Promise<void> {
  return runInDurableObject(limiterStub(env), (_instance, state) => {
    state.storage.sql.exec(
      `INSERT INTO daily_budgets (key, utc_day, used) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET utc_day = excluded.utc_day, used = excluded.used`,
      TEAM_BUDGET_KEY,
      day,
      used,
    );
  });
}

function stored(key = TEAM_BUDGET_KEY): Promise<{ day: number; used: number } | null> {
  return runInDurableObject(limiterStub(env), (_instance, state) => {
    const row = state.storage.sql.exec("SELECT utc_day, used FROM daily_budgets WHERE key = ?", key).toArray()[0];
    return row === undefined ? null : { day: Number(row.utc_day), used: Number(row.used) };
  });
}

describe("the counter of a day's budget", () => {
  it("hands out as many as the day has, refuses the next and says when the day turns", async () => {
    const limiter = limiterStub(env);
    const key = `k-${crypto.randomUUID()}`;
    const noon = Date.UTC(2026, 10, 22, 12);
    const answers = [];
    for (let i = 0; i < 4; i++) answers.push(await limiter.spendDaily(key, 3, noon + i));
    expect(answers.map((answer) => [answer.granted, answer.left])).toEqual([
      [true, 2],
      [true, 1],
      [true, 0],
      [false, 0],
    ]);
    for (const answer of answers) expect(answer.resetsAt).toBe(Date.UTC(2026, 10, 23));
    expect(await stored(key)).toEqual({ day: utcDay(noon), used: 3 });
  });

  it("starts again with the next UTC day", async () => {
    const limiter = limiterStub(env);
    const key = `k-${crypto.randomUUID()}`;
    const noon = Date.UTC(2026, 10, 22, 12);
    await limiter.spendDaily(key, 1, noon);
    expect((await limiter.spendDaily(key, 1, noon + 1)).granted).toBe(false);
    expect((await limiter.spendDaily(key, 1, noon + 24 * 60 * 60 * 1000)).granted).toBe(true);
  });

  it("survives the counter being evicted: a quiet hour does not hand the day out again", async () => {
    const limiter = limiterStub(env);
    const key = `k-${crypto.randomUUID()}`;
    const noon = Date.UTC(2026, 10, 22, 12);
    await limiter.spendDaily(key, 1, noon);
    await evictAllDurableObjects();
    expect((await limiterStub(env).spendDaily(key, 1, noon + 1)).granted).toBe(false);
  });

  it("takes the deployment's number, and the plan's where the setting is missing or no number", () => {
    expect(dailyTeams({ ...env, DAILY_TEAMS: "12" })).toBe(12);
    expect(dailyTeams({ ...env, DAILY_TEAMS: "" })).toBe(DAILY_TEAMS);
    expect(dailyTeams({ ...env, DAILY_TEAMS: "many" })).toBe(DAILY_TEAMS);
    expect(dailyTeams({ ...env, DAILY_TEAMS: "0" })).toBe(DAILY_TEAMS);
  });
});

describe("a team that is made", () => {
  it("takes one of the day's teams, exactly one", async () => {
    await setUsed(0);
    await createTeam();
    expect(await stored()).toEqual({ day: utcDay(Date.now()), used: 1 });
  });

  it("a request that makes no team takes none", async () => {
    await setUsed(0);
    expect((await postTeam({ ...TEAM, name: "" })).status).toBe(400);
    expect(await stored()).toEqual({ day: utcDay(Date.now()), used: 0 });
  });
});

describe("when the day's teams are spent", () => {
  it("no team is made: the answer says so and when it goes on, in a code of its own", async () => {
    await setUsed(LIMIT);
    const response = await postTeam(TEAM);
    expect(response.status).toBe(429);
    const body = budgetSpentSchema.parse(await response.json());
    expect(body.resetsAt).toBe(budgetResetsAt(Date.now()));
    expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
    await setUsed(0);
  });

  it("every team that exists goes on: people come in, the moderation changes it", async () => {
    await setUsed(0);
    const { teamId, adminToken } = await createTeam();
    await setUsed(LIMIT);
    const admin = await join(teamId, { adminToken });
    expect(await ask(admin.socket, { type: "admin.team.update", update: { size: 5 } })).toBe("ack");
    await setUsed(0);
  });

  it("the next UTC day makes teams again", async () => {
    await setUsed(LIMIT, utcDay(Date.now()) - 1);
    expect((await postTeam(TEAM)).status).toBe(200);
  });
});
