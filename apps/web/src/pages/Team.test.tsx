import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { PROTOCOL_VERSION, type ServerEvent, type TeamInfo } from "@pulsebeam/shared";
import { useTeams } from "../store/teams";
import { renderApp } from "../test-app";
import { fakeSockets, nextSocket } from "../test-socket";

const TEAM = "ab".repeat(32);
const TOKEN = "cd".repeat(16);
const team: TeamInfo = {
  id: TEAM,
  name: "Team Nord",
  catalogue: "team",
  size: 7,
  createdAt: Date.UTC(2026, 10, 27),
  deleteAt: Date.UTC(2027, 4, 26, 12),
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function serve(info: TeamInfo | null) {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(
    info === null
      ? new Response(JSON.stringify({ error: "TEAM_NOT_FOUND" }), { status: 404 })
      : new Response(JSON.stringify({ team: info }), { status: 200 }),
  );
}

const sync = (role: "admin" | "member", here = 1) =>
  ({
    type: "sync",
    protocolVersion: PROTOCOL_VERSION,
    serverNow: Date.now(),
    team,
    here,
    names: [],
    you: { role },
    round: null,
    history: [],
    actions: [],
    seq: 0,
  }) satisfies ServerEvent;

test("a member comes in without a name and sees the state large, the cards, and no moderation", async () => {
  fakeSockets();
  serve(team);
  renderApp(`/t/${TEAM}`);
  const socket = await nextSocket(0);
  // the join carries a session key and nothing else: no name, no token
  expect(socket.url).toMatch(new RegExp(`/api/teams/${TEAM}/ws$`));
  expect(socket.sent[0]).toEqual({ type: "join", sessionKey: expect.stringMatching(/^[0-9a-f]{32}$/) });
  socket.tell(sync("member", 3));
  expect(await screen.findByRole("heading", { level: 1, name: "Team Nord" })).toBeTruthy();
  expect(document.querySelector("[data-sb-view]")?.getAttribute("data-sb-view-type")).toBe("state-empty");
  expect(document.querySelector(".app-state__sentence")?.textContent).toBe("Noch keine Runde");
  expect(screen.getByText("3 Personen sind gerade da")).toBeTruthy();
  expect(screen.getByRole("heading", { level: 2, name: "Die Karten des Team-Checks" })).toBeTruthy();
  expect(document.querySelectorAll(".app-cards .sb-list-row")).toHaveLength(10);
  expect(screen.queryByRole("button", { name: "Team löschen" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Behalten" })).toBeNull();
  // the primary action: the team's link to hand out
  expect(screen.getByRole("button", { name: "Link kopieren" }).className).toBe("sb-primary-action");
  // the browser knows the team from now on
  expect(useTeams.getState().teams.map((known) => known.id)).toEqual([TEAM]);
});

test("the moderation's browser joins with its token and sees keep and delete; delete asks first", async () => {
  fakeSockets();
  serve(team);
  useTeams.getState().keepToken(TEAM, TOKEN);
  renderApp(`/t/${TEAM}`);
  const socket = await nextSocket(0);
  expect(socket.sent[0]).toMatchObject({ type: "join", adminToken: TOKEN });
  socket.tell(sync("admin"));
  expect(await screen.findByRole("button", { name: "Behalten" })).toBeTruthy();
  expect(screen.getByText(/Du moderierst dieses Team. Es löscht sich am \d\d\.\d\d\.2027/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Behalten" }));
  await waitFor(() => expect(socket.sent.at(-1)).toMatchObject({ type: "admin.team.keep" }));
  fireEvent.click(screen.getByRole("button", { name: "Team löschen" }));
  // nothing is sent before the dialog is answered
  expect(socket.sent.at(-1)).toMatchObject({ type: "admin.team.keep" });
});

test("a team that is gone says so and is dropped from this browser's list", async () => {
  serve(null);
  useTeams.getState().remember({ id: TEAM, name: "Team Nord" });
  renderApp(`/t/${TEAM}`);
  expect(await screen.findByRole("heading", { level: 1, name: "Unbekanntes Team" })).toBeTruthy();
  expect(useTeams.getState().teams).toEqual([]);
});

test("a team deleted while the room is open says so to everyone in it", async () => {
  fakeSockets();
  serve(team);
  renderApp(`/t/${TEAM}`);
  const socket = await nextSocket(0);
  socket.tell(sync("member"));
  await screen.findByRole("heading", { level: 1, name: "Team Nord" });
  socket.tell({ type: "team.deleted" });
  expect(await screen.findByRole("heading", { level: 1, name: "Team gelöscht" })).toBeTruthy();
});

test("a full room says so instead of reconnecting", async () => {
  fakeSockets();
  serve(team);
  renderApp(`/t/${TEAM}`);
  const socket = await nextSocket(0);
  socket.tell({ type: "error", code: "ROOM_FULL" });
  expect(await screen.findByRole("heading", { level: 1, name: "Team-Raum voll" })).toBeTruthy();
});
