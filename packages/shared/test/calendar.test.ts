// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

import { describe, expect, it } from "vitest";
import {
  cadenceFits,
  cadenceFrom,
  cadenceSchema,
  calendarFile,
  EVENT_MINUTES,
  fold,
  knownZone,
  nextPulse,
  sameCadence,
  weekdayOf,
  zoneDefinition,
  zoneOffset,
  type StoredCadence,
} from "../src/index.js";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
// Saturday, 28 November 2026, 12:00 UTC
const NOW = Date.UTC(2026, 10, 28, 12);
const TEAM_LINK = `https://pulsebeam.de/t/${"a".repeat(64)}`;

const cadence: StoredCadence = { start: "2026-11-30", every: 2, at: 10 * 60, zone: "Europe/Berlin", setAt: NOW };
const words = {
  summary: "PulseBeam: Puls von Team Nord",
  description: `Zeit für den Puls. Team-Link: ${TEAM_LINK}`,
  url: TEAM_LINK,
  alarm: "Puls von Team Nord",
};
const file = calendarFile({ uid: "takt-aaaa@pulsebeam.de", now: NOW, cadence, text: words });

/** The content lines of a file: unfolded (RFC 5545 3.1), without the last empty one. */
function unfold(ics: string): string[] {
  return ics.replace(/\r\n /g, "").split("\r\n").slice(0, -1);
}

/** The VTIMEZONE part `kind` of a file, as a map of its properties. */
function part(ics: string, kind: "STANDARD" | "DAYLIGHT"): Record<string, string> | null {
  const lines = unfold(ics);
  const begin = lines.indexOf(`BEGIN:${kind}`);
  if (begin === -1) return null;
  const end = lines.indexOf(`END:${kind}`, begin);
  return Object.fromEntries(lines.slice(begin + 1, end).map((line) => line.split(/:(.*)/s).slice(0, 2)));
}

describe("time zones", () => {
  it("knows the zones of the IANA database and nothing else", () => {
    expect(knownZone("Europe/Berlin")).toBe(true);
    expect(knownZone("America/Argentina/Buenos_Aires")).toBe(true);
    expect(knownZone("UTC")).toBe(true);
    expect(knownZone("Mars/Olympus_Mons")).toBe(false);
  });

  it("reads a zone's offset at a moment, with summer time", () => {
    expect(zoneOffset("Europe/Berlin", Date.UTC(2026, 0, 15))).toBe(60);
    expect(zoneOffset("Europe/Berlin", Date.UTC(2026, 6, 15))).toBe(120);
    expect(zoneOffset("America/New_York", Date.UTC(2026, 0, 15))).toBe(-300);
    expect(zoneOffset("Asia/Kolkata", Date.UTC(2026, 6, 15))).toBe(330);
    expect(zoneOffset("UTC", NOW)).toBe(0);
  });
});

describe("the rhythm", () => {
  it("is refused with a day that does not exist or a zone nobody knows", () => {
    expect(cadenceFits(cadence)).toBe(true);
    expect(cadenceFits({ ...cadence, start: "2026-02-31" })).toBe(false);
    expect(cadenceFits({ ...cadence, zone: "Mars/Olympus_Mons" })).toBe(false);
  });

  it("the schema takes every one to four weeks, a time of day and a zone's name", () => {
    expect(cadenceSchema.safeParse({ start: "2026-11-30", every: 1, at: 0, zone: "UTC" }).success).toBe(true);
    for (const wrong of [
      { ...cadence, every: 0 },
      { ...cadence, every: 5 },
      { ...cadence, at: 1440 },
      { ...cadence, start: "30.11.2026" },
      { ...cadence, zone: "../etc" },
      { ...cadence, zone: "Europe/Berlin\r\nX-EVIL:1" },
    ]) {
      expect(cadenceSchema.safeParse(wrong).success).toBe(false);
    }
  });

  it("starts on the chosen weekday, today or after, in the moderation's zone", () => {
    expect(cadenceFrom(1, 2, 600, "Europe/Berlin", NOW)).toEqual({
      start: "2026-11-30",
      every: 2,
      at: 600,
      zone: "Europe/Berlin",
    });
    // Saturday is today
    expect(cadenceFrom(6, 1, 600, "Europe/Berlin", NOW).start).toBe("2026-11-28");
    expect(cadenceFrom(5, 1, 600, "Europe/Berlin", NOW).start).toBe("2026-12-04");
    // at 23:30 UTC on Saturday it is already Sunday in Tokyo
    expect(cadenceFrom(7, 1, 600, "Asia/Tokyo", Date.UTC(2026, 10, 28, 23, 30)).start).toBe("2026-11-29");
    expect(weekdayOf("2026-11-30")).toBe(1);
    expect(weekdayOf("2026-12-06")).toBe(7);
  });

  it("knows its next pulse: the first day, then every `every` weeks, at the time of its zone", () => {
    expect(nextPulse(cadence, NOW)).toBe(Date.UTC(2026, 10, 30, 9));
    expect(nextPulse(cadence, Date.UTC(2026, 10, 30, 9))).toBe(Date.UTC(2026, 10, 30, 9));
    expect(nextPulse(cadence, Date.UTC(2026, 10, 30, 9, 1))).toBe(Date.UTC(2026, 11, 14, 9));
    expect(nextPulse(cadence, Date.UTC(2027, 0, 20))).toBe(Date.UTC(2027, 0, 25, 9));
  });

  it("stays at 10:00 when summer time begins", () => {
    const weekly = { start: "2027-03-22", every: 1, at: 600, zone: "Europe/Berlin" };
    expect(nextPulse(weekly, Date.UTC(2027, 2, 22, 12))).toBe(Date.UTC(2027, 2, 29, 8));
  });

  it("is the same whenever it was set", () => {
    expect(sameCadence(cadence, { start: "2026-11-30", every: 2, at: 600, zone: "Europe/Berlin" })).toBe(true);
    expect(sameCadence(cadence, { ...cadence, every: 1 })).toBe(false);
    expect(sameCadence(undefined, cadence)).toBe(false);
  });
});

