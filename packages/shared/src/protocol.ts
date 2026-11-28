// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

import * as z from "zod/mini";
import { hexIdSchema, teamIdSchema } from "./ids.js";
import { sessionKeySchema } from "./session-key.js";

// The schemas are written with `zod/mini`: a check is a function handed to `.check()`, and `z.optional()`,
// `z.nullable()` and `z._default()` wrap a schema. zod's classic build (`import { z } from "zod"`) takes and refuses
// the same, but loads some 10 ms slower, which the Worker pays at every fresh start (IdeaBeam's measurement,
// docs/HERKUNFT.md). ESLint refuses every import of zod but this one. `zod/mini` loads no texts for its errors: every
// message reads „Invalid input“, so nothing may read one.

// zod compiles a fast parser with `new Function` where the runtime allows it, and finds out by trying. The app's
// Content-Security-Policy allows no eval, and a Worker allows none either. So: no attempt.
z.config({ jitless: true });

// The frames browser and worker exchange: small JSON text frames, parsed on both ends with the schemas below, so
// neither side ever acts on a shape it did not expect. Stage 1 (PLAN.md 5) holds the team and who is in its room;
// stage 2 adds the pulse: rounds, how many have answered, and the sums of a closed round. Stage 3 adds the live check:
// the card that is shown, how many have chosen, the sums of a card once it is revealed, and the actions. No frame
// ever carries a single person's answer to anybody but that person (PLAN.md 3.3): answering a pulse is an HTTP
// request of its own, and a vote in the check is answered to the voter's own sockets alone.

// The version of these frames. A deploy disconnects every socket, and a tab that reconnects still runs the old
// script: the worker names its version in every `sync`, and a browser that reads another one asks for a reload
// instead of guessing. Raised with every change a running tab cannot read.
export const PROTOCOL_VERSION = 4;

// The moderation's capability, minted with the team and kept in the creating browser: 128 bits of hex. Anything
// else cannot be one and is refused before it is compared.
export const adminTokenSchema = z.string().check(z.regex(/^[0-9a-f]{32}$/));

/** How long a team's name is at most, in characters as a script counts them, after trimming. */
export const TEAM_NAME_MAX = 60;
export const teamNameSchema = z.string().check(z.trim(), z.minLength(1), z.maxLength(TEAM_NAME_MAX));

/** A display name is optional in PulseBeam (PLAN.md 3.2): it only says who is here in a live check, and it lives in
 *  the socket alone. */
export const DISPLAY_NAME_MAX = 40;
export const displayNameSchema = z.string().check(z.trim(), z.minLength(1), z.maxLength(DISPLAY_NAME_MAX));

// The question catalogues a team can run (PLAN.md 2.5). Their cards are data in packages/catalogs.
export const catalogueIdSchema = z.enum(["team", "devex"]);
export type CatalogueId = z.infer<typeof catalogueIdSchema>;

/** How large a team can say it is. The size is the yardstick for answers in later stages („8 Antworten bei 7 im
 *  Team“, PLAN.md 3.4); below SMALL_TEAM the app says that three answers can give a person away. */
export const TEAM_SIZE_MIN = 2;
export const TEAM_SIZE_MAX = 50;
export const SMALL_TEAM = 5;
export const teamSizeSchema = z.int().check(z.minimum(TEAM_SIZE_MIN), z.maximum(TEAM_SIZE_MAX));

/** How many people can be in a team's room at once (PLAN.md 3.2). */
export const MAX_ONLINE = 30;
/** How large a frame may be, in bytes as it travels. Stage 1's frames are a few hundred bytes. */
export const MAX_FRAME_BYTES = 16 * 1024;

export const roleSchema = z.enum(["admin", "member"]);

// ───────────────────────── the pulse (stage 2, PLAN.md 2.4) ─────────────────────────

/** A card of a catalogue, by its id (packages/catalogs): lower case, digits and dashes. */
export const cardIdSchema = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,39}$/));
/** A round's id: minted by the moderation's browser, so starting a pulse twice (a resend after a reconnect) starts
 *  it once. */
export const roundIdSchema = hexIdSchema;

