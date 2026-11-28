// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

// The rhythm of the pulse (PLAN.md 2.1, „Erinnerung“): when the next pulse is due, and the calendar file that puts
// the rhythm into Apple Calendar, Google Calendar or Outlook as a recurring event with the team's link (RFC 5545).
// Plain functions: the moderation's browser sets the rhythm, the team keeps it, every browser builds the same file
// from it and hands it over as a download. No subscription: a subscribed calendar is fetched by the calendar's own
// servers, and its address would carry the team's id to them.
//
// Time zones: the rhythm is wall time in the moderation's zone („montags um 10:00 in Europe/Berlin“), so it stays at
// 10:00 across the change of summer time and lands at the same moment for a member in another zone. The file names
// the zone with TZID and defines it in a VTIMEZONE, as RFC 5545 asks for every TZID it uses: Google and Apple know
// the IANA names, Outlook reads the definition. The definition is derived from the runtime's time zone data (Intl)
// for the year of the first pulse; a zone without summer time gets one STANDARD part.

import type { Cadence, StoredCadence } from "../protocol.js";

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** The weekdays as RFC 5545 names them, Monday first (ISO 8601: Monday is 1). */
export const WEEKDAYS = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"] as const;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterOf(zone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(zone);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
    formatters.set(zone, formatter);
  }
  return formatter;
}

/** Whether the runtime knows the time zone. */
export function knownZone(zone: string): boolean {
  try {
    formatterOf(zone);
    return true;
  } catch {
    return false;
  }
}

/** How far `zone` is ahead of UTC at `instant`, in minutes. */
export function zoneOffset(zone: string, instant: number): number {
  const parts: Record<string, number> = {};
  for (const part of formatterOf(zone).formatToParts(new Date(instant))) {
    if (part.type !== "literal") parts[part.type] = Number(part.value);
  }
  const wall = Date.UTC(
    parts.year ?? 1970,
    (parts.month ?? 1) - 1,
    parts.day ?? 1,
    parts.hour ?? 0,
    parts.minute ?? 0,
    parts.second ?? 0,
  );
  return Math.round((wall - Math.floor(instant / 1000) * 1000) / MINUTE_MS);
}

/** A day of the calendar, counted in days since 1970-01-01. */
type Day = number;

function dayOf(date: string): Day | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (match === null) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const utc = Date.UTC(year, month - 1, day);
  const back = new Date(utc);
  // 2026-02-31 is no day
  if (back.getUTCFullYear() !== year || back.getUTCMonth() !== month - 1 || back.getUTCDate() !== day) return null;
  return utc / DAY_MS;
}

function dateOf(day: Day): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

/** The ISO weekday of a day: Monday 1 … Sunday 7. */
function weekdayOfDay(day: Day): number {
  // 1970-01-01 was a Thursday
  return ((((day + 3) % 7) + 7) % 7) + 1;
}

/** The ISO weekday of the rhythm's first day: Monday 1 … Sunday 7. */
export function weekdayOf(start: string): number {
  const day = dayOf(start);
  return day === null ? 1 : weekdayOfDay(day);
}

/** The day it is at `instant` in `zone`. */
function todayIn(zone: string, instant: number): Day {
  return Math.floor((instant + zoneOffset(zone, instant) * MINUTE_MS) / DAY_MS);
}

/** The moment it is `minutes` after midnight of `day` in `zone`. In the hour the clocks skip, a moment after it. */
function instantOf(zone: string, day: Day, minutes: number): number {
  const wall = day * DAY_MS + minutes * MINUTE_MS;
  const first = wall - zoneOffset(zone, wall) * MINUTE_MS;
  return wall - zoneOffset(zone, first) * MINUTE_MS;
}

/** Whether a rhythm can be kept: its first day exists and the runtime knows its zone. */
export function cadenceFits(cadence: Cadence): boolean {
  return dayOf(cadence.start) !== null && knownZone(cadence.zone);
}

