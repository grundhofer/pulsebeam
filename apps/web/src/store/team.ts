// team.ts: the team room this tab is in, live: what the socket has told, moved on by the shared reducer. Nothing here
// is stored; a reload comes in again and gets the team as it stands. What the app remembers about teams is
// store/teams.ts. The pattern is IdeaBeam's store/wall.ts (docs/HERKUNFT.md), without optimistic changes: the
// moderation's commands (the team, starting and closing a pulse, leading a check) show once the team has said so, to
// everyone at once. Answering a pulse is no command of the socket: it is a request of its own (lib/api.ts). A vote in
// the check is a command of the socket; it shows as soon as it is sent, in this browser alone.
import { create } from "zustand";
import {
  applyServerEvent,
  generateHexId,
  generateSessionKey,
  initialTeamState,
  PROTOCOL_VERSION,
  type AdminCommand,
  type Level,
  type RejectCode,
  type ServerEvent,
  type TeamState,
  type TeamUpdate,
} from "@pulsebeam/shared";
import { TeamSocket, type ConnectionStatus } from "../lib/socket";
import { useTeams } from "./teams";

/** Why a command of this browser was not taken: the team's own reason, or the rate limit, or the command waited for
 *  a connection behind too many others. */
export type Rejected = RejectCode | "RATE_LIMIT" | "LOST";

type Live = {
  teamId: string | null;
  state: TeamState;
  /** `idle`: not in a room, or refused */
  status: "idle" | ConnectionStatus;
  /** the room was full */
  full: boolean;
  /** the Worker speaks another version of the protocol than this script: the page has to be loaded again */
  outdated: boolean;
  /** the last command of this browser that the team did not take, until the next one or until it is dismissed */
  rejected: Rejected | null;
  /** Comes into the team's room. Coming back, it is the same browser: the session key is the stored one. With an
   *  admin token in this browser's storage, the join carries it and the socket moderates. */
  enter(teamId: string): void;
  /** Leaves the room and forgets what was live. */
  leave(): void;
  /** The moderation's: changes the team's name or size. */
  update(update: TeamUpdate): void;
  /** The moderation's „Behalten“: the team deletes itself 180 days from now. */
  keep(): void;
  /** The moderation's: deletes the team for everyone. */
  deleteTeam(): void;
  /** The moderation's „Puls starten“: a pulse of `days` days asking `cards`. */
  startPulse(days: number, cards: string[]): void;
  /** The moderation's „Jetzt schließen“. */
  closePulse(roundId: string): void;
  /** The moderation's „Check starten“. */
  startCheck(): void;
  /** The moderation's „Nächste Karte“, or skipping the card that is shown. */
  showCard(roundId: string, card: string): void;
  /** The moderation's „Aufdecken“. */
  reveal(roundId: string, card: string): void;
  /** The moderation's „Check beenden“. */
  endCheck(roundId: string): void;
  /** A vote on the card the check shows. */
  vote(roundId: string, card: string, level: Level): void;
  /** The moderation notes the action for a card; an empty text takes it away. */
  setAction(roundId: string, card: string, text: string): void;
  /** Anyone ticks an action off, or takes the tick back. */
  actionDone(roundId: string, card: string, done: boolean): void;
  /** The optional display name: who is here sees it in the check. Never stored, never beside a vote. */
  name: string | null;
  setName(name: string | null): void;
  /** The reason of the last reject has been read. */
  dismissRejected(): void;
};

// the socket is no state: nothing renders from it
let socket: TeamSocket | null = null;
// while in a room: ends following the stored admin tokens
let unfollow = () => {};
// out of step with the team and asked again: no second question until the `sync` that answers
let resyncAsked = false;

const closed = {
  teamId: null,
  state: initialTeamState,
  status: "idle",
  full: false,
  outdated: false,
  rejected: null,
  name: null,
} as const;

