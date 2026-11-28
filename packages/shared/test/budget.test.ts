// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from "vitest";
import { budgetResetsAt, DAILY_TEAMS, utcDay } from "../src/index.js";

describe("the day's budget of teams", () => {
  it("is 80 teams where a deployment names no number", () => {
    expect(DAILY_TEAMS).toBe(80);
  });

  it("counts days in UTC: a day begins at 00:00 and ends a millisecond before the next", () => {
    const midnight = Date.UTC(2026, 10, 22);
    expect(utcDay(midnight)).toBe(utcDay(midnight + 1));
    expect(utcDay(midnight + 24 * 60 * 60 * 1000 - 1)).toBe(utcDay(midnight));
    expect(utcDay(midnight + 24 * 60 * 60 * 1000)).toBe(utcDay(midnight) + 1);
    expect(utcDay(midnight - 1)).toBe(utcDay(midnight) - 1);
  });

  it("is whole again at the next 00:00 UTC, also when asked at midnight itself", () => {
    const next = Date.UTC(2026, 10, 23);
    expect(budgetResetsAt(Date.UTC(2026, 10, 22, 12))).toBe(next);
    expect(budgetResetsAt(Date.UTC(2026, 10, 22, 23, 59, 59, 999))).toBe(next);
    expect(budgetResetsAt(Date.UTC(2026, 10, 22))).toBe(next);
  });
});
