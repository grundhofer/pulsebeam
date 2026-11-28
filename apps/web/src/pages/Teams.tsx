// Teams.tsx: „Meine Teams“, the teams this browser has been in, the one visited last first: flat rows that lead back
// to a team room. The list lives on this device only; there is no account that could keep it. A row's menu takes the
// team off the list: that drops what this device knows about it (the admin token too), so it asks first. The team
// itself is not touched. From IdeaBeam's pages/Walls.tsx (docs/HERKUNFT.md).
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { View } from "../components/View";
import { useLang } from "../i18n";
import * as fmt from "../lib/format";
import { ActionZone } from "../sebaro/react/ActionZone";
import { Dialog } from "../sebaro/react/Dialog";
import { Icon } from "../sebaro/react/Icon";
import { MenuButton } from "../sebaro/react/Menu";
import { useTeams, type KnownTeam } from "../store/teams";

export default function Teams() {
  const { t } = useTranslation();
  const lang = useLang();
  const teams = useTeams((state) => state.teams);
  const adminTokens = useTeams((state) => state.adminTokens);
  /** the team the dialog asks about */
  const [removing, setRemoving] = useState<KnownTeam | null>(null);

  return (
    <View
      name="teams"
      type={teams.length ? "list" : "state-empty"}
      title={t("teams.title")}
      zone={
        <ActionZone status={teams.length ? t("teams.onDevice", { count: teams.length }) : undefined}>
          <Link className="sb-primary-action" to="/neu">
            <Icon name="plus" />
            <span className="sb-primary-action__label">{t("new.title")}</span>
          </Link>
        </ActionZone>
      }
    >
      {teams.length ? (
        <ul className="sb-list" aria-label={t("teams.title")}>
          {teams.map((team, index) => {
            const date = fmt.date(lang, team.visited);
            return (
              <li className="sb-list-row" key={team.id}>
                <div className="sb-list-row__main">
                  <p className="sb-list-row__title">
                    <Link className="sb-list-row__link" to={`/t/${team.id}`}>
                      {team.name}
                    </Link>
                  </p>
                  <p className="sb-list-row__meta">
                    {t(adminTokens[team.id] === undefined ? "teams.visited" : "teams.visitedAdmin", { date })}
                  </p>
                </div>
                {/* a row with a menu of its own has no chevron (sebaro's list) */}
                <span className="sb-list-row__trail app-row-tool">
                  <MenuButton
                    id={`app-team-${index + 1}`}
                    label={t("teams.more", { name: team.name })}
                    buttonLabel={t("teams.more", { name: team.name })}
                    className="sb-icon-button"
                    entries={[{ label: t("teams.remove"), danger: true, onPress: () => setRemoving(team) }]}
                  >
                    <Icon name="more-vertical" />
                  </MenuButton>
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="sb-empty">
          <p className="sb-empty__title">{t("teams.emptyTitle")}</p>
          <p className="sb-empty__text">{t("teams.emptyText")}</p>
        </div>
      )}
      <Dialog
        id="app-dlg-team"
        open={removing !== null}
        title={t("teams.removeTitle")}
        text={t(
          removing !== null && adminTokens[removing.id] !== undefined ? "teams.removeTextAdmin" : "teams.removeText",
          { name: removing?.name ?? "" },
        )}
        onClose={(value) => {
          const team = removing;
          setRemoving(null);
          if (value === "confirm" && team !== null) useTeams.getState().forget(team.id);
        }}
      >
        <button className="sb-secondary-action" value="cancel" data-sb-dialog-cancel>
          {t("common.cancel")}
        </button>
        <button className="sb-danger-action sb-danger-action--outlined" value="confirm">
          {t("teams.removeConfirm")}
        </button>
      </Dialog>
    </View>
  );
}
