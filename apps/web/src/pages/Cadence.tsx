// Cadence.tsx: „Takt festlegen“ at `/t/<id>/takt`, the moderation's, inside Team.tsx, which has come in (PLAN.md 2.1,
// „Erinnerung“). Three things are asked: the weekday, every how many weeks, and the time. The time zone is this
// device's and is named in the help, with the first date the rhythm gives. „Sichern“ sends the rhythm and goes back to
// the room, which shows it once the team has kept it; „Takt entfernen“ takes it away at once, and the toast's „Rückgängig“ brings
// it back. The rhythm starts nothing: it
// is the date in the room and the recurring event of the calendar file. A member gets a sentence and the way back.
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";
import { CADENCE_WEEKS_MAX, cadenceFrom, nextPulse, weekdayOf } from "@pulsebeam/shared";
import { View } from "../components/View";
import { useLang } from "../i18n";
import { deviceZone, timeOfDay, weekdayName } from "../lib/calendar";
import * as fmt from "../lib/format";
import { ActionZone } from "../sebaro/react/ActionZone";
import { Field } from "../sebaro/react/Field";
import { useTeam } from "../store/team";
import { useToast } from "../store/toast";

const WEEKDAY = "app-f-weekday";
const EVERY = "app-f-every";
const TIME = "app-f-time";
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];
const EVERY_CHOICES = Array.from({ length: CADENCE_WEEKS_MAX }, (_, index) => index + 1);

/** „10:00“ as minutes after midnight, or null. */
function minutesOf(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (match === null) return null;
  const [hours, minutes] = [Number(match[1]), Number(match[2])];
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
}

export default function Cadence() {
  const { t } = useTranslation();
  const lang = useLang();
  const navigate = useNavigate();
  const { id: teamId = "" } = useParams();
  const live = useTeam();
  const { team, role } = live.state;
  const kept = team?.cadence;
  const [weekday, setWeekday] = useState(kept === undefined ? 1 : weekdayOf(kept.start));
  const [every, setEvery] = useState(kept?.every ?? 2);
  const [time, setTime] = useState(timeOfDay(kept?.at ?? 10 * 60));
  const [missing, setMissing] = useState(false);
  const [zone] = useState(deviceZone);
  const [opened] = useState(() => Date.now());
  if (team === null) return null;
  const back = `/t/${teamId}`;
  const title = t("cadence.title");

  if (role !== "admin") {
    return (
      <View
        name="takt"
        type="state-error"
        title={title}
        back={back}
        zone={
          <ActionZone>
            <Link className="sb-primary-action" to={back}>
              <span className="sb-primary-action__label">{t("pulse.backToTeam")}</span>
            </Link>
          </ActionZone>
        }
      >
        <div className="sb-container">
          <p className="app-measure">{t("cadence.onlyAdmin")}</p>
        </div>
      </View>
    );
  }

  const at = minutesOf(time);
  const first = at === null ? null : nextPulse(cadenceFrom(weekday, every, at, zone, opened), opened);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (at === null) {
      setMissing(true);
      document.getElementById(TIME)?.focus();
      return;
    }
    useTeam.getState().update({ cadence: cadenceFrom(weekday, every, at, zone, opened) });
    void navigate(back);
  };

  const remove = () => {
    if (kept === undefined) return;
    useTeam.getState().update({ cadence: null });
    void navigate(back);
    useToast.getState().show(t("cadence.removed"), () => {
      const again = () => useTeam.getState().update({ cadence: kept });
      if (useTeam.getState().teamId === teamId) {
        again();
        return;
      }
      // the room was left in the meantime: back into it, and once it has let this browser in as its moderation
      const stop = useTeam.subscribe((now) => {
        if (now.teamId !== teamId || now.state.role !== "admin") return;
        stop();
        again();
      });
      void navigate(back);
    });
  };

  return (
    <View
      name="takt"
      type="form"
      title={title}
      back={back}
      zone={
        <ActionZone hint={t("common.toServer")}>
          <button className="sb-primary-action" type="submit" form="app-form-cadence">
            <span className="sb-primary-action__label">{t("cadence.save")}</span>
          </button>
        </ActionZone>
      }
    >
      <div className="sb-container">
        <p>{t("cadence.lead")}</p>
        <form className="sb-form-grid" id="app-form-cadence" aria-label={title} noValidate onSubmit={onSubmit}>
          <div>
            <Field id={WEEKDAY} label={t("cadence.weekday")}>
              {(control) => (
                <select {...control} value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
                  {WEEKDAYS.map((day) => (
                    <option key={day} value={day}>
                      {weekdayName(lang, day)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
          <div>
            <Field id={EVERY} label={t("cadence.every")}>
              {(control) => (
                <select {...control} value={every} onChange={(e) => setEvery(Number(e.target.value))}>
                  {EVERY_CHOICES.map((choice) => (
                    <option key={choice} value={choice}>
                      {t("cadence.everyOption", { count: choice })}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
          <div>
            <Field
              id={TIME}
              label={t("cadence.time")}
              error={missing && at === null ? t("cadence.timeMissing") : undefined}
              help={first === null ? undefined : t("cadence.timeHelp", { zone, when: fmt.moment(lang, first) })}
            >
              {(control) => (
                <input
                  {...control}
                  type="time"
                  step={60}
                  value={time}
                  onChange={(e) => {
                    setTime(e.target.value);
                    setMissing(false);
                  }}
                />
              )}
            </Field>
          </div>
        </form>
        {kept !== undefined && (
          <p>
            <button className="sb-text-action" type="button" onClick={remove}>
              {t("cadence.remove")}
            </button>
          </p>
        )}
      </div>
    </View>
  );
}
