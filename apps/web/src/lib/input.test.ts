import { expect, test } from "vitest";
import { teamNameSchema } from "@pulsebeam/shared";
import { checkText, TEAM_NAME_MAX, tidy } from "./input";

test("a text is what is left without the spaces around it", () => {
  expect(tidy("  Team Nord ")).toBe("Team Nord");
});

test("a text may not be empty, and not longer than its bound", () => {
  expect(checkText("Team", TEAM_NAME_MAX)).toBeUndefined();
  expect(checkText("", TEAM_NAME_MAX)).toBe("missing");
  expect(checkText("   ", TEAM_NAME_MAX)).toBe("missing");
  expect(checkText("x".repeat(TEAM_NAME_MAX), TEAM_NAME_MAX)).toBeUndefined();
  expect(checkText("x".repeat(TEAM_NAME_MAX + 1), TEAM_NAME_MAX)).toBe("tooLong");
  // the spaces around it do not count
  expect(checkText(`  ${"x".repeat(TEAM_NAME_MAX)}  `, TEAM_NAME_MAX)).toBeUndefined();
});

test("the bound is the protocol's", () => {
  expect(teamNameSchema.safeParse("x".repeat(TEAM_NAME_MAX)).success).toBe(true);
  expect(teamNameSchema.safeParse("x".repeat(TEAM_NAME_MAX + 1)).success).toBe(false);
});