/** Whether two rhythms are the same, whenever they were set. */
export function sameCadence(kept: Cadence | undefined, other: Cadence): boolean {
  return (
    kept !== undefined &&
    kept.start === other.start &&
    kept.every === other.every &&
    kept.at === other.at &&
    kept.zone === other.zone
  );
}

/** The rhythm the moderation means with a weekday (ISO, Monday 1), every `every` weeks at `at` minutes after
 *  midnight, set at `now` in `zone`: its first day is that weekday today or after. */
export function cadenceFrom(weekday: number, every: number, at: number, zone: string, now: number): Cadence {
  const today = todayIn(zone, now);
  const ahead = (((weekday - weekdayOfDay(today)) % 7) + 7) % 7;
  return { start: dateOf(today + ahead), every, at, zone };
}

/** The moment of the next pulse of the rhythm at `now` or after: its first day plus a multiple of `every` weeks, at
 *  its time in its zone. */
export function nextPulse(cadence: Cadence, now: number): number {
  const start = dayOf(cadence.start) ?? 0;
  const step = 7 * cadence.every;
  const passed = Math.max(0, Math.floor((todayIn(cadence.zone, now) - start) / step));
  for (let k = passed; ; k += 1) {
    const moment = instantOf(cadence.zone, start + k * step, cadence.at);
    if (moment >= now) return moment;
  }
}

// ───────────────────────── the calendar file (RFC 5545) ─────────────────────────

/** How long the event in the calendar lasts: long enough to answer five questions. */
export const EVENT_MINUTES = 15;

/** What the calendar file says, beside the rhythm. Texts are the app's, in the reader's language. */
export type CalendarText = {
  /** the event's title, „PulseBeam: Puls von Team Nord“ */
  summary: string;
  /** what it is for, with the team's link written out */
  description: string;
  /** the team's link: never the moderation's link, never the admin token */
  url: string;
  /** what the reminder says when the event begins */
  alarm: string;
};

/** Escapes a TEXT value (RFC 5545 3.3.11). */
function text(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

const encoder = new TextEncoder();

/** Folds a content line at 75 octets (RFC 5545 3.1): every further line starts with one space, and no character is
 *  cut in two. */
export function fold(line: string): string {
  const out: string[] = [];
  let current = "";
  let octets = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    // the space that begins a continuation counts towards its 75
    if (octets + size > 75) {
      out.push(current);
      current = " ";
      octets = 1;
    }
    current += char;
    octets += size;
  }
  out.push(current);
  return out.join("\r\n");
}

const pad = (value: number, length = 2) => String(value).padStart(length, "0");

