// teams.ts: the teams this browser has been in, kept in localStorage on this device only. There is no account, so
// this is all that leads back to a team: its address, its name and the session key that makes a return the same
// browser. Beside them stand the admin tokens this browser holds: of a team it made, or of a moderation link opened in
// it, and which pulses it answered (that it did, not what). A change of the stored shape raises `version` and gets a `migrate` function beside it. Another tab of this
// browser writes the same key: this tab follows it, so neither overwrites what the other has stored. From IdeaBeam's
// store/walls.ts (docs/HERKUNFT.md), without the display name: PulseBeam asks for none.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { generateSessionKey } from "@pulsebeam/shared";
import { id as product } from "../../sebaro.product.json";

export type KnownTeam = {
  id: string;
  /** the team's name, as its last `sync` gave it */
  name: string;
  /** minted here before the first visit: the same key is the same browser in the room */
  sessionKey: string;
  /** when this browser was last in it, or made it: an ISO date and time */
  visited: string;
};

/** What a forgotten team was here: enough to bring all of it back. */
export type ForgottenTeam = { team: KnownTeam; at: number; adminToken?: string };

type Teams = {
  /** the teams, the one visited last first */
  teams: KnownTeam[];
  /** the admin tokens, by team. A token is the whole right to moderate: it leaves this storage only in the join and
   *  in the moderation link its holder copies */
  adminTokens: Record<string, string>;
  /** Notes a visit: adds the team or renews what is known about it, and puts it first. A session key that is stored
   *  stays; a team that is new takes the key it is given, or a fresh one. */
  remember(team: { id: string; name: string; sessionKey?: string }): KnownTeam;
  /** Keeps a team's admin token. One that is already held is never replaced: nothing changes a team's token, so a
   *  different one can only be wrong, and anybody who knows the team's address can write such a link. */
  keepToken(id: string, adminToken: string): void;
  /** Drops a team that is gone or taken off the list, and its token. Returns what it was, for „Rückgängig“. */
  forget(id: string): ForgottenTeam | null;
  /** Brings a forgotten team back: at its place, with its session key and its token. A team that came back by itself
   *  in the meantime keeps what it has. */
  restore(forgotten: ForgottenTeam): void;
  /** the pulses this browser has answered, by round id: that it did, never what (PLAN.md 3.4). The room then offers
   *  „Antwort ändern“ instead of „Puls beantworten“ */
  answered: string[];
  /** Notes that this browser answered a pulse. */
  markAnswered(roundId: string): void;
};

/** How many answered rounds are remembered: the newest. */
const ANSWERED_KEPT = 200;

const NAME = `${product}-teams`;

export const useTeams = create<Teams>()(
  persist(
    (set, get) => ({
      teams: [],
      adminTokens: {},
      answered: [],
      remember({ id, name, sessionKey }) {
        const before = get().teams.find((team) => team.id === id);
        const team: KnownTeam = {
          id,
          name,
          sessionKey: before?.sessionKey ?? sessionKey ?? generateSessionKey(),
          visited: new Date().toISOString(),
        };
        set({ teams: [team, ...get().teams.filter((other) => other.id !== id)] });
        return team;
      },
      keepToken(id, adminToken) {
        if (get().adminTokens[id] !== undefined) return;
        set({ adminTokens: { ...get().adminTokens, [id]: adminToken } });
      },
      forget(id) {
        const adminTokens = { ...get().adminTokens };
        const adminToken = adminTokens[id];
        delete adminTokens[id];
        const at = get().teams.findIndex((team) => team.id === id);
        const team = get().teams[at];
        set({ teams: get().teams.filter((other) => other.id !== id), adminTokens });
        return team === undefined ? null : { team, at, ...(adminToken === undefined ? {} : { adminToken }) };
      },
      restore({ team, at, adminToken }) {
        const teams = [...get().teams];
        if (!teams.some((other) => other.id === team.id)) teams.splice(at, 0, team);
        set({ teams });
        if (adminToken !== undefined) get().keepToken(team.id, adminToken);
      },
      markAnswered(roundId) {
        if (get().answered.includes(roundId)) return;
        set({ answered: [...get().answered, roundId].slice(-ANSWERED_KEPT) });
      },
    }),
    {
      name: NAME,
      version: 1,
      partialize: ({ teams, adminTokens, answered }) => ({ teams, adminTokens, answered }),
    },
  ),
);

// what another tab stored is read again here; the event never fires in the tab that wrote
window.addEventListener("storage", (event) => {
  if (event.key === NAME) void useTeams.persist.rehydrate();
});
