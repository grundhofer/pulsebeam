// Start.tsx: the front door, built like RetroBeam's and IdeaBeam's (docs/HERKUNFT.md): the first screen is only the
// claim, one sentence and the primary action; everything else follows in sections: what a team room is, with a
// picture of one, how it goes, why, questions and answers, and the invitation again. A browser that has been in a
// team finds the way back right under the action. The action appears at both ends of the page and leads to the same
// form; the second one is outlined: one primary action per view.
//
// Since stage 5 the texts say what the product does as built (pulse, check, history, calendar file), a section names
// the two catalogues with a link to each one's page, and the answer on anonymity leads to the page with every
// guarantee and its limits (lib/site.ts).
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { View } from "../components/View";
import { CATALOGUES } from "@pulsebeam/catalogs";
import { useLang } from "../i18n";
import { PUBLIC_PATHS } from "../lib/site";
import { Icon } from "../sebaro/react/Icon";
import { useTeams } from "../store/teams";

const STEPS = ["make", "pulse", "check"] as const;
const WHY = ["disagree", "anonymous", "rhythm", "devex"] as const;
const TRUST = ["anonymous", "account", "where", "tracking"] as const;
const FAQ = [
  { group: "basics", questions: ["cost", "account", "catalogues", "small"] },
  { group: "privacy", questions: ["anonymous", "where", "howLong"] },
] as const;
// the claims of the first section lead to the answer that carries their caveats
const ANSWER: Record<(typeof TRUST)[number], string> = {
  anonymous: "anonymous",
  account: "account",
  where: "where",
  tracking: "where",
};

const faqId = (key: string) => `app-faq-${key}`;

/** A fragment alone scrolls to a <details> and leaves it shut in some browsers: the claim's link opens the answer
 *  it points at as well. Nothing is stored. */
function openAnswer(id: string): HTMLElement | null {
  const answer = document.getElementById(id);
  if (answer instanceof HTMLDetailsElement) answer.open = true;
  return answer;
}