describe("the calendar file (RFC 5545)", () => {
  it("ends every line with CRLF, and with one at the end", () => {
    expect(file.endsWith("\r\n")).toBe(true);
    expect(file.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
  });

  it("folds no line beyond 75 octets and cuts no character in two", () => {
    const long = calendarFile({
      uid: "takt-aaaa@pulsebeam.de",
      now: NOW,
      cadence,
      text: { ...words, description: `${"Größenänderungsübersicht für Ölförderung ".repeat(6)}${TEAM_LINK}` },
    });
    for (const line of long.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(unfold(long).find((line) => line.startsWith("DESCRIPTION:Größen"))).toContain(TEAM_LINK);
    expect(long).not.toContain("�");
    expect(fold("a".repeat(75))).toBe("a".repeat(75));
    expect(fold("a".repeat(76))).toBe(`${"a".repeat(75)}\r\n a`);
  });

  it("is one calendar with one recurring event, every component closed", () => {
    const lines = unfold(file);
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines.at(-1)).toBe("END:VCALENDAR");
    expect(lines).toContain("VERSION:2.0");
    expect(lines.filter((line) => line.startsWith("PRODID:"))).toHaveLength(1);
    expect(lines.filter((line) => line === "BEGIN:VEVENT")).toHaveLength(1);
    const stack: string[] = [];
    for (const line of lines) {
      if (line.startsWith("BEGIN:")) stack.push(line.slice(6));
      if (line.startsWith("END:")) expect(stack.pop()).toBe(line.slice(4));
    }
    expect(stack).toEqual([]);
  });

  it("names the event with UID, DTSTAMP, start, end and the rule of the rhythm", () => {
    const lines = unfold(file);
    expect(lines).toContain("UID:takt-aaaa@pulsebeam.de");
    expect(lines).toContain("DTSTAMP:20261128T120000Z");
    expect(lines).toContain("DTSTART;TZID=Europe/Berlin:20261130T100000");
    expect(lines).toContain(`DTEND;TZID=Europe/Berlin:20261130T10${String(EVENT_MINUTES).padStart(2, "0")}00`);
    expect(lines).toContain("RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO");
    expect(lines.find((line) => line.startsWith("SEQUENCE:"))).toMatch(/^SEQUENCE:\d{1,9}$/);
    expect(lines).toContain("BEGIN:VALARM");
    expect(lines).toContain("TRIGGER:PT0S");
  });

  it("carries the team's link and nothing of the moderation", () => {
    expect(unfold(file)).toContain(`URL:${TEAM_LINK}`);
    expect(unfold(file).find((line) => line.startsWith("DESCRIPTION:Zeit"))).toContain(TEAM_LINK);
    expect(file).not.toMatch(/admin/i);
  });

  it("escapes commas, semicolons, backslashes and new lines in its texts", () => {
    const odd = calendarFile({
      uid: "x@pulsebeam.de",
      now: NOW,
      cadence,
      text: { ...words, summary: "Team, Nord; Süd \\ A\nB" },
    });
    expect(unfold(odd)).toContain("SUMMARY:Team\\, Nord\\; Süd \\\\ A\\nB");
  });

  it("ends an event that begins at 23:50 on the next day", () => {
    const late = calendarFile({
      uid: "x@pulsebeam.de",
      now: NOW,
      cadence: { ...cadence, at: 23 * 60 + 50 },
      text: words,
    });
    expect(unfold(late)).toContain("DTEND;TZID=Europe/Berlin:20261201T000500");
  });

  it("defines Berlin's zone with summer time from the last Sunday of March to the last Sunday of October", () => {
    expect(part(file, "DAYLIGHT")).toEqual({
      DTSTART: "19700329T020000",
      TZOFFSETFROM: "+0100",
      TZOFFSETTO: "+0200",
      RRULE: "FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
    });
    expect(part(file, "STANDARD")).toEqual({
      DTSTART: "19701025T030000",
      TZOFFSETFROM: "+0200",
      TZOFFSETTO: "+0100",
      RRULE: "FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
    });
  });

  it("writes a change on the first Sunday from a day of the month as such (Chile)", () => {
    const chile = calendarFile({
      uid: "x@pulsebeam.de",
      now: NOW,
      cadence: { ...cadence, zone: "America/Santiago" },
      text: words,
    });
    expect(part(chile, "DAYLIGHT")?.RRULE).toBe("FREQ=YEARLY;BYMONTH=9;BYMONTHDAY=2,3,4,5,6,7,8;BYDAY=SU");
  });

  it("defines New York's, Sydney's and Kolkata's zones", () => {
    const at = (zone: string) =>
      calendarFile({ uid: "x@pulsebeam.de", now: NOW, cadence: { ...cadence, zone }, text: words });
    expect(part(at("America/New_York"), "DAYLIGHT")).toMatchObject({
      DTSTART: "19700308T020000",
      RRULE: "FREQ=YEARLY;BYMONTH=3;BYDAY=2SU",
      TZOFFSETTO: "-0400",
    });
    expect(part(at("America/New_York"), "STANDARD")).toMatchObject({
      DTSTART: "19701101T020000",
      RRULE: "FREQ=YEARLY;BYMONTH=11;BYDAY=1SU",
      TZOFFSETTO: "-0500",
    });
    // the southern half: summer time from October to April
    expect(part(at("Australia/Sydney"), "DAYLIGHT")).toMatchObject({
      RRULE: "FREQ=YEARLY;BYMONTH=10;BYDAY=1SU",
      TZOFFSETFROM: "+1000",
      TZOFFSETTO: "+1100",
    });
    expect(part(at("Australia/Sydney"), "STANDARD")).toMatchObject({ RRULE: "FREQ=YEARLY;BYMONTH=4;BYDAY=1SU" });
    expect(part(at("Asia/Kolkata"), "DAYLIGHT")).toBeNull();
    expect(part(at("Asia/Kolkata"), "STANDARD")).toEqual({
      DTSTART: "19700101T000000",
      TZOFFSETFROM: "+0530",
      TZOFFSETTO: "+0530",
    });
  });

  it("its yearly rules meet the zone's real changes in the years after the first pulse", () => {
    // read the rule as a calendar does, and ask the runtime whether the offset changes at that local moment
    const weekdays = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"];
    for (const zone of ["Europe/Berlin", "America/New_York", "Australia/Sydney", "America/Santiago"]) {
      const lines = zoneDefinition(zone, 2026, NOW);
      for (const kind of ["DAYLIGHT", "STANDARD"] as const) {
        const begin = lines.indexOf(`BEGIN:${kind}`);
        if (begin === -1) continue;
        const props = Object.fromEntries(
          lines.slice(begin + 1, lines.indexOf(`END:${kind}`, begin)).map((line) => line.split(/:(.*)/s).slice(0, 2)),
        );
        const rule = /BYMONTH=(\d+);(?:BYMONTHDAY=(\d+)[\d,]*;)?BYDAY=(-?\d)?(\w\w)/.exec(props.RRULE ?? "");
        if (rule === null) throw new Error(`no rule in ${zone}`);
        const [month, from, n, day] = [
          Number(rule[1]),
          Number(rule[2] ?? 0),
          Number(rule[3] ?? 0),
          weekdays.indexOf(rule[4] ?? ""),
        ];
        const hours = Number(props.DTSTART?.slice(9, 11));
        const minutes = Number(props.DTSTART?.slice(11, 13));
        const offsetFrom = Number(props.TZOFFSETFROM?.slice(0, 3)) * 60;
        for (let year = 2027; year <= 2031; year += 1) {
          const candidates: number[] = [];
          for (let date = 1; date <= 31; date += 1) {
            const utc = Date.UTC(year, month - 1, date);
            if (new Date(utc).getUTCMonth() !== month - 1) break;
            if ((new Date(utc).getUTCDay() + 6) % 7 === day) candidates.push(date);
          }
          const date = from > 0 ? candidates.find((d) => d >= from) : n > 0 ? candidates[n - 1] : candidates.at(-1);
          const change = Date.UTC(year, month - 1, date ?? 1, hours, minutes) - offsetFrom * 60 * 1000;
          expect(zoneOffset(zone, change - 60_000), `${zone} ${kind} ${year}`).not.toBe(
            zoneOffset(zone, change + 60_000),
          );
        }
      }
    }
  });

  it("puts every later pulse at the same wall time, before and after summer time", () => {
    // the moments the file means, read back with the runtime: always 10:00 in Berlin
    for (let k = 0; k < 30; k += 1) {
      const moment = nextPulse(cadence, Date.UTC(2026, 10, 30, 9) + k * 14 * DAY);
      const wall = new Date(moment + zoneOffset("Europe/Berlin", moment) * 60_000);
      expect(wall.getUTCHours() * 60 + wall.getUTCMinutes()).toBe(600);
      expect(wall.getUTCDay()).toBe(1);
    }
  });
});
