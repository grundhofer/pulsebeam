// What the end-to-end tests share: teams that exist on the Worker behind the built app, and a browser that knows
// teams, as one that was in them before. From IdeaBeam's tests/app.ts (docs/HERKUNFT.md), cut down to stage 1.
import { randomBytes, randomInt } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";

const product = JSON.parse(readFileSync(new URL("../sebaro.product.json", import.meta.url), "utf8")) as { id: string };
const STORE = `${product.id}-teams`;

const hex = (bytes: number) => randomBytes(bytes).toString("hex");

export const TEAM_NAME = "Team Nord";
/** A name of the full length a team takes: 60 characters. */
export const LONG_NAME = "Plattform-Team Zahlungsverkehr, Abrechnung und Mahnwesen Süd";

export type Known = { id: string; name: string; adminToken?: string; visited?: string };

/** Two teams a browser knows. They need not exist on the Worker: the list of teams is the browser's own. */
export const KNOWN: Known[] = [
  { id: "a".repeat(64), name: TEAM_NAME, visited: "2026-10-12T08:00:00.000Z" },
  { id: "b".repeat(64), name: LONG_NAME, adminToken: "c".repeat(32), visited: "2026-10-08T15:30:00.000Z" },
];

/** Puts teams into the storage of the page that is open, the first one visited last. The app reads them when it
 *  loads: reload or go on to another address after it. */
export async function know(page: Page, teams: Known[] = KNOWN) {
  const state = {
    teams: teams.map(({ id, name, visited }) => ({
      id,
      name,
      sessionKey: hex(16),
      visited: visited ?? "2026-10-10T08:00:00.000Z",
    })),
    adminTokens: Object.fromEntries(
      teams.flatMap((team) => (team.adminToken === undefined ? [] : [[team.id, team.adminToken]])),
    ),
  };
  const stored = JSON.stringify({ state, version: 1 });
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [STORE, stored] as const);
}

type Stored = { teams?: Array<{ id: string; name: string }>; adminTokens?: Record<string, string> };
const storedState = (page: Page) =>
  page.evaluate((key) => (JSON.parse(localStorage.getItem(key) ?? "{}").state ?? {}) as Stored, STORE);

/** The teams the app has stored, by name. */
export const stored = async (page: Page) => ((await storedState(page)).teams ?? []).map((team) => team.name);

/** The admin tokens the app has stored, by team. */
export const storedTokens = async (page: Page) => (await storedState(page)).adminTokens ?? {};

// Making teams is limited per client address, ten a minute, and outside Cloudflare nothing sets cf-connecting-ip:
// every page of the suite would draw from one bucket and the suite would throttle itself. So a page that makes
// teams says an address of its own; the limit itself stays in force (apps/worker/test/http.test.ts tests it).
export async function ownAddress(page: Page) {
  await page.setExtraHTTPHeaders({ "cf-connecting-ip": `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}` });
}

/** A team on the Worker, made from the page that is open. */
export async function makeTeam(
  page: Page,
  body: { name?: string; catalogue?: "team" | "devex"; size?: number } = {},
): Promise<{ teamId: string; adminToken: string }> {
  // the request is the page's own: a page that is nowhere yet goes to the app first
  if (!page.url().startsWith("http")) await page.goto("/");
  await ownAddress(page);
  return page.evaluate(
    async (request) => {
      const response = await fetch("/api/teams", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(request),
      });
      if (!response.ok) throw new Error(`the team was not made: ${response.status}`);
      return (await response.json()) as { teamId: string; adminToken: string };
    },
    { name: TEAM_NAME, catalogue: "team" as const, size: 7, ...body },
  );
}

/** The room of a team, as a member (the team's link) or as its moderation (the moderation link). Resolves once the
 *  room stands. */
export async function enter(page: Page, teamId: string, adminToken?: string) {
  await page.goto(adminToken === undefined ? `/t/${teamId}` : `/t/${teamId}#admin=${adminToken}`);
  await page.locator(".app-state__sentence").waitFor();
}

