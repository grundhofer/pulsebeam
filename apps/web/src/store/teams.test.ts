import { expect, test } from "vitest";
import { SESSION_KEY_PATTERN } from "@pulsebeam/shared";
import { id as product } from "../../sebaro.product.json";
import { useTeams } from "./teams";

const A = "a".repeat(64);
const B = "b".repeat(64);
const TOKEN = "c".repeat(32);
const STORE = `${product}-teams`;

test("a team that is new gets a session key; coming back keeps it", () => {
  const { remember } = useTeams.getState();
  const first = remember({ id: A, name: "Team Nord" });
  expect(first.sessionKey).toMatch(SESSION_KEY_PATTERN);
  const again = remember({ id: A, name: "Team Ost" });
  expect(again.sessionKey).toBe(first.sessionKey);
  expect(useTeams.getState().teams).toHaveLength(1);
  expect(useTeams.getState().teams[0]).toMatchObject({ name: "Team Ost" });
});

test("a team that is new takes the key the live room joined with", () => {
  const key = "d".repeat(32);
  expect(useTeams.getState().remember({ id: A, name: "Team", sessionKey: key }).sessionKey).toBe(key);
});

test("the team visited last stands first", () => {
  const { remember } = useTeams.getState();
  remember({ id: A, name: "Erstes" });
  remember({ id: B, name: "Zweites" });
  expect(useTeams.getState().teams.map((team) => team.name)).toEqual(["Zweites", "Erstes"]);
  remember({ id: A, name: "Erstes" });
  expect(useTeams.getState().teams.map((team) => team.name)).toEqual(["Erstes", "Zweites"]);
});

test("an admin token is kept by team and never replaced", () => {
  const { keepToken } = useTeams.getState();
  keepToken(A, TOKEN);
  keepToken(A, "e".repeat(32));
  expect(useTeams.getState().adminTokens).toEqual({ [A]: TOKEN });
  expect(useTeams.getState().teams).toEqual([]);
});

test("a team that is gone is dropped, with its token", () => {
  const { remember, keepToken, forget } = useTeams.getState();
  remember({ id: A, name: "Erstes" });
  remember({ id: B, name: "Zweites" });
  keepToken(A, TOKEN);
  keepToken(B, TOKEN);
  forget(A);
  expect(useTeams.getState().teams.map((team) => team.id)).toEqual([B]);
  expect(useTeams.getState().adminTokens).toEqual({ [B]: TOKEN });
});

test("a team taken off the list comes back whole: at its place, with its session key and its token", () => {
  const { remember, keepToken, forget, restore } = useTeams.getState();
  for (const [id, name] of [
    [A, "Erstes"],
    [B, "Zweites"],
    ["f".repeat(64), "Drittes"],
  ] as const)
    remember({ id, name });
  keepToken(B, TOKEN);
  const before = useTeams.getState();
  const forgotten = forget(B);
  expect(useTeams.getState().teams.map((team) => team.name)).toEqual(["Drittes", "Erstes"]);
  if (forgotten === null) throw new Error("nothing was forgotten");
  restore(forgotten);
  expect(useTeams.getState().teams).toEqual(before.teams);
  expect(useTeams.getState().adminTokens).toEqual({ [B]: TOKEN });
  // twice changes nothing
  restore(forgotten);
  expect(useTeams.getState().teams).toEqual(before.teams);
  expect(forget("0".repeat(64))).toBeNull();
});

test("the teams and the tokens are stored under one key of the product, with a version", () => {
  useTeams.getState().remember({ id: A, name: "Erstes" });
  useTeams.getState().keepToken(A, TOKEN);
  const stored = JSON.parse(localStorage.getItem(STORE) ?? "{}") as {
    version: number;
    state: { teams: Array<{ id: string }>; adminTokens: Record<string, string> };
  };
  expect(STORE).toBe("pulsebeam-teams");
  expect(stored.version).toBe(1);
  expect(stored.state.teams.map((team) => team.id)).toEqual([A]);
  expect(stored.state.adminTokens).toEqual({ [A]: TOKEN });
});

test("what another tab stores is followed, so this tab's next write does not lose it", () => {
  useTeams.getState().remember({ id: A, name: "Erstes" });
  const other = JSON.parse(localStorage.getItem(STORE) ?? "{}") as {
    state: { teams: Array<Record<string, string>>; adminTokens: Record<string, string> };
  };
  other.state.teams.unshift({
    id: B,
    name: "Zweites",
    sessionKey: "d".repeat(32),
    visited: "2026-11-22T10:00:00.000Z",
  });
  other.state.adminTokens[B] = TOKEN;
  localStorage.setItem(STORE, JSON.stringify(other));
  window.dispatchEvent(new StorageEvent("storage", { key: STORE }));
  expect(useTeams.getState().teams.map((team) => team.id)).toEqual([B, A]);
  useTeams.getState().remember({ id: A, name: "Erstes" });
  const stored = JSON.parse(localStorage.getItem(STORE) ?? "{}") as typeof other;
  expect(stored.state.teams.map((team) => team.id)).toEqual([A, B]);
  expect(stored.state.adminTokens).toEqual({ [B]: TOKEN });
});
