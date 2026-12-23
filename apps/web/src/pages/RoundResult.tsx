// RoundResult.tsx: a closed round at `/t/<id>/runde/<round>`, inside Team.tsx, which has come in. The cards the least
// agreed first (PLAN.md 6), each on its tile with its spread as a word, its sums as numbers on share rows (grey on a grey track,
// in the fixed order gut, geht so, schlecht: the part „Chart“, built beside the copy, docs/sebaro-luecken.md), and how
// it moved since the round before that asked it, with its sign. The primary action saves the round as Markdown, to
// take into the next retro. A round with too few answers says that nothing was kept; an id the team has no closed
// round under says so. A check's result (stage 3) also names the cards that had too few votes and lists its actions,
// to be ticked off by anyone.
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { byDisagreement, changeOf } from "@pulsebeam/shared";
import { Shares } from "../components/Shares";
import { View } from "../components/View";
import { useLang } from "../i18n";
import { cardText } from "../lib/cards";
import * as fmt from "../lib/format";
import { CHANGE_ICON } from "../lib/levels";
import { roundMarkdown, saveText } from "../lib/markdown";
import { ActionZone } from "../sebaro/react/ActionZone";
import { Icon } from "../sebaro/react/Icon";
import { useTeam } from "../store/team";

export default function RoundResult() {
  const { t } = useTranslation();
  const lang = useLang();
  const { id: teamId = "", round: roundId = "" } = useParams();
  const live = useTeam();
  const { team, history, actions } = live.state;
  if (team === null) return null;
  const back = `/t/${teamId}`;
  const round = history.find((over) => over.id === roundId);

  if (round === undefined || round.state !== "closed") {
    const discarded = round?.state === "discarded";
    return (
      <View
        name="runde"
        type="state-error"
        title={t(discarded ? "pulse.discardedTitle" : "pulse.unknownRound")}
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
          <p className="app-measure">{t(discarded ? "pulse.discardedNote" : "pulse.unknownRoundText")}</p>
        </div>
      </View>
    );
  }

  const date = fmt.day(lang, round.closedAt);
  const isCheck = round.kind === "check";
  const head = t(isCheck ? "check.resultHead" : "pulse.resultHead", { date });
  const few = round.cards.filter((card) => !round.results.some((result) => result.card === card));
  const own = actions.filter((action) => action.round === round.id);
  const save = () =>
    saveText(
      `pulsebeam-${new Date(round.closedAt).toISOString().slice(0, 10)}.md`,
      roundMarkdown(t, lang, team, round, history, actions),
    );

  return (
    <View
      name="runde"
      type="result"
      title={t("pulse.resultTitle")}
      tab={head}
      back={back}
      zone={
        <ActionZone>
          <button className="sb-primary-action" type="button" onClick={save}>
            <span className="sb-primary-action__label">{t("pulse.markdown")}</span>
          </button>
        </ActionZone>
      }
    >
      <div className="sb-container">
        <p className="app-result__head">{head}</p>
        <p className="app-muted">{t("pulse.resultNote", { count: round.answers })}</p>
        <ul className="app-result">
          {byDisagreement(round.results).map((result) => {
            const change = changeOf(history, round.id, result);
            const text = cardText(team.catalogue, result.card, lang);
            return (
              <li className="sb-card app-result__card" key={result.card}>
                <h2 className="app-result__title">
                  {text.title}
                  <span className="sb-tag">{t(`pulse.spread.${result.spread}`)}</span>
                </h2>
                <Shares result={result} />
                <p className="app-result__change">
                  {change !== null && <Icon name={CHANGE_ICON[change.direction]} size={16} />}
                  {t(`pulse.trend.${change?.direction ?? "first"}`)}
                </p>
              </li>
            );
          })}
        </ul>
        {isCheck && few.length > 0 && (
          <p className="app-muted">
            {t("check.fewCards", {
              cards: fmt.list(
                lang,
                few.map((card) => cardText(team.catalogue, card, lang).title),
              ),
            })}
          </p>
        )}
        {own.length > 0 && (
          <section aria-labelledby="app-h-round-actions">
            <h2 className="sb-list-header" id="app-h-round-actions">
              {t("check.actions")}
            </h2>
            <ul className="sb-list">
              {own.map((action) => (
                <li className="sb-list-row" key={action.card}>
                  <label className="sb-checkbox app-action">
                    <input
                      type="checkbox"
                      checked={action.done}
                      onChange={(event) =>
                        useTeam.getState().actionDone(action.round, action.card, event.target.checked)
                      }
                    />
                    <span className="sb-list-row__main">
                      <span className="sb-list-row__title">{action.text}</span>
                      <span className="sb-list-row__meta">{cardText(team.catalogue, action.card, lang).title}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </View>
  );
}