/** The three steps of every card: gut, geht so, schlecht (PLAN.md 2.1, „Skala“). */
export const levelSchema = z.enum(["good", "meh", "bad"]);
export type Level = z.infer<typeof levelSchema>;

/** How long a pulse runs, in days (PLAN.md 2.1). */
export const PULSE_DAYS_MIN = 1;
export const PULSE_DAYS_MAX = 7;
/** How many cards a pulse asks at most (PLAN.md 2.5: five per catalogue). */
export const PULSE_CARDS_MAX = 5;
/** Below this many answers a round shows nothing and stores nothing (PLAN.md 3.4). */
export const MIN_ANSWERS = 3;
/** How many answers one pulse takes (PLAN.md 3.2). */
export const MAX_PULSE_ANSWERS = 100;
/** How many rounds one team keeps (PLAN.md 3.2). */
export const MAX_ROUNDS = 200;

/** What a round is: a pulse, answered when it suits each one, or a live check, card by card (PLAN.md 2.4). */
export const roundKindSchema = z.enum(["pulse", "check"]);
export type RoundKind = z.infer<typeof roundKindSchema>;

/** How the answers to a card spread (PLAN.md 6): einig, gemischt, uneinig. */
export const spreadSchema = z.enum(["agreed", "mixed", "split"]);
export type Spread = z.infer<typeof spreadSchema>;

/** A person's answers to a pulse: one step per card the pulse asks. */
export const pulseValuesSchema = z.record(cardIdSchema, levelSchema);
export type PulseValues = z.infer<typeof pulseValuesSchema>;

/** The sums of one card of a closed round: how many chose which step, and how they spread. Nothing else is kept. */
export const cardResultSchema = z.object({
  card: cardIdSchema,
  good: z.int().check(z.minimum(0)),
  meh: z.int().check(z.minimum(0)),
  bad: z.int().check(z.minimum(0)),
  spread: spreadSchema,
});
export type CardResult = z.infer<typeof cardResultSchema>;

/** A card of a check that was revealed: its sums, or null when fewer than MIN_ANSWERS had chosen (nothing of it is
 *  kept but that it was asked). */
export const revealedCardSchema = z.object({ card: cardIdSchema, result: z.nullable(cardResultSchema) });
export type RevealedCard = z.infer<typeof revealedCardSchema>;

/** Where a running check stands (PLAN.md 2.4): the card that is shown, whether it is still being chosen or revealed,
 *  and the cards revealed so far, in the order they were shown. */
export const checkStateSchema = z.object({
  card: cardIdSchema,
  phase: z.enum(["voting", "revealed"]),
  revealed: z.array(revealedCardSchema),
});
export type CheckState = z.infer<typeof checkStateSchema>;

/** The round that runs now, as everybody sees it: what it asks, until when, and how many have answered (in a check:
 *  chosen on the card that is shown). No answer of anybody is in it. A check carries where it stands. */
export const openRoundSchema = z.object({
  id: roundIdSchema,
  kind: roundKindSchema,
  cards: z.array(cardIdSchema),
  openedAt: z.int(),
  deadline: z.int(),
  answers: z.int().check(z.minimum(0)),
  check: z.optional(checkStateSchema),
});
export type OpenRound = z.infer<typeof openRoundSchema>;

/** A round that is over. `closed`: it had enough answers, and its sums are kept. `discarded`: it had fewer than
 *  MIN_ANSWERS, and nothing of it is kept but that it was. A check's `cards` are the cards it revealed; one of them
 *  without sums had too few votes. */
export const closedRoundSchema = z.object({
  id: roundIdSchema,
  kind: roundKindSchema,
  state: z.enum(["closed", "discarded"]),
  cards: z.array(cardIdSchema),
  openedAt: z.int(),
  closedAt: z.int(),
  answers: z.int().check(z.minimum(0)),
  results: z.array(cardResultSchema),
});
export type ClosedRound = z.infer<typeof closedRoundSchema>;

