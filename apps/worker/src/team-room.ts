// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

import { DurableObject } from "cloudflare:workers";
import { CATALOGUES } from "@pulsebeam/catalogs";
import {
  actionSchema,
  answerFits,
  answerRoomLeft,
  checkClosing,
  closingState,
  countedVotes,
  countHere,
  decideAction,
  decideAdmin,
  decideCheck,
  decidePulse,
  levelSchema,
  MAX_FRAME_BYTES,
  MAX_ONLINE,
  nextDeleteAt,
  PROTOCOL_VERSION,
  pulseValuesSchema,
  readClientFrame,
  RETENTION_MS,
  spreadSchema,
  storedCadenceSchema,
  revealCard,
  revealResult,
  showCard,
  sumsOf,
  voteFits,
  type Action,
  type ActionCommand,
  type AdminCommand,
  type CardResult,
  type CatalogueId,
  type CheckCommand,
  type CheckState,
  type ClientCommand,
  type ClosedRound,
  type ErrorCode,
  type Level,
  type OpenRound,
  type PulseAnswerOutcome,
  type PulseAnswerRequest,
  type PulseCommand,
  type PulseValues,
  type RejectCode,
  type Role,
  type ServerEvent,
  type Sync,
  type TeamCommand,
  type StoredCadence,
  type TeamInfo,
  type VoteCommand,
} from "@pulsebeam/shared";
import { safeEqual, sha256Hex } from "./ids.js";

// One object per team (PLAN.md 3.1, 3.2). It holds the team, who is in its room, and since stage 2 the pulse. The
// skeleton is IdeaBeam's WallRoom (docs/HERKUNFT.md): the Hibernation API, the socket's attachment, the token bucket,
// one alarm, deleting everything. What is new: there is NO table of persons. Who is here lives in the open sockets
// alone, a display name too (it is optional, PLAN.md 3.2). A pulse's answers stand in `pulse_votes` only while it
// runs, under a hash of the browser's session key and the round, and are deleted when it closes: what stays are the
// sums in `results`, and nothing at all below three answers (PLAN.md 3.4). A vote in the live check (stage 3) never
// reaches the storage at all: it lives in the voter's socket attachment until its card is revealed, when the sums are
// written and the votes taken out of the attachments (PLAN.md 3.2).

interface SocketAttachment {
  /** The person behind the socket: the session key the browser joined with. It never leaves this object and is
   *  never stored: it only lets two tabs of one browser count as one person. null: the socket has not joined. */
  person: string | null;
  role?: Role;
  /** the optional display name: it says who is here in a live check, and is never beside a vote */
  name?: string;
  /** The vote on the card the running check shows, until that card is revealed (PLAN.md 3.2). Written into every
   *  socket of the same person, so a second tab knows it and a closed tab does not take it away. `at` orders two
   *  votes of one person. */
  vote?: { round: string; card: string; level: Level; at: number };
  /** Token bucket, carried in the attachment so it survives hibernation — the DO keeps no in-memory session state
   *  by design. `at` is the epoch-ms the bucket was last refilled. */
  budget?: { tokens: number; at: number };
}

// Inbound WebSocket messages are billed at a 20:1 discount, but the free-tier allowance is account-wide and shared
// with RetroBeam and IdeaBeam, so a runaway client spends everyone's budget. A burst of forty and two a second after
// it, which no person approaches and a loop hits at once (IdeaBeam's numbers).
const BUCKET_CAPACITY = 40;
const BUCKET_REFILL_PER_SEC = 2;
// `resync` is the one command whose answer is large relative to its frame — the whole team — so it costs more.
const RESYNC_COST = 10;

// Raised with every change of what a team stores. 2: the pulse's tables (stage 2). 3: the actions (stage 3).
const SCHEMA_VERSION = 3;

// WITHOUT ROWID: a table with a rowid keeps its text key in a second tree, and an insert is then two rows written
// (measured by IdeaBeam and FokusBeam). Rows written are the limit that binds (PLAN.md 3.5).
const TABLES = [
  `CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  ) WITHOUT ROWID`,
  // A round: what it asks (`cards`, JSON), until when, and how it ended. `answers` is written when it closes; while it
  // runs, the count is the rows of `pulse_votes`. state: open, closed, discarded.
  `CREATE TABLE IF NOT EXISTS rounds (
    id TEXT PRIMARY KEY,
    kind TEXT NOT NULL,
    cards TEXT NOT NULL,
    opened_at INTEGER NOT NULL,
    deadline INTEGER NOT NULL,
    closed_at INTEGER,
    answers INTEGER NOT NULL DEFAULT 0,
    state TEXT NOT NULL
  ) WITHOUT ROWID`,
  // One row per browser and running pulse: its answers as JSON. The key is a hash of the session key and the round,
  // never the key itself. Deleted when the round closes.
  `CREATE TABLE IF NOT EXISTS pulse_votes (
    round_id TEXT NOT NULL,
    voter_hash TEXT NOT NULL,
    vals TEXT NOT NULL,
    PRIMARY KEY (round_id, voter_hash)
  ) WITHOUT ROWID`,
  // The sums of a closed round, per card. Nothing else of a round's answers is kept.
  `CREATE TABLE IF NOT EXISTS results (
    round_id TEXT NOT NULL,
    card_id TEXT NOT NULL,
    good INTEGER NOT NULL,
    meh INTEGER NOT NULL,
    bad INTEGER NOT NULL,
    spread TEXT NOT NULL,
    PRIMARY KEY (round_id, card_id)
  ) WITHOUT ROWID`,
  // What a check decided to do about a card: one per card, at most MAX_ACTIONS per check (PLAN.md 2.1).
  `CREATE TABLE IF NOT EXISTS actions (
    round_id TEXT NOT NULL,
    card_id TEXT NOT NULL,
    text TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (round_id, card_id)
  ) WITHOUT ROWID`,
];

