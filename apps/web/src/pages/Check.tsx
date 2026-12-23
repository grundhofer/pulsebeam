// Check.tsx: the live check at `/t/<id>/check`, inside Team.tsx, which has come in. The product's core view (PLAN.md
// 3.6): one card at a time, everyone chooses in private, the moderation reveals it for all at once. Built from sebaro's
// parts after the part „Collaboration“ (docs/sebaro-luecken.md): the room's head (A6), the state at the top, large
// (A7): „Karte 3 von 10 · 5 von 6 haben gewählt“, after the reveal „Aufgedeckt: uneinig“; then the card with its two
// poles; while it is chosen on, the three steps as a group of radio buttons, each with its sign and word (never colour
// alone), and the own choice beside it; once revealed, the sums as share rows and the spread as a word, or „zu wenige
// Stimmen“ below three. The moderation notes one action per revealed card.
//
// Nobody ever sees who chose what: the count is a number, an announcement says the sums and never who voted
// (PLAN.md 3.4). A name is optional and only says who is here.
//
// The one primary action is the moderation's: „Aufdecken“ while the card is chosen on, „Nächste Karte“ once it is
// revealed, „Check beenden“ after the last card. Keys for it: A and N. A member's act is choosing; the view has no
// primary action for a member, on purpose. When the check ends, the view goes to its result.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router";
import { ACTION_MAX, DISPLAY_NAME_MAX, levelSchema, MAX_ACTIONS, nextCard, type RevealedCard } from "@pulsebeam/shared";
import { Shares } from "../components/Shares";
import { View } from "../components/View";
import { useLang } from "../i18n";
import { cardText } from "../lib/cards";
import * as fmt from "../lib/format";
import { LEVEL_ICON } from "../lib/levels";
import { ActionZone } from "../sebaro/react/ActionZone";
import { Dialog } from "../sebaro/react/Dialog";
import { Field } from "../sebaro/react/Field";
import { Icon } from "../sebaro/react/Icon";
import { useTeam } from "../store/team";

