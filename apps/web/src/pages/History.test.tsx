import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import {
  PROTOCOL_VERSION,
  spreadOf,
  type Action,
  type CardResult,
  type ClosedRound,
  type ServerEvent,
  type TeamInfo,
} from "@pulsebeam/shared";
import { useTeams } from "../store/teams";
import { renderApp } from "../test-app";
import { fakeSockets, nextSocket } from "../test-socket";

const TEAM = "ab".repeat(32);
const TOKEN = "cd".repeat(16);
const DAY = 24 * 60 * 60 * 1000;
const team: TeamInfo = {
  id: TEAM,
  name: "Team Nord",
  catalogue: "team",
  size: 7,
  createdAt: Date.UTC(2026, 9, 1),
  deleteAt: Date.UTC(2027, 4, 26, 12),
};
const PULSE = ["purpose", "pace", "speak-up", "support", "workload"];
const result = (card: string, good: number, meh: number, bad: number): CardResult => ({
  card,
  good,
  meh,
  bad,
  spread: spreadOf({ good, meh, bad }),
});
const at = (day: number) => new Date(2026, 9, day, 12).getTime();
const pulseA: ClosedRound = {
  id: "1".repeat(32),
  kind: "pulse",
  state: "closed",
  cards: PULSE,
  openedAt: at(5) - DAY,
  closedAt: at(5),
  answers: 5,
  results: PULSE.map((card) => result(card, 3, 1, 1)),
};
const pulseB: ClosedRound = { ...pulseA, id: "2".repeat(32), openedAt: at(19) - DAY, closedAt: at(19), answers: 6 };
const check: ClosedRound = {
  id: "3".repeat(32),
  kind: "check",
  state: "closed",
  cards: ["purpose", "pace", "quality"],
  openedAt: at(26) - 3600_000,
  closedAt: at(26),
  answers: 6,
  results: [result("purpose", 1, 2, 3), result("quality", 4, 1, 1)],
};
const actions: Action[] = [
  { round: check.id, card: "purpose", text: "Ziele im Planning vorlesen", done: true, createdAt: at(26) },
  { round: check.id, card: "quality", text: "Review-Regel aufschreiben", done: false, createdAt: at(26) },
];

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function serve() {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ team }), { status: 200 }));
}

const sync = (history: ClosedRound[], withActions: Action[] = [], info: TeamInfo = team) =>
  ({
    type: "sync",
    protocolVersion: PROTOCOL_VERSION,
    serverNow: Date.now(),
    team: info,
    here: 1,
    names: [],
    you: { role: "member" },
    round: null,
    history,
    actions: withActions,
    seq: 3,
  }) satisfies ServerEvent;

async function enter(path: string, first: ServerEvent, admin = false) {
  serve();
  fakeSockets();
  if (admin) useTeams.getState().keepToken(TEAM, TOKEN);
  renderApp(path);
  const socket = await nextSocket(0);
  socket.tell(first);
  return socket;
}

