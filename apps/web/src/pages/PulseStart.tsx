// PulseStart.tsx: „Puls starten“ at `/t/<id>/puls/neu`, the moderation's, inside Team.tsx, which has come in. Two
// things are asked: how many days the pulse runs (it ends at the next full hour after them, and the help names that
// moment), and which cards it asks: the catalogue's cards of the pulse are preselected, any card can be taken out or
// another put in, at most PULSE_CARDS_MAX. The press sends the command and goes back to the room, which shows the
// pulse once the team has started it, or the reason it did not. A member, or a team with a pulse running, gets a
// sentence and the way back instead.
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";
import { CATALOGUES, pulseCards } from "@pulsebeam/catalogs";
import { PULSE_CARDS_MAX, PULSE_DAYS_MAX, PULSE_DAYS_MIN, pulseDeadline } from "@pulsebeam/shared";
import { View } from "../components/View";
import { useLang } from "../i18n";
import * as fmt from "../lib/format";
import { ActionZone } from "../sebaro/react/ActionZone";
import { Field } from "../sebaro/react/Field";
import { Icon } from "../sebaro/react/Icon";
import { useTeam } from "../store/team";

const DAYS = "app-f-days";
const DEFAULT_DAYS = 3;
const DAY_CHOICES = Array.from({ length: PULSE_DAYS_MAX - PULSE_DAYS_MIN + 1 }, (_, index) => PULSE_DAYS_MIN + index);

export default function PulseStart() {
  const { t } = useTranslation();
  const lang = useLang();
  const navigate = useNavigate();
  const { id: teamId = "" } = useParams();
  const live = useTeam();
  const { team, role, round } = live.state;
  const [days, setDays] = useState(DEFAULT_DAYS);
  const [chosen, setChosen] = useState<string[] | null>(null);
  const [fault, setFault] = useState<"missing" | "full" | null>(null);
  // the moment the help counts the deadline from: when the form opened, close enough to when it is sent
  const [opened] = useState(() => Date.now());
  if (team === null) return null;
  const back = `/t/${teamId}`;
  const catalogue = CATALOGUES[team.catalogue];
  const cards = chosen ?? pulseCards(catalogue).map((card) => card.id);
  const title = t("pulse.startTitle");

  if (role !== "admin" || round !== null) {
    return (
      <View
        name="puls-neu"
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
          <p className="app-measure">{t(role !== "admin" ? "pulse.onlyAdmin" : "pulse.alreadyRunning")}</p>
        </div>
      </View>
    );
  }

  const toggle = (card: string, on: boolean) => {
    if (on && cards.length >= PULSE_CARDS_MAX) {
      setFault("full");
      return;
    }
    setFault(null);
    // in the catalogue's order, as the team will store them
    const next = on ? [...cards, card] : cards.filter((each) => each !== card);
    setChosen(catalogue.cards.map((each) => each.id).filter((id) => next.includes(id)));
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (cards.length === 0) {
      setFault("missing");
      document.querySelector<HTMLInputElement>(".app-pick input")?.focus();
      return;
    }
    useTeam.getState().startPulse(days, cards);
    void navigate(back);
  };

  return (
    <View
      name="puls-neu"
      type="form"
      title={title}
      back={back}
      zone={
        <ActionZone hint={t("common.toServer")}>
          <button className="sb-primary-action" type="submit" form="app-form-start">
            <span className="sb-primary-action__label">{t("pulse.start")}</span>
          </button>
        </ActionZone>
      }
    >
      <div className="sb-container">
        <form className="sb-form-grid" id="app-form-start" aria-label={title} noValidate onSubmit={onSubmit}>
          <div>
            <Field
              id={DAYS}
              label={t("pulse.days")}
              help={t("pulse.daysHelp", { when: fmt.moment(lang, pulseDeadline(opened, days)) })}
            >
              {(control) => (
                <select {...control} value={days} onChange={(e) => setDays(Number(e.target.value))}>
                  {DAY_CHOICES.map((choice) => (
                    <option key={choice} value={choice}>
                      {t("pulse.daysOption", { count: choice })}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
          <div className="sb-form-grid__wide">
            <fieldset className="app-pick" aria-describedby="app-pick-help app-pick-fault">
              <legend className="sb-field__label">{t("pulse.cards")}</legend>
              <p className="sb-field__help" id="app-pick-help">
                {t("pulse.cardsHelp", { max: PULSE_CARDS_MAX })}
              </p>
              <ul className="sb-list">
                {catalogue.cards.map((card) => (
                  <li key={card.id} className="app-pick__row">
                    <label className="sb-checkbox">
                      <input
                        type="checkbox"
                        checked={cards.includes(card.id)}
                        onChange={(e) => toggle(card.id, e.target.checked)}
                      />
                      <span>{card.text[lang].title}</span>
                    </label>
                  </li>
                ))}
              </ul>
              <p className="sb-form-grid__message" id="app-pick-fault" role="alert">
                {fault !== null && (
                  <>
                    <Icon name="error--filled-16" size={16} />
                    {fault === "missing" ? t("pulse.cardsMissing") : t("pulse.cardsFull", { max: PULSE_CARDS_MAX })}
                  </>
                )}
              </p>
            </fieldset>
          </div>
        </form>
      </div>
    </View>
  );
}