export default function Check() {
  const { t } = useTranslation();
  const lang = useLang();
  const navigate = useNavigate();
  const { id: teamId = "" } = useParams();
  const live = useTeam();
  const { team, round, role, here, names, vote, history, actions } = live.state;
  const [asking, setAsking] = useState(false);
  const [draft, setDraft] = useState<{ card: string; text: string } | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const watched = useRef<string | null>(null);
  const announced = useRef<string | null>(null);
  const admin = role === "admin";
  const check = round?.kind === "check" ? round.check : undefined;
  const back = `/t/${teamId}`;

  // the check this tab watched has ended: on to its result
  useEffect(() => {
    if (round?.kind === "check") {
      watched.current = round.id;
      return;
    }
    const ended = watched.current;
    if (ended !== null && history.some((over) => over.id === ended && over.state === "closed")) {
      void navigate(`/t/${teamId}/runde/${ended}`, { replace: true });
    }
  }, [round, history, navigate, teamId]);

  // the reveal, said once, as sums: never who voted
  const current: RevealedCard | undefined =
    check?.phase === "revealed" ? check.revealed.find((card) => card.card === check.card) : undefined;
  useEffect(() => {
    if (current === undefined || round === null) return;
    const key = `${round.id}:${current.card}`;
    if (announced.current === key) return;
    announced.current = key;
    setAnnouncement(
      current.result === null
        ? t("check.announceFew")
        : t("check.announce", {
            good: current.result.good,
            meh: current.result.meh,
            bad: current.result.bad,
            spread: t(`pulse.spread.${current.result.spread}`),
          }),
    );
  }, [current, round, t]);

  // the moderation's keys: A reveals, N shows the next card; not while typing
  const next = round !== null && check !== undefined ? nextCard(round) : null;
  useEffect(() => {
    if (!admin || round === null || check === undefined) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          "input:not([type='radio']):not([type='checkbox']), textarea, select, [contenteditable='true'], dialog",
        )
      )
        return;
      const key = event.key.toLowerCase();
      if (key === "a" && check.phase === "voting") {
        event.preventDefault();
        useTeam.getState().reveal(round.id, check.card);
      } else if (key === "n" && check.phase === "revealed" && next !== null) {
        event.preventDefault();
        useTeam.getState().showCard(round.id, next);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [admin, round, check, next]);

  if (team === null) return null;

  // no check runs: say so, and lead to the last one's result if there is one
  if (round === null || check === undefined) {
    const last = [...history].reverse().find((over) => over.kind === "check" && over.state === "closed");
    return (
      <View
        name="check"
        type="state-empty"
        title={t("check.none")}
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
          <p className="app-measure">{t("check.noneText")}</p>
          {last !== undefined && (
            <p>
              <Link to={`/t/${teamId}/runde/${last.id}`}>{t("pulse.openResult")}</Link>
            </p>
          )}
        </div>
      </View>
    );
  }

  const count = round.cards.length;
  const index = round.cards.indexOf(check.card);
  const text = cardText(team.catalogue, check.card, lang);
  const revealed = check.phase === "revealed";
  const action = actions.find((each) => each.round === round.id && each.card === check.card);
  const actionsOfRound = actions.filter((each) => each.round === round.id).length;
  const editing = draft !== null && draft.card === check.card ? draft.text : (action?.text ?? "");

  const status = live.outdated
    ? t("team.outdated")
    : live.status === "offline"
      ? t("team.offline")
      : live.status === "connecting"
        ? t("team.connecting")
        : null;
  const sentence =
    status ??
    (revealed
      ? current?.result == null
        ? t("check.revealedFew")
        : t("check.revealedSplit", { spread: t(`pulse.spread.${current.result.spread}`) })
      : t("check.state", { n: index + 1, count, chosen: round.answers, here }));

  const saveAction = (event: FormEvent) => {
    event.preventDefault();
    useTeam.getState().setAction(round.id, check.card, editing);
    setDraft(null);
  };
  const saveName = (event: FormEvent) => {
    event.preventDefault();
    useTeam.getState().setName(nameDraft.slice(0, DISPLAY_NAME_MAX));
  };

  const primary = !admin ? null : live.outdated ? (
    <button className="sb-primary-action" type="button" onClick={() => location.reload()}>
      <span className="sb-primary-action__label">{t("team.reload")}</span>
    </button>
  ) : !revealed ? (
    <button
      className="sb-primary-action"
      type="button"
      aria-keyshortcuts="A"
      // calm while somebody here has not chosen yet
      data-sb-light={round.answers < here ? "calm" : undefined}
      onClick={() => useTeam.getState().reveal(round.id, check.card)}
    >
      <span className="sb-primary-action__label">{t("check.reveal")}</span>
    </button>
  ) : next !== null ? (
    <button
      className="sb-primary-action"
      type="button"
      aria-keyshortcuts="N"
      onClick={() => useTeam.getState().showCard(round.id, next)}
    >
      <span className="sb-primary-action__label">{t("check.next")}</span>
    </button>
  ) : (
    <button className="sb-primary-action" type="button" onClick={() => setAsking(true)}>
      <span className="sb-primary-action__label">{t("check.end")}</span>
    </button>
  );

  return (
    <View
      name="check"
      room
      type="tool"
      title={team.name}
      tab={t("check.tab", { team: team.name })}
      noPrimary={!admin}
      zone={primary === null ? undefined : <ActionZone>{primary}</ActionZone>}
    >
      <section className="app-state" aria-label={t("team.state")}>
        <p className="app-state__sentence" role="status">
          {sentence}
        </p>
        <p className="app-state__note">
          {/* while the card is chosen on, the sentence above names it already */}
          {revealed && (
            <>
              {t("check.running", { n: index + 1, count })}
              {" · "}
            </>
          )}
          <span role="status">{t("check.here", { count: here })}</span>
        </p>
        {names.length > 0 && <p className="app-state__note">{t("check.names", { names: fmt.list(lang, names) })}</p>}
        {admin && <p className="app-state__note app-muted">{t("check.shortcuts")}</p>}
      </section>

      {/* the reveal, said once as sums: never who chose what */}
      <p className="sb-visually-hidden" role="status" aria-live="polite">
        {announcement}
      </p>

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

      <div className="sb-container app-check">
        <ol className="sb-progress__steps" aria-label={t("check.running", { n: index + 1, count })}>
          {round.cards.map((each, at) => (
            <li
              key={each}
              className="sb-progress__step"
              data-sb-state={at < index ? "done" : undefined}
              aria-current={at === index ? "step" : undefined}
            >
              <span className="sb-progress__word">{fmt.num(lang, at + 1)}</span>
            </li>
          ))}
        </ol>
        <div className="sb-card">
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

          {!revealed && (
            <>
              <fieldset className="app-levels">
                <legend className="sb-field__label">{t("check.chooseLegend", { card: text.title })}</legend>
                {levelSchema.options.map((level) => (
                  <label key={level} className="sb-radio app-level">
                    <input
                      type="radio"
                      name={`app-check-${round.id}-${check.card}`}
                      value={level}
                      checked={vote === level}
                      onChange={() => useTeam.getState().vote(round.id, check.card, level)}
                    />
                    <Icon name={LEVEL_ICON[level]} size={16} />
                    <span>{t(`pulse.levels.${level}`)}</span>
                  </label>
                ))}
              </fieldset>
              <p className="app-measure app-muted">
                {vote === null ? t("check.secret") : t("check.yourChoice", { level: t(`pulse.levels.${vote}`) })}
              </p>
              {!admin && vote !== null && <p className="app-measure app-muted">{t("check.waitReveal")}</p>}
              {admin && (
                <p>
                  {next !== null && (
                    <button
                      className="sb-text-action"
                      type="button"
                      onClick={() => useTeam.getState().showCard(round.id, next)}
                    >
                      {t("check.skip")}
                    </button>
                  )}{" "}
                  <button className="sb-text-action" type="button" onClick={() => setAsking(true)}>
                    {t("check.end")}
                  </button>
                </p>
              )}
            </>
          )}

          {revealed && current !== undefined && (
            <div className="app-check__revealed">
              {current.result === null ? (
                <>
                  <p className="app-result__title">{t("check.few")}</p>
                  <p className="app-measure app-muted">{t("check.fewText")}</p>
                </>
              ) : (
                <>
                  <p className="app-result__title">
                    <span className="sb-tag">{t(`pulse.spread.${current.result.spread}`)}</span>
                  </p>
                  <Shares result={current.result} />
                </>
              )}
            </div>
          )}

          {revealed && admin && (
            <form className="app-check__action" noValidate onSubmit={saveAction}>
              <Field
                id="app-check-action"
                label={t("check.action")}
                optional={t("common.optional")}
                help={
                  action === undefined && actionsOfRound >= MAX_ACTIONS
                    ? t("check.actionLimit", { max: MAX_ACTIONS })
                    : t("check.actionHelp", { max: MAX_ACTIONS })
                }
              >
                {(control) => (
                  <input
                    {...control}
                    type="text"
                    autoComplete="off"
                    maxLength={ACTION_MAX}
                    value={editing}
                    disabled={action === undefined && actionsOfRound >= MAX_ACTIONS}
                    onChange={(event) => setDraft({ card: check.card, text: event.target.value })}
                  />
                )}
              </Field>
              <button
                className="sb-secondary-action"
                type="submit"
                disabled={action === undefined && actionsOfRound >= MAX_ACTIONS}
              >
                {t("check.actionSave")}
              </button>
              {next !== null && (
                <p>
                  <button className="sb-text-action" type="button" onClick={() => setAsking(true)}>
                    {t("check.end")}
                  </button>
                </p>
              )}
            </form>
          )}
          {revealed && !admin && action !== undefined && (
            <p className="app-measure">{t("check.actionNoted", { text: action.text })}</p>
          )}
        </div>

        <section aria-labelledby="app-h-check-name">
          <h2 className="sb-list-header" id="app-h-check-name">
            {t("check.nameTitle")}
          </h2>
          <div className="sb-card">
            {live.name === null ? (
              <form noValidate onSubmit={saveName} aria-label={t("check.nameTitle")}>
                <Field
                  id="app-check-name"
                  label={t("check.nameLabel")}
                  optional={t("common.optional")}
                  help={t("check.nameHelp")}
                >
                  {(control) => (
                    <input
                      {...control}
                      type="text"
                      autoComplete="nickname"
                      maxLength={DISPLAY_NAME_MAX}
                      value={nameDraft}
                      onChange={(event) => setNameDraft(event.target.value)}
                    />
                  )}
                </Field>
                <button className="sb-text-action" type="submit">
                  {t("check.nameSave")}
                </button>
              </form>
            ) : (
              <p>
                {t("check.nameShown", { name: live.name })}{" "}
                <button className="sb-text-action" type="button" onClick={() => useTeam.getState().setName(null)}>
                  {t("check.nameRemove")}
                </button>
              </p>
            )}
          </div>
        </section>
      </div>

      <Dialog
        id="app-dlg-end"
        open={asking && admin}
        title={t("check.endTitle")}
        text={t("check.endText")}
        onClose={(value) => {
          setAsking(false);
          if (value === "confirm") useTeam.getState().endCheck(round.id);
        }}
      >
        <button className="sb-secondary-action" value="cancel" data-sb-dialog-cancel>
          {t("common.cancel")}
        </button>
        <button className="sb-secondary-action" value="confirm">
          {t("check.endConfirm")}
        </button>
      </Dialog>
    </View>
  );
}