test("two pulses and a check: one row per question, the newest round on the left, sums only", async () => {
  await enter(`/t/${TEAM}/verlauf`, sync([pulseA, pulseB, check], actions));
  await screen.findByRole("heading", { level: 1, name: "Verlauf" });
  expect(document.querySelector("[data-sb-view]")?.getAttribute("data-sb-view-type")).toBe("history");
  expect(document.querySelector(".app-state__sentence")?.textContent).toBe("3 Runden seit 05.10.2026");
  expect(document.title).toContain("Verlauf · Team Nord");
  const table = screen.getByRole("table", { name: "Verlauf je Frage" });
  const heads = within(table)
    .getAllByRole("columnheader")
    .map((head) => head.querySelector(".app-history__round")?.textContent ?? head.textContent);
  expect(heads).toEqual(["Frage", "Check vom 26.10.2026", "Puls vom 19.10.2026", "Puls vom 05.10.2026"]);
  const rows = within(table)
    .getAllByRole("rowheader")
    .map((head) => head.textContent);
  expect(rows).toEqual(["Ziel", "Tempo", "Qualität", "Offen reden", "Unterstützung", "Belastung"]);
  // „Qualität“ is no card of the pulse: it stands at the check's date alone
  const quality = within(table).getByRole("rowheader", { name: "Qualität" }).closest("tr");
  const cells = [...(quality?.querySelectorAll("td") ?? [])].map((cell) => cell.textContent);
  expect(cells).toEqual(["4 · 1 · 14 gut, 1 geht so, 1 schlechteinig", "–nicht gefragt", "–nicht gefragt"]);
  // „Tempo“ had too few votes in the check
  const pace = within(table).getByRole("rowheader", { name: "Tempo" }).closest("tr");
  expect(pace?.querySelector("td")?.textContent).toBe("zu wenige");
  // the cards no round asked are named
  expect(screen.getByText(/^Noch nie gefragt: Zusammenarbeit, Mitsprache, Lernen und Spaß$/)).toBeTruthy();
  // the actions with their state, read only
  expect(screen.getByText("Ziele im Planning vorlesen").closest("li")?.textContent).toContain("Erledigt");
  expect(screen.getByText("Review-Regel aufschreiben").closest("li")?.textContent).toContain("Offen");
  expect(document.querySelectorAll(".app-actions input")).toHaveLength(0);
  // a history has no primary action; saving is outlined
  expect(document.querySelector(".sb-primary-action")).toBeNull();
  expect(screen.getByRole("button", { name: "Verlauf als Markdown sichern" }).className).toBe("sb-secondary-action");
  // the scrolling box is named and can take the focus
  const box = table.closest(".sb-table-wrap");
  expect(box?.getAttribute("role")).toBe("region");
  expect(box?.getAttribute("tabindex")).toBe("0");
});

test("saving the history hands over a Markdown file with only sums", async () => {
  const made: Blob[] = [];
  vi.stubGlobal("URL", { ...URL, createObjectURL: (blob: Blob) => (made.push(blob), "blob:x"), revokeObjectURL() {} });
  await enter(`/t/${TEAM}/verlauf`, sync([pulseA, check], actions));
  fireEvent.click(await screen.findByRole("button", { name: "Verlauf als Markdown sichern" }));
  expect(made).toHaveLength(1);
  const text = await made[0]?.text();
  expect(text).toContain("# Team Nord · Verlauf");
  expect(text).toContain("## Qualität\n\n- Check vom 26.10.2026: 4 gut, 1 geht so, 1 schlecht · einig\n");
  expect(text).toContain("- Check vom 26.10.2026: zu wenige Antworten, nichts gespeichert");
  expect(text).toContain("- [x] Ziele im Planning vorlesen (Ziel · Check vom 26.10.2026)");
});

test("without a round that is over: „Noch kein Verlauf“ and the way back", async () => {
  await enter(`/t/${TEAM}/verlauf`, sync([]));
  await screen.findByRole("heading", { level: 1, name: "Verlauf" });
  expect(document.querySelector("[data-sb-view]")?.getAttribute("data-sb-view-type")).toBe("state-empty");
  expect(document.querySelector(".app-state__sentence")?.textContent).toBe("Noch kein Verlauf");
  expect(document.querySelector(".sb-primary-action")?.textContent).toBe("Zurück zum Team");
});

test("a pulse with too few answers stands in the history as „zu wenige“", async () => {
  const discarded: ClosedRound = { ...pulseB, state: "discarded", answers: 2, results: [] };
  await enter(`/t/${TEAM}/verlauf`, sync([pulseA, discarded]));
  await screen.findByRole("table");
  expect(
    screen.getByText("Davon 1 mit Ergebnis. Runden mit weniger als drei Antworten stehen als „zu wenige“ darin."),
  ).toBeTruthy();
  const purpose = screen.getByRole("rowheader", { name: "Ziel" }).closest("tr");
  expect(purpose?.querySelector("td")?.textContent).toBe("zu wenige");
});

test("the room leads to the history and names the rhythm, the next pulse and the calendar file", async () => {
  const cadence = { start: "2026-11-30", every: 2, at: 600, zone: "Europe/Berlin", setAt: at(1) };
  await enter(`/t/${TEAM}`, sync([pulseA], [], { ...team, cadence }));
  await screen.findByRole("heading", { level: 1, name: "Team Nord" });
  expect(screen.getByRole("link", { name: "Verlauf ansehen" }).getAttribute("href")).toBe(`/t/${TEAM}/verlauf`);
  const area = screen.getByRole("heading", { level: 2, name: "Takt" }).closest("section");
  expect(area?.textContent).toContain("Alle 2 Wochen am Montag um 10:00");
  expect(screen.getByRole("button", { name: "Kalenderdatei sichern" }).className).toBe("sb-secondary-action");
  // a member cannot change it
  expect(screen.queryByRole("link", { name: "Takt ändern" })).toBeNull();
  expect(document.querySelector(".app-state")?.textContent).toMatch(/Nächster Puls: \w+, \d+\. \w+ um \d\d:\d\d/);
});