/** A local date-time of RFC 5545 (FORM #3 with TZID): 20261130T100000. */
function localStamp(day: Day, minutes: number): string {
  const date = new Date(day * DAY_MS + minutes * MINUTE_MS);
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}00`
  );
}

/** A UTC date-time: 20261128T101500Z. */
function utcStamp(instant: number): string {
  return new Date(Math.floor(instant / 1000) * 1000).toISOString().replace(/[-:]/g, "").replace(".000", "");
}

/** An offset of RFC 5545: +0100, -0330. */
function offsetText(minutes: number): string {
  const sign = minutes < 0 ? "-" : "+";
  const abs = Math.abs(minutes);
  return `${sign}${pad(Math.floor(abs / 60))}${pad(abs % 60)}`;
}

/** A change of a zone's offset: the moment and the offsets before and after. */
type Change = { at: number; from: number; to: number };

/** The changes of `zone`'s offset in `year`, to the minute. */
function changesIn(zone: string, year: number): Change[] {
  const changes: Change[] = [];
  const begin = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  let before = zoneOffset(zone, begin);
  for (let at = begin + DAY_MS; at <= end; at += DAY_MS) {
    const now = zoneOffset(zone, at);
    if (now === before) continue;
    // the minute of the change, between the two samples
    let low = at - DAY_MS;
    let high = at;
    while (high - low > MINUTE_MS) {
      const middle = low + Math.floor((high - low) / 2 / MINUTE_MS) * MINUTE_MS;
      if (zoneOffset(zone, middle) === before) low = middle;
      else high = middle;
    }
    changes.push({ at: high, from: before, to: now });
    before = now;
  }
  return changes;
}

/** The day of month `month` (1 to 12) of `year` that is the `n`th `weekday` (ISO), or the last one with n = -1. */
function nthWeekday(year: number, month: number, weekday: number, n: number): Day {
  if (n > 0) {
    const first = Date.UTC(year, month - 1, 1) / DAY_MS;
    return first + ((((weekday - weekdayOfDay(first)) % 7) + 7) % 7) + (n - 1) * 7;
  }
  const last = Date.UTC(year, month, 0) / DAY_MS;
  return last - ((((weekdayOfDay(last) - weekday) % 7) + 7) % 7);
}

/** When in a year a zone's offset changes, as RRULE says it: the `n`th `weekday` of `month` (n = -1: the last one),
 *  or the first `weekday` on or after the `from`th of `month` (Chile: „the first Sunday from the 2nd of
 *  September“). */
type YearlyRule = { month: number; weekday: number; n: number } | { month: number; weekday: number; from: number };

function ruleDay(year: number, rule: YearlyRule): Day {
  if ("n" in rule) return nthWeekday(year, rule.month, rule.weekday, rule.n);
  const from = Date.UTC(year, rule.month - 1, rule.from) / DAY_MS;
  return from + ((((rule.weekday - weekdayOfDay(from)) % 7) + 7) % 7);
}

function ruleText(rule: YearlyRule): string {
  const day = WEEKDAYS[rule.weekday - 1] ?? "SU";
  if ("n" in rule) return `FREQ=YEARLY;BYMONTH=${rule.month};BYDAY=${rule.n}${day}`;
  const days = Array.from({ length: 7 }, (_, index) => rule.from + index).join(",");
  return `FREQ=YEARLY;BYMONTH=${rule.month};BYMONTHDAY=${days};BYDAY=${day}`;
}

/** How many years after the first pulse a rule has to meet the zone's real changes to be taken. */
const RULE_YEARS = 10;

/** The yearly rule of a change: of the rules that give its day, the first one that also meets the zone's changes in
 *  the RULE_YEARS years after (the runtime's data says where the offset changes), else the plain one of its year. */
function ruleOf(zone: string, change: Change): { rule: YearlyRule; minutes: number } {
  // the change as the clock showed it just before
  const wall = change.at + change.from * MINUTE_MS;
  const date = new Date(wall);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const dayOfMonth = date.getUTCDate();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const weekday = weekdayOfDay(Math.floor(wall / DAY_MS));
  const minutes = date.getUTCHours() * 60 + date.getUTCMinutes();
  const candidates: YearlyRule[] = [];
  if (dayOfMonth <= 28) candidates.push({ month, weekday, n: Math.ceil(dayOfMonth / 7) });
  if (dayOfMonth + 7 > daysInMonth) candidates.push({ month, weekday, n: -1 });
  for (let from = Math.max(1, dayOfMonth - 6); from <= dayOfMonth; from += 1) {
    if (from + 6 <= daysInMonth) candidates.push({ month, weekday, from });
  }
  const meets = (rule: YearlyRule) => {
    for (let later = year + 1; later <= year + RULE_YEARS; later += 1) {
      const moment = ruleDay(later, rule) * DAY_MS + minutes * MINUTE_MS - change.from * MINUTE_MS;
      if (zoneOffset(zone, moment - MINUTE_MS) === zoneOffset(zone, moment + MINUTE_MS)) return false;
    }
    return true;
  };
  const fallback = candidates[0] ?? { month, weekday, n: -1 };
  return { rule: candidates.find(meets) ?? fallback, minutes };
}

/** One part of a VTIMEZONE: STANDARD or DAYLIGHT, from a change of the offset, recurring every year. */
function zonePart(kind: "STANDARD" | "DAYLIGHT", zone: string, change: Change): string[] {
  const { rule, minutes } = ruleOf(zone, change);
  // the rule's first year, 1970, as calendars write it: before any event of the file
  return [
    `BEGIN:${kind}`,
    `DTSTART:${localStamp(ruleDay(1970, rule), minutes)}`,
    `TZOFFSETFROM:${offsetText(change.from)}`,
    `TZOFFSETTO:${offsetText(change.to)}`,
    `RRULE:${ruleText(rule)}`,
    `END:${kind}`,
  ];
}

/** The VTIMEZONE of `zone`, from its changes in `year`. Two changes a year: a STANDARD and a DAYLIGHT part, each
 *  recurring. No change, or a year in which the zone changed its rules for good: one STANDARD part with the offset at
 *  `at`, which holds for the first pulse. */
export function zoneDefinition(zone: string, year: number, at: number): string[] {
  const changes = changesIn(zone, year);
  const head = ["BEGIN:VTIMEZONE", `TZID:${zone}`];
  const first = changes[0];
  const second = changes[1];
  if (changes.length === 2 && first !== undefined && second !== undefined && first.to === second.from) {
    const toSummer = first.to > first.from ? first : second;
    const toWinter = toSummer === first ? second : first;
    return [...head, ...zonePart("DAYLIGHT", zone, toSummer), ...zonePart("STANDARD", zone, toWinter), "END:VTIMEZONE"];
  }
  const offset = offsetText(zoneOffset(zone, at));
  return [
    ...head,
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    `TZOFFSETFROM:${offset}`,
    `TZOFFSETTO:${offset}`,
    "END:STANDARD",
    "END:VTIMEZONE",
  ];
}

/** Minutes since 2026-01-01 UTC: the SEQUENCE of the event, so a file made after the rhythm changed replaces the
 *  one before where a calendar honours it. Stays a small integer for decades (Outlook reads 32 bits). */
function sequenceOf(setAt: number): number {
  return Math.max(0, Math.floor((setAt - Date.UTC(2026, 0, 1)) / MINUTE_MS));
}

/** The calendar file of a team's rhythm: one recurring event, every `every` weeks on the weekday of the first day,
 *  at its time in its zone, EVENT_MINUTES long, with a reminder when it begins. `uid` is stable for the team, so
 *  importing a newer file updates the event instead of adding a second where the calendar can. Lines end with CRLF
 *  and are folded at 75 octets. */
export function calendarFile(input: { uid: string; now: number; cadence: StoredCadence; text: CalendarText }): string {
  const { cadence, text: words } = input;
  const start = dayOf(cadence.start) ?? 0;
  const weekday = WEEKDAYS[weekdayOfDay(start) - 1] ?? "MO";
  const firstMoment = instantOf(cadence.zone, start, cadence.at);
  const year = new Date(start * DAY_MS).getUTCFullYear();
  const tz = `TZID=${cadence.zone}`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//PulseBeam//Takt//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...zoneDefinition(cadence.zone, year, firstMoment),
    "BEGIN:VEVENT",
    `UID:${input.uid}`,
    `DTSTAMP:${utcStamp(input.now)}`,
    `SEQUENCE:${sequenceOf(cadence.setAt)}`,
    `DTSTART;${tz}:${localStamp(start, cadence.at)}`,
    `DTEND;${tz}:${localStamp(start, cadence.at + EVENT_MINUTES)}`,
    `RRULE:FREQ=WEEKLY;INTERVAL=${cadence.every};BYDAY=${weekday}`,
    `SUMMARY:${text(words.summary)}`,
    `DESCRIPTION:${text(words.description)}`,
    `URL:${words.url}`,
    "TRANSP:TRANSPARENT",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${text(words.alarm)}`,
    "TRIGGER:PT0S",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
