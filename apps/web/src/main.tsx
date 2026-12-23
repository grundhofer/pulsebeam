// main.tsx: the entry. The routes with their error boundary; once the app has painted, the start ends.
import { lazy, StrictMode, useEffect, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, type RouteObject } from "react-router";
import { RouterProvider } from "react-router/dom";
import "./i18n";
import { ErrorView } from "./components/ErrorView";
import { Shell } from "./components/Shell";
import { adoptAdminLink } from "./lib/links";
import { PUBLIC_PAGES, PUBLIC_PATHS, SITE_LANGS } from "./lib/site";
import { endStart, holdStart } from "./lib/start";
import StartPage from "./pages/Start";
import { useTeams } from "./store/teams";

// what the start does not need is loaded when its route opens
const Teams = lazy(() => import("./pages/Teams"));
const NewTeam = lazy(() => import("./pages/NewTeam"));
const Team = lazy(() => import("./pages/Team"));
const Room = lazy(() => import("./pages/Room"));
const PulseAnswer = lazy(() => import("./pages/PulseAnswer"));
const PulseStart = lazy(() => import("./pages/PulseStart"));
const Check = lazy(() => import("./pages/Check"));
const RoundResult = lazy(() => import("./pages/RoundResult"));
const History = lazy(() => import("./pages/History"));
const Cadence = lazy(() => import("./pages/Cadence"));
const Settings = lazy(() => import("./pages/Settings"));
const Licences = lazy(() => import("./pages/Licences"));
const Legal = lazy(() => import("./pages/Legal"));
const Public = lazy(() => import("./pages/Public"));
const NotFound = lazy(() => import("./pages/NotFound"));

// The key of a setting that is gone (the tone). A browser that still holds it has it removed once, so the privacy
// notice, which no longer lists it, stays true.
try {
  localStorage.removeItem("sb-tone");
} catch {
  // storage unavailable: nothing was stored either
}

// A new view is one line here and a <View> in src/pages/.
const views: RouteObject[] = [
  { index: true, element: <StartPage /> },
  { path: "teams", element: <Teams /> },
  { path: "neu", element: <NewTeam /> },
  // a team: its address is the capability, /t/ and the id its namespace minted. Team comes in once and stays in
  // while any of the team's views is open: the room, answering the pulse, starting one, the live check, a round's result
  {
    path: "t/:id",
    element: <Team />,
    children: [
      { index: true, element: <Room /> },
      { path: "puls", element: <PulseAnswer /> },
      { path: "puls/neu", element: <PulseStart /> },
      { path: "check", element: <Check /> },
      { path: "runde/:round", element: <RoundResult /> },
      { path: "verlauf", element: <History /> },
      { path: "takt", element: <Cadence /> },
    ],
  },
  { path: "einstellungen", element: <Settings /> },
  { path: "lizenzen", element: <Licences /> },
  { path: "impressum", element: <Legal page="imprint" /> },
  { path: "datenschutz", element: <Legal page="privacy" /> },
  // the pages meant to be found: one address per language, which decides it (lib/site.ts)
  ...PUBLIC_PAGES.flatMap((page) =>
    SITE_LANGS.map((lang) => ({
      path: PUBLIC_PATHS[page][lang].slice(1),
      element: <Public key={`${page}-${lang}`} page={page} lang={lang} />,
    })),
  ),
  { path: "barrierefreiheit", element: <Legal page="accessibility" /> },
  { path: "*", element: <NotFound /> },
];

// every route has an error boundary: a view that fails leaves the shell standing
export const routes: RouteObject[] = [
  {
    element: <Shell />,
    errorElement: <ErrorView />,
    children: views.map((view) => ({ ...view, errorElement: <ErrorView /> })),
  },
];

/** Ends the start once the app, or the error view that stands for a failed one, has painted. */
function Start({ children }: { children: ReactNode }) {
  useEffect(endStart, []);
  return children;
}

const root = document.getElementById("app");
if (root) {
  // A moderation link carries the admin token behind `#`. It is stored and taken out of the address here, before
  // the router reads the address and before anything is drawn; and again when only the fragment changes, which
  // loads nothing (the link pasted over the address of the team it belongs to).
  const adopt = () => adoptAdminLink(useTeams.getState().keepToken);
  adopt();
  window.addEventListener("hashchange", adopt);
  holdStart();
  createRoot(root).render(
    <StrictMode>
      <Start>
        <RouterProvider router={createBrowserRouter(routes)} />
      </Start>
    </StrictMode>,
  );
}
