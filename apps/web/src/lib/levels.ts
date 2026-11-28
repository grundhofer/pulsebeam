// levels.ts: the signs of the scale's three steps and of a card's change, so a step is never told by colour alone
// (PLAN.md 3.6): up for „gut“ and „besser“, level for „geht so“ and „wie zuletzt“, down for „schlecht“ and
// „schlechter“. Always beside the word.
import type { Change, Level } from "@pulsebeam/shared";

export const LEVEL_ICON: Record<Level, string> = { good: "arrow-up--16", meh: "minus--16", bad: "arrow-down--16" };

export const CHANGE_ICON: Record<Change["direction"], string> = {
  better: "arrow-up--16",
  same: "minus--16",
  worse: "arrow-down--16",
};