// `POST /api/teams/:id/pulse`: one person's answers to the running pulse. Not over the socket: nobody needs to be in
// the room to answer. The session key makes the same browser one answer however often it sends; the team stores
// only a hash of it with the round (PLAN.md 3.2), and the answer of the request says „taken“ and nothing else.
export const pulseAnswerRequestSchema = z.object({
  sessionKey: hexIdSchema,
  roundId: roundIdSchema,
  values: pulseValuesSchema,
});
export type PulseAnswerRequest = z.infer<typeof pulseAnswerRequestSchema>;
/** Why an answer was not taken: no pulse runs under this id any more (`ROUND_NOT_OPEN`), the answers do not fit the
 *  pulse's cards (`INVALID_ANSWER`), the pulse has all the answers it takes (`ROUND_FULL`). */
export const pulseAnswerErrorSchema = z.enum(["ROUND_NOT_OPEN", "INVALID_ANSWER", "ROUND_FULL"]);
export type PulseAnswerError = z.infer<typeof pulseAnswerErrorSchema>;
export type PulseAnswerOutcome = { ok: true } | { ok: false; error: PulseAnswerError };
export type Role = z.infer<typeof roleSchema>;

// ───────────────────────── the live check (stage 3, PLAN.md 2.4) ─────────────────────────

/** A running check ends by itself this long after it began: a check forgotten in a tab must not block the next
 *  pulse for days. */
export const CHECK_MAX_MS = 12 * 60 * 60 * 1000;
/** How many actions a check keeps at most (PLAN.md 2.1: „höchstens drei Maßnahmen festhalten“). */
export const MAX_ACTIONS = 3;
/** How long an action is at most, in characters, after trimming (PLAN.md 3.2). */
export const ACTION_MAX = 200;
export const actionTextSchema = z.string().check(z.trim(), z.maxLength(ACTION_MAX));

/** What a check decided to do about a card: one at most per card, noted by the moderation, ticked off by anyone. */
export const actionSchema = z.object({
  round: roundIdSchema,
  card: cardIdSchema,
  text: z.string().check(z.minLength(1), z.maxLength(ACTION_MAX)),
  done: z.boolean(),
  createdAt: z.int(),
});
export type Action = z.infer<typeof actionSchema>;

// ───────────────────────── the rhythm of the pulse (stage 4, PLAN.md 2.1, „Erinnerung“) ─────────────────────────

/** How many weeks lie between two pulses at most: every week up to every fourth (a sprint of one to four weeks). */
export const CADENCE_WEEKS_MAX = 4;
/** A time zone of the IANA database as a browser names it („Europe/Berlin“, „America/Argentina/Buenos_Aires“,
 *  „UTC“). The form alone: whether the zone exists, `knownZone` asks the runtime (domain/calendar.ts). */
export const timeZoneSchema = z
  .string()
  .check(z.maxLength(64), z.regex(/^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+){0,2}$/));

/** The rhythm of the team's pulse, as the moderation sets it: the day of the first pulse, which also names its
 *  weekday, every how many weeks, at which time, in which time zone (the moderation's browser's). It is a reminder in
 *  the calendar and a date in the room, nothing starts by itself. */
export const cadenceSchema = z.object({
  /** the day of the first pulse, YYYY-MM-DD, in `zone` */
  start: z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/)),
  every: z.int().check(z.minimum(1), z.maximum(CADENCE_WEEKS_MAX)),
  /** the time of day, in minutes after midnight */
  at: z.int().check(z.minimum(0), z.maximum(24 * 60 - 1)),
  zone: timeZoneSchema,
});
export type Cadence = z.infer<typeof cadenceSchema>;
/** The rhythm as the team keeps it: with the moment it was set, so a calendar file made later replaces one made
 *  before (its SEQUENCE, domain/calendar.ts). */
export const storedCadenceSchema = z.object({ ...cadenceSchema.shape, setAt: z.int() });
export type StoredCadence = z.infer<typeof storedCadenceSchema>;

/** A team as whoever holds its link sees it. */
export const teamInfoSchema = z.object({
  id: teamIdSchema,
  name: teamNameSchema,
  catalogue: catalogueIdSchema,
  size: teamSizeSchema,
  createdAt: z.int(),
  /** The moment the team deletes itself unless it is used before (PLAN.md 3.4): 180 days after the last activity. */
  deleteAt: z.int(),
  /** The rhythm of the pulse (stage 4), when the moderation set one. */
  cadence: z.optional(storedCadenceSchema),
});
export type TeamInfo = z.infer<typeof teamInfoSchema>;

