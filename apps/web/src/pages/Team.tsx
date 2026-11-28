// Team.tsx: a team at `/t/<id>`. Its address is the capability: the page asks whether the team exists, then comes in
// over the socket without asking anything (PulseBeam needs no name), and stays in while any of the team's views is
// open: the room itself (pages/Room.tsx), answering a pulse, starting one, a round's result. Built after IdeaBeam's
// pages/Wall.tsx (docs/HERKUNFT.md): the stages of the address (asking, unknown, failed, deleted, full, in the room)
// and the focus moving with them.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Outlet, useParams } from "react-router";
import { MAX_ONLINE, TEAM_ID_PATTERN, type TeamInfo } from "@pulsebeam/shared";
import { View } from "../components/View";
import { findTeam } from "../lib/api";
import { ActionZone } from "../sebaro/react/ActionZone";
import { useTeam } from "../store/team";
import { useTeams } from "../store/teams";

const START = "/";

type Found = { is: "asking" } | { is: "unknown" } | { is: "failed" } | { is: "found"; team: TeamInfo };

export default function Team() {
  const { id = "" } = useParams();
  // A team's address is its capability: no search index may list one that was posted in public. The host says so in
  // a header (static/_headers); this tag is the half for a crawler that runs the script.
  useEffect(() => {
    const tag = document.createElement("meta");
    tag.name = "robots";
    tag.content = "noindex";
    document.head.append(tag);
    return () => tag.remove();
  }, []);
  // another address is another team: nothing of the last one stays
  return <TeamAt key={id} teamId={id} />;
}

function TeamAt({ teamId }: { teamId: string }) {
  const { t } = useTranslation();
  const wellFormed = TEAM_ID_PATTERN.test(teamId);
  const [found, setFound] = useState<Found>(wellFormed ? { is: "asking" } : { is: "unknown" });
  const [attempt, setAttempt] = useState(0);
  const live = useTeam();
  const mine = live.teamId === teamId;

  // does the team exist?
  useEffect(() => {
    if (!wellFormed) return;
    let current = true;
    void findTeam(teamId).then((result) => {
      if (!current) return;
      if (result.ok) setFound({ is: "found", team: result.team });
      else {
        setFound({ is: result.why });
        if (result.why === "unknown") useTeams.getState().forget(teamId);
      }
    });
    return () => {
      current = false;
    };
  }, [teamId, wellFormed, attempt]);

  // it exists: come in. Leaving the view leaves the room
  const exists = found.is === "found";
  useEffect(() => {
    if (!exists) return;
    useTeam.getState().enter(teamId);
    return () => useTeam.getState().leave();
  }, [exists, teamId]);

  // What stands at this address now. Each time it is another view, its heading takes the focus, as after a
  // navigation; the first one took it from Shell, or, on the page's first load, leaves it to the browser.
  const stage =
    found.is !== "found"
      ? found.is
      : mine && live.state.deleted
        ? "deleted"
        : mine && live.full
          ? "full"
          : mine && live.state.team
            ? "in"
            : "asking";
  const shown = useRef(stage);
  useLayoutEffect(() => {
    if (shown.current === stage) return;
    shown.current = stage;
    document.querySelector<HTMLElement>("[data-sb-view] h1")?.focus();
  }, [stage]);

  if (stage === "asking") return <Opening />;
  if (stage === "unknown") return <Ended title={t("team.unknownTitle")} text={t("team.unknownText")} />;
  if (stage === "deleted") return <Ended title={t("team.deletedTitle")} text={t("team.deletedText")} />;
  if (stage === "full") return <Ended title={t("team.fullTitle")} text={t("team.fullText", { count: MAX_ONLINE })} />;
  if (stage === "failed") {
    const again = () => {
      setFound({ is: "asking" });
      setAttempt(attempt + 1);
    };
    return (
      <View
        name="team"
        type="state-error"
        title={t("team.title")}
        back={START}
        zone={
          <ActionZone>
            <button className="sb-primary-action" type="button" onClick={again}>
              <span className="sb-primary-action__label">{t("common.retry")}</span>
            </button>
          </ActionZone>
        }
      >
        <div className="sb-container">
          <p>{t("team.failedText")}</p>
        </div>
      </View>
    );
  }
  // in the room: its own view, the pulse's answer, its start or a round's result (main.tsx names them)
  return <Outlet />;
}

/** Remote work that may take more than a moment says so where its result will stand. */
function Opening() {
  const { t } = useTranslation();
  return (
    <View name="team" type="state-loading" title={t("team.title")} back={START} noPrimary>
      <div className="sb-container">
        <p role="status">{t("team.opening")}</p>
      </div>
    </View>
  );
}

/** An address with no team behind it, now or any more. */
function Ended({ title, text }: { title: string; text: string }) {
  return (
    <View name="team" type="state-error" title={title} back={START} noPrimary>
      <div className="sb-container">
        <p>{text}</p>
      </div>
    </View>
  );
}
