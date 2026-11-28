import { expect, test } from "vitest";
import i18n from "../i18n";
import { rhythmText, teamCalendar, timeOfDay, weekdayName } from "./calendar";

const TEAM = "ab".repeat(32);
const cadence = { start: "2026-12-02", every: 1, at: 9 * 60 + 5, zone: "Europe/Berlin", setAt: 0 };

test("weekdays and times in the page's language, in 24 hours", () => {
  expect([1, 3, 7].map((day) => weekdayName("de", day))).toEqual(["Montag", "Mittwoch", "Sonntag"]);
  expect(weekdayName("en", 1)).toBe("Monday");
  expect(timeOfDay(0)).toBe("00:00");
  expect(timeOfDay(23 * 60 + 59)).toBe("23:59");
});

test("the rhythm in a sentence", () => {
  expect(rhythmText(i18n.getFixedT("de"), "de", cadence)).toBe("Jede Woche am Mittwoch um 09:05");
  expect(rhythmText(i18n.getFixedT("en"), "en", { ...cadence, every: 3 })).toBe("Every 3 weeks on Wednesday at 09:05");
});

test("the calendar file of a team: its texts, its link, a stable UID", () => {
  const team = { id: TEAM, name: "Team, Nord", cadence };
  const text = teamCalendar(i18n.getFixedT("de"), team, "https://pulsebeam.de", Date.UTC(2026, 10, 28)).replace(
    /\r\n /g,
    "",
  );
  expect(text).toContain(`UID:${TEAM.slice(0, 32)}-takt@pulsebeam.de\r\n`);
  expect(text).toContain("SUMMARY:PulseBeam: Puls von Team\\, Nord\r\n");
  expect(text).toContain(`DESCRIPTION:Zeit für den Puls von Team\\, Nord. Die Moderation startet ihn\\, alle`);
  expect(text).toContain(`Team-Link: https://pulsebeam.de/t/${TEAM}\r\n`);
  expect(text).toContain(`URL:https://pulsebeam.de/t/${TEAM}\r\n`);
  expect(text).toContain("DTSTART;TZID=Europe/Berlin:20261202T090500\r\n");
});
