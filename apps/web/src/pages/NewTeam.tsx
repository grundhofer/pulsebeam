// NewTeam.tsx: „Team anlegen“: make a team and go to its room. Three things are asked: the team's name, the question
// catalogue (Team-Check unless another is chosen, each with what it is for) and the team's size, with the sentence
// about small teams under it while the size is below SMALL_TEAM (PLAN.md 3.4). The primary action stands in the
// zone, „Abbrechen“ beside it. It stays enabled: without a name it waits and says so, and its press says at the field
// what is wrong and moves the focus there. While the team is made the action shows its own
// progress; a failure stands as a sentence at the end of the form and the fields keep their values. Leaving with something
// typed asks first. After IdeaBeam's pages/NewWall.tsx (docs/HERKUNFT.md). A catalogue's page leads here with
// `?katalog=devex`: that catalogue is chosen first (stage 5); an unknown value leaves the Team-Check.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useBlocker, useNavigate, useSearchParams } from "react-router";
import { CATALOGUES } from "@pulsebeam/catalogs";
import {
  catalogueIdSchema,
  SMALL_TEAM,
  TEAM_SIZE_MAX,
  TEAM_SIZE_MIN,
  teamSizeSchema,
  type CatalogueId,
} from "@pulsebeam/shared";
import { View } from "../components/View";
import { useLang } from "../i18n";
import { createTeam, type Made } from "../lib/api";
import { clock } from "../lib/format";
import { checkText, TEAM_NAME_MAX, tidy, type TextFault } from "../lib/input";
import { ActionZone } from "../sebaro/react/ActionZone";
import { Dialog } from "../sebaro/react/Dialog";
import { Field } from "../sebaro/react/Field";
import { Icon } from "../sebaro/react/Icon";
import { useTeams } from "../store/teams";

const NAME = "app-f-name";
const SIZE = "app-f-size";
const DEFAULT_SIZE = "6";