/** The cards the pulse of a Team-Check asks, in the catalogue's order. */
export const PULSE_CARDS = ["purpose", "pace", "speak-up", "support", "workload"];

/** Starts a pulse in a team as its moderation would, over a socket of the page that is open, and gives its round id.
 *  For screens and tests that need a pulse without walking through its start. */
export async function startPulse(page: Page, teamId: string, adminToken: string, cards = PULSE_CARDS) {
  return page.evaluate(
    async ({ teamId, adminToken, cards, roundId, sessionKey, opId }) => {
      const ws = new WebSocket(`${location.origin.replace("http", "ws")}/api/teams/${teamId}/ws`);
      await new Promise<void>((resolve, reject) => {
        ws.addEventListener("open", () => resolve());
        ws.addEventListener("error", () => reject(new Error("no socket")));
      });
      const acked = new Promise<void>((resolve, reject) =>
        ws.addEventListener("message", (event) => {
          const frame = JSON.parse(String(event.data)) as { type: string; opId?: string };
          if (frame.opId !== opId) return;
          if (frame.type === "ack") resolve();
          else reject(new Error(`the pulse did not start: ${String(event.data)}`));
        }),
      );
      ws.send(JSON.stringify({ type: "join", sessionKey, adminToken }));
      ws.send(JSON.stringify({ type: "admin.pulse.start", opId, roundId, days: 3, cards }));
      await acked;
      ws.close();
      return roundId;
    },
    { teamId, adminToken, cards, roundId: hex(16), sessionKey: hex(16), opId: hex(16) },
  );
}

/** Answers a pulse from the page that is open, as a browser of its own would (a fresh session key each time). */
export async function answerPulse(page: Page, teamId: string, roundId: string, level: "good" | "meh" | "bad") {
  await ownAddress(page);
  const status = await page.evaluate(
    async ({ teamId, roundId, values, sessionKey }) => {
      const response = await fetch(`/api/teams/${teamId}/pulse`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionKey, roundId, values }),
      });
      return response.status;
    },
    {
      teamId,
      roundId,
      values: Object.fromEntries(PULSE_CARDS.map((card) => [card, level])),
      sessionKey: hex(16),
    },
  );
  if (status !== 200) throw new Error(`the answer was not taken: ${status}`);
}

