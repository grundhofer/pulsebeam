// Shares.tsx: a card's sums as share rows, in the fixed order gut, geht so, schlecht: each step with its sign and word,
// its count as a number and a grey bar on a grey track (the part „Chart“, built beside the copy,
// docs/sebaro-luecken.md). Never colour alone. Used by a round's result and by the live check after „Aufdecken“.
import { useTranslation } from "react-i18next";
import { levelSchema, type CardResult } from "@pulsebeam/shared";
import { useLang } from "../i18n";
import * as fmt from "../lib/format";
import { LEVEL_ICON } from "../lib/levels";
import { Icon } from "../sebaro/react/Icon";

export function Shares({ result }: { result: CardResult }) {
  const { t } = useTranslation();
  const lang = useLang();
  const total = result.good + result.meh + result.bad;
  return (
    <dl className="app-share">
      {levelSchema.options.map((level) => (
        <div className="app-share__row" key={level}>
          <dt className="app-share__label">
            <Icon name={LEVEL_ICON[level]} size={16} />
            {t(`pulse.levels.${level}`)}
          </dt>
          <dd className="app-share__value">
            <span className="app-share__count">{fmt.num(lang, result[level])}</span>
            <span className="app-share__track" aria-hidden="true">
              <span
                className="app-share__fill"
                style={{ inlineSize: `${total === 0 ? 0 : (result[level] / total) * 100}%` }}
              />
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