/** A team room during a pulse, as a picture of what the product is: sample data, said so, and no control in it. */
function Preview() {
  const { t } = useTranslation();
  const cards = [
    { title: "card1", meta: "card1meta", split: true },
    { title: "card2", meta: "card2meta", split: false },
  ] as const;
  return (
    <figure className="app-preview">
      <div className="sb-card app-preview__frame" role="img" aria-label={t("landing.preview.label")}>
        <p className="app-preview__team">{t("landing.preview.team")}</p>
        <p className="app-preview__state">{t("landing.preview.state")}</p>
        <p className="sb-list-header">{t("landing.preview.here")}</p>
        <ul className="sb-list">
          {cards.map(({ title, meta, split }) => (
            <li className="sb-list-row" key={title}>
              <div className="sb-list-row__main">
                <p className="sb-list-row__title">{t(`landing.preview.${title}`)}</p>
                <p className="sb-list-row__meta">
                  {split ? `${t("landing.preview.uneinig")} · ` : ""}
                  {t(`landing.preview.${meta}`)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <figcaption className="app-preview__caption">{t("landing.preview.caption")}</figcaption>
    </figure>
  );
}

export default function Start() {
  const { t } = useTranslation();
  const lang = useLang();
  const { hash } = useLocation();
  const [last] = useTeams((state) => state.teams);

  // the browser's own scroll to a fragment runs before the answers are drawn: a link that arrives with one opens
  // its answer and goes there
  useEffect(() => {
    if (hash.startsWith("#app-faq-")) openAnswer(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <View name="start" type="overview" title={t("landing.tab")} wide ownHeading>
      <section className="sb-container sb-section app-hero" aria-labelledby="app-h-claim">
        <div className="sb-stack sb-stack--group">
          <h1 id="app-h-claim" tabIndex={-1}>
            {t("landing.claim")}
          </h1>
          <p className="sb-page-lead__text app-measure">{t("landing.lede")}</p>
          <p>
            <Link className="sb-primary-action" to="/neu" data-sb-light="calm">
              <Icon name="plus" />
              <span className="sb-primary-action__label">{t("new.title")}</span>
            </Link>
          </p>
          <p className="app-muted app-measure">{t("landing.ctaHint")}</p>
          {last && (
            <p className="app-measure">
              <Link to={`/t/${last.id}`}>{t("start.continue", { name: last.name })}</Link>
              {" · "}
              <Link to="/teams">{t("start.all")}</Link>
            </p>
          )}
        </div>
      </section>

      <section className="sb-container sb-section" aria-label={t("landing.preview.label")}>
        <div className="app-landing-pair">
          <div className="sb-prose">
            <p>{t("landing.description")}</p>
            <ul>
              {TRUST.map((key) => (
                <li key={key}>
                  <a href={`#${faqId(ANSWER[key])}`} onClick={() => openAnswer(faqId(ANSWER[key]))}>
                    {t(`landing.trust.${key}`)}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <Preview />
        </div>
      </section>

      <section className="sb-container sb-section" aria-labelledby="app-h-how">
        <h2 className="sb-section__title" id="app-h-how">
          {t("landing.howTitle")}
        </h2>
        <p className="sb-page-lead__text app-measure">{t("landing.howRoles")}</p>
        <ol className="app-landing-grid app-landing-grid--three">
          {STEPS.map((step) => (
            <li className="sb-card" key={step}>
              <h3 className="sb-card__title">{t(`landing.steps.${step}.title`)}</h3>
              <p>{t(`landing.steps.${step}.text`)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="sb-container sb-section" aria-labelledby="app-h-catalogues">
        <h2 className="sb-section__title" id="app-h-catalogues">
          {t("landing.cataloguesTitle")}
        </h2>
        <p className="sb-page-lead__text app-measure">{t("landing.cataloguesLead")}</p>
        <ul className="app-landing-grid app-landing-grid--two">
          {Object.values(CATALOGUES).map((catalogue) => (
            <li className="sb-card" key={catalogue.id}>
              <h3 className="sb-card__title">{catalogue.name[lang]}</h3>
              <p>{catalogue.summary[lang]}</p>
              <p>
                <Link to={PUBLIC_PATHS[catalogue.id][lang]}>
                  {t("landing.catalogueLink", { name: catalogue.name[lang] })}
                </Link>
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="sb-container sb-section" aria-labelledby="app-h-why">
        <h2 className="sb-section__title" id="app-h-why">
          {t("landing.whyTitle")}
        </h2>
        <ul className="app-landing-grid app-landing-grid--two">
          {WHY.map((key) => (
            <li className="sb-card" key={key}>
              <h3 className="sb-card__title">{t(`landing.why.${key}.title`)}</h3>
              <p>{t(`landing.why.${key}.text`)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="sb-container sb-section" aria-labelledby="app-h-faq">
        <h2 className="sb-section__title" id="app-h-faq">
          {t("landing.faqTitle")}
        </h2>
        <div className="sb-stack sb-stack--group">
          {FAQ.map(({ group, questions }) => (
            <div className="sb-stack" key={group}>
              <h3>{t(`landing.faqGroups.${group}`)}</h3>
              <div className="sb-faq">
                {questions.map((key) => (
                  <details className="sb-faq__item" id={faqId(key)} key={key}>
                    <summary className="sb-faq__question">
                      <span>{t(`landing.faq.${key}.q`)}</span>
                      <Icon name="chevron-down" className="sb-faq__chevron" />
                    </summary>
                    <div className="sb-faq__answer">
                      <p>{t(`landing.faq.${key}.a`)}</p>
                      {key === "anonymous" && (
                        <p>
                          <Link to={PUBLIC_PATHS.anonymity[lang]}>{t("landing.faq.anonymous.more")}</Link>
                        </p>
                      )}
                    </div>
                  </details>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="sb-container sb-section" aria-labelledby="app-h-closing">
        <div className="sb-stack sb-stack--group">
          <h2 className="sb-section__title" id="app-h-closing">
            {t("landing.closingTitle")}
          </h2>
          <p className="sb-page-lead__text app-measure">{t("landing.closingText")}</p>
          <p>
            <Link className="sb-secondary-action" to="/neu">
              {t("new.title")}
            </Link>
          </p>
        </div>
      </section>
    </View>
  );
}
