// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

// The day's budget of teams (PLAN.md 3.5). The free plan's allowance is the account's, shared with RetroBeam and
// IdeaBeam, and it ends at a hard edge: past it everything fails until 00:00 UTC. So the product stops making teams
// before that edge: a team that is made takes one of the day's, and when they are spent no new one is made until
// the day turns. Teams that exist go on. From IdeaBeam's domain/budget.ts (docs/HERKUNFT.md).

const DAY_MS = 24 * 60 * 60 * 1000;

/** How many teams the whole product makes on one UTC day where a deployment names no number of its own. */
export const DAILY_TEAMS = 80;

/** The UTC day a moment falls on, counted from 1970-01-01. Cloudflare's allowances turn with it. */
export function utcDay(now: number): number {
  return Math.floor(now / DAY_MS);
}

/** When the day's budget is whole again: the next 00:00 UTC after `now`. */
export function budgetResetsAt(now: number): number {
  return (utcDay(now) + 1) * DAY_MS;
}
