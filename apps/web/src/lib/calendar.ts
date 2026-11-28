// calendar.ts: the rhythm of the pulse in the page's language, and its calendar file. The file itself is the shared
// rule's (packages/shared/src/domain/calendar.ts); here are its texts, its name and the download. The file carries the
// team's link, never the moderation's: whoever imports it into a calendar gets the link everybody has.
import type { TFunction } from "i18next";
import { calendarFile, weekdayOf, type StoredCadence } from "@pulsebeam/shared";
import { LANGUAGES, type Lang } from "../i18n";
import { teamLink } from "./links";
import { saveText } from "./markdown";

/** The name of an ISO weekday (Monday 1) in the language: „Montag“, „Monday“. */
export function weekdayName(lang: Lang, weekday: number): string {
  // 2026-11-30 was a Monday
  const day = new Date(Date.UTC(2026, 10, 29 + weekday, 12));
  return new Intl.DateTimeFormat(LANGUAGES[lang].locale, { weekday: "long", timeZone: "UTC" }).format(day);
}

/** A time of day in minutes after midnight, in 24 hours: „10:00“. */
export function timeOfDay(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** The rhythm in a sentence: „Alle 2 Wochen am Montag um 10:00“. */
export function rhythmText(t: TFunction, lang: Lang, cadence: StoredCadence): string {
  return t("cadence.rhythm", {
    count: cadence.every,
    weekday: weekdayName(lang, weekdayOf(cadence.start)),
    time: timeOfDay(cadence.at),
  });
}

/** This device's time zone, as the rhythm stores it. */
export function deviceZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** A team's name as part of a file name: „team-nord“. */
function slug(name: string): string {
  const plain = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return plain === "" ? "team" : plain;
}

/** The calendar file of a team's rhythm, as text. */
export function teamCalendar(
  t: TFunction,
  team: { id: string; name: string; cadence: StoredCadence },
  origin: string,
  now: number,
): string {
  const link = teamLink(origin, team.id);
  return calendarFile({
    uid: `${team.id.slice(0, 32)}-takt@pulsebeam.de`,
    now,
    cadence: team.cadence,
    text: {
      summary: t("cadence.ics.summary", { team: team.name }),
      description: t("cadence.ics.description", { team: team.name, link }),
      url: link,
      alarm: t("cadence.ics.alarm", { team: team.name }),
    },
  });
}

/** Hands the calendar file of a team's rhythm to the browser to save. */
export function saveCalendar(t: TFunction, team: { id: string; name: string; cadence: StoredCadence }): void {
  saveText(
    `pulsebeam-${slug(team.name)}.ics`,
    teamCalendar(t, team, location.origin, Date.now()),
    "text/calendar;charset=utf-8",
  );
}
