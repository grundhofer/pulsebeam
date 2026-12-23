// PulseAnswer.tsx: „Puls beantworten“ at `/t/<id>/puls`, inside Team.tsx, which has come in. A flow, one card per
// step: the steps above with „Frage 2 von 5“ (Steps of the copy), then on one tile the card's title and its two poles, and the three steps of the scale as a
// group of radio buttons, each with its sign and its word (never colour alone). Without a step
// the primary action waits and says so; then „Weiter: Frage 3“ goes on, the last step sends. The answer goes to the Worker as a request of its own (lib/api.ts), with this browser's session key:
// the team stores only a hash of it with the round, and the browser notes that it answered, not what (store/teams.ts).
// After it: thanks, and when the result comes. No pulse running: says so and leads back to the room.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { levelSchema, type PulseValues } from "@pulsebeam/shared";
import { View } from "../components/View";
import { useLang } from "../i18n";
import { answerPulse, type Answered } from "../lib/api";
import { cardText } from "../lib/cards";
import * as fmt from "../lib/format";
import { LEVEL_ICON } from "../lib/levels";
import { ActionZone } from "../sebaro/react/ActionZone";
import { Icon } from "../sebaro/react/Icon";
import { Steps } from "../sebaro/react/Steps";
import { useTeam } from "../store/team";
import { useTeams } from "../store/teams";

/** How long the light of a success stands, in ms (sebaro's --sb-x-sebaro-light-done-dwell). */
const DONE_LIGHT = 1200;