export default function NewTeam() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const lang = useLang();
  const [name, setName] = useState("");
  const [params] = useSearchParams();
  const asked = catalogueIdSchema.safeParse(params.get("katalog"));
  const [catalogue, setCatalogue] = useState<CatalogueId>(asked.success ? asked.data : "team");
  const [size, setSize] = useState(DEFAULT_SIZE);
  const [nameFault, setNameFault] = useState<TextFault>();
  const [sizeWrong, setSizeWrong] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Exclude<Made, { ok: true }> | null>(null);
  const [asking, setAsking] = useState(false);
  const done = useRef(false);

  const dirty = name.trim() !== "";
  // every way out of the form with a name typed is held back and asks
  const blocker = useBlocker(() => {
    const unsaved = dirty && !done.current;
    if (unsaved) setAsking(true);
    return unsaved;
  });

  // closing or reloading the page with a name typed: the browser's own question, whose text cannot be changed
  useEffect(() => {
    const ask = (event: BeforeUnloadEvent) => {
      if (dirty && !done.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [dirty]);

  const parsedSize = teamSizeSchema.safeParse(Number(size.trim()));
  const small = parsedSize.success && parsedSize.data < SMALL_TEAM;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const fault = checkText(name, TEAM_NAME_MAX);
    const wrong = size.trim() === "" || !parsedSize.success;
    setNameFault(fault);
    setSizeWrong(wrong);
    if (fault) {
      document.getElementById(NAME)?.focus();
      return;
    }
    if (wrong || !parsedSize.success) {
      document.getElementById(SIZE)?.focus();
      return;
    }
    setBusy(true);
    setFailure(null);
    const made = await createTeam({ name: tidy(name), catalogue, size: parsedSize.data });
    setBusy(false);
    if (!made.ok) {
      setFailure(made);
      return;
    }
    // this browser made the team: it knows it from now on and keeps its admin token
    done.current = true;
    const { remember, keepToken } = useTeams.getState();
    remember({ id: made.team.teamId, name: tidy(name) });
    keepToken(made.team.teamId, made.team.adminToken);
    void navigate(`/t/${made.team.teamId}`);
  };

  const onAnswer = (value: string) => {
    setAsking(false);
    if (blocker.state !== "blocked") return;
    if (value === "discard") blocker.proceed();
    else blocker.reset();
  };

  const nameLabel = t("new.name");
  const nameError =
    nameFault === "missing"
      ? t("common.missing", { label: nameLabel })
      : nameFault === "tooLong"
        ? t("common.tooLong", { label: nameLabel, max: TEAM_NAME_MAX })
        : undefined;
  const bounds = { min: TEAM_SIZE_MIN, max: TEAM_SIZE_MAX };
  const title = t("new.title");

  return (
    <View
      name="neu"
      type="form"
      title={title}
      back="/"
      zone={
        <ActionZone hint={t("common.toServer")}>
          <button className="sb-secondary-action" type="button" onClick={() => void navigate("/")}>
            {t("common.cancel")}
          </button>
          <button
            className="sb-primary-action"
            type="submit"
            form="app-form"
            aria-busy={busy || undefined}
            data-sb-progress={busy ? "indeterminate" : undefined}
            data-sb-waiting={dirty ? undefined : ""}
          >
            <span className="sb-primary-action__label">
              {t(!dirty ? "new.nameFirst" : busy ? "new.making" : failure ? "common.retry" : "new.submit")}
            </span>
            <i className="sb-primary-action__bar" aria-hidden="true" />
          </button>
        </ActionZone>
      }
    >
      <div className="sb-container">
        <form className="sb-form-grid" id="app-form" aria-label={title} noValidate onSubmit={(e) => void onSubmit(e)}>
          <div className="sb-form-grid__wide">
            <Field id={NAME} label={nameLabel} help={t("new.nameHelp")} error={nameError}>
              {(control) => (
                <input
                  {...control}
                  type="text"
                  autoComplete="off"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setNameFault(undefined);
                  }}
                />
              )}
            </Field>
          </div>
          <div className="sb-form-grid__wide">
            <fieldset className="app-catalogues">
              <legend className="sb-field__label">{t("new.catalogue")}</legend>
              <ul className="sb-list">
                {catalogueIdSchema.options.map((id) => {
                  const entry = CATALOGUES[id];
                  return (
                    <li key={id} className="app-catalogue">
                      <label className="sb-radio app-catalogue__choice">
                        <input
                          type="radio"
                          name="app-catalogue"
                          value={id}
                          checked={catalogue === id}
                          onChange={() => setCatalogue(id)}
                          aria-describedby={`app-catalogue-${id}`}
                        />
                        <span className="app-catalogue__name">{entry.name[lang]}</span>
                      </label>
                      <p className="app-catalogue__summary" id={`app-catalogue-${id}`}>
                        {entry.summary[lang]}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          </div>
          <div>
            <Field
              id={SIZE}
              label={t("new.size")}
              help={small ? t("new.small", { count: SMALL_TEAM }) : t("new.sizeHelp", bounds)}
              error={sizeWrong ? t("new.sizeWrong", bounds) : undefined}
            >
              {(control) => (
                <input
                  {...control}
                  type="number"
                  inputMode="numeric"
                  min={TEAM_SIZE_MIN}
                  max={TEAM_SIZE_MAX}
                  step={1}
                  required
                  value={size}
                  onChange={(e) => {
                    setSize(e.target.value);
                    setSizeWrong(false);
                  }}
                />
              )}
            </Field>
          </div>
          {/* the reason of a failure, at the end of the form, right before the zone with the action */}
          <p className="sb-form-grid__message sb-form-grid__wide" role="alert">
            {failure && (
              <>
                <Icon name="error--filled-16" size={16} />
                {failure.why === "spent"
                  ? t("new.spent", { time: clock(lang, failure.resetsAt) })
                  : t(failure.why === "limited" ? "new.limited" : "new.failed")}
              </>
            )}
          </p>
        </form>
      </div>
      <Dialog
        id="app-dlg-unsaved"
        open={asking && blocker.state === "blocked"}
        title={t("new.unsavedTitle")}
        text={t("new.unsavedText")}
        onClose={onAnswer}
      >
        <button className="sb-secondary-action" value="cancel">
          {t("common.cancel")}
        </button>
        <button className="sb-danger-action" value="discard">
          {t("common.discard")}
        </button>
      </Dialog>
    </View>
  );
}
