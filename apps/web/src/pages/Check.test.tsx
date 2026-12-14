import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import {
  PROTOCOL_VERSION,
  type Action,
  type ClosedRound,
  type Level,
  type OpenRound,
  type ServerEvent,
  type TeamInfo,
} from "@pulsebeam/shared";
import { useTeams } from "../store/teams";
import { renderApp } from "../test-app";
import { fakeSockets, nextSocket } from "../test-socket";

const TEAM = "ab".repeat(32);
const TOKEN = "cd".repeat(16);
const ROUND = "ef".repeat(16);
const team: TeamInfo = {
  id: TEAM,
  name: "Team Nord",
  catalogue: "team",
  size: 7,
  createdAt: Date.UTC(2026, 10, 27),
  deleteAt: Date.UTC(2027, 4, 26, 12),
};
const CARDS = [
  "purpose",
  "pace",
  "quality",
  "speak-up",
  "support",
  "collaboration",
  "say",
  "learning",
  "workload",
  "fun",
];
const running = (check: Partial<NonNullable<OpenRound["check"]>> = {}, answers = 0): OpenRound => ({
  id: ROUND,
  kind: "check",
  cards: CARDS,
  openedAt: Date.UTC(2026, 10, 27, 9),
  deadline: Date.UTC(2026, 10, 27, 21),
  answers,
  check: { card: "purpose", phase: "voting", revealed: [], ...check },
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function serve() {
  return vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async () => new Response(JSON.stringify({ team }), { status: 200 }));
}

const sync = (
  role: "admin" | "member",
  round: OpenRound | null,
  extra: { vote?: Level; names?: string[]; history?: ClosedRound[]; actions?: Action[]; seq?: number } = {},
) =>
  ({
    type: "sync",
    protocolVersion: PROTOCOL_VERSION,
    serverNow: Date.now(),
    team,
    here: 6,
    names: extra.names ?? [],
    you: extra.vote === undefined ? { role } : { role, vote: extra.vote },
    round,
    history: extra.history ?? [],
    actions: extra.actions ?? [],
    seq: extra.seq ?? 3,
  }) satisfies ServerEvent;

async function enter(path: string, first: ServerEvent, admin = false) {
  fakeSockets();
  if (admin) useTeams.getState().keepToken(TEAM, TOKEN);
  renderApp(path);
  const socket = await nextSocket(0);
  socket.tell(first);
  return socket;
}

const sentence = () => document.querySelector(".app-state__sentence")?.textContent;
const primary = () => document.querySelector<HTMLElement>(".sb-bottom-block .sb-primary-action");

test("a member chooses in private: the count is a number, the own choice is shown, nothing is revealed yet", async () => {
  serve();
  const socket = await enter(`/t/${TEAM}/check`, sync("member", running({}, 2), { names: ["Anna", "Ben"] }));
  expect(await screen.findByRole("heading", { level: 2, name: "Ziel" })).toBeTruthy();
  expect(document.querySelector("[data-sb-view]")?.getAttribute("data-sb-view-type")).toBe("tool");
  expect(sentence()).toBe("Karte 1 von 10 · 2 von 6 haben gewählt");
  expect(screen.getByText("Mit Namen: Anna und Ben")).toBeTruthy();
  // a member has no primary action: choosing is the act
  expect(primary()).toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: "Schlecht" }));
  await waitFor(() =>
    expect(socket.sent.at(-1)).toMatchObject({ type: "check.vote", roundId: ROUND, card: "purpose", level: "bad" }),
  );
  expect((screen.getByRole("radio", { name: "Schlecht" }) as HTMLInputElement).checked).toBe(true);
  expect(screen.getByText(/Deine Wahl: Schlecht/)).toBeTruthy();
  socket.tell({ type: "round.progress", roundId: ROUND, answers: 3 });
  expect(await screen.findByText("Karte 1 von 10 · 3 von 6 haben gewählt")).toBeTruthy();
});

test("the reveal shows sums and the spread, and says them once, never who chose what", async () => {
  serve();
  const socket = await enter(`/t/${TEAM}/check`, sync("member", running({}, 4), { vote: "good" }));
  await screen.findByRole("heading", { level: 2, name: "Ziel" });
  socket.tell({
    type: "card.revealed",
    seq: 4,
    roundId: ROUND,
    card: { card: "purpose", result: { card: "purpose", good: 2, meh: 0, bad: 2, spread: "split" } },
  });
  expect(await screen.findByText("Aufgedeckt: uneinig")).toBeTruthy();
  expect(screen.getByText("Aufgedeckt: 2 gut, 0 geht so, 2 schlecht, uneinig")).toBeTruthy();
  expect(screen.queryByRole("radio")).toBeNull();
});

test("below three votes the card says so", async () => {
  serve();
  const socket = await enter(`/t/${TEAM}/check`, sync("member", running({}, 2)));
  await screen.findByRole("heading", { level: 2, name: "Ziel" });
  socket.tell({ type: "card.revealed", seq: 4, roundId: ROUND, card: { card: "purpose", result: null } });
  expect(await screen.findByText("Aufgedeckt: zu wenige Stimmen")).toBeTruthy();
  expect(screen.getByText("Unter drei Stimmen zeigt PulseBeam nichts und hebt nichts auf.")).toBeTruthy();
});