/** Where a running check stands, in ONE row of `meta` (key `check`): the card shown, its phase, the cards revealed in
 *  their order, and the number of the last change. While a check runs the number lives here and not under `seq`, so
 *  showing a card writes one row and revealing it two (its sums and this): rows written are the limit that binds
 *  (PLAN.md 3.5). A revealed card without a row in `results` had too few votes. */
interface StoredCheck {
  round: string;
  card: string;
  phase: CheckState["phase"];
  asked: string[];
  seq: number;
}

export interface TeamCreation {
  teamId: string;
  name: string;
  catalogue: CatalogueId;
  size: number;
  adminToken: string;
}

export class TeamRoom extends DurableObject<Env> {
  private readonly sql: SqlStorage;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
  }

  // ───────────────────────── called by the Worker ─────────────────────────

  /** Makes the team. Called once, by the route that minted this object's id. */
  async initialize(creation: TeamCreation): Promise<void> {
    if (this.exists()) return;
    const now = Date.now();
    const deleteAt = now + RETENTION_MS;
    for (const table of TABLES) this.sql.exec(table);
    this.sql.exec(
      `INSERT INTO meta (key, value) VALUES
         ('id', ?), ('name', ?), ('catalogue', ?), ('size', ?), ('adminToken', ?), ('createdAt', ?), ('deleteAt', ?),
         ('schemaVersion', ?), ('seq', '0')`,
      creation.teamId,
      creation.name,
      creation.catalogue,
      String(creation.size),
      creation.adminToken,
      String(now),
      String(deleteAt),
      String(SCHEMA_VERSION),
    );
    await this.ctx.storage.setAlarm(deleteAt);
  }

  /** The team for whoever holds its address, or null: never made, or deleted. */
  async info(): Promise<TeamInfo | null> {
    return this.exists() ? this.teamInfo() : null;
  }

  /** One browser's answers to the running pulse (`POST /api/teams/:id/pulse`). null: the team does not exist. The
   *  answer replaces an earlier one of the same browser to the same pulse; the others hear how many have answered,
   *  and nothing else. */
  async answerPulse(request: PulseAnswerRequest): Promise<PulseAnswerOutcome | null> {
    if (!this.exists()) return null;
    const now = Date.now();
    // the hash first: nothing below waits for anything but the storage
    const voter = await sha256Hex(`${request.sessionKey}:${request.roundId}`);
    const round = this.openRound();
    if (round === null || round.kind !== "pulse" || round.id !== request.roundId) {
      return { ok: false, error: "ROUND_NOT_OPEN" };
    }
    if (now >= round.deadline) {
      // its deadline passed and the alarm has not run yet: it closes now, without this answer
      await this.closeRound(round, now);
      return { ok: false, error: "ROUND_NOT_OPEN" };
    }
    if (!answerFits(round, request.values)) return { ok: false, error: "INVALID_ANSWER" };
    const replaces =
      this.sql.exec("SELECT 1 FROM pulse_votes WHERE round_id = ? AND voter_hash = ?", round.id, voter).toArray()
        .length > 0;
    if (!answerRoomLeft(round.answers, replaces)) return { ok: false, error: "ROUND_FULL" };
    // the steps in the order the pulse asks its cards, and nothing else
    const values: PulseValues = {};
    for (const card of round.cards) {
      const level = request.values[card];
      if (level !== undefined) values[card] = level;
    }
    this.sql.exec(
      `INSERT INTO pulse_votes (round_id, voter_hash, vals) VALUES (?, ?, ?)
       ON CONFLICT(round_id, voter_hash) DO UPDATE SET vals = excluded.vals`,
      round.id,
      voter,
      JSON.stringify(values),
    );
    if (!replaces) this.broadcast({ type: "round.progress", roundId: round.id, answers: round.answers + 1 });
    await this.keepTeam(now);
    return { ok: true };
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return Response.json({ error: "EXPECTED_WEBSOCKET" }, { status: 426 });
    }
    if (!this.exists()) {
      return Response.json({ error: "TEAM_NOT_FOUND" }, { status: 404 });
    }
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    // Heartbeats are answered by the runtime without waking a hibernated object.
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ person: null } satisfies SocketAttachment);
    return new Response(null, { status: 101, webSocket: client });
  }

  // ───────────────────────── the sockets ─────────────────────────

  override async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    if (typeof message !== "string" || tooLarge(message)) {
      this.sendError(ws, "BAD_MESSAGE");
      return;
    }
    // The heartbeat, should the automatic answer ever not be in place: it never costs budget.
    if (message === "ping") {
      this.trySend(ws, "pong");
      return;
    }
    // Charged before the frame is read, so a flood of nonsense drains the bucket too.
    if (!this.spendBudget(ws, 1)) {
      this.sendError(ws, "RATE_LIMIT");
      return;
    }
    const frame = readClientFrame(message);
    if (frame.kind === "unreadable") {
      this.sendError(ws, "BAD_MESSAGE");
      return;
    }
    // The team was deleted while this socket was open (or the frame raced the deletion).
    if (!this.exists()) {
      this.send(ws, { type: "team.deleted" });
      this.close(ws, "team deleted");
      return;
    }
    const attachment = readAttachment(ws);
    const joined = attachment !== null && attachment.person !== null;
    if (frame.kind === "invalid") {
      if (!joined) this.sendError(ws, "NOT_JOINED");
      else this.reject(ws, frame.opId, "INVALID");
      return;
    }
    const command = frame.command;
    if (command.type === "join") {
      await this.handleJoin(ws, command);
      return;
    }
    // Everything else requires a socket that has joined.
    if (!joined) {
      this.sendError(ws, "NOT_JOINED");
      return;
    }
    if (command.type === "resync") {
      if (!this.spendBudget(ws, RESYNC_COST - 1)) {
        this.sendError(ws, "RATE_LIMIT");
        return;
      }
      this.sendSync(ws);
      return;
    }
    await this.handleAdmin(ws, attachment.role ?? "member", command);
  }

  override async webSocketClose(ws: WebSocket): Promise<void> {
    this.handleDisconnect(ws);
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    this.handleDisconnect(ws);
  }

  /** Token bucket per socket, stored in the attachment so it survives
   *  hibernation. Returns false when the frame must be dropped. */
  private spendBudget(ws: WebSocket, cost: number): boolean {
    const attachment = readAttachment(ws);
    if (attachment === null) return true; // not ours to police
    const now = Date.now();
    const previous = attachment.budget ?? { tokens: BUCKET_CAPACITY, at: now };
    const refilled = Math.min(BUCKET_CAPACITY, previous.tokens + ((now - previous.at) / 1000) * BUCKET_REFILL_PER_SEC);
    const allowed = refilled >= cost;
    ws.serializeAttachment({
      ...attachment,
      budget: { tokens: allowed ? refilled - cost : refilled, at: now },
    } satisfies SocketAttachment);
    return allowed;
  }

  /** Lets a socket in. Nothing is written about the person: the role and the optional name go into the socket's
   *  attachment. A join that brings the team's admin token makes the socket the moderation's; one without it, or
   *  with a wrong one, a member's. */
  private async handleJoin(ws: WebSocket, command: Extract<ClientCommand, { type: "join" }>): Promise<void> {
    const now = Date.now();
    const before = readAttachment(ws);
    // A socket is one person. A second join under another session key would make it somebody else.
    if (before !== null && before.person !== null && before.person !== command.sessionKey) {
      this.sendError(ws, "BAD_MESSAGE");
      return;
    }
    const others = this.persons(ws);
    const wasHere = others.includes(command.sessionKey);
    if (!wasHere && countHere(others) >= MAX_ONLINE) {
      this.sendError(ws, "ROOM_FULL");
      return;
    }
    const storedToken = this.getMeta("adminToken");
    const isAdmin =
      command.adminToken !== undefined && storedToken !== null && safeEqual(command.adminToken, storedToken);
    const namesBefore = this.names();
    const next: SocketAttachment = { ...before, person: command.sessionKey, role: isAdmin ? "admin" : "member" };
    if (command.name !== undefined) next.name = command.name;
    else delete next.name;
    // a second tab of somebody who voted already knows the vote
    const sibling = this.ctx
      .getWebSockets()
      .map((other) => (other === ws ? null : readAttachment(other)))
      .find((other) => other?.person === command.sessionKey && other.vote !== undefined);
    if (sibling?.vote !== undefined) next.vote = sibling.vote;
    ws.serializeAttachment(next);
    this.sendSync(ws);
    // the others hear of it when the count or the names changed: a second tab of somebody who is here changes nothing
    const names = this.names();
    if (!wasHere || names.join("\n") !== namesBefore.join("\n")) {
      this.broadcast({ type: "room.occupancy", here: this.here(), names }, ws);
    }
    await this.keepTeam(now);
  }

  /** A command of the moderation. The shared rules decide (packages/shared/src/domain/team.ts); what they decide is
   *  stored under the next number and told to everyone. */
  private async handleAdmin(ws: WebSocket, role: Role, command: AdminCommand): Promise<void> {
    switch (command.type) {
      case "admin.pulse.start":
      case "admin.pulse.close":
        await this.handlePulse(ws, role, command);
        return;
      case "check.vote":
        this.handleVote(ws, command);
        return;
      case "admin.check.start":
      case "admin.check.card":
      case "admin.check.reveal":
      case "admin.check.end":
        await this.handleCheck(ws, role, command);
        return;
      case "admin.action.set":
      case "action.done":
        this.handleAction(ws, role, command);
        return;
      default:
        await this.handleTeam(ws, role, command);
    }
  }

  /** A vote on the card the check shows. It is written into the attachments of this person's sockets and nowhere
   *  else; the others hear how many have chosen, and nothing else (PLAN.md 3.2, 3.3). */
  private handleVote(ws: WebSocket, command: VoteCommand): void {
    const refused = voteFits(command, this.openRound());
    if (refused !== null) {
      this.reject(ws, command.opId, refused);
      return;
    }
    const person = readAttachment(ws)?.person ?? null;
    if (person === null) return;
    const before = this.votersOn(command.roundId, command.card);
    const vote = { round: command.roundId, card: command.card, level: command.level, at: Date.now() };
    const own: WebSocket[] = [];
    for (const socket of this.ctx.getWebSockets()) {
      const attachment = readAttachment(socket);
      if (attachment?.person !== person) continue;
      socket.serializeAttachment({ ...attachment, vote } satisfies SocketAttachment);
      own.push(socket);
    }
    this.ack(ws, command.opId, this.seq());
    const told = JSON.stringify({
      type: "check.voted",
      roundId: command.roundId,
      card: command.card,
      level: command.level,
    } satisfies ServerEvent);
    for (const socket of own) if (socket !== ws) this.trySend(socket, told);
    const after = this.votersOn(command.roundId, command.card);
    if (after !== before) this.broadcast({ type: "round.progress", roundId: command.roundId, answers: after });
  }

  /** „Check starten“, „Nächste Karte“, „Aufdecken“, „Check beenden“. The shared rules decide
   *  (packages/shared/src/domain/check.ts). */
  private async handleCheck(ws: WebSocket, role: Role, command: CheckCommand): Promise<void> {
    const team = this.teamInfo();
    const now = Date.now();
    const decision = decideCheck(command, {
      role,
      catalogue: CATALOGUES[team.catalogue].cards.map((card) => card.id),
      open: this.openRound(),
      closed: this.closedRoundIds(),
      now,
    });
    switch (decision.kind) {
      case "refused":
        this.reject(ws, command.opId, decision.code);
        return;
      case "unchanged":
        this.ack(ws, command.opId, this.seq());
        return;
      case "start": {
        const { round } = decision;
        const seq = this.seq() + 1;
        const check: StoredCheck = { round: round.id, card: round.check?.card ?? "", phase: "voting", asked: [], seq };
        this.ctx.storage.transactionSync(() => {
          this.sql.exec(
            `INSERT INTO rounds (id, kind, cards, opened_at, deadline, state) VALUES (?, 'check', ?, ?, ?, 'open')`,
            round.id,
            JSON.stringify(round.cards),
            round.openedAt,
            round.deadline,
          );
          this.setMeta("check", JSON.stringify(check));
        });
        this.clearVotes();
        await this.armAlarm();
        this.broadcast({ type: "round.started", seq, round });
        this.ack(ws, command.opId, seq);
        return;
      }
      case "show": {
        const stored = this.storedCheck();
        if (stored === null) return;
        const seq = stored.seq + 1;
        const state = showCard({ card: stored.card, phase: stored.phase, revealed: [] }, decision.card);
        this.setMeta("check", JSON.stringify({ ...stored, card: state.card, phase: state.phase, seq }));
        this.clearVotes();
        this.broadcast({ type: "card.shown", seq, roundId: stored.round, card: decision.card });
        this.ack(ws, command.opId, seq);
        return;
      }
      case "reveal": {
        const stored = this.storedCheck();
        if (stored === null) return;
        const result = revealResult(decision.card, this.votesOn(stored.round, decision.card));
        const seq = stored.seq + 1;
        const state = revealCard({ card: stored.card, phase: stored.phase, revealed: [] }, result);
        this.ctx.storage.transactionSync(() => {
          if (result !== null) {
            this.sql.exec(
              "INSERT INTO results (round_id, card_id, good, meh, bad, spread) VALUES (?, ?, ?, ?, ?, ?)",
              stored.round,
              result.card,
              result.good,
              result.meh,
              result.bad,
              result.spread,
            );
          }
          this.setMeta(
            "check",
            JSON.stringify({ ...stored, phase: state.phase, asked: [...stored.asked, decision.card], seq }),
          );
        });
        // the votes are spent: out of every attachment, before anybody hears of the sums
        this.clearVotes();
        this.broadcast({ type: "card.revealed", seq, roundId: stored.round, card: { card: decision.card, result } });
        this.ack(ws, command.opId, seq);
        return;
      }
      case "end": {
        const seq = await this.endCheck(decision.round, now);
        this.ack(ws, command.opId, seq);
        return;
      }
    }
  }

  /** Ends the check: the sums of its revealed cards stay, and it is discarded when no card had enough votes. Tells
   *  everyone; gives the number of the change. */
  private async endCheck(round: OpenRound, now: number): Promise<number> {
    const closing = checkClosing(round.check?.revealed ?? []);
    const seq = this.seq() + 1;
    this.ctx.storage.transactionSync(() => {
      this.sql.exec(
        "UPDATE rounds SET state = ?, closed_at = ?, answers = ?, cards = ? WHERE id = ?",
        closing.state,
        now,
        closing.answers,
        JSON.stringify(closing.cards),
        round.id,
      );
      this.sql.exec("DELETE FROM meta WHERE key = 'check'");
      this.setMeta("seq", String(seq));
    });
    this.clearVotes();
    await this.armAlarm();
    const closed: ClosedRound = {
      id: round.id,
      kind: "check",
      state: closing.state,
      cards: closing.cards,
      openedAt: round.openedAt,
      closedAt: now,
      answers: closing.answers,
      results: closing.results,
    };
    this.broadcast({ type: closing.state === "closed" ? "round.closed" : "round.discarded", seq, round: closed });
    return seq;
  }

  /** An action noted, changed, taken away or ticked off (packages/shared/src/domain/check.ts). */
  private handleAction(ws: WebSocket, role: Role, command: ActionCommand): void {
    const decision = decideAction(command, {
      role,
      open: this.openRound(),
      actions: this.actions(),
      now: Date.now(),
    });
    switch (decision.kind) {
      case "refused":
        this.reject(ws, command.opId, decision.code);
        return;
      case "unchanged":
        this.ack(ws, command.opId, this.seq());
        return;
      case "set": {
        const { action } = decision;
        const seq = this.seq() + 1;
        this.ctx.storage.transactionSync(() => {
          this.sql.exec(
            `INSERT INTO actions (round_id, card_id, text, done, created_at) VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(round_id, card_id) DO UPDATE SET text = excluded.text, done = excluded.done`,
            action.round,
            action.card,
            action.text,
            action.done ? 1 : 0,
            action.createdAt,
          );
          this.writeSeq(seq);
        });
        this.broadcast({ type: "action.updated", seq, round: action.round, card: action.card, action });
        this.ack(ws, command.opId, seq);
        return;
      }
      case "remove": {
        const seq = this.seq() + 1;
        this.ctx.storage.transactionSync(() => {
          this.sql.exec("DELETE FROM actions WHERE round_id = ? AND card_id = ?", decision.round, decision.card);
          this.writeSeq(seq);
        });
        this.broadcast({ type: "action.updated", seq, round: decision.round, card: decision.card, action: null });
        this.ack(ws, command.opId, seq);
        return;
      }
    }
  }

  /** „Puls starten“ and „Jetzt schließen“. The shared rules decide (packages/shared/src/domain/pulse.ts). */
  private async handlePulse(ws: WebSocket, role: Role, command: PulseCommand): Promise<void> {
    const team = this.teamInfo();
    const now = Date.now();
    const decision = decidePulse(command, {
      role,
      catalogue: CATALOGUES[team.catalogue].cards.map((card) => card.id),
      open: this.openRound(),
      closed: this.closedRoundIds(),
      now,
    });
    switch (decision.kind) {
      case "refused":
        this.reject(ws, command.opId, decision.code);
        return;
      case "unchanged":
        this.ack(ws, command.opId, this.seq());
        return;
      case "start": {
        const { round } = decision;
        const seq = this.seq() + 1;
        this.ctx.storage.transactionSync(() => {
          this.sql.exec(
            `INSERT INTO rounds (id, kind, cards, opened_at, deadline, state) VALUES (?, ?, ?, ?, ?, 'open')`,
            round.id,
            round.kind,
            JSON.stringify(round.cards),
            round.openedAt,
            round.deadline,
          );
          this.writeSeq(seq);
        });
        await this.armAlarm();
        this.broadcast({ type: "round.started", seq, round });
        this.ack(ws, command.opId, seq);
        return;
      }
      case "close": {
        const seq = await this.closeRound(decision.round, now);
        this.ack(ws, command.opId, seq);
        return;
      }
    }
  }

  /** Ends a pulse: with three answers or more its sums are stored and its answers deleted, with fewer everything of it
   *  is deleted but that it was (PLAN.md 3.4). Tells everyone; gives the number of the change. */
  private async closeRound(round: OpenRound, now: number): Promise<number> {
    const answers: PulseValues[] = [];
    for (const row of this.sql.exec("SELECT vals FROM pulse_votes WHERE round_id = ?", round.id)) {
      const parsed = pulseValuesSchema.safeParse(parseJson(String(row.vals)));
      if (parsed.success) answers.push(parsed.data);
    }
    const state = closingState(answers.length);
    const results = state === "closed" ? sumsOf(round.cards, answers) : [];
    const seq = this.seq() + 1;
    this.ctx.storage.transactionSync(() => {
      for (const result of results) {
        this.sql.exec(
          "INSERT INTO results (round_id, card_id, good, meh, bad, spread) VALUES (?, ?, ?, ?, ?, ?)",
          round.id,
          result.card,
          result.good,
          result.meh,
          result.bad,
          result.spread,
        );
      }
      this.sql.exec("DELETE FROM pulse_votes WHERE round_id = ?", round.id);
      this.sql.exec(
        "UPDATE rounds SET state = ?, closed_at = ?, answers = ? WHERE id = ?",
        state,
        now,
        answers.length,
        round.id,
      );
      this.setMeta("seq", String(seq));
    });
    await this.armAlarm();
    const closed: ClosedRound = {
      id: round.id,
      kind: "pulse",
      state,
      cards: round.cards,
      openedAt: round.openedAt,
      closedAt: now,
      answers: answers.length,
      results,
    };
    this.broadcast({ type: state === "closed" ? "round.closed" : "round.discarded", seq, round: closed });
    return seq;
  }

  /** „Behalten“, a new name or size, deleting the team. */
  private async handleTeam(ws: WebSocket, role: Role, command: TeamCommand): Promise<void> {
    const team = this.teamInfo();
    const decision = decideAdmin(role, command, team, Date.now());
    switch (decision.kind) {
      case "refused":
        this.reject(ws, command.opId, decision.code);
        return;
      case "unchanged":
        this.ack(ws, command.opId, this.seq());
        return;
      case "update": {
        const seq = this.seq() + 1;
        this.ctx.storage.transactionSync(() => {
          if (decision.team.name !== team.name) this.setMeta("name", decision.team.name);
          if (decision.team.size !== team.size) this.setMeta("size", String(decision.team.size));
          // the rhythm of the pulse: one row, or none once it is taken away
          if (decision.team.cadence === undefined) {
            if (team.cadence !== undefined) this.sql.exec("DELETE FROM meta WHERE key = 'cadence'");
          } else if (decision.team.cadence.setAt !== team.cadence?.setAt) {
            this.setMeta("cadence", JSON.stringify(decision.team.cadence));
          }
          this.writeSeq(seq);
        });
        this.broadcast({ type: "team.updated", seq, team: this.teamInfo() });
        this.ack(ws, command.opId, seq);
        return;
      }
      case "keep": {
        const seq = this.seq() + 1;
        this.ctx.storage.transactionSync(() => {
          this.setMeta("deleteAt", String(decision.deleteAt));
          this.writeSeq(seq);
        });
        await this.armAlarm();
        this.broadcast({ type: "team.updated", seq, team: this.teamInfo() });
        this.ack(ws, command.opId, seq);
        return;
      }
      case "delete":
        this.ack(ws, command.opId, this.seq());
        await this.destroy();
        return;
    }
  }

  private handleDisconnect(closing: WebSocket): void {
    const attachment = readAttachment(closing);
    const person = attachment?.person ?? null;
    if (person === null || !this.exists()) return;
    const others = this.persons(closing);
    if (others.includes(person)) {
      // another tab of the same browser is still open (with the vote), but a closing named tab may change the names
      if (attachment?.name !== undefined && !this.hasSiblingWithName(person, attachment.name, closing)) {
        this.broadcast({ type: "room.occupancy", here: countHere(others), names: this.names(closing) }, closing);
      }
      return;
    }
    this.broadcast({ type: "room.occupancy", here: countHere(others), names: this.names(closing) }, closing);
    // the vote of somebody who left goes with them: the count goes down, and they choose again when they come back
    const vote = attachment?.vote;
    if (vote !== undefined) {
      this.broadcast(
        { type: "round.progress", roundId: vote.round, answers: this.votersOn(vote.round, vote.card, closing) },
        closing,
      );
    }
  }

  // ───────────────────────── the team's life ─────────────────────────

  // ONE alarm slot, two deadlines (PLAN.md R7): the running pulse's end and the team's deletion. Both are stored; the
  // alarm stands on the earlier one and is set again after every firing and every change of either.
  override async alarm(): Promise<void> {
    if (!this.exists()) return;
    const now = Date.now();
    const round = this.openRound();
    if (round !== null && now >= round.deadline - 250) {
      if (round.kind === "check") await this.endCheck(round, now);
      else await this.closeRound(round, now);
    }
    if (now >= Number(this.getMeta("deleteAt")) - 250) {
      await this.destroy(); // terminal: the storage is empty afterwards
      return;
    }
    // Woken early, or by an alarm set before a deadline moved: arm it again.
    await this.armAlarm();
  }

  /** Puts the alarm on the earlier of the two deadlines. */
  private async armAlarm(): Promise<void> {
    const deleteAt = Number(this.getMeta("deleteAt"));
    const deadline = this.openRound()?.deadline ?? Number.POSITIVE_INFINITY;
    await this.ctx.storage.setAlarm(Math.min(deleteAt, deadline));
  }

  /** Somebody came in or answered: the team is in use, so its deletion moves out, at most once a day. Nobody hears of
   *  it: the deadline is no change of the team (no number), and the next sync carries it. */
  private async keepTeam(now: number): Promise<void> {
    const next = nextDeleteAt(Number(this.getMeta("deleteAt")), now);
    if (next === null) return;
    this.setMeta("deleteAt", String(next));
    await this.armAlarm();
  }

  /** Tells everyone, closes every socket and empties the storage: nothing of the team is left. Every entry point
   *  asks exists() first, so the instance that is still in memory never queries a table that is gone. */
  private async destroy(): Promise<void> {
    const frame = JSON.stringify({ type: "team.deleted" } satisfies ServerEvent);
    for (const ws of this.ctx.getWebSockets()) {
      this.trySend(ws, frame);
      this.close(ws, "team deleted");
    }
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  // ───────────────────────── reading the team ─────────────────────────

  /** Whether the team was made and not deleted. A team that does not exist has no tables at all. A team made
   *  before the pulse gets its tables here, once. */
  private exists(): boolean {
    const hasSchema =
      this.sql.exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'meta'").toArray().length > 0;
    if (!hasSchema || this.getMeta("id") === null) return false;
    if (Number(this.getMeta("schemaVersion") ?? "1") < SCHEMA_VERSION) {
      for (const table of TABLES) this.sql.exec(table);
      this.setMeta("schemaVersion", String(SCHEMA_VERSION));
    }
    return true;
  }

  /** The round that runs, with how many have answered (in a check: chosen on the card shown), or null. */
  private openRound(): OpenRound | null {
    const row = this.sql.exec("SELECT * FROM rounds WHERE state = 'open' LIMIT 1").toArray()[0];
    if (row === undefined) return null;
    const id = String(row.id);
    const base = {
      id,
      cards: readCards(row.cards),
      openedAt: Number(row.opened_at),
      deadline: Number(row.deadline),
    };
    if (row.kind === "check") {
      const stored = this.storedCheck();
      const card = stored?.card ?? base.cards[0] ?? "";
      const sums = this.resultsOf(id);
      return {
        ...base,
        kind: "check",
        answers: stored?.phase === "voting" ? this.votersOn(id, card) : 0,
        check: {
          card,
          phase: stored?.phase ?? "voting",
          revealed: (stored?.asked ?? []).map((asked) => ({
            card: asked,
            result: sums.find((result) => result.card === asked) ?? null,
          })),
        },
      };
    }
    const answers = Number(this.sql.exec("SELECT COUNT(*) AS n FROM pulse_votes WHERE round_id = ?", id).one().n ?? 0);
    return { ...base, kind: "pulse", answers };
  }

  /** Where the running check stands, as stored, or null. */
  private storedCheck(): StoredCheck | null {
    const raw = this.getMeta("check");
    if (raw === null) return null;
    const parsed = parseJson(raw);
    if (parsed === null || typeof parsed !== "object") return null;
    const stored = parsed as Partial<StoredCheck>;
    if (typeof stored.round !== "string" || typeof stored.card !== "string" || typeof stored.seq !== "number") {
      return null;
    }
    return {
      round: stored.round,
      card: stored.card,
      phase: stored.phase === "revealed" ? "revealed" : "voting",
      asked: Array.isArray(stored.asked) ? stored.asked.filter((card) => typeof card === "string") : [],
      seq: stored.seq,
    };
  }

  /** The stored sums of one round. */
  private resultsOf(roundId: string): CardResult[] {
    return this.sql
      .exec("SELECT * FROM results WHERE round_id = ?", roundId)
      .toArray()
      .map((row) => {
        const spread = spreadSchema.safeParse(row.spread);
        return {
          card: String(row.card_id),
          good: Number(row.good),
          meh: Number(row.meh),
          bad: Number(row.bad),
          spread: spread.success ? spread.data : "agreed",
        };
      });
  }

  /** The votes of the open sockets, with who gave them (as far as this object: the attachment's person). */
  private openVotes(except?: WebSocket): { person: string; round: string; card: string; level: Level; at: number }[] {
    const votes: { person: string; round: string; card: string; level: Level; at: number }[] = [];
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except) continue;
      const attachment = readAttachment(ws);
      const vote = attachment?.vote;
      if (attachment?.person == null || vote === undefined) continue;
      const level = levelSchema.safeParse(vote.level);
      if (level.success) votes.push({ person: attachment.person, ...vote, level: level.data });
    }
    return votes;
  }

  /** The steps chosen on a card, one per person, without who. */
  private votesOn(round: string, card: string): Level[] {
    return countedVotes(this.openVotes(), round, card);
  }

  /** How many people have chosen on a card. */
  private votersOn(round: string, card: string, except?: WebSocket): number {
    return countedVotes(this.openVotes(except), round, card).length;
  }

  /** Takes every vote out of every attachment: a card was revealed, another one shown, the check began or ended. */
  private clearVotes(): void {
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = readAttachment(ws);
      if (attachment?.vote === undefined) continue;
      const rest: SocketAttachment = { ...attachment };
      delete rest.vote;
      ws.serializeAttachment(rest);
    }
  }

  /** The team's actions, the oldest first. */
  private actions(): Action[] {
    return this.sql
      .exec("SELECT * FROM actions ORDER BY created_at, round_id, card_id")
      .toArray()
      .flatMap((row) => {
        const parsed = actionSchema.safeParse({
          round: String(row.round_id),
          card: String(row.card_id),
          text: String(row.text),
          done: Number(row.done) === 1,
          createdAt: Number(row.created_at),
        });
        return parsed.success ? [parsed.data] : [];
      });
  }

  private closedRoundIds(): { id: string }[] {
    return this.sql
      .exec("SELECT id FROM rounds WHERE state <> 'open'")
      .toArray()
      .map((row) => ({ id: String(row.id) }));
  }

  /** The rounds that are over, the oldest first, with the sums of the closed ones in the order they asked. */
  private history(): ClosedRound[] {
    const sums = new Map<string, CardResult[]>();
    for (const row of this.sql.exec("SELECT * FROM results")) {
      const spread = spreadSchema.safeParse(row.spread);
      const result: CardResult = {
        card: String(row.card_id),
        good: Number(row.good),
        meh: Number(row.meh),
        bad: Number(row.bad),
        spread: spread.success ? spread.data : "agreed",
      };
      const list = sums.get(String(row.round_id)) ?? [];
      list.push(result);
      sums.set(String(row.round_id), list);
    }
    return this.sql
      .exec("SELECT * FROM rounds WHERE state <> 'open' ORDER BY opened_at, id")
      .toArray()
      .map((row) => {
        const id = String(row.id);
        const cards = readCards(row.cards);
        const results = sums.get(id) ?? [];
        return {
          id,
          kind: row.kind === "check" ? "check" : "pulse",
          state: row.state === "closed" ? "closed" : "discarded",
          cards,
          openedAt: Number(row.opened_at),
          closedAt: Number(row.closed_at ?? 0),
          answers: Number(row.answers),
          results: cards.flatMap((card) => results.filter((result) => result.card === card)),
        } satisfies ClosedRound;
      });
  }

  private teamInfo(): TeamInfo {
    const team: TeamInfo = {
      id: this.getMeta("id") ?? "",
      name: this.getMeta("name") ?? "",
      catalogue: (this.getMeta("catalogue") ?? "team") as CatalogueId,
      size: Number(this.getMeta("size") ?? "0"),
      createdAt: Number(this.getMeta("createdAt") ?? "0"),
      deleteAt: Number(this.getMeta("deleteAt") ?? "0"),
    };
    const cadence = readCadence(this.getMeta("cadence"));
    if (cadence !== null) team.cadence = cadence;
    return team;
  }

  /** The number of the last stored change: while a check runs it is kept with the check (StoredCheck). */
  private seq(): number {
    return this.storedCheck()?.seq ?? Number(this.getMeta("seq") ?? "0");
  }

  /** Stores the number of a change: with the running check, or under `seq`. One row either way. */
  private writeSeq(seq: number): void {
    const stored = this.storedCheck();
    if (stored !== null) this.setMeta("check", JSON.stringify({ ...stored, seq }));
    else this.setMeta("seq", String(seq));
  }

  /** The persons behind the joined sockets, one entry per socket, without `except`. */
  private persons(except?: WebSocket): string[] {
    const persons: string[] = [];
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except) continue;
      const person = readAttachment(ws)?.person ?? null;
      if (person !== null) persons.push(person);
    }
    return persons;
  }

  private here(): number {
    return countHere(this.persons());
  }

  /** The names of those here who gave one: one per person, sorted, without who is who. */
  private names(except?: WebSocket): string[] {
    const byPerson = new Map<string, string>();
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except) continue;
      const attachment = readAttachment(ws);
      if (attachment?.person == null || attachment.name === undefined) continue;
      byPerson.set(attachment.person, attachment.name);
    }
    return [...byPerson.values()].sort((a, b) => a.localeCompare(b));
  }

  private hasSiblingWithName(person: string, name: string, except: WebSocket): boolean {
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except) continue;
      const attachment = readAttachment(ws);
      if (attachment?.person === person && attachment.name === name) return true;
    }
    return false;
  }

  private sendSync(ws: WebSocket): void {
    const attachment = readAttachment(ws);
    const role = attachment?.role ?? "member";
    const round = this.openRound();
    const vote = attachment?.vote;
    // the socket's own vote, if it is on the card the check shows: nobody else's is ever in a frame
    const own =
      vote !== undefined &&
      round?.check?.phase === "voting" &&
      vote.round === round.id &&
      vote.card === round.check.card
        ? vote.level
        : undefined;
    const sync: Sync = {
      type: "sync",
      protocolVersion: PROTOCOL_VERSION,
      serverNow: Date.now(),
      team: this.teamInfo(),
      here: this.here(),
      names: this.names(),
      you: own === undefined ? { role } : { role, vote: own },
      round,
      history: this.history(),
      actions: this.actions(),
      seq: this.seq(),
    };
    this.send(ws, sync);
  }

  private getMeta(key: string): string | null {
    const row = this.sql.exec("SELECT value FROM meta WHERE key = ?", key).toArray()[0];
    return row ? String(row.value) : null;
  }

  private setMeta(key: string, value: string): void {
    this.sql.exec(
      "INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      key,
      value,
    );
  }

  // ───────────────────────── sending ─────────────────────────

  private send(ws: WebSocket, event: ServerEvent): void {
    this.trySend(ws, JSON.stringify(event));
  }

  private sendError(ws: WebSocket, code: ErrorCode): void {
    this.send(ws, { type: "error", code });
  }

  private ack(ws: WebSocket, opId: string, seq: number): void {
    this.send(ws, { type: "ack", opId, seq });
  }

  private reject(ws: WebSocket, opId: string, code: RejectCode): void {
    this.send(ws, { type: "reject", opId, code });
  }

  /** To everyone who has joined, except `exclude`. */
  private broadcast(event: ServerEvent, exclude?: WebSocket): void {
    const frame = JSON.stringify(event);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === exclude || (readAttachment(ws)?.person ?? null) === null) continue;
      this.trySend(ws, frame);
    }
  }

  // A socket can die between getWebSockets() and send() — one dead socket
  // must not stop the others from hearing.
  private trySend(ws: WebSocket, frame: string): void {
    try {
      ws.send(frame);
    } catch {
      // already closed
    }
  }

  private close(ws: WebSocket, reason: string): void {
    try {
      ws.close(1000, reason);
    } catch {
      // already closing
    }
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** A round's cards as stored: a JSON list of card ids. */
/** The team's rhythm as it was stored, or null: none, or a row that no longer reads as one. */
function readCadence(stored: string | null): StoredCadence | null {
  if (stored === null) return null;
  const parsed = storedCadenceSchema.safeParse(parseJson(stored));
  return parsed.success ? parsed.data : null;
}

function readCards(stored: unknown): string[] {
  const parsed = parseJson(String(stored));
  return Array.isArray(parsed) ? parsed.filter((card): card is string => typeof card === "string") : [];
}

function readAttachment(ws: WebSocket): SocketAttachment | null {
  const attachment: unknown = ws.deserializeAttachment();
  if (attachment === null || typeof attachment !== "object") return null;
  return attachment as SocketAttachment;
}

/** Whether a text frame is larger than the protocol allows, measured as it travels: in UTF-8 bytes. A string's
 *  length bounds its bytes from both sides, and only a frame between the bounds is encoded. */
function tooLarge(frame: string): boolean {
  if (frame.length > MAX_FRAME_BYTES) return true;
  if (frame.length * 3 <= MAX_FRAME_BYTES) return false;
  return new TextEncoder().encode(frame).byteLength > MAX_FRAME_BYTES;
}