// `POST /api/teams`: a new team. The answer carries its two capabilities: the team's id, which is its address and
// lets anyone in, and the admin token, which stays in the creating browser.
export const createTeamRequestSchema = z.object({
  name: teamNameSchema,
  catalogue: catalogueIdSchema,
  size: teamSizeSchema,
});
export type CreateTeamRequest = z.infer<typeof createTeamRequestSchema>;
export const createTeamResponseSchema = z.object({ teamId: teamIdSchema, adminToken: adminTokenSchema });
export type CreateTeamResponse = z.infer<typeof createTeamResponseSchema>;
/** The answer of `POST /api/teams` (status 429) when the day's teams are spent (domain/budget.ts): the product makes
 *  no team until `resetsAt`, the next 00:00 UTC. Teams that exist go on. */
export const budgetSpentSchema = z.object({ error: z.literal("BUDGET_SPENT"), resetsAt: z.int() });
export type BudgetSpent = z.infer<typeof budgetSpentSchema>;

/** What the moderation can change about a team. Every field absolute; at least one. A rhythm of null takes the
 *  team's rhythm away. */
export const teamUpdateSchema = z
  .object({
    name: z.optional(teamNameSchema),
    size: z.optional(teamSizeSchema),
    cadence: z.optional(z.nullable(cadenceSchema)),
  })
  .check(z.refine((update) => update.name !== undefined || update.size !== undefined || update.cadence !== undefined));
export type TeamUpdate = z.infer<typeof teamUpdateSchema>;

// Browser → worker. A command that changes something carries an `opId` the browser minted, and is answered under
// it: `ack`, or `reject` with the reason. Every such command is absolute, never a difference: sent again after a
// reconnect, it finds its work done and changes nothing.
export const clientCommandSchema = z.discriminatedUnion("type", [
  // The first frame of every connection. The session key was minted by the browser before its first join, so the
  // same browser is one person in the room however many tabs it has open. A name is optional.
  z.object({
    type: z.literal("join"),
    sessionKey: sessionKeySchema,
    name: z.optional(displayNameSchema),
    adminToken: z.optional(adminTokenSchema),
  }),
  z.object({ type: z.literal("resync") }),
  z.object({ type: z.literal("admin.team.update"), opId: hexIdSchema, update: teamUpdateSchema }),
  // „Behalten“: the team's deletion moves to 180 days from now.
  z.object({ type: z.literal("admin.team.keep"), opId: hexIdSchema }),
  z.object({ type: z.literal("admin.team.delete"), opId: hexIdSchema }),
  // „Puls starten“: a pulse under the round id the browser minted, for `days` days, asking `cards`.
  z.object({
    type: z.literal("admin.pulse.start"),
    opId: hexIdSchema,
    roundId: roundIdSchema,
    days: z.int().check(z.minimum(PULSE_DAYS_MIN), z.maximum(PULSE_DAYS_MAX)),
    cards: z.array(cardIdSchema).check(z.minLength(1), z.maxLength(PULSE_CARDS_MAX)),
  }),
  // „Jetzt schließen“: the pulse ends before its deadline.
  z.object({ type: z.literal("admin.pulse.close"), opId: hexIdSchema, roundId: roundIdSchema }),
  // A vote on the card the check shows. Never stored: it lives in this socket until the card is revealed.
  z.object({
    type: z.literal("check.vote"),
    opId: hexIdSchema,
    roundId: roundIdSchema,
    card: cardIdSchema,
    level: levelSchema,
  }),
  // „Check starten“: a check under the round id the browser minted, with all the cards of the team's catalogue.
  z.object({ type: z.literal("admin.check.start"), opId: hexIdSchema, roundId: roundIdSchema }),
  // „Nächste Karte“ (or skipping the one that is shown): show `card`, a card after the one that is shown.
  z.object({ type: z.literal("admin.check.card"), opId: hexIdSchema, roundId: roundIdSchema, card: cardIdSchema }),
  // „Aufdecken“: the card that is shown shows its sums.
  z.object({ type: z.literal("admin.check.reveal"), opId: hexIdSchema, roundId: roundIdSchema, card: cardIdSchema }),
  // „Check beenden“.
  z.object({ type: z.literal("admin.check.end"), opId: hexIdSchema, roundId: roundIdSchema }),
  // The moderation notes the action for a revealed card of the running check; an empty text takes it away.
  z.object({
    type: z.literal("admin.action.set"),
    opId: hexIdSchema,
    roundId: roundIdSchema,
    card: cardIdSchema,
    text: actionTextSchema,
  }),
  // Anyone ticks an action off, or takes the tick back.
  z.object({
    type: z.literal("action.done"),
    opId: hexIdSchema,
    roundId: roundIdSchema,
    card: cardIdSchema,
    done: z.boolean(),
  }),
]);
export type ClientCommand = z.infer<typeof clientCommandSchema>;
export type AdminCommand = Extract<ClientCommand, { opId: string }>;
/** What the moderation changes about the team itself. */
export type TeamCommand = Extract<
  ClientCommand,
  { type: "admin.team.update" | "admin.team.keep" | "admin.team.delete" }
