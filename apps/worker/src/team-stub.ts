// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

import { TEAM_ID_PATTERN } from "@pulsebeam/shared";
import type { RateLimiter } from "./rate-limiter.js";
import type { TeamRoom } from "./team-room.js";

let jurisdictionSupported: boolean | null = null;

// All team DOs live in the EU jurisdiction (PLAN.md 3.4). Every access path goes through this helper, so no team is
// ever made or looked up outside it. From IdeaBeam's wall-stub.ts (docs/HERKUNFT.md).
//
// Local workerd (vite dev, wrangler dev, vitest-pool-workers) throws
// "Jurisdiction restrictions are not implemented in workerd" — production
// Cloudflare implements them. The fallback below exists ONLY for local
// runtimes; EU pinning must be smoke-checked against production after deploy.
function teamNamespace(env: Env): DurableObjectNamespace<TeamRoom> {
  if (jurisdictionSupported === false) return env.TEAM_ROOM;
  try {
    const namespace = env.TEAM_ROOM.jurisdiction("eu");
    jurisdictionSupported = true;
    return namespace;
  } catch (error) {
    // ONLY the local-workerd error may fall through to the plain namespace.
    // Anything else must throw: silently falling back in production would
    // make teams outside the EU.
    if (error instanceof Error && /not implemented/i.test(error.message)) {
      jurisdictionSupported = false;
      return env.TEAM_ROOM;
    }
    throw error;
  }
}

// A team's id IS the id of its Durable Object, as the namespace mints it: 64 hex digits, random, unguessable, and
// valid for this namespace alone. That is what lets the Worker refuse a made-up address without waking, or creating,
// any object: `idFromString` throws for an id the namespace did not make.

/** A team that does not exist yet, with the id its address will carry. */
export function newTeam(env: Env): { teamId: string; stub: DurableObjectStub<TeamRoom> } {
  const namespace = teamNamespace(env);
  const id = namespace.newUniqueId();
  return { teamId: id.toString(), stub: namespace.get(id) };
}

/** The team behind an id from an address, or null when the id is not one this namespace made. Whether the team
 *  still exists is the object's to say (`info()`): a deleted team keeps its id. */
export function teamStub(env: Env, teamId: string): DurableObjectStub<TeamRoom> | null {
  if (!TEAM_ID_PATTERN.test(teamId)) return null;
  const namespace = teamNamespace(env);
  try {
    return namespace.get(namespace.idFromString(teamId));
  } catch {
    return null;
  }
}

/** The single rate-limiter instance. One object, so its counts are exact; not jurisdiction-pinned because it holds
 *  no personal data — ephemeral per-address counters that never touch disk, and one stored count per day: how many
 *  teams were made. */
export function limiterStub(env: Env): DurableObjectStub<RateLimiter> {
  return env.RATE_LIMITER.get(env.RATE_LIMITER.idFromName("global"));
}