test("the moderation reveals, notes an action, shows the next card, and ends after the last", async () => {
  serve();
  const socket = await enter(`/t/${TEAM}/check`, sync("admin", running({}, 3)), true);
  await screen.findByRole("heading", { level: 2, name: "Ziel" });
  expect(primary()?.textContent).toBe("Aufdecken");
  // the key A does the same
  fireEvent.keyDown(document.body, { key: "a" });
  await waitFor(() =>
    expect(socket.sent.at(-1)).toMatchObject({ type: "admin.check.reveal", roundId: ROUND, card: "purpose" }),
  );
  socket.tell({
    type: "card.revealed",
    seq: 4,
    roundId: ROUND,
    card: { card: "purpose", result: { card: "purpose", good: 3, meh: 0, bad: 0, spread: "agreed" } },
  });
  expect(await screen.findByText("Aufgedeckt: einig")).toBeTruthy();
  expect(primary()?.textContent).toBe("Nächste Karte");
  fireEvent.change(screen.getByLabelText(/Maßnahme zu dieser Karte/), { target: { value: "Ziele im Planning" } });
  fireEvent.click(screen.getByRole("button", { name: "Maßnahme festhalten" }));
  await waitFor(() =>
    expect(socket.sent.at(-1)).toMatchObject({ type: "admin.action.set", card: "purpose", text: "Ziele im Planning" }),
  );
  fireEvent.click(primary()!);
  await waitFor(() => expect(socket.sent.at(-1)).toMatchObject({ type: "admin.check.card", card: "pace" }));
  // at the last card, revealed: the primary action ends the check
  socket.tell(
    sync("admin", running({ card: "fun", phase: "revealed", revealed: [{ card: "fun", result: null }] }), { seq: 9 }),
  );
  await waitFor(() => expect(primary()?.textContent).toBe("Check beenden"));
});

test("a name is optional and only says who is here", async () => {
  serve();
  const socket = await enter(`/t/${TEAM}/check`, sync("member", running()));
  await screen.findByRole("heading", { level: 2, name: "Ziel" });
  fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: "Anna" } });
  fireEvent.click(screen.getByRole("button", { name: "Zeigen" }));
  await waitFor(() => expect(socket.sent.some((frame) => frame.type === "join" && frame.name === "Anna")).toBe(true));
  expect(await screen.findByText("Du bist hier als „Anna“ zu sehen.")).toBeTruthy();
});

test("the room leads everybody to a running check; the moderation starts one in an area of its own", async () => {
  serve();
  const member = await enter(`/t/${TEAM}`, sync("member", running()));
  await screen.findByRole("heading", { level: 1, name: "Team Nord" });
  expect(sentence()).toBe("Check läuft · Karte 1 von 10");
  expect(primary()?.textContent).toBe("Zum Check");
  void member;
});

test("the moderation's „Check starten“ sends the start, and the pulse stays the primary action", async () => {
  serve();
  const socket = await enter(`/t/${TEAM}`, sync("admin", null), true);
  await screen.findByRole("heading", { level: 1, name: "Team Nord" });
  expect(primary()?.textContent).toBe("Puls starten");
  fireEvent.click(screen.getByRole("button", { name: "Check starten" }));
  await waitFor(() =>
    expect(socket.sent.at(-1)).toMatchObject({
      type: "admin.check.start",
      roundId: expect.stringMatching(/^[0-9a-f]{32}$/),
    }),
  );
  // once it runs, the moderation is taken to it
  socket.tell({ type: "round.started", seq: 4, round: running() });
  expect(await screen.findByRole("heading", { level: 2, name: "Ziel" })).toBeTruthy();
});

test("a rejected check start does not auto-navigate when a check starts later", async () => {
  serve();
  const socket = await enter(`/t/${TEAM}`, sync("admin", null), true);
  await screen.findByRole("heading", { level: 1, name: "Team Nord" });
  fireEvent.click(screen.getByRole("button", { name: "Check starten" }));
  await waitFor(() => expect(socket.sent.at(-1)?.type).toBe("admin.check.start"));
  const opId = (socket.sent.at(-1) as { opId?: string }).opId;
  socket.tell({ type: "reject", opId, code: "ROUND_LIMIT" });
  expect(await screen.findByRole("alert")).toBeTruthy();
  socket.tell({ type: "round.started", seq: 4, round: running() });
  expect(await screen.findByText("Check läuft · Karte 1 von 10")).toBeTruthy();
  expect(screen.queryByRole("heading", { level: 2, name: "Ziel" })).toBeNull();
});

test("a check's result names the cards with too few votes and its actions, to be ticked off", async () => {
  serve();
  const over: ClosedRound = {
    id: ROUND,
    kind: "check",
    state: "closed",
    cards: ["purpose", "pace"],
    openedAt: Date.UTC(2026, 10, 27, 9),
    closedAt: Date.UTC(2026, 10, 27, 10),
    answers: 4,
    results: [{ card: "purpose", good: 2, meh: 0, bad: 2, spread: "split" }],
  };
  const action: Action = { round: ROUND, card: "purpose", text: "Ziele klären", done: false, createdAt: 1 };
  const socket = await enter(`/t/${TEAM}/runde/${ROUND}`, sync("member", null, { history: [over], actions: [action] }));
  expect(await screen.findByText("Check vom 27.11.2026")).toBeTruthy();
  expect(screen.getByText("Zu wenige Stimmen: Tempo")).toBeTruthy();
  fireEvent.click(screen.getByRole("checkbox", { name: /Ziele klären/ }));
  await waitFor(() =>
    expect(socket.sent.at(-1)).toMatchObject({ type: "action.done", roundId: ROUND, card: "purpose", done: true }),
  );
});