test("the calendar file carries the team's link and never the moderation's token", async () => {
  const made: Blob[] = [];
  vi.stubGlobal("URL", { ...URL, createObjectURL: (blob: Blob) => (made.push(blob), "blob:x"), revokeObjectURL() {} });
  const cadence = { start: "2026-11-30", every: 2, at: 600, zone: "Europe/Berlin", setAt: at(1) };
  await enter(`/t/${TEAM}`, sync([], [], { ...team, cadence }), true);
  fireEvent.click(await screen.findByRole("button", { name: "Kalenderdatei sichern" }));
  const text = (await made[0]?.text()) ?? "";
  expect(made[0]?.type).toBe("text/calendar;charset=utf-8");
  expect(text.replace(/\r\n /g, "")).toContain(`URL:${location.origin}/t/${TEAM}\r\n`);
  expect(text).toContain("SUMMARY:PulseBeam: Puls von Team Nord");
  expect(text).toContain("RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO");
  expect(text).not.toContain(TOKEN);
  expect(text).not.toMatch(/admin/i);
});

test("without a rhythm a member sees no area for it; the moderation is offered to set one", async () => {
  await enter(`/t/${TEAM}`, sync([]));
  await screen.findByRole("heading", { level: 1, name: "Team Nord" });
  expect(screen.queryByRole("heading", { level: 2, name: "Takt" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Kalenderdatei sichern" })).toBeNull();
});

test("the moderation sets the rhythm: weekday, every how many weeks, time, in this device's zone", async () => {
  const socket = await enter(`/t/${TEAM}/takt`, { ...sync([]), you: { role: "admin" } }, true);
  await screen.findByRole("heading", { level: 1, name: "Takt des Pulses" });
  expect(document.querySelector("[data-sb-view]")?.getAttribute("data-sb-view-type")).toBe("form");
  fireEvent.change(screen.getByLabelText("Wochentag"), { target: { value: "3" } });
  fireEvent.change(screen.getByLabelText("Wie oft"), { target: { value: "1" } });
  fireEvent.change(screen.getByLabelText("Uhrzeit"), { target: { value: "09:30" } });
  expect(screen.getByText(/^In der Zeitzone .+\. Der erste Termin: Mittwoch, /)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Sichern" }));
  const sent = socket.sent.find((frame) => frame.type === "admin.team.update");
  expect(sent).toMatchObject({
    type: "admin.team.update",
    update: { cadence: { every: 1, at: 9 * 60 + 30, zone: Intl.DateTimeFormat().resolvedOptions().timeZone } },
  });
  const start = sent?.type === "admin.team.update" ? sent.update.cadence?.start : undefined;
  expect(new Date(`${start}T12:00:00Z`).getUTCDay()).toBe(3);
  await screen.findByRole("heading", { level: 1, name: "Team Nord" });
});

test("an empty time is refused in place; a member gets a sentence instead of the form", async () => {
  await enter(`/t/${TEAM}/takt`, { ...sync([]), you: { role: "admin" } }, true);
  await screen.findByRole("heading", { level: 1, name: "Takt des Pulses" });
  fireEvent.change(screen.getByLabelText("Uhrzeit"), { target: { value: "" } });
  fireEvent.click(screen.getByRole("button", { name: "Sichern" }));
  expect(await screen.findByText("Uhrzeit fehlt.")).toBeTruthy();
});

test("a member who opens the form is told who sets the rhythm", async () => {
  await enter(`/t/${TEAM}/takt`, sync([]));
  expect(await screen.findByText("Den Takt legt die Moderation fest.")).toBeTruthy();
  expect(document.querySelector("[data-sb-view]")?.getAttribute("data-sb-view-type")).toBe("state-error");
});
