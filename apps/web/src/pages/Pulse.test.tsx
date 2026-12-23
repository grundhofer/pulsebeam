import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import {
  PROTOCOL_VERSION,
  spreadOf,
  type CardResult,
  type ClosedRound,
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
const EARLIER = "12".repeat(16);
const DAY = 24 * 60 * 60 * 1000;
const team: TeamInfo = {
  id: TEAM,
  name: "Team Nord",
  catalogue: "team",
  size: 7,
  createdAt: Date.UTC(2026, 10, 27),
  deleteAt: Date.UTC(2027, 4, 26, 12),
};
const PULSE = ["purpose", "pace", "speak-up", "support", "workload"];
const open: OpenRound = {
  id: ROUND,
  kind: "pulse",
  cards: PULSE,
  openedAt: Date.UTC(2026, 10, 27, 9),
  deadline: Date.UTC(2026, 11, 4, 11),
  answers: 2,
};
const result = (card: string, good: number, meh: number, bad: number): CardResult => ({
  card,
  good,
  meh,
  bad,
  spread: spreadOf({ good, meh, bad }),
});
const closed = (id: string, results: CardResult[], at: number): ClosedRound => ({
  id,
  kind: "pulse",
  state: "closed",
  cards: results.map((each) => each.card),
  openedAt: at - DAY,
  closedAt: at,
  answers: 7,
  results,
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** The Worker: the team for the page, and the given answer for a pulse's answer. */
function serve(answer: { status: number; body: unknown } = { status: 200, body: { ok: true } }) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url.endsWith("/pulse")) return new Response(JSON.stringify(answer.body), { status: answer.status });
    return new Response(JSON.stringify({ team }), { status: 200 });
  });
}