>;
/** What the moderation does with a pulse. */
export type PulseCommand = Extract<ClientCommand, { type: "admin.pulse.start" | "admin.pulse.close" }>;
/** What the moderation does with a check. */
export type CheckCommand = Extract<
  ClientCommand,
  { type: "admin.check.start" | "admin.check.card" | "admin.check.reveal" | "admin.check.end" }
>;
/** What is done with an action. */
export type ActionCommand = Extract<ClientCommand, { type: "admin.action.set" | "action.done" }>;
export type VoteCommand = Extract<ClientCommand, { type: "check.vote" }>;

/** Why a command was not taken.
 *  - `NOT_ADMIN`: only the moderation may do this, and this socket joined without the team's admin token.
 *  - `INVALID`: the frame names an operation, but is no command the team takes.
 *  - `ROUND_OPEN`: a pulse runs already; one at a time.
 *  - `UNKNOWN_CARD`: a card the team's catalogue does not have, or one named twice.
 *  - `NO_ROUND`: the team has no round under this id.
 *  - `ROUND_LIMIT`: the team keeps no more rounds (MAX_ROUNDS).
 *  - `NOT_NOW`: the check is not where the command assumes: another card is shown, or the card is revealed already.
 *  - `ACTION_LIMIT`: the check keeps MAX_ACTIONS actions already.
 *  - `NO_ACTION`: no action under this card. */
export const rejectCodeSchema = z.enum([
  "NOT_ADMIN",
  "INVALID",
  "ROUND_OPEN",
  "UNKNOWN_CARD",
  "NO_ROUND",
  "ROUND_LIMIT",
  "NOT_NOW",
  "ACTION_LIMIT",
  "NO_ACTION",
]);
export type RejectCode = z.infer<typeof rejectCodeSchema>;

/** Why a frame was not taken at all. */
export const errorCodeSchema = z.enum(["BAD_MESSAGE", "RATE_LIMIT", "NOT_JOINED", "ROOM_FULL"]);
export type ErrorCode = z.infer<typeof errorCodeSchema>;