export const useTeam = create<Live>()((set, get) => {
  const drop = () => {
    unfollow();
    unfollow = () => {};
    socket?.close();
    socket = null;
    resyncAsked = false;
  };

  const ask = (command: AdminCommand) => {
    if (socket === null) return;
    set({ rejected: null });
    socket.send(command);
  };

  /** The team is gone: say so, stop reconnecting and drop it from the teams this browser knows. */
  const gone = (teamId: string) => {
    drop();
    useTeams.getState().forget(teamId);
    set((live) => (live.teamId === teamId ? { state: { ...live.state, deleted: true }, status: "idle" } : live));
  };

  return {
    ...closed,
    enter(teamId) {
      drop();
      const known = useTeams.getState().teams.find((team) => team.id === teamId);
      // a browser that was never in this team gets a key now; it is stored once the team has let it in
      const sessionKey = known?.sessionKey ?? generateSessionKey();
      set({ ...closed, teamId, status: "connecting" });
      const token = () => useTeams.getState().adminTokens[teamId];
      const onEvent = (event: ServerEvent) => {
        if (get().teamId !== teamId) return;
        if (event.type === "error" && event.code === "ROOM_FULL") {
          // refused: a socket that kept reconnecting would only be refused again
          drop();
          set({ status: "idle", full: true });
          return;
        }
        if (event.type === "team.deleted") {
          gone(teamId);
          return;
        }
        if (event.type === "error" && event.code === "RATE_LIMIT") {
          set({ rejected: "RATE_LIMIT" });
          return;
        }
        if (event.type === "sync") {
          useTeams.getState().remember({ id: teamId, name: event.team.name, sessionKey });
          set({ outdated: event.protocolVersion !== PROTOCOL_VERSION });
          resyncAsked = false;
        }
        if (event.type === "reject") set({ rejected: event.code });
        const state = applyServerEvent(get().state, event);
        set({ state });
        if (state.gap && !resyncAsked && get().status === "online") {
          resyncAsked = true;
          socket?.send({ type: "resync" });
        }
      };
      socket = new TeamSocket({
        teamId,
        join: () => {
          const adminToken = token();
          const name = get().name;
          return {
            type: "join",
            sessionKey,
            ...(adminToken === undefined ? {} : { adminToken }),
            ...(name === null ? {} : { name }),
          };
        },
        onEvent,
        onStatus: (status) => {
          if (get().teamId === teamId) set({ status });
        },
        onLost: () => set({ rejected: "LOST" }),
      });
      // a moderation link opened while this tab is in the room: join again with the token
      let held = token();
      unfollow = useTeams.subscribe((teams) => {
        const now = teams.adminTokens[teamId];
        if (now !== held) {
          held = now;
          socket?.rejoin();
        }
      });
    },
    leave() {
      drop();
      set({ ...closed });
    },
    update(update) {
      ask({ type: "admin.team.update", opId: generateHexId(), update });
    },
    keep() {
      ask({ type: "admin.team.keep", opId: generateHexId() });
    },
    deleteTeam() {
      ask({ type: "admin.team.delete", opId: generateHexId() });
    },
    startPulse(days, cards) {
      ask({ type: "admin.pulse.start", opId: generateHexId(), roundId: generateHexId(), days, cards });
    },
    closePulse(roundId) {
      ask({ type: "admin.pulse.close", opId: generateHexId(), roundId });
    },
    startCheck() {
      ask({ type: "admin.check.start", opId: generateHexId(), roundId: generateHexId() });
    },
    showCard(roundId, card) {
      ask({ type: "admin.check.card", opId: generateHexId(), roundId, card });
    },
    reveal(roundId, card) {
      ask({ type: "admin.check.reveal", opId: generateHexId(), roundId, card });
    },
    endCheck(roundId) {
      ask({ type: "admin.check.end", opId: generateHexId(), roundId });
    },
    vote(roundId, card, level) {
      // shown at once, in this browser alone; a refusal says why
      set((live) => ({ state: { ...live.state, vote: level } }));
      ask({ type: "check.vote", opId: generateHexId(), roundId, card, level });
    },
    setAction(roundId, card, text) {
      ask({ type: "admin.action.set", opId: generateHexId(), roundId, card, text });
    },
    actionDone(roundId, card, done) {
      ask({ type: "action.done", opId: generateHexId(), roundId, card, done });
    },
    setName(name) {
      const next = name === null || name.trim() === "" ? null : name.trim();
      if (next === get().name) return;
      set({ name: next });
      socket?.rejoin();
    },
    dismissRejected() {
      set({ rejected: null });
    },
  };
});