const sync = (role: "admin" | "member", round: OpenRound | null, history: ClosedRound[] = []) =>
  ({
    type: "sync",
    protocolVersion: PROTOCOL_VERSION,
    serverNow: Date.now(),
    team,
    here: 2,
    names: [],
    you: { role },
    round,
    history,
    actions: [],
    seq: 3,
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

test("a running pulse: until when and how many, never who; a member's next step is to answer it", async () => {
  serve();
  const socket = await enter(`/t/${TEAM}`, sync("member", open));
  await screen.findByRole("heading", { level: 1, name: "Team Nord" });
  expect(sentence()).toMatch(/^Puls läuft bis Freitag, 4\. Dezember um \d\d:00$/);
  // the view's one Spur: the count, its share of the team's size, and the words
  const spur = document.querySelector<HTMLElement>(".sb-spur");
  expect(spur?.textContent).toBe("2 von 7 haben geantwortet");
  expect(spur?.querySelector(".sb-spur__line")).toBeTruthy();
  expect(Number(spur?.style.getPropertyValue("--sb-value"))).toBeCloseTo(2 / 7);
  expect(document.querySelector("[data-sb-view]")?.getAttribute("data-sb-view-type")).toBe("overview");
  expect(primary()?.textContent).toBe("Puls beantworten");
  expect(primary()?.getAttribute("href")).toBe(`/t/${TEAM}/puls`);
  // the link moved into the room's head
  expect(screen.getByRole("button", { name: "Link kopieren" }).className).not.toContain("sb-primary-action");
  socket.tell({ type: "round.progress", roundId: ROUND, answers: 8 });
  expect(await screen.findByText("8 von 7 haben geantwortet")).toBeTruthy();
  expect(screen.getByText(/Mehr Antworten als Personen im Team/)).toBeTruthy();
  // more answers than people: no share of a fixed whole, so no line
  expect(document.querySelector(".sb-spur")).toBeNull();
});

test("the moderation closes a running pulse, and the dialog says when too few answered", async () => {
  serve();
  await enter(`/t/${TEAM}`, sync("admin", open), true);
  await screen.findByRole("heading", { level: 1, name: "Team Nord" });
  expect(primary()?.textContent).toBe("Jetzt schließen");
  expect(screen.getByRole("link", { name: "Selbst antworten" })).toBeTruthy();
  expect(document.getElementById("app-dlg-close")?.textContent).toContain(
    "Bisher haben erst 2 geantwortet. Unter drei Antworten zeigt PulseBeam nichts und hebt nichts auf.",
  );
});

test("the moderation starts a pulse: the pulse's cards are preselected, at most five, at least one", async () => {
  serve();
  const socket = await enter(`/t/${TEAM}`, sync("admin", null), true);
  await screen.findByRole("heading", { level: 1, name: "Team Nord" });
  expect(primary()?.textContent).toBe("Puls starten");
  fireEvent.click(primary()!);
  expect(await screen.findByRole("heading", { level: 1, name: "Puls starten" })).toBeTruthy();
  const box = (name: string) => screen.getByRole("checkbox", { name }) as HTMLInputElement;
  expect(["Ziel", "Tempo", "Offen reden", "Unterstützung", "Belastung"].every((name) => box(name).checked)).toBe(true);
  expect(box("Qualität").checked).toBe(false);
  // a sixth is refused with its reason
  fireEvent.click(box("Qualität"));
  expect(box("Qualität").checked).toBe(false);
  expect(screen.getByText("Mehr als 5 Fragen gehen nicht. Nimm erst eine andere heraus.")).toBeTruthy();
  fireEvent.click(box("Belastung"));
  fireEvent.click(box("Qualität"));
  fireEvent.change(screen.getByLabelText("Läuft"), { target: { value: "2" } });
  fireEvent.click(screen.getByRole("button", { name: "Puls starten" }));
  await waitFor(() =>
    expect(socket.sent.at(-1)).toMatchObject({
      type: "admin.pulse.start",
      days: 2,
      cards: ["purpose", "pace", "quality", "speak-up", "support"],
      roundId: expect.stringMatching(/^[0-9a-f]{32}$/),
    }),
  );
  // back in the room
  expect(await screen.findByRole("heading", { level: 1, name: "Team Nord" })).toBeTruthy();
});

test("starting asks for at least one card", async () => {
  serve();
  await enter(`/t/${TEAM}/puls/neu`, sync("admin", null), true);
  await screen.findByRole("heading", { level: 1, name: "Puls starten" });
  for (const name of ["Ziel", "Tempo", "Offen reden", "Unterstützung", "Belastung"]) {
    fireEvent.click(screen.getByRole("checkbox", { name }));
  }
  fireEvent.click(screen.getByRole("button", { name: "Puls starten" }));
  expect(await screen.findByText("Wähl mindestens eine Frage.")).toBeTruthy();
});

test("a member cannot reach the start of a pulse", async () => {
  serve();
  await enter(`/t/${TEAM}/puls/neu`, sync("member", null));
  expect(await screen.findByText("Einen Puls startet die Moderation.")).toBeTruthy();
});

test("answering: one card per step, a step must be chosen, the answer goes out with the session key", async () => {
  const fetched = serve();
  const socket = await enter(`/t/${TEAM}/puls`, sync("member", open));
  expect(await screen.findByRole("heading", { level: 1, name: "Puls beantworten" })).toBeTruthy();
  expect(document.querySelector("[data-sb-view]")?.getAttribute("data-sb-view-type")).toBe("flow");
  expect(screen.getByText("Frage 1 von 5 · Ziel")).toBeTruthy();
  expect(screen.getByRole("heading", { level: 2, name: "Ziel" })).toBeTruthy();
  // no step chosen: the action waits and says so; pressed, it gives the reason, and nothing goes on
  expect(primary()?.hasAttribute("data-sb-waiting")).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Erst eine Stufe wählen" }));
  expect(await screen.findByText("Wähl eine der drei Stufen.")).toBeTruthy();
  const steps = ["Gut", "Schlecht", "Geht so", "Gut", "Schlecht"];
  for (const [index, step] of steps.entries()) {
    fireEvent.click(screen.getByRole("radio", { name: step }));
    const label = index === steps.length - 1 ? "Absenden" : `Weiter: Frage ${index + 2}`;
    fireEvent.click(screen.getByRole("button", { name: label }));
  }
  expect(await screen.findByRole("heading", { level: 1, name: "Danke" })).toBeTruthy();
  const call = fetched.mock.calls.find(([url]) => String(url).endsWith("/pulse"));
  const body = JSON.parse(String(call?.[1]?.body)) as Record<string, unknown>;
  const sessionKey = useTeams.getState().teams.find((known) => known.id === TEAM)?.sessionKey;
  expect(body).toEqual({
    sessionKey,
    roundId: ROUND,
    values: { purpose: "good", pace: "bad", "speak-up": "meh", support: "good", workload: "bad" },
  });
  // nothing of it went over the socket
  expect(socket.sent.map((frame) => frame.type)).toEqual(["join"]);
  // the browser knows that it answered, not what
  expect(useTeams.getState().answered).toEqual([ROUND]);
  expect(localStorage.getItem("pulsebeam-teams")).not.toContain('"bad"');
  fireEvent.click(screen.getByRole("link", { name: "Zurück zum Team" }));
  await screen.findByRole("heading", { level: 1, name: "Team Nord" });
  expect(primary()?.textContent).toBe("Antwort ändern");
  expect(screen.getByText("Du hast geantwortet. Bis zur Frist kannst du deine Antwort ändern.")).toBeTruthy();
});

test("an answer to a pulse that closed meanwhile says so and keeps the choices", async () => {
  serve({ status: 409, body: { error: "ROUND_NOT_OPEN" } });
  await enter(`/t/${TEAM}/puls`, sync("member", { ...open, cards: ["purpose"] }));
  await screen.findByRole("heading", { level: 1, name: "Puls beantworten" });
  fireEvent.click(screen.getByRole("radio", { name: "Gut" }));
  fireEvent.click(screen.getByRole("button", { name: "Absenden" }));
  expect(await screen.findByText("Dieser Puls ist schon geschlossen. Deine Antwort zählt nicht mehr.")).toBeTruthy();
  expect((screen.getByRole("radio", { name: "Gut" }) as HTMLInputElement).checked).toBe(true);
});

test("no pulse running: the flow says so", async () => {
  serve();
  await enter(`/t/${TEAM}/puls`, sync("member", null));
  expect(await screen.findByRole("heading", { level: 1, name: "Gerade läuft kein Puls." })).toBeTruthy();
});

test("starting a new pulse while on the answer page clears a previous validation error", async () => {
  serve();
  const socket = await enter(`/t/${TEAM}/puls`, sync("member", open));
  await screen.findByRole("heading", { level: 1, name: "Puls beantworten" });
  fireEvent.click(screen.getByRole("button", { name: "Erst eine Stufe wählen" }));
  expect(await screen.findByText("Wähl eine der drei Stufen.")).toBeTruthy();
  const nextRound: OpenRound = { ...open, id: "99".repeat(16) };
  socket.tell(sync("member", nextRound));
  await waitFor(() => expect(screen.queryByText("Wähl eine der drei Stufen.")).toBeNull());
});

test("the last pulse in the room: its date, its least agreed card and the way to its result", async () => {
  serve();
  const round = closed(ROUND, [result("pace", 6, 1, 0), result("speak-up", 3, 0, 3)], Date.UTC(2026, 10, 20, 12));
  await enter(`/t/${TEAM}`, sync("member", null, [round]));
  await screen.findByRole("heading", { level: 1, name: "Team Nord" });
  expect(sentence()).toBe("Letzter Puls vom 20.11.2026");
  expect(screen.getByText(/7 Antworten · Am uneinigsten: Offen reden/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Ergebnis ansehen" }).getAttribute("href")).toBe(`/t/${TEAM}/runde/${ROUND}`);
  expect(screen.getByRole("heading", { level: 2, name: "Runden" })).toBeTruthy();
});

test("a discarded pulse says that nothing was kept", async () => {
  serve();
  const round: ClosedRound = { ...closed(ROUND, [], Date.UTC(2026, 10, 20)), state: "discarded", answers: 2 };
  await enter(`/t/${TEAM}`, sync("member", null, [round]));
  await screen.findByRole("heading", { level: 1, name: "Team Nord" });
  expect(sentence()).toBe("Zu wenige Antworten, nichts gespeichert");
});

test("a result: least agreed first, sums as numbers, the spread as a word, the move since the round before", async () => {
  serve();
  const before = closed(EARLIER, [result("pace", 0, 2, 5)], Date.UTC(2026, 10, 6, 12));
  const round = closed(ROUND, [result("pace", 6, 1, 0), result("speak-up", 3, 0, 3)], Date.UTC(2026, 10, 20, 12));
  await enter(`/t/${TEAM}/runde/${ROUND}`, sync("member", null, [before, round]));
  expect(await screen.findByRole("heading", { level: 1, name: "Ergebnis" })).toBeTruthy();
  expect(document.querySelector("[data-sb-view]")?.getAttribute("data-sb-view-type")).toBe("result");
  const cards = [...document.querySelectorAll(".app-result__title")].map((title) => title.textContent);
  expect(cards).toEqual(["Offen redenuneinig", "Tempoeinig"]);
  const pace = document.querySelectorAll(".app-result__card")[1]!;
  expect([...pace.querySelectorAll(".app-share__count")].map((count) => count.textContent)).toEqual(["6", "1", "0"]);
  expect(pace.querySelector(".app-result__change")?.textContent).toBe("besser als zuletzt");
  expect(document.querySelectorAll(".app-result__card")[0]?.querySelector(".app-result__change")?.textContent).toBe(
    "zum ersten Mal gefragt",
  );
  expect(primary()?.textContent).toBe("Als Markdown sichern");
});
