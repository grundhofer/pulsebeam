// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

// The rules of a team in stage 1 (PLAN.md 3, 5): when it deletes itself, what the moderation may change, how many
// are here, and how a browser moves its picture of the team on from what the worker tells it. Plain functions: the
// Durable Object asks them and stores what they decide, the app renders what they give.

import { cadenceFits, sameCadence } from "./calendar.js";
import type {
  Action,
  ClosedRound,
  Level,
  OpenRound,
  RejectCode,
  Role,
  ServerEvent,
  TeamCommand,
  TeamInfo,
  TeamUpdate,
} from "../protocol.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/** A team deletes itself this long after its last activity (PLAN.md 3.4). */
export const RETENTION_MS = 180 * DAY_MS;
/** The deadline moves at most once a day by itself: every move is two rows written (the deadline and the alarm), and
 *  the free plan's limit that binds is rows written. „Behalten“ moves it always. */
export const RETENTION_STEP_MS = DAY_MS;

/** The new deadline after an activity at `now`, or null: it stays. A visit moves it only when it is more than a day
 *  old; `keep` (the moderation's „Behalten“) moves it in any case. */
export function nextDeleteAt(current: number, now: number, keep = false): number | null {
  if (!keep && current - now >= RETENTION_MS - RETENTION_STEP_MS) return null;
  return now + RETENTION_MS;
}

/** The team after an update at `now`, and whether anything changed. A field the update leaves out stays; a rhythm
 *  of null takes it away, a new one is kept with the moment it was set. */
export function applyUpdate(team: TeamInfo, update: TeamUpdate, now: number): { team: TeamInfo; changed: boolean } {
  const next: TeamInfo = { ...team, ...(update.name === undefined ? {} : { name: update.name }) };
  if (update.size !== undefined) next.size = update.size;
  let cadenceChanged = false;
  if (update.cadence === null && team.cadence !== undefined) {
    delete next.cadence;
    cadenceChanged = true;
  } else if (update.cadence != null && !sameCadence(team.cadence, update.cadence)) {
    next.cadence = { ...update.cadence, setAt: now };
    cadenceChanged = true;
  }
  return { team: next, changed: next.name !== team.name || next.size !== team.size || cadenceChanged };
}

/** What a command of the moderation does. */
export type AdminDecision =
  | { kind: "refused"; code: RejectCode }
  /** the command finds its work done: answered, nothing written */
  | { kind: "unchanged" }
  | { kind: "update"; team: TeamInfo }
  | { kind: "keep"; deleteAt: number }
  | { kind: "delete" };

/** Decides a command of the moderation for a socket of role `role`. */
export function decideAdmin(role: Role, command: TeamCommand, team: TeamInfo, now: number): AdminDecision {
  if (role !== "admin") return { kind: "refused", code: "NOT_ADMIN" };
  switch (command.type) {
    case "admin.team.update": {
      // a rhythm on a day that does not exist, or in a zone the runtime does not know, is no rhythm
      if (command.update.cadence != null && !cadenceFits(command.update.cadence)) {
        return { kind: "refused", code: "INVALID" };
      }
      const { team: next, changed } = applyUpdate(team, command.update, now);
      return changed ? { kind: "update", team: next } : { kind: "unchanged" };
    }
    case "admin.team.keep":
      return { kind: "keep", deleteAt: nextDeleteAt(team.deleteAt, now, true) ?? team.deleteAt };
    case "admin.team.delete":
      return { kind: "delete" };
  }
}

/** How many people are in the room: distinct persons behind the open sockets. A socket that has not joined is
 *  nobody yet. */
export function countHere(persons: Iterable<string | null>): number {
  const seen = new Set<string>();
  for (const person of persons) if (person !== null) seen.add(person);
  return seen.size;
}

/** What a browser knows of the team it is in, moved on by the worker's frames. */
export type TeamState = {
  team: TeamInfo | null;
  here: number;
  role: Role;
  /** the number of the last stored change this browser knows */
  seq: number;
  /** the worker said a number this browser did not expect: it has to ask again (`resync`) */
  gap: boolean;
  deleted: boolean;
  /** the round that runs, a pulse or a check, or null */
  round: OpenRound | null;
  /** the rounds that are over, the oldest first */
  history: ClosedRound[];
  /** the names of those here who gave one */
  names: string[];
  /** in a check: this browser's own vote on the card that is shown, or null */
  vote: Level | null;
  /** the actions of the team's checks */
  actions: Action[];
};

export const initialTeamState: TeamState = {
  team: null,
  here: 0,
  role: "member",
  seq: 0,
  gap: false,
  deleted: false,
  round: null,
  history: [],
  names: [],
  vote: null,
  actions: [],
};

/** The team after a frame of the worker. Frames that say nothing about the team leave it as it is. */
export function applyServerEvent(state: TeamState, event: ServerEvent): TeamState {
  switch (event.type) {
    case "sync":
      return {
        team: event.team,
        here: event.here,
        role: event.you.role,
        seq: event.seq,
        gap: false,
        deleted: false,
        round: event.round,
        history: event.history,
        names: event.names,
        vote: event.you.vote ?? null,
        actions: event.actions,
      };
    case "room.occupancy":
      return { ...state, here: event.here, names: event.names };
    case "team.updated":
      if (event.seq !== state.seq + 1) return { ...state, gap: true };
      return { ...state, team: event.team, seq: event.seq };
    case "team.deleted":
      return { ...state, deleted: true };
    case "round.started":
      if (event.seq !== state.seq + 1) return { ...state, gap: true };
      return { ...state, round: event.round, seq: event.seq, vote: null };
    case "round.progress":
      if (state.round === null || state.round.id !== event.roundId) return state;
      return { ...state, round: { ...state.round, answers: event.answers } };
    case "round.closed":
    case "round.discarded":
      if (event.seq !== state.seq + 1) return { ...state, gap: true };
      return {
        ...state,
        round: state.round?.id === event.round.id ? null : state.round,
        history: [...state.history.filter((round) => round.id !== event.round.id), event.round],
        seq: event.seq,
        vote: state.round?.id === event.round.id ? null : state.vote,
      };
    case "card.shown": {
      if (event.seq !== state.seq + 1) return { ...state, gap: true };
      const round = state.round;
      if (round === null || round.id !== event.roundId || round.check === undefined) return { ...state, gap: true };
      return {
        ...state,
        round: { ...round, answers: 0, check: { card: event.card, phase: "voting", revealed: round.check.revealed } },
        seq: event.seq,
        vote: null,
      };
    }
    case "card.revealed": {
      if (event.seq !== state.seq + 1) return { ...state, gap: true };
      const round = state.round;
      if (round === null || round.id !== event.roundId || round.check === undefined) return { ...state, gap: true };
      const revealed = [...round.check.revealed.filter((card) => card.card !== event.card.card), event.card];
      return {
        ...state,
        round: { ...round, check: { card: round.check.card, phase: "revealed", revealed } },
        seq: event.seq,
      };
    }
    case "check.voted":
      if (state.round?.id !== event.roundId || state.round.check?.card !== event.card) return state;
      return { ...state, vote: event.level };
    case "action.updated": {
      if (event.seq !== state.seq + 1) return { ...state, gap: true };
      const same = (action: Action) => action.round === event.round && action.card === event.card;
      const updated = event.action;
      const actions =
        updated === null
          ? state.actions.filter((action) => !same(action))
          : state.actions.some(same)
            ? state.actions.map((action) => (same(action) ? updated : action))
            : [...state.actions, updated];
      return { ...state, actions, seq: event.seq };
    }
    default:
      return state;
  }
}
