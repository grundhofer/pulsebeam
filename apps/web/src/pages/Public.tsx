// Public.tsx: the pages meant to be found (stage 5): the page of each catalogue and „Wie PulseBeam anonym bleibt“,
// each at one address per language (lib/site.ts), which decides the page's language (PathLanguage.tsx). What they
// say is lib/public-content.ts, which the build also writes into a file per address (lib/prerender.ts).
//
// A catalogue's page is a front door like the start: its type is `overview`, its one primary action makes a team with
// this catalogue. The anonymity page is only read: `read`, no primary action. Both have the site's head and one column.
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { PathLanguage } from "../components/PathLanguage";
import { View } from "../components/View";
import { useLang } from "../i18n";
import * as fmt from "../lib/format";
import { docOf, type Section, type Translate } from "../lib/public-content";
import { PUBLIC_PATHS, type PublicPage, type SiteLang } from "../lib/site";
import { ActionZone } from "../sebaro/react/ActionZone";
import { Icon } from "../sebaro/react/Icon";

function Part({ section }: { section: Section }) {
  return (
    <section className="app-public__part" aria-labelledby={section.id}>
      <h2 className="sb-section__title" id={section.id}>
        {section.title}
      </h2>
      {section.paragraphs?.map((paragraph) => (
        <p className="app-measure" key={paragraph}>
          {paragraph}
        </p>
      ))}
      {section.items?.look === "rows" && (
        <ul className="sb-list app-cards">
          {section.items.list.map((item) => (
            <li className="sb-list-row" key={item.title}>
              <div className="sb-list-row__main">
                <p className="sb-list-row__title">
                  {item.title}
                  {item.tag !== undefined && <span className="sb-tag">{item.tag}</span>}
                </p>
                {item.lines.map((line) => (
                  <p className="sb-list-row__meta" key={line}>
                    {line}
                  </p>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
      {section.items?.look === "prose" && (
        <div className="sb-prose">
          {section.items.list.map((item) => (
            <div key={item.title}>
              <h3>{item.title}</h3>
              {item.lines.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          ))}
        </div>
      )}
      {section.links?.map((link) => (
        <p key={link.to}>
          <Link to={link.to}>{link.text}</Link>
        </p>
      ))}
    </section>
  );
}

function Page({ page }: { page: PublicPage }) {
  const { t } = useTranslation();
  const lang = useLang();
  // the tables' keys of public-content.ts are built from parts: asked by their dotted name, as the build asks them
  const translate: Translate = (key, values) => String(t(key as never, values as never));
  const doc = docOf(page, translate, (items) => fmt.list(lang, items), lang);
  const action = doc.action;
  return (
    <View
      name={page === "anonymity" ? "anonym" : `katalog-${page}`}
      type={action ? "overview" : "read"}
      title={doc.title}
      tab={doc.tab}
      noPrimary={action === undefined}
      zone={
        action && (
          <ActionZone hint={action.note}>
            <Link className="sb-primary-action" to={action.to} data-sb-light="calm">
              <Icon name="plus" />
              <span className="sb-primary-action__label">{action.text}</span>
            </Link>
          </ActionZone>
        )
      }
    >
      <div className="sb-container sb-stack sb-stack--group">
        <p className="sb-page-lead__text app-measure">{doc.lead}</p>
        {doc.sections.map((section) => (
          <Part key={section.id} section={section} />
        ))}
      </div>
    </View>
  );
}

export default function Public({ page, lang }: { page: PublicPage; lang: SiteLang }) {
  return (
    <PathLanguage lang={lang} paths={PUBLIC_PATHS[page]}>
      <Page page={page} />
    </PathLanguage>
  );
}