// Worker → browser.
//
// `seq` counts the changes a team has stored: every command that changed something got the next number, and the
// event that tells of it carries it. A `sync` says which number the snapshot stands at; any other number than the
// next one means browser and team are out of step, and the team has to be asked again (`resync`). Who is here is
// not stored and not counted: `room.occupancy` carries no `seq`.
export const serverEventSchema = z.discriminatedUnion("type", [
  // The whole team as it stands: the answer to `join` and `resync`.
  z.object({
    type: z.literal("sync"),
    protocolVersion: z.int(),
    /** The worker's clock when the frame was built. */
    serverNow: z.number(),
    team: teamInfoSchema,
    /** How many people are in the room now: distinct browsers, a number and nothing about who. */
    here: z.int().check(z.minimum(0)),
    /** The names of those here who gave one (optional, PLAN.md 3.2), sorted: never beside a vote. */
    names: z.array(displayNameSchema),
    /** The socket's role, and in a check the socket's own vote on the card that is shown: nobody else's. */
    you: z.object({ role: roleSchema, vote: z.optional(levelSchema) }),
    /** The round that runs, or null. */
    round: z.nullable(openRoundSchema),
    /** The rounds that are over, the oldest first. */
    history: z.array(closedRoundSchema),
    /** The actions of the team's checks, the oldest first. */
    actions: z.array(actionSchema),
    /** The number of the last stored change that is in this snapshot. */
    seq: z.int().check(z.minimum(0)),
  }),
  z.object({ type: z.literal("ack"), opId: hexIdSchema, seq: z.int() }),
  z.object({ type: z.literal("reject"), opId: z.optional(hexIdSchema), code: rejectCodeSchema }),
  // Somebody came or went: how many are here now.
  z.object({
    type: z.literal("room.occupancy"),
    here: z.int().check(z.minimum(0)),
    names: z.array(displayNameSchema),
  }),
  // The moderation changed the team, or kept it: the team as it stands now.
  z.object({ type: z.literal("team.updated"), seq: z.int(), team: teamInfoSchema }),
  z.object({ type: z.literal("team.deleted") }),
  // A pulse began.
  z.object({ type: z.literal("round.started"), seq: z.int(), round: openRoundSchema }),
  // Somebody answered: how many have now. A number and nothing about who, and no `seq`: like who is here, it is
  // counted, not told as a change.
  z.object({ type: z.literal("round.progress"), roundId: roundIdSchema, answers: z.int().check(z.minimum(0)) }),
  // The pulse ended with enough answers: its sums.
  z.object({ type: z.literal("round.closed"), seq: z.int(), round: closedRoundSchema }),
  // The pulse ended with too few answers: nothing of it is kept.
  z.object({ type: z.literal("round.discarded"), seq: z.int(), round: closedRoundSchema }),
  // The check shows the next card; nobody has chosen on it yet.
  z.object({ type: z.literal("card.shown"), seq: z.int(), roundId: roundIdSchema, card: cardIdSchema }),
  // The card that was shown is revealed: its sums, or null with fewer than MIN_ANSWERS votes. Never who chose what.
  z.object({ type: z.literal("card.revealed"), seq: z.int(), roundId: roundIdSchema, card: revealedCardSchema }),
  // This browser's own vote, to its own sockets alone (a second tab of the same browser).
  z.object({ type: z.literal("check.voted"), roundId: roundIdSchema, card: cardIdSchema, level: levelSchema }),
  // An action was noted, changed, ticked off or taken away (null).
  z.object({
    type: z.literal("action.updated"),
    seq: z.int(),
    round: roundIdSchema,
    card: cardIdSchema,
    action: z.nullable(actionSchema),
  }),
  z.object({ type: z.literal("error"), code: errorCodeSchema }),
]);
export type ServerEvent = z.infer<typeof serverEventSchema>;
export type Sync = Extract<ServerEvent, { type: "sync" }>;

function parseJson(raw: unknown): unknown {
  if (typeof raw !== "string") return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

/** What a frame from a browser is. */
export type ClientFrame =
  | { kind: "command"; command: ClientCommand }
  /** It names an operation, but is no command the team takes: refused under its `opId` (`INVALID`). */
  | { kind: "invalid"; opId: string }
  /** Nothing to answer to. */
  | { kind: "unreadable" };

const operationSchema = z.object({ type: z.string(), opId: hexIdSchema });

export function readClientFrame(raw: unknown): ClientFrame {
  const json = parseJson(raw);
  const parsed = clientCommandSchema.safeParse(json);
  if (parsed.success) return { kind: "command", command: parsed.data };
  const operation = operationSchema.safeParse(json);
  return operation.success ? { kind: "invalid", opId: operation.data.opId } : { kind: "unreadable" };
}

export function parseServerEvent(raw: unknown): ServerEvent | null {
  const parsed = serverEventSchema.safeParse(parseJson(raw));
  return parsed.success ? parsed.data : null;
}
