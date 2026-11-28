// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

import { Hono, type Context, type Next } from "hono";
import { bodyLimit } from "hono/body-limit";
import {
  createTeamRequestSchema,
  PROTOCOL_VERSION,
  pulseAnswerRequestSchema,
  type BudgetSpent,
  type CreateTeamResponse,
} from "@pulsebeam/shared";
import { generateSecret } from "./ids.js";
import { dailyTeams, TEAM_BUDGET_KEY } from "./rate-limiter.js";
import { limiterStub, newTeam, teamStub } from "./team-stub.js";

export { RateLimiter } from "./rate-limiter.js";
export { TeamRoom } from "./team-room.js";

const app = new Hono<{ Bindings: Env }>();

// API responses are data, never pages. robots.txt keeps crawlers off /api/, but that stops fetching, not indexing
// a URL somebody linked, and a team's address is its capability. A WebSocket upgrade (101) is left alone — that
// response comes from the Durable Object and cannot be re-wrapped without losing the socket.
app.use("/api/*", async (c, next) => {
  await next();
  if (c.res.status !== 101) c.header("X-Robots-Tag", "noindex");
});

// Says that the Worker runs and which protocol it speaks.
app.get("/api/health", (c) => c.json({ ok: true, protocolVersion: PROTOCOL_VERSION }));

// Making a team is unauthenticated and each call makes a Durable Object with storage and an alarm. The free-tier
// allowance is account-wide and shared with RetroBeam and IdeaBeam, so one unthrottled script takes all of them
// offline until midnight UTC. Keyed on the client IP, which is all a product without accounts has. From IdeaBeam's
// src/index.ts (docs/HERKUNFT.md).
//
// TWO layers, and only the second is a guarantee:
//
//  1. The platform binding, best effort. Its counters are per-machine and
//     reconciled in the background, so on a low-traffic Worker it admits
//     everything. It costs nothing and does shed load once traffic is high
//     enough to be worth shedding — but nothing may depend on it.
//  2. The RateLimiter Durable Object, authoritative. One instance,
//     single-threaded, so its count is exact.
const CREATE_BURST = 10;
const CREATE_PER_SEC = 10 / 60; // ten a minute sustained

function createLimit() {
  return async (c: Context<{ Bindings: Env }>, next: Next) => {
    const key = c.req.header("cf-connecting-ip") ?? "unknown";
    const cheap = await c.env.CREATE_LIMITER.limit({ key });
    if (!cheap.success) {
      return c.json({ error: "RATE_LIMITED" }, 429, { "retry-after": "60" });
    }
    const decision = await limiterStub(c.env).take(`create:${key}`, CREATE_BURST, CREATE_PER_SEC);
    if (!decision.allowed) {
      return c.json({ error: "RATE_LIMITED" }, 429, { "retry-after": String(decision.retryAfter) });
    }
    await next();
  };
}

// The body is three short fields; nothing legitimate is large.
const smallBody = bodyLimit({
  maxSize: 4 * 1024,
  onError: (c) => c.json({ error: "PAYLOAD_TOO_LARGE" }, 413),
});

// A new team. The answer carries its two capabilities: the team's id, which is its address and lets anyone in, and
// the admin token, which stays in the creating browser.
app.post("/api/teams", smallBody, createLimit(), async (c) => {
  const body: unknown = await c.req.json().catch(() => null);
  const parsed = createTeamRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_REQUEST" }, 400);
  }
  // The day's teams (PLAN.md 3.5): a team that is made takes one of the day's; when they are spent, none is made
  // until 00:00 UTC, and the answer says so and when. Asked last, so a request that makes no team takes none.
  const budget = await limiterStub(c.env).spendDaily(TEAM_BUDGET_KEY, dailyTeams(c.env));
  if (!budget.granted) {
    const wait = Math.max(1, Math.ceil((budget.resetsAt - Date.now()) / 1000));
    return c.json({ error: "BUDGET_SPENT", resetsAt: budget.resetsAt } satisfies BudgetSpent, 429, {
      "retry-after": String(wait),
    });
  }
  const { teamId, stub } = newTeam(c.env);
  const adminToken = generateSecret();
  await stub.initialize({ teamId, adminToken, ...parsed.data });
  return c.json({ teamId, adminToken } satisfies CreateTeamResponse);
});

// The team for the page of its room. An id the namespace did not make is refused here, without waking any object;
// a team that was deleted answers the same 404 from its (then empty) object.
app.get("/api/teams/:id", async (c) => {
  const team = await teamStub(c.env, c.req.param("id"))?.info();
  if (!team) {
    return c.json({ error: "TEAM_NOT_FOUND" }, 404);
  }
  return c.json({ team });
});

// One browser's answers to the running pulse (PLAN.md 2.4, 3.1). Nobody needs a socket to answer. The answer says
// „taken“ or why not, and never anything about the others.
const ANSWER_BURST = 30;
const ANSWER_PER_SEC = 30 / 60;

function answerLimit() {
  return async (c: Context<{ Bindings: Env }>, next: Next) => {
    const key = c.req.header("cf-connecting-ip") ?? "unknown";
    const cheap = await c.env.ANSWER_LIMITER.limit({ key });
    if (!cheap.success) {
      return c.json({ error: "RATE_LIMITED" }, 429, { "retry-after": "60" });
    }
    const decision = await limiterStub(c.env).take(`answer:${key}`, ANSWER_BURST, ANSWER_PER_SEC);
    if (!decision.allowed) {
      return c.json({ error: "RATE_LIMITED" }, 429, { "retry-after": String(decision.retryAfter) });
    }
    await next();
  };
}

app.post("/api/teams/:id/pulse", smallBody, answerLimit(), async (c) => {
  const stub = teamStub(c.env, c.req.param("id"));
  if (stub === null) {
    return c.json({ error: "TEAM_NOT_FOUND" }, 404);
  }
  const body: unknown = await c.req.json().catch(() => null);
  const parsed = pulseAnswerRequestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "INVALID_ANSWER" }, 400);
  }
  const outcome = await stub.answerPulse(parsed.data);
  if (outcome === null) {
    return c.json({ error: "TEAM_NOT_FOUND" }, 404);
  }
  if (outcome.ok) return c.json({ ok: true });
  return c.json({ error: outcome.error }, outcome.error === "INVALID_ANSWER" ? 400 : 409);
});

app.get("/api/teams/:id/ws", async (c) => {
  if (c.req.header("Upgrade")?.toLowerCase() !== "websocket") {
    return c.json({ error: "EXPECTED_WEBSOCKET" }, 426);
  }
  const stub = teamStub(c.env, c.req.param("id"));
  if (stub === null) {
    return c.json({ error: "TEAM_NOT_FOUND" }, 404);
  }
  // Forwarded to the object, which finishes the upgrade, or answers 404 for a team that was deleted.
  return stub.fetch(c.req.raw);
});

app.notFound((c) => c.json({ error: "NOT_FOUND" }, 404));

export default app;
