// History.tsx: the team's history at `/t/<id>/verlauf`, inside Team.tsx, which has come in (PLAN.md 2.1, „Verlauf“;
// view type `history`, no primary action). At its top, large, how many rounds since when. Then one table: a row per
// card a round asked, in the catalogue's order, a column per round that is over, the newest on the left, pulse and
// check together (packages/shared/src/domain/history.ts). A cell says the numbers gut · geht so · schlecht and the
// spread as a word, „zu wenige“ where the round kept nothing, or a dash where it did not ask the card: a card of the
// check outside the pulse stands only at the checks' dates. On a phone the table scrolls sideways inside its own named
// box, the card's name stays at the left edge. Under it the cards no round asked, the actions of the checks with
// their tick, and „Verlauf als Markdown sichern“, outlined: a history has no primary action. Only sums, as everywhere.
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { CATALOGUES } from "@pulsebeam/catalogs";
import { historyOf, type HistoryCell } from "@pulsebeam/shared";
import { View } from "../components/View";
import { useLang } from "../i18n";
import { cardText } from "../lib/cards";
import * as fmt from "../lib/format";
import { historyMarkdown, roundName, saveText } from "../lib/markdown";
import { ActionZone } from "../sebaro/react/ActionZone";
import { useTeam } from "../store/team";

export default function History() {
  const { t } = useTranslation();
  const lang = useLang();
  const { id: teamId = "" } = useParams();
  const live = useTeam();
  const { team, history: rounds, actions } = live.state;
  if (team === null) return null;
  const back = `/t/${teamId}`;
  const catalogue = CATALOGUES[team.catalogue].cards.map((card) => card.id);
  const history = historyOf(rounds, catalogue);
  const title = (card: string) => cardText(team.catalogue, card, lang).title;
  const oldest = history.columns.at(-1);

  if (oldest === undefined) {
    return (
      <View
        name="verlauf"
        type="state-empty"
        title={t("history.title")}
        tab={t("history.tab", { team: team.name })}
        back={back}
        zone={
          <ActionZone>
            <Link className="sb-primary-action" to={back}>
              <span className="sb-primary-action__label">{t("pulse.backToTeam")}</span>
            </Link>
          </ActionZone>
        }
      >
        <section className="app-state" aria-label={t("team.state")}>
          <p className="app-state__sentence">{t("history.emptyTitle")}</p>
          <p className="app-state__note">{t("history.emptyText")}</p>
        </section>
      </View>
    );
  }

  const save = () =>
    saveText(
      `pulsebeam-verlauf-${new Date().toISOString().slice(0, 10)}.md`,
      historyMarkdown(t, lang, team, rounds, actions),
    );

  const cell = (value: HistoryCell) => {
    if (value.kind === "none") {
      return (
        <>
          <span aria-hidden="true">–</span>
          <span className="sb-visually-hidden">{t("history.none")}</span>
        </>
      );
    }
    if (value.kind === "few") return <span className="app-muted">{t("history.few")}</span>;
    const { good, meh, bad, spread } = value.result;
    return (
      <>
        <span className="app-history__counts" aria-hidden="true">
          {`${fmt.num(lang, good)} · ${fmt.num(lang, meh)} · ${fmt.num(lang, bad)}`}
        </span>
        <span className="sb-visually-hidden">{t("pulse.counts", { good, meh, bad })}</span>
        <span className="app-history__spread">{t(`pulse.spread.${spread}`)}</span>
      </>
    );
  };

  return (
    <View
      name="verlauf"
      type="history"
      noPrimary
      title={t("history.title")}
      tab={t("history.tab", { team: team.name })}
      back={back}
    >
      <section className="app-state" aria-label={t("team.state")}>
        <p className="app-state__sentence">
          {t("history.state", { count: history.columns.length, date: fmt.day(lang, oldest.closedAt) })}
        </p>
        {history.kept < history.columns.length && (
          <p className="app-state__note">{t("history.kept", { count: history.kept })}</p>
        )}
        <p className="app-state__note">{t("history.lead")}</p>
      </section>

      <div className="sb-container">
        <div className="sb-table-wrap app-history" role="region" tabIndex={0} aria-labelledby="app-h-history">
          <table className="sb-table">
            <caption id="app-h-history">{t("history.table")}</caption>
            <thead>
              <tr>
                <th scope="col">{t("history.question")}</th>
                {history.columns.map((column) => (
                  <th scope="col" key={column.id}>
                    <span className="app-history__round">{roundName(t, lang, column)}</span>
                    <span className="app-history__answers">
                      {column.state === "closed"
                        ? t("pulse.roundMeta", { count: column.answers })
                        : t("pulse.roundDiscarded")}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {history.rows.map((row) => (
                <tr key={row.card}>
                  <th scope="row">{title(row.card)}</th>
                  {row.cells.map((value, index) => (
                    <td key={history.columns[index]?.id ?? index}>{cell(value)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {history.unasked.length > 0 && (
          <p className="app-muted">{t("history.unasked", { cards: fmt.list(lang, history.unasked.map(title)) })}</p>
        )}
      </div>

      {actions.length > 0 && (
        <section className="sb-container app-actions" aria-labelledby="app-h-history-actions">
          <h2 className="sb-list-header" id="app-h-history-actions">
            {t("check.actions")}
          </h2>
          <p className="app-muted">{t("history.actionsLead")}</p>
          <ul className="sb-list">
            {[...actions].reverse().map((action) => {
              const from = rounds.find((round) => round.id === action.round);
              return (
                <li className="sb-list-row" key={`${action.round}:${action.card}`}>
                  <div className="sb-list-row__main">
                    <p className="sb-list-row__title">{action.text}</p>
                    <p className="sb-list-row__meta">
                      {t("check.actionFrom", {
                        card: title(action.card),
                        date: fmt.day(lang, from?.closedAt ?? action.createdAt),
                      })}
                      {" · "}
                      {t(action.done ? "check.actionDone" : "history.actionOpen")}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="app-area" aria-label={t("history.markdown")}>
        <div className="app-moderation__actions">
          <button className="sb-secondary-action" type="button" onClick={save}>
            {t("history.markdown")}
          </button>
        </div>
      </section>
    </View>
  );
}