export default function PulseAnswer() {
  const { t } = useTranslation();
  const lang = useLang();
  const { id: teamId = "" } = useParams();
  const live = useTeam();
  const sessionKey = useTeams((state) => state.teams.find((known) => known.id === teamId)?.sessionKey);
  const [roundId, setRoundId] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<PulseValues>({});
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Exclude<Answered, { ok: true }> | null>(null);
  const [done, setDone] = useState<{ deadline: number } | null>(null);
  // the answer has just arrived: for a moment the light behind the main action is at its strongest
  const [justDone, setJustDone] = useState(false);
  useEffect(() => {
    if (!justDone) return;
    const timer = window.setTimeout(() => setJustDone(false), DONE_LIGHT);
    return () => window.clearTimeout(timer);
  }, [justDone]);
  const group = useRef<HTMLFieldSetElement>(null);
  // a check is no pulse: there is nothing to answer here
  const round = live.state.round?.kind === "pulse" ? live.state.round : null;
  const { team } = live.state;
  if (team === null) return null;
  const back = `/t/${teamId}`;

  // the answer arrived: thanks, whatever the pulse does now
  if (done !== null) {
    return (
      <View
        name="puls"
        type="result"
        title={t("pulse.thanksTitle")}
        zone={
          <ActionZone>
            <Link className="sb-primary-action" to={back} data-sb-light={justDone ? "done" : "calm"}>
              <span className="sb-primary-action__label">{t("pulse.backToTeam")}</span>
            </Link>
          </ActionZone>
        }
      >
        <div className="sb-container">
          <p className="app-measure">{t("pulse.thanksText", { when: fmt.moment(lang, done.deadline) })}</p>
          <p className="app-measure app-muted">{t("pulse.anonymous")}</p>
        </div>
      </View>
    );
  }

  if (round === null) {
    return (
      <View
        name="puls"
        type="state-empty"
        title={t("pulse.noPulse")}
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
          <p className="app-measure">{t("pulse.noPulseText")}</p>
        </div>
      </View>
    );
  }

  // another pulse than the one being answered: start again with it
  if (roundId !== round.id) {
    setRoundId(round.id);
    setStep(0);
    setValues({});
    setMissing(false);
    setFailure(null);
    return null;
  }

  const count = round.cards.length;
  const card = round.cards[Math.min(step, count - 1)] ?? "";
  const text = cardText(team.catalogue, card, lang);
  const lastStep = step >= count - 1;
  const chosen = values[card];

  const focusGroup = () =>
    window.requestAnimationFrame(() => group.current?.querySelector<HTMLInputElement>("input")?.focus());

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (chosen === undefined) {
      setMissing(true);
      focusGroup();
      return;
    }
    if (!lastStep) {
      setStep(step + 1);
      setMissing(false);
      focusGroup();
      return;
    }
    if (sessionKey === undefined) {
      setFailure({ ok: false, why: "failed" });
      return;
    }
    setBusy(true);
    setFailure(null);
    const result = await answerPulse(teamId, { sessionKey, roundId: round.id, values });
    setBusy(false);
    if (!result.ok) {
      setFailure(result);
      return;
    }
    useTeams.getState().markAnswered(round.id);
    setDone({ deadline: round.deadline });
    setJustDone(true);
  };

  const title = t("pulse.flowTitle");
  const primaryLabel =
    chosen === undefined
      ? t("pulse.chooseFirst")
      : busy
        ? t("pulse.sending")
        : lastStep
          ? t("pulse.submit")
          : t("pulse.next", { n: step + 2 });

  return (
    <View
      name="puls"
      type="flow"
      title={title}
      back={back}
      zone={
        <ActionZone hint={lastStep ? t("common.toServer") : undefined}>
          <button
            className="sb-primary-action"
            type="submit"
            form="app-form-pulse"
            aria-busy={busy || undefined}
            data-sb-progress={busy ? "indeterminate" : undefined}
            data-sb-waiting={chosen === undefined ? "" : undefined}
          >
            <span className="sb-primary-action__label">{primaryLabel}</span>
            <i className="sb-primary-action__bar" aria-hidden="true" />
          </button>
        </ActionZone>
      }
    >
      <div className="sb-container app-flow">
        {/* a pulse may ask one card alone: one step is no way to show */}
        {count > 1 && (
          <Steps
            words={round.cards.map((each) => cardText(team.catalogue, each, lang).title)}
            current={step}
            stepOf={t("pulse.step", { n: step + 1, count })}
          />
        )}
        <form className="sb-card" id="app-form-pulse" noValidate aria-label={title} onSubmit={(e) => void onSubmit(e)}>
          <h2 className="app-flow__title">{text.title}</h2>
          <dl className="app-poles">
            <div>
              <dt>{t("team.good")}</dt>
              <dd>{text.good}</dd>
            </div>
            <div>
              <dt>{t("team.bad")}</dt>
              <dd>{text.bad}</dd>
            </div>
          </dl>
          <fieldset ref={group} className="app-levels" aria-describedby={missing ? "app-levels-missing" : undefined}>
            <legend className="sb-field__label">{t("pulse.question", { card: text.title })}</legend>
            {levelSchema.options.map((level) => (
              <label key={level} className="sb-radio app-level">
                <input
                  type="radio"
                  name={`app-level-${card}`}
                  value={level}
                  checked={chosen === level}
                  onChange={() => {
                    setValues({ ...values, [card]: level });
                    setMissing(false);
                  }}
                />
                <Icon name={LEVEL_ICON[level]} size={16} />
                <span>{t(`pulse.levels.${level}`)}</span>
              </label>
            ))}
          </fieldset>
          <p className="sb-form-grid__message" id="app-levels-missing" role="alert">
            {missing && (
              <>
                <Icon name="error--filled-16" size={16} />
                {t("pulse.choose")}
              </>
            )}
            {failure && (
              <>
                <Icon name="error--filled-16" size={16} />
                {t(`pulse.error.${failure.why}`)}
              </>
            )}
          </p>
          {step > 0 && (
            <button
              className="sb-text-action app-flow__back"
              type="button"
              onClick={() => {
                setStep(step - 1);
                setMissing(false);
              }}
            >
              {t("pulse.previous")}
            </button>
          )}
        </form>
        <p className="app-measure app-muted">{t("pulse.anonymous")}</p>
      </div>
    </View>
  );
}
