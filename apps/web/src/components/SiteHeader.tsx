// SiteHeader.tsx: the head of every page that is no team room: the sign and the name as the way to the start, the
// product's two own words („Meine Teams“, „Einstellungen“), the language as „DE / EN“ and the button „Hell oder
// Dunkel“. It is sebaro's site header, as RetroBeam's pages have it (docs/sebaro-luecken.md): the product has a
// front door like a website, and a team room with a head of its own (View.tsx). From IdeaBeam (docs/HERKUNFT.md). The button is the copy's theme-button.js
// (index.html): it switches to the other mode and says so in the status line here. On a page whose address decides
// its language (PathLanguage.tsx) „DE / EN“ are links to the page's other address, sebaro's switch of a page with an
// address per language, and change no stored choice.
import { Fragment, useId } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router";
import { name } from "../../sebaro.product.json";
import type { Lang } from "../i18n";
import { useChoices } from "./choices";
import { usePathLanguages } from "./PathLanguage";
import { SignTile } from "./SignTile";

export function SiteHeader() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { language } = useChoices();
  const paths = usePathLanguages();
  const group = useId();
  const here = (to: string) => (pathname === to ? "page" : undefined);

  return (
    <header className="sb-site-header">
      <Link className="sb-lockup" to="/" aria-current={here("/")}>
        <SignTile size={32} />
        <span className="sb-wordmark" translate="no">
          {name}
        </span>
      </Link>
      <div className="sb-site-header__links">
        <nav className="sb-site-nav" aria-label={t("nav.label")}>
          <Link to="/teams" aria-current={here("/teams")}>
            {t("nav.teams")}
          </Link>
          <Link to="/einstellungen" aria-current={here("/einstellungen")}>
            {t("nav.settings")}
          </Link>
        </nav>
        {paths ? (
          <span className="sb-language-switch" role="group" aria-label={t("more.language")}>
            {language.map(({ value, checked }, index) => (
              <Fragment key={value}>
                {index > 0 && <span aria-hidden="true">/</span>}
                <Link
                  to={paths[value as Lang]}
                  lang={value}
                  hrefLang={value}
                  aria-current={checked ? "true" : undefined}
                >
                  {value.toUpperCase()}
                </Link>
              </Fragment>
            ))}
          </span>
        ) : (
          <fieldset className="sb-language-switch sb-language-switch--choice">
            <legend className="sb-visually-hidden">{t("more.language")}</legend>
            {language.map(({ value, label, checked, choose }, index) => (
              <Fragment key={value}>
                {index > 0 && <span aria-hidden="true">/</span>}
                <label className="sb-language-switch__option">
                  <input
                    type="radio"
                    name={group}
                    value={value}
                    checked={checked}
                    aria-label={label}
                    onChange={choose}
                  />
                  <span lang={value} aria-hidden="true">
                    {value.toUpperCase()}
                  </span>
                </label>
              </Fragment>
            ))}
          </fieldset>
        )}
      </div>
      <button className="sb-theme-button" type="button">
        {t("more.theme")}
      </button>
      <p className="sb-visually-hidden" role="status" data-sb-theme-status />
    </header>
  );
}
