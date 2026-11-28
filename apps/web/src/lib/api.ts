// api.ts: the requests the app makes beside a team's socket: make a team, ask for a team, and answer a pulse. Both go to the
// app's own origin, to the Worker under /api/. A failure is a value, not an exception: the view says in a sentence
// what is wrong and what to do. From IdeaBeam's lib/api.ts (docs/HERKUNFT.md).
import {
  budgetSpentSchema,
  createTeamResponseSchema,
  teamInfoSchema,
  type CreateTeamRequest,
  type CreateTeamResponse,
  type PulseAnswerRequest,
  type TeamInfo,
} from "@pulsebeam/shared";

/** A new team with its two capabilities, or why there is none: too many teams from this address in a minute
 *  (`limited`), the day's teams of the whole product are taken until `resetsAt` (`spent`), or anything else, no
 *  connection first of all (`failed`). */
export type Made =
  | { ok: true; team: CreateTeamResponse }
  | { ok: false; why: "limited" | "failed" }
  | { ok: false; why: "spent"; resetsAt: number };

export async function createTeam(request: CreateTeamRequest): Promise<Made> {
  try {
    const response = await fetch("/api/teams", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
    });
    if (response.status === 429) {
      // two brakes answer 429: the one per address, and the day's budget, which says when it goes on
      const spent = budgetSpentSchema.safeParse(await response.json().catch(() => null));
      return spent.success ? { ok: false, why: "spent", resetsAt: spent.data.resetsAt } : { ok: false, why: "limited" };
    }
    if (!response.ok) return { ok: false, why: "failed" };
    const made = createTeamResponseSchema.safeParse(await response.json());
    return made.success ? { ok: true, team: made.data } : { ok: false, why: "failed" };
  } catch {
    return { ok: false, why: "failed" };
  }
}

/** A team, or why there is none: no such team, never made or deleted (`unknown`), or the request itself failed
 *  (`failed`), which says nothing about the team. */
export type Found = { ok: true; team: TeamInfo } | { ok: false; why: "unknown" | "failed" };

export async function findTeam(teamId: string): Promise<Found> {
  try {
    const response = await fetch(`/api/teams/${encodeURIComponent(teamId)}`);
    if (response.status === 404) return { ok: false, why: "unknown" };
    if (!response.ok) return { ok: false, why: "failed" };
    const body = (await response.json()) as { team?: unknown };
    const team = teamInfoSchema.safeParse(body.team);
    return team.success ? { ok: true, team: team.data } : { ok: false, why: "failed" };
  } catch {
    return { ok: false, why: "failed" };
  }
}

/** An answer to a pulse was taken, or why not: the pulse is over (`closed`), the answer does not fit it (`invalid`),
 *  it takes no more answers (`full`), too many answers from this address in a minute (`limited`), or anything else,
 *  no connection first of all (`failed`). The Worker's answer says nothing more: nothing about the others. */
export type Answered = { ok: true } | { ok: false; why: "closed" | "invalid" | "full" | "limited" | "failed" };

export async function answerPulse(teamId: string, request: PulseAnswerRequest): Promise<Answered> {
  try {
    const response = await fetch(`/api/teams/${encodeURIComponent(teamId)}/pulse`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
    });
    if (response.ok) return { ok: true };
    if (response.status === 429) return { ok: false, why: "limited" };
    if (response.status === 400) return { ok: false, why: "invalid" };
    if (response.status === 404) return { ok: false, why: "closed" };
    if (response.status === 409) {
      const body = (await response.json().catch(() => null)) as { error?: unknown } | null;
      return { ok: false, why: body?.error === "ROUND_FULL" ? "full" : "closed" };
    }
    return { ok: false, why: "failed" };
  } catch {
    return { ok: false, why: "failed" };
  }
}
