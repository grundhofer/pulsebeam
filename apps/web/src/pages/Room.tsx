// Room.tsx: a team's room at `/t/<id>`, inside Team.tsx, which has come in. It says at its top, large, how things stand
// (A7 in docs/sebaro-luecken.md): a pulse runs until when and, on the view's one Spur, how many of the team have answered; or the last pulse with its least
// agreed card; or that the last one had too few answers and nothing was kept; or „Noch keine Runde“. Under it the
// team's catalogue and size and how many are here. Then the moderation's part, the rounds that are over, and the
// cards of the catalogue. Since stage 3 a check can run instead of a pulse: then the state says which card it shows,
// and everybody's primary action leads to it. The actions the checks noted stand under the rounds, to be ticked off.
//
// The one primary action is the next step of whoever looks: a member answers the running pulse (or changes the
// answer), the moderation starts one or closes the running one; without a pulse a member hands out the team's link;
// while a check runs, everybody goes to it. „Check starten“ is the moderation's second start, a quiet key in an area of
// its own: the pulse is the rhythm of every sprint, the check the event of a quarter (PLAN.md 1.3). Wherever the link
// is not the primary action it stays in the room's head.
//
// Since stage 4 the room says when the next pulse is due, when the moderation set a rhythm, and has an area for it:
// the rhythm in a sentence (the next date stands in the state above) and „Kalenderdatei sichern“ for everybody, „Takt festlegen“ or „Takt ändern“ for the
// moderation. The rounds lead to the history.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";
import { CATALOGUES } from "@pulsebeam/catalogs";
import { byDisagreement, lastRound, nextPulse, overCount, RETENTION_MS, SMALL_TEAM } from "@pulsebeam/shared";
import { id as product } from "../../sebaro.product.json";
import { CopyKey } from "../components/CopyKey";
import { View } from "../components/View";
import { useLang } from "../i18n";
import { deviceZone, rhythmText, saveCalendar } from "../lib/calendar";
import { cardText } from "../lib/cards";
import * as fmt from "../lib/format";
import { adminLink, teamLink } from "../lib/links";
import { ActionZone } from "../sebaro/react/ActionZone";
import { Dialog } from "../sebaro/react/Dialog";
import { Icon } from "../sebaro/react/Icon";
import { useTeam } from "../store/team";
import { useTeams } from "../store/teams";
import { useToast } from "../store/toast";

