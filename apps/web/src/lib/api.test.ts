import { afterEach, expect, test, vi } from "vitest";
import { answerPulse, createTeam, findTeam } from "./api";

const TEAM = "ab".repeat(32);
const TOKEN = "cd".repeat(16);
const REQUEST = { name: "Team Nord", catalogue: "team", size: 7 } as const;

/** The Worker's answer to the next request. */
function answer(status: number, body: unknown) {
  return vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
}

afterEach(() => vi.restoreAllMocks());

test("a new team comes back with its id and the admin token", async () => {
  const fetched = answer(200, { teamId: TEAM, adminToken: TOKEN });
  expect(await createTeam(REQUEST)).toEqual({ ok: true, team: { teamId: TEAM, adminToken: TOKEN } });
  const [url, init] = fetched.mock.calls[0] ?? [];
  expect(url).toBe("/api/teams");
  expect(init?.method).toBe("POST");
  expect(JSON.parse(String(init?.body))).toEqual(REQUEST);
});

test("too many teams from one address is its own answer; everything else is a failure", async () => {
  answer(429, { error: "RATE_LIMITED" });
  expect(await createTeam(REQUEST)).toEqual({ ok: false, why: "limited" });
  // the day's teams are taken: the same status, and the time it goes on
  answer(429, { error: "BUDGET_SPENT", resetsAt: 1_795_392_000_000 });
  expect(await createTeam(REQUEST)).toEqual({ ok: false, why: "spent", resetsAt: 1_795_392_000_000 });
  answer(500, { error: "x" });
  expect(await createTeam(REQUEST)).toEqual({ ok: false, why: "failed" });
  // an answer of another shape is no team
  answer(200, { teamId: "short", adminToken: TOKEN });
  expect(await createTeam(REQUEST)).toEqual({ ok: false, why: "failed" });
  vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("offline"));
  expect(await createTeam(REQUEST)).toEqual({ ok: false, why: "failed" });
});

test("a team is found by its id, and a team that is not there is told from a request that failed", async () => {
  const team = { id: TEAM, name: "Team Nord", catalogue: "devex", size: 4, createdAt: 1, deleteAt: 2 };
  const fetched = answer(200, { team });
  expect(await findTeam(TEAM)).toEqual({ ok: true, team });
  expect(fetched.mock.calls[0]?.[0]).toBe(`/api/teams/${TEAM}`);
  answer(404, { error: "TEAM_NOT_FOUND" });
  expect(await findTeam(TEAM)).toEqual({ ok: false, why: "unknown" });
  answer(500, {});
  expect(await findTeam(TEAM)).toEqual({ ok: false, why: "failed" });
  answer(200, { team: { id: TEAM } });
  expect(await findTeam(TEAM)).toEqual({ ok: false, why: "failed" });
});

test("an answer to a pulse is taken, or its reason comes back; nothing else is read from the Worker", async () => {
  const request = { sessionKey: "1".repeat(32), roundId: "2".repeat(32), values: { pace: "good" as const } };
  const fetched = answer(200, { ok: true });
  expect(await answerPulse(TEAM, request)).toEqual({ ok: true });
  const [url, init] = fetched.mock.calls[0] ?? [];
  expect(url).toBe(`/api/teams/${TEAM}/pulse`);
  expect(init?.method).toBe("POST");
  expect(JSON.parse(String(init?.body))).toEqual(request);
  answer(409, { error: "ROUND_NOT_OPEN" });
  expect(await answerPulse(TEAM, request)).toEqual({ ok: false, why: "closed" });
  answer(409, { error: "ROUND_FULL" });
  expect(await answerPulse(TEAM, request)).toEqual({ ok: false, why: "full" });
  answer(400, { error: "INVALID_ANSWER" });
  expect(await answerPulse(TEAM, request)).toEqual({ ok: false, why: "invalid" });
  answer(429, { error: "RATE_LIMITED" });
  expect(await answerPulse(TEAM, request)).toEqual({ ok: false, why: "limited" });
  answer(404, { error: "TEAM_NOT_FOUND" });
  expect(await answerPulse(TEAM, request)).toEqual({ ok: false, why: "closed" });
  vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("offline"));
  expect(await answerPulse(TEAM, request)).toEqual({ ok: false, why: "failed" });
});
