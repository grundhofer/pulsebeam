// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

// From IdeaBeam's test/helpers.ts (docs/HERKUNFT.md), cut down to a team.

import { env, SELF } from "cloudflare:test";
import { expect } from "vitest";
import {
  generateHexId,
  generateSessionKey,
  parseServerEvent,
  type CreateTeamResponse,
  type RejectCode,
  type ServerEvent,
  type Sync,
} from "@pulsebeam/shared";
import { teamStub } from "../src/team-stub.js";

// The create route is rate limited per client IP. Real requests
// always carry cf-connecting-ip (Cloudflare sets it at the edge); SELF.fetch
// does not, so every test would otherwise share one bucket and the suite would
// throttle itself. Give each caller its own address — the limiter stays fully
// enforced, and a dedicated test hammers a single IP on purpose.
let ipCounter = 0;
export function freshIp(): string {
  ipCounter += 1;
  return `203.0.113.${ipCounter % 254}.${Math.floor(ipCounter / 254)}`;
}

export function ipHeaders(ip = freshIp()): Record<string, string> {
  return { "cf-connecting-ip": ip };
}

export function postTeam(body: unknown, ip?: string): Promise<Response> {
  return SELF.fetch("https://example.com/api/teams", {
    method: "POST",
    headers: { "content-type": "application/json", ...ipHeaders(ip) },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

export const TEAM = { name: "Team Nord", catalogue: "team", size: 7 } as const;

export async function createTeam(body: Record<string, unknown> = TEAM): Promise<CreateTeamResponse> {
  const response = await postTeam(body);
  expect(response.status).toBe(200);
  return (await response.json()) as CreateTeamResponse;
}

export interface TestSocket {
  ws: WebSocket;
  events: ServerEvent[];
  /** Frames that are no events: the heartbeat's "pong". */
  other: string[];
  /** Every frame as it arrived, text for text. */
  raw: string[];
  /** Whether the server closed the socket. */
  closed: () => boolean;
  /** Waits until an event matching the predicate has arrived, INCLUDING ones already in the log. */
  waitFor(predicate: (event: ServerEvent, index: number) => boolean): Promise<ServerEvent>;
  /** Like waitFor, but ignores everything already received. */
  waitForNext(predicate: (event: ServerEvent) => boolean): Promise<ServerEvent>;
  /** Waits for a frame that is no event. */
  waitForOther(text: string): Promise<void>;
  send(command: unknown): void;
  sendRaw(frame: string | ArrayBuffer): void;
}

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Opens a socket to the team. A team that does not take it answers with its status instead. */
export async function upgrade(teamId: string): Promise<Response> {
  return SELF.fetch(`https://example.com/api/teams/${teamId}/ws`, { headers: { Upgrade: "websocket" } });
}

export async function connect(teamId: string): Promise<TestSocket> {
  const response = await upgrade(teamId);
  expect(response.status).toBe(101);
  const ws = response.webSocket;
  if (!ws) throw new Error("no websocket on 101 response");
  ws.accept();

  const events: ServerEvent[] = [];
  const other: string[] = [];
  const raw: string[] = [];
  let closed = false;
  ws.addEventListener("message", (event) => {
    raw.push(String(event.data));
    const parsed = parseServerEvent(event.data);
    if (parsed) events.push(parsed);
    else other.push(String(event.data));
  });
  ws.addEventListener("close", () => {
    closed = true;
  });

  async function until<T>(look: () => T | undefined, what: string): Promise<T> {
    const deadline = Date.now() + 2000;
    for (;;) {
      const found = look();
      if (found !== undefined) return found;
      if (Date.now() > deadline) {
        throw new Error(`timed out waiting for ${what}; saw: ${JSON.stringify(events)} and ${JSON.stringify(other)}`);
      }
      await pause(10);
    }
  }

  const socket: TestSocket = {
    ws,
    events,
    other,
    raw,
    closed: () => closed,
    waitFor: (predicate) => until(() => events.find((event, index) => predicate(event, index)), "an event"),
    waitForNext(predicate) {
      const from = events.length;
      return socket.waitFor((event, index) => index >= from && predicate(event));
    },
    async waitForOther(text) {
      await until(() => (other.includes(text) ? true : undefined), `the frame "${text}"`);
    },
    send(command) {
      ws.send(JSON.stringify(command));
    },
    sendRaw(frame) {
      ws.send(frame);
    },
  };
  return socket;
}

/** Somebody in the team's room: a socket that has joined and got its first sync. */
export async function join(
  teamId: string,
  options: { sessionKey?: string; adminToken?: string; name?: string } = {},
): Promise<{ socket: TestSocket; sync: Sync; sessionKey: string }> {
  const socket = await connect(teamId);
  const sessionKey = options.sessionKey ?? generateSessionKey();
  socket.send({
    type: "join",
    sessionKey,
    ...(options.name === undefined ? {} : { name: options.name }),
    ...(options.adminToken === undefined ? {} : { adminToken: options.adminToken }),
  });
  const sync = (await socket.waitFor((event) => event.type === "sync")) as Sync;
  return { socket, sync, sessionKey };
}

/** The team as the server sees it now, asked through a socket that is in it. */
export async function resync(socket: TestSocket): Promise<Sync> {
  socket.send({ type: "resync" });
  return (await socket.waitForNext((event) => event.type === "sync")) as Sync;
}

/** Long enough for a frame that should NOT come to have come. */
export const settle = () => pause(60);

/** The team's object, to look into its storage. */
export function stubOf(teamId: string) {
  const stub = teamStub(env, teamId);
  if (stub === null) throw new Error("the namespace did not take its own id");
  return stub;
}

export type Answer = Extract<ServerEvent, { type: "ack" | "reject" }>;

/** Sends a command under a fresh opId and waits for the team's word on it: the `ack` or the `reject`. */
export async function answer(socket: TestSocket, command: Record<string, unknown>): Promise<Answer> {
  const opId = generateHexId();
  socket.send({ ...command, opId });
  return (await socket.waitFor(
    (event) => (event.type === "ack" || event.type === "reject") && event.opId === opId,
  )) as Answer;
}

/** Like `answer`, in a word: "ack", or the code the command was refused with. */
export async function ask(socket: TestSocket, command: Record<string, unknown>): Promise<"ack" | RejectCode> {
  const said = await answer(socket, command);
  return said.type === "reject" ? said.code : "ack";
}