/** The catalogue's cards of a Team-Check, in its order. */
export const TEAM_CARDS = [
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

type Driver = {
  /** Starts a check as the moderation would and gives its round id. */
  start(): Promise<string>;
  /** People who vote on the card shown, one socket each; the sockets stay open, so their votes count. */
  vote(roundId: string, card: string, levels: Array<"good" | "meh" | "bad">): Promise<void>;
  /** A command of the moderation, answered with its ack. */
  admin(command: Record<string, unknown>): Promise<void>;
  close(): Promise<void>;
};

/** Drives a team's check from a page of its own in the same browser: the moderation's socket and the voters' sockets
 *  live there and stay open while the screen or test looks at the room in `page`. A vote lives in its socket (PLAN.md
 *  3.2): a voter's socket that closed would take its vote along. */
export async function checkDriver(page: Page, teamId: string, adminToken: string): Promise<Driver> {
  const helper = await page.context().newPage();
  await helper.goto("/lizenzen");
  await helper.evaluate(
    ({ teamId, adminToken }) => {
      const hex = () =>
        [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
      const open = async (join: Record<string, unknown>) => {
        const ws = new WebSocket(`${location.origin.replace("http", "ws")}/api/teams/${teamId}/ws`);
        await new Promise<void>((resolve, reject) => {
          ws.addEventListener("open", () => resolve());
          ws.addEventListener("error", () => reject(new Error("no socket")));
        });
        const synced = new Promise<void>((resolve) =>
          ws.addEventListener("message", (event) => {
            if ((JSON.parse(String(event.data)) as { type: string }).type === "sync") resolve();
          }),
        );
        ws.send(JSON.stringify({ type: "join", sessionKey: hex(), ...join }));
        await synced;
        return ws;
      };
      const ask = (ws: WebSocket, command: Record<string, unknown>) =>
        new Promise<void>((resolve, reject) => {
          const opId = hex();
          ws.addEventListener("message", (event) => {
            const frame = JSON.parse(String(event.data)) as { type: string; opId?: string };
            if (frame.opId !== opId) return;
            if (frame.type === "ack") resolve();
            else reject(new Error(`refused: ${String(event.data)}`));
          });
          ws.send(JSON.stringify({ ...command, opId }));
        });
      const sockets: WebSocket[] = [];
      let admin: WebSocket | null = null;
      Object.assign(window, {
        pb: {
          hex,
          async admin(command: Record<string, unknown>) {
            admin ??= await open({ adminToken });
            await ask(admin, command);
          },
          async vote(roundId: string, card: string, levels: string[]) {
            for (const level of levels) {
              const ws = await open({});
              sockets.push(ws);
              await ask(ws, { type: "check.vote", roundId, card, level });
            }
          },
        },
      });
    },
    { teamId, adminToken },
  );
  type Pb = {
    hex(): string;
    admin(command: Record<string, unknown>): Promise<void>;
    vote(roundId: string, card: string, levels: string[]): Promise<void>;
  };
  return {
    async start() {
      return helper.evaluate(async () => {
        const driver = (window as unknown as { pb: Pb }).pb;
        const roundId = driver.hex();
        await driver.admin({ type: "admin.check.start", roundId });
        return roundId;
      });
    },
    async vote(roundId, card, levels) {
      await helper.evaluate(
        ({ roundId, card, levels }) => (window as unknown as { pb: Pb }).pb.vote(roundId, card, levels),
        { roundId, card, levels },
      );
    },
    async admin(command) {
      await helper.evaluate((command) => (window as unknown as { pb: Pb }).pb.admin(command), command);
    },
    async close() {
      await helper.close();
    },
  };
}

/** A team with a history (stage 4): two pulses with four answers each, then a check of three cards, „Qualität“ (no
 *  card of the pulse) among them and „Tempo“ with too few votes, with one action. Made over sockets and requests of
 *  the page that is open and a page beside it, as the moderation and the team would. */
export async function makeHistory(page: Page) {
  const { teamId, adminToken } = await makeTeam(page);
  const driver = await checkDriver(page, teamId, adminToken);
  const pulses: Array<Array<"good" | "meh" | "bad">> = [
    ["good", "good", "meh", "bad"],
    ["good", "meh", "meh", "bad"],
  ];
  for (const levels of pulses) {
    const roundId = await startPulse(page, teamId, adminToken);
    for (const level of levels) await answerPulse(page, teamId, roundId, level);
    await driver.admin({ type: "admin.pulse.close", roundId });
  }
  const roundId = await driver.start();
  await driver.vote(roundId, "purpose", ["good", "bad", "bad", "meh"]);
  await driver.admin({ type: "admin.check.reveal", roundId, card: "purpose" });
  await driver.admin({ type: "admin.action.set", roundId, card: "purpose", text: "Ziele im Planning vorlesen" });
  await driver.admin({ type: "admin.check.card", roundId, card: "pace" });
  await driver.vote(roundId, "pace", ["good", "meh"]);
  await driver.admin({ type: "admin.check.reveal", roundId, card: "pace" });
  await driver.admin({ type: "admin.check.card", roundId, card: "quality" });
  await driver.vote(roundId, "quality", ["good", "good", "good", "meh"]);
  await driver.admin({ type: "admin.check.reveal", roundId, card: "quality" });
  await driver.admin({ type: "admin.check.end", roundId });
  await driver.close();
  return { teamId, adminToken };
}
