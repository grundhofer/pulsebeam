import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { name } from "../sebaro.product.json";
import { ErrorView } from "./components/ErrorView";
import { Shell } from "./components/Shell";
import { useTeams } from "./store/teams";
import { renderApp } from "./test-app";

/** a page's link in the site's head */
const place = (to: string) => document.querySelector<HTMLElement>(`.sb-site-nav a[href="${to}"]`)!;
/** the view type of the view that stands */
const viewType = () => document.querySelector("[data-sb-view]")?.getAttribute("data-sb-view-type");

test("the start says what the product is and leads to a new team; a page opens with the focus on its heading", async () => {
  renderApp("/");
  expect(viewType()).toBe("overview");
  expect(screen.getByRole("heading", { level: 1, name: "Wie geht es deinem Team wirklich?" })).toBeTruthy();
  // the action stands at both ends of the page: the primary one first, outlined at the end
  const open = screen.getAllByRole("link", { name: "Team anlegen" });
  expect(open.map((link) => link.getAttribute("href"))).toEqual(["/neu", "/neu"]);
  expect(open.map((link) => link.className)).toEqual(["sb-primary-action", "sb-secondary-action"]);
  // nothing leads back into a team in a browser that was in none
  expect(screen.queryByRole("link", { name: /^Weiter zu/ })).toBeNull();
  fireEvent.click(place("/einstellungen"));
  const heading = await screen.findByRole("heading", { level: 1, name: "Einstellungen" });
  expect(document.activeElement).toBe(heading);
  // the title follows in an effect, a moment after the heading stands
  await waitFor(() => expect(document.title).toBe(`Einstellungen · ${name}`));
  expect(place("/einstellungen").getAttribute("aria-current")).toBe("page");
});

test("a browser that was in a team finds it again: on the start, and in „Meine Teams“ with the last one first", async () => {
  const { remember, keepToken } = useTeams.getState();
  remember({ id: "a".repeat(64), name: "Team Nord" });
  remember({ id: "b".repeat(64), name: "Team Süd" });
  keepToken("b".repeat(64), "c".repeat(32));
  renderApp("/");
  expect(screen.getByRole("link", { name: "Weiter zu „Team Süd“" }).getAttribute("href")).toBe(`/t/${"b".repeat(64)}`);

  fireEvent.click(place("/teams"));
  expect(await screen.findByRole("heading", { level: 1, name: "Meine Teams" })).toBeTruthy();
  expect(viewType()).toBe("list");
  const rows = [...document.querySelectorAll(".sb-list-row")];
  expect(rows.map((row) => row.querySelector(".sb-list-row__link")?.textContent)).toEqual(["Team Süd", "Team Nord"]);
  expect(rows[0]?.querySelector(".sb-list-row__meta")?.textContent).toMatch(
    /^Zuletzt am \d\d\.\d\d\.\d{4} · du moderierst$/,
  );
  expect(rows[1]?.querySelector(".sb-list-row__meta")?.textContent).toMatch(/^Zuletzt am \d\d\.\d\d\.\d{4}$/);
  expect(place("/teams").getAttribute("aria-current")).toBe("page");
});

test("„Meine Teams“ without a team says how it fills", async () => {
  renderApp("/teams");
  expect(await screen.findByRole("heading", { level: 1, name: "Meine Teams" })).toBeTruthy();
  expect(viewType()).toBe("state-empty");
  expect(screen.getByText("Noch keine Teams")).toBeTruthy();
});

test("an address that is no team's says so without asking the server", async () => {
  const fetched = vi.spyOn(globalThis, "fetch");
  renderApp("/t/kein-team");
  expect(await screen.findByRole("heading", { level: 1, name: "Unbekanntes Team" })).toBeTruthy();
  expect(viewType()).toBe("state-error");
  expect(fetched).not.toHaveBeenCalled();
  vi.restoreAllMocks();
});

test("the language in the site's head swaps the words without a reload and stores the choice", async () => {
  renderApp("/");
  fireEvent.click(screen.getByRole("radio", { name: "English" }));
  expect(await screen.findByRole("heading", { level: 1, name: "How is your team really doing?" })).toBeTruthy();
  expect(screen.getAllByRole("link", { name: "Create team" })).toHaveLength(2);
  expect(document.documentElement.lang).toBe("en");
  expect(localStorage.getItem("sb-lang")).toBe("en");
});

test("the footer names the two sibling products, each in a tab of its own", async () => {
  renderApp("/");
  const links = () =>
    [...document.querySelectorAll<HTMLAnchorElement>(".sb-site-footer__links a[target='_blank']")]
      .slice(-2)
      .map((link) => [link.textContent, link.getAttribute("href")]);
  const siblings = [
    ["RetroBeam", "https://retrobeam.de/"],
    ["IdeaBeam", "https://ideabeam.de/"],
  ];
  expect(document.querySelector(".sb-site-footer")?.textContent).toContain("Vom selben Entwickler:");
  expect(links()).toEqual(siblings);
  fireEvent.click(screen.getByRole("radio", { name: "English" }));
  await screen.findByText(/From the same developer:/);
  expect(links()).toEqual(siblings);
});

test("an address that leads nowhere shows the not-found view", async () => {
  renderApp("/gibt-es-nicht");
  expect(await screen.findByRole("heading", { level: 1, name: "Unbekannte Adresse" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Zum Start" }).getAttribute("href")).toBe("/");
});

test("a view that fails says so and what to do; the shell stays", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined); // React reports the thrown error there
  const Broken = () => {
    throw new Error("broken on purpose");
  };
  renderApp("/", [
    { element: <Shell />, children: [{ index: true, element: <Broken />, errorElement: <ErrorView /> }] },
  ]);
  expect(await screen.findByRole("heading", { level: 1, name: "Fehler" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Noch mal versuchen" })).toBeTruthy();
  expect(place("/einstellungen")).toBeTruthy();
  vi.restoreAllMocks();
});
