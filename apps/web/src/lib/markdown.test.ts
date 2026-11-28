import { expect, test } from "vitest";
import { spreadOf, type CardResult, type ClosedRound } from "@pulsebeam/shared";
import i18n from "../i18n";
import { roundMarkdown } from "./markdown";

const result = (card: string, good: number, meh: number, bad: number): CardResult => ({
  card,
  good,
  meh,
  bad,
  spread: spreadOf({ good, meh, bad }),
});
const round = (id: string, results: CardResult[], closedAt: number): ClosedRound => ({
  id,
  kind: "pulse",
  state: "closed",
  cards: results.map((each) => each.card),
  openedAt: closedAt - 1,
  closedAt,
  answers: 7,
  results,
});

test("a round as Markdown: the title, the answers, the least agreed card first, sums and moves only", () => {
  const before = round("1".repeat(32), [result("pace", 0, 2, 5)], new Date(2026, 10, 6, 12).getTime());
  const now = round(
    "2".repeat(32),
    [result("pace", 6, 1, 0), result("speak-up", 3, 0, 3)],
    new Date(2026, 10, 20, 12).getTime(),
  );
  const text = roundMarkdown(i18n.t, "de", { name: "Team Nord", catalogue: "team" }, now, [before, now]);
  expect(text).toBe(
    [
      "# Team Nord · Puls vom 20.11.2026",
      "",
      "7 Antworten, die uneinigsten Karten zuerst.",
      "",
      "## Offen reden · uneinig",
      "",
      "- 3 gut, 0 geht so, 3 schlecht",
      "- zum ersten Mal gefragt",
      "",
      "## Tempo · einig",
      "",
      "- 6 gut, 1 geht so, 0 schlecht",
      "- besser als zuletzt",
      "",
      "Aus PulseBeam: nur Summen, keine einzelnen Antworten.",
      "",
    ].join("\n"),
  );
});

test("a check as Markdown also names the cards with too few votes and its actions", () => {
  const check = {
    ...round("3".repeat(32), [result("pace", 2, 0, 2)], new Date(2026, 10, 27, 12).getTime()),
    kind: "check" as const,
    cards: ["purpose", "pace"],
  };
  const actions = [{ round: check.id, card: "pace", text: "Weniger parallel", done: true, createdAt: 1 }];
  const text = roundMarkdown(i18n.t, "de", { name: "Team Nord", catalogue: "team" }, check, [check], actions);
  expect(text).toContain("# Team Nord · Check vom 27.11.2026");
  expect(text).toContain("Zu wenige Stimmen: Ziel");
  expect(text).toContain("## Maßnahmen\n\n- [x] Weniger parallel (Tempo)");
});