export default function Room() {
  const { t } = useTranslation();
  const lang = useLang();
  const { id: teamId = "" } = useParams();
  const live = useTeam();
  const adminToken = useTeams((state) => state.adminTokens[teamId]);
  const answered = useTeams((state) => state.answered);
  const [asking, setAsking] = useState<"delete" | "close" | null>(null);
  const navigate = useNavigate();
  const starting = useRef(false);
  const { team, here, role, round, history, actions } = live.state;
  // the moment the next pulse is counted from: moved on once that pulse has come, so the room names the one after
  const [now, setNow] = useState(() => Date.now());
  const cadence = team?.cadence;
  const next = cadence === undefined ? null : nextPulse(cadence, now);
  useEffect(() => {
    if (next === null) return;
    const delay = Math.max(0, next - Date.now() + 1000);
    const timer = setTimeout(() => setNow(Date.now()), Math.min(delay, 2 ** 31 - 1));
    return () => clearTimeout(timer);
  }, [next, now]);
  // the moderation started a check from here: once it runs, on to it; a rejection cancels the wait
  useEffect(() => {
    if (starting.current && round?.kind === "check") {
      starting.current = false;
      void navigate(`/t/${teamId}/check`);
    }
  }, [round, navigate, teamId]);
  useEffect(() => {
    if (live.rejected !== null) starting.current = false;
  }, [live.rejected]);
  if (team === null) return null;
  const admin = role === "admin";
  const catalogue = CATALOGUES[team.catalogue];
  const link = teamLink(location.origin, teamId);
  const deleteDate = fmt.day(lang, team.deleteAt);
  const last = round === null ? lastRound(history) : null;
  const pulse = round?.kind === "pulse" ? round : null;
  const check = round?.kind === "check" ? round : null;
  const mine = pulse !== null && answered.includes(pulse.id);
  const title = (card: string) => cardText(team.catalogue, card, lang).title;

  const status = live.outdated
    ? t("team.outdated")
    : live.status === "offline"
      ? t("team.offline")
      : live.status === "connecting"
        ? t("team.connecting")
        : null;
  const sentence =
    status ??
    (check !== null
      ? t("check.running", {
          n: check.cards.indexOf(check.check?.card ?? "") + 1,
          count: check.cards.length,
        })
      : pulse !== null
        ? t("pulse.running", { when: fmt.moment(lang, pulse.deadline) })
        : last?.state === "closed"
          ? t(last.kind === "check" ? "check.lastClosed" : "pulse.lastClosed", { date: fmt.day(lang, last.closedAt) })
          : last?.state === "discarded"
            ? t("pulse.discarded")
            : t("team.noRound"));
  const split = last?.state === "closed" ? byDisagreement(last.results)[0] : undefined;

  const copyAdminLink = async (token: string) => {
    try {
      await navigator.clipboard.writeText(adminLink(location.origin, teamId, token));
      useToast.getState().show(t("team.adminLinkCopied"));
    } catch {
      useToast.getState().show(t("team.copyFailed"));
    }
  };
  const keep = () => {
    useTeam.getState().keep();
    useToast.getState().show(t("team.kept", { date: fmt.day(lang, Date.now() + RETENTION_MS) }));
  };

  // the one primary action
  const answerTo = `/t/${teamId}/puls`;
  const primary = live.outdated ? (
    <button className="sb-primary-action" type="button" onClick={() => location.reload()}>
      <span className="sb-primary-action__label">{t("team.reload")}</span>
    </button>
  ) : check !== null ? (
    <Link className="sb-primary-action" to={`/t/${teamId}/check`}>
      <span className="sb-primary-action__label">{t("check.go")}</span>
    </Link>
  ) : admin && pulse !== null ? (
    <button
      className="sb-primary-action"
      type="button"
      // calm while answers are still to come: closing now is possible, not yet the next step
      data-sb-light={pulse.answers < team.size ? "calm" : undefined}
      onClick={() => setAsking("close")}
    >
      <span className="sb-primary-action__label">{t("pulse.close")}</span>
    </button>
  ) : admin ? (
    <Link className="sb-primary-action" to={`/t/${teamId}/puls/neu`}>
      <span className="sb-primary-action__label">{t("pulse.start")}</span>
    </Link>
  ) : pulse !== null ? (
    <Link className="sb-primary-action" to={answerTo}>
      <span className="sb-primary-action__label">{t(mine ? "pulse.change" : "pulse.answer")}</span>
    </Link>
  ) : null;

  return (
    <View
      name="team"
      room
      type={round === null && history.length === 0 ? "state-empty" : "overview"}
      title={team.name}
      tools={primary === null ? undefined : <CopyKey quiet word={t("team.copyLink")} text={link} />}
      more={{
        first:
          admin && adminToken !== undefined
            ? [
                {
                  id: "app-more-adminlink",
                  label: t("team.copyAdminLink"),
                  onPress: () => void copyAdminLink(adminToken),
                },
              ]
            : [],
        last: admin
          ? [{ id: "app-more-delete", label: t("team.delete"), danger: true, onPress: () => setAsking("delete") }]
          : [],
      }}
      zone={<ActionZone>{primary ?? <CopyKey primary word={t("team.copyLink")} text={link} />}</ActionZone>}
    >
      <section className="app-state" aria-label={t("team.state")}>
        <p className="app-state__sentence" role="status">
          {sentence}
        </p>
        {check !== null && <p className="app-state__note">{t("check.runningNote")}</p>}
        {pulse !== null && (
          <>
            {/* how many, never who: the count changes as people answer. The team's size is the fixed whole of the Spur;
                with more answers than people there is no such share, and the words alone say it */}
            {overCount(pulse.answers, team.size) ? (
              <>
                <p className="app-state__note" role="status">
                  {t("pulse.answered", { count: pulse.answers, size: team.size })}
                </p>
                <p className="app-state__note">{t("pulse.overCount")}</p>
              </>
            ) : (
              <div
                className="sb-spur"
                data-sb-product={product}
                role="status"
                style={{ "--sb-value": pulse.answers / team.size } as CSSProperties}
              >
                <p className="sb-spur__value">{t("pulse.count", { count: pulse.answers, size: team.size })}</p>{" "}
                <div className="sb-spur__line" aria-hidden="true" />
                <p className="sb-spur__words">{t("pulse.countWords", { count: pulse.answers })}</p>
              </div>
            )}
            <p className="app-state__note">
              {t(admin ? "pulse.adminRunning" : mine ? "pulse.youAnswered" : "pulse.notYet")}
            </p>
          </>
        )}
        {last?.state === "closed" && (
          <p className="app-state__note">
            {t("pulse.lastNote", { count: last.answers })}
            {" · "}
            {split !== undefined && split.spread !== "agreed"
              ? t("pulse.mostSplit", { card: title(split.card) })
              : t("pulse.allAgreed")}{" "}
            <Link to={`/t/${teamId}/runde/${last.id}`}>{t("pulse.openResult")}</Link>
          </p>
        )}
        {last?.state === "discarded" && <p className="app-state__note">{t("pulse.discardedNote")}</p>}
        <p className="app-state__note">
          {t("team.facts", { catalogue: catalogue.name[lang], count: team.size })}
          {" · "}
          <span role="status">{t("team.here", { count: here })}</span>
        </p>
        {round === null && next !== null && (
          <p className="app-state__note">{t("cadence.next", { when: fmt.moment(lang, next) })}</p>
        )}
        {round === null && last === null && (
          <p className="app-state__note">{t(admin ? "team.adminNext" : "team.memberNext")}</p>
        )}
        {team.size < SMALL_TEAM && (
          <p className="app-state__note app-muted">{t("team.small", { count: SMALL_TEAM })}</p>
        )}
      </section>

      {live.rejected !== null && (
        <div className="sb-container">
          <p className="sb-form-grid__message" role="alert">
            <Icon name="error--filled-16" size={16} />
            {t(`team.reject.${live.rejected}`)}{" "}
            <button className="sb-text-action" type="button" onClick={() => useTeam.getState().dismissRejected()}>
              {t("team.dismiss")}
            </button>
          </p>
        </div>
      )}

      {admin && (
        <section className="sb-container" aria-labelledby="app-h-moderation">
          <h2 className="sb-list-header" id="app-h-moderation">
            {t("team.moderation")}
          </h2>
          <div className="sb-card">
            <p>{t("team.moderationText", { date: deleteDate })}</p>
            {/* the moderation answers too: the room's primary action is its „Jetzt schließen“, so answering is a text
              action here (one quiet key per area) */}
            {pulse !== null && (
              <p>
                <Link className="sb-text-action" to={answerTo}>
                  {t(mine ? "pulse.changeSelf" : "pulse.answerSelf")}
                </Link>
              </p>
            )}
            <div className="sb-card__actions">
              <button className="sb-secondary-action" type="button" onClick={keep}>
                {t("team.keep")}
              </button>
              <button className="sb-danger-action" type="button" onClick={() => setAsking("delete")}>
                {t("team.delete")}
              </button>
            </div>
          </div>
        </section>
      )}

      {admin && check === null && (
        <section className="sb-container" aria-labelledby="app-h-check">
          <h2 className="sb-list-header" id="app-h-check">
            {t("check.startTitle")}
          </h2>
          <div className="sb-card">
            <p>{t("check.startText", { count: catalogue.cards.length })}</p>
            {pulse !== null ? (
              <p className="app-muted">{t("check.startBlocked")}</p>
            ) : (
              <div className="sb-card__actions">
                <button
                  className="sb-secondary-action"
                  type="button"
                  onClick={() => {
                    starting.current = true;
                    useTeam.getState().startCheck();
                  }}
                >
                  {t("check.start")}
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {(cadence !== undefined || admin) && (
        <section className="sb-container" aria-labelledby="app-h-cadence">
          <h2 className="sb-list-header" id="app-h-cadence">
            {t("cadence.section")}
          </h2>
          <div className="sb-card">
            {cadence !== undefined ? (
              <>
                <p>
                  {rhythmText(t, lang, cadence)}
                  {cadence.zone !== deviceZone() && ` (${t("cadence.zone", { zone: cadence.zone })})`}
                </p>
                <p className="app-muted">{t("cadence.calendarHelp")}</p>
                {admin && (
                  <p>
                    <Link className="sb-text-action" to={`/t/${teamId}/takt`}>
                      {t("cadence.change")}
                    </Link>
                  </p>
                )}
                <div className="sb-card__actions">
                  <button
                    className="sb-secondary-action"
                    type="button"
                    onClick={() => saveCalendar(t, { id: team.id, name: team.name, cadence })}
                  >
                    {t("cadence.calendar")}
                  </button>
                </div>
              </>
            ) : (
              <>
                <p>{t("cadence.noneAdmin")}</p>
                <div className="sb-card__actions">
                  <Link className="sb-secondary-action" to={`/t/${teamId}/takt`}>
                    {t("cadence.set")}
                  </Link>
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {actions.length > 0 && (
        <section className="sb-container app-actions" aria-labelledby="app-h-actions">
          <h2 className="sb-list-header" id="app-h-actions">
            {t("check.actions")}
          </h2>
          <p className="app-lead">{t("check.actionsLead")}</p>
          <ul className="sb-list">
            {[...actions].reverse().map((action) => {
              const from = history.find((over) => over.id === action.round);
              return (
                <li className="sb-list-row" key={`${action.round}:${action.card}`}>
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
                      <span className="sb-list-row__meta">
                        {t("check.actionFrom", {
                          card: title(action.card),
                          date: fmt.day(lang, from?.closedAt ?? action.createdAt),
                        })}
                        {action.done && ` · ${t("check.actionDone")}`}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {history.length > 0 && (
        <section className="sb-container" aria-labelledby="app-h-rounds">
          <h2 className="sb-list-header" id="app-h-rounds">
            {t("pulse.rounds")}
          </h2>
          <ul className="sb-list">
            <li className="sb-list-row">
              <div className="sb-list-row__main">
                <p className="sb-list-row__title">
                  <Link className="sb-list-row__link" to={`/t/${teamId}/verlauf`}>
                    {t("history.open")}
                  </Link>
                </p>
              </div>
              <span className="sb-list-row__trail">
                <Icon name="chevron-right" />
              </span>
            </li>
            {[...history].reverse().map((over) => (
              <li className="sb-list-row" key={over.id}>
                <div className="sb-list-row__main">
                  {over.state === "closed" ? (
                    <p className="sb-list-row__title">
                      <Link className="sb-list-row__link" to={`/t/${teamId}/runde/${over.id}`}>
                        {t(over.kind === "check" ? "check.roundRow" : "pulse.roundRow", {
                          date: fmt.day(lang, over.closedAt),
                        })}
                      </Link>
                    </p>
                  ) : (
                    <p className="sb-list-row__title">
                      {t(over.kind === "check" ? "check.roundRow" : "pulse.roundRow", {
                        date: fmt.day(lang, over.closedAt),
                      })}
                    </p>
                  )}
                  <p className="sb-list-row__meta">
                    {over.state === "closed"
                      ? t("pulse.roundMeta", { count: over.answers })
                      : t("pulse.roundDiscarded")}
                  </p>
                </div>
                {over.state === "closed" && (
                  <span className="sb-list-row__trail">
                    <Icon name="chevron-right" />
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="sb-container app-cards" aria-labelledby="app-h-cards">
        <h2 className="sb-list-header" id="app-h-cards">
          {t("team.cardsTitle", { catalogue: catalogue.name[lang] })}
        </h2>
        <p className="app-lead">{t("team.cardsLead")}</p>
        <ul className="sb-list">
          {catalogue.cards.map((card) => {
            const text = card.text[lang];
            return (
              <li className="sb-list-row" key={card.id}>
                <div className="sb-list-row__main">
                  <p className="sb-list-row__title">
                    {text.title}
                    {card.pulse && <span className="sb-tag">{t("team.pulseMark")}</span>}
                  </p>
                  <p className="sb-list-row__meta">
                    {t("team.good")} {text.good}
                  </p>
                  <p className="sb-list-row__meta">
                    {t("team.bad")} {text.bad}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <Dialog
        id="app-dlg-delete"
        open={asking === "delete" && admin}
        title={t("team.deleteTitle")}
        text={t("team.deleteText", { name: team.name })}
        onClose={(value) => {
          setAsking(null);
          if (value === "confirm") useTeam.getState().deleteTeam();
        }}
      >
        <button className="sb-secondary-action" value="cancel" data-sb-dialog-cancel>
          {t("common.cancel")}
        </button>
        <button className="sb-danger-action" value="confirm">
          {t("team.deleteConfirm")}
        </button>
      </Dialog>

      <Dialog
        id="app-dlg-close"
        open={asking === "close" && admin && pulse !== null}
        title={t("pulse.closeTitle")}
        text={
          pulse !== null && pulse.answers < 3 ? t("pulse.closeTextFew", { count: pulse.answers }) : t("pulse.closeText")
        }
        onClose={(value) => {
          setAsking(null);
          if (value === "confirm" && pulse !== null) useTeam.getState().closePulse(pulse.id);
        }}
      >
        <button className="sb-secondary-action" value="cancel" data-sb-dialog-cancel>
          {t("common.cancel")}
        </button>
        <button className="sb-secondary-action" value="confirm">
          {t("pulse.closeConfirm")}
        </button>
      </Dialog>
    </View>
  );
}
