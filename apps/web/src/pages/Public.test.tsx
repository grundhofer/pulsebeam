import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { CATALOGUES, pulseCards } from "@pulsebeam/catalogs";
import i18n from "../i18n";
import { renderApp } from "../test-app";

const hreflang = () =>
  [...document.head.querySelectorAll<HTMLLinkElement>('link[rel="alternate"][hreflang]')].map(
    (link) => `${link.hreflang} ${link.getAttribute("href")}`,
  );

test("a catalogue's page: every card with its poles, the five of the pulse marked, making a team as the action", async () => {
  renderApp("/team-check");
  expect(await screen.findByRole("heading", { level: 1, name: "Team-Check" })).toBeTruthy();
  const view = document.querySelector('[data-sb-view="katalog-team"]')!;
  expect(view.getAttribute("data-sb-view-type")).toBe("overview");
  const rows = view.querySelectorAll(".app-cards .sb-list-row");
  expect(rows).toHaveLength(CATALOGUES.team.cards.length);
  expect(view.querySelectorAll(".app-cards .sb-tag")).toHaveLength(pulseCards(CATALOGUES.team).length);
  expect(screen.getByText("Gut: Wir wissen, wofür wir arbeiten, und finden es sinnvoll.")).toBeTruthy();
  expect(
    screen.getByText(/Im Puls fragt PulseBeam fünf Karten: Ziel, Tempo, Offen reden, Unterstützung und Belastung/),
  ).toBeTruthy();
  const action = document.querySelector<HTMLAnchorElement>(".sb-bottom-block .sb-primary-action")!;
  expect(action.textContent).toBe("Team mit dem Team-Check anlegen");
  expect(action.getAttribute("href")).toBe("/neu?katalog=team");
  expect(screen.getByRole("link", { name: "Zum DevEx-Check" }).getAttribute("href")).toBe("/devex-check");
  expect(document.title).toBe("Team-Check: alle Karten und ihre Pole · PulseBeam");
  expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
    "https://pulsebeam.de/team-check",
  );
  expect(hreflang()).toEqual([
    "de https://pulsebeam.de/team-check",
    "en https://pulsebeam.de/en/team-check",
    "x-default https://pulsebeam.de/team-check",
  ]);
});

test("the address decides the language: the English page in a German app, without changing the stored choice", async () => {
  localStorage.setItem("sb-lang", "de");
  renderApp("/en/devex-check");
  expect(await screen.findByRole("heading", { level: 1, name: "DevEx check" })).toBeTruthy();
  expect(document.documentElement.lang).toBe("en");
  // the site's head and the footer follow the page
  expect(screen.getByRole("link", { name: "My teams" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Imprint" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Anonymity" }).getAttribute("href")).toBe("/en/anonymity");
  // the switch leads to the other address and changes nothing stored
  const switcher = screen.getByRole("group", { name: "Language" });
  const [german, english] = [...switcher.querySelectorAll("a")];
  expect(german!.getAttribute("href")).toBe("/devex-check");
  expect(english!.getAttribute("aria-current")).toBe("true");
  expect(i18n.language).toBe("de");
  fireEvent.click(german!);
  expect(await screen.findByRole("heading", { level: 1, name: "DevEx-Check" })).toBeTruthy();
  await waitFor(() => expect(document.documentElement.lang).toBe("de"));
  expect(localStorage.getItem("sb-lang")).toBe("de");
});

test("leaving such a page hands <html lang> back to the app's language and takes its links along", async () => {
  await act(() => i18n.changeLanguage("de"));
  renderApp("/en/anonymity");
  expect(await screen.findByRole("heading", { level: 1, name: "How PulseBeam stays anonymous" })).toBeTruthy();
  fireEvent.click(screen.getByRole("link", { name: "My teams" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Meine Teams" })).toBeTruthy();
  // <html lang> and the links follow in an effect after the page is drawn: wait for them, do not race them
  await waitFor(() => expect(document.documentElement.lang).toBe("de"));
  expect(hreflang()).toEqual([]);
  expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
});

test("how the product stays anonymous: the guarantees, the limits, no legal advice, and no primary action", async () => {
  renderApp("/anonym");
  expect(await screen.findByRole("heading", { level: 1, name: "Wie PulseBeam anonym bleibt" })).toBeTruthy();
  const view = document.querySelector('[data-sb-view="anonym"]')!;
  expect(view.getAttribute("data-sb-view-type")).toBe("read");
  expect(view.getAttribute("data-sb-primary-expected")).toBe("0");
  expect(view.querySelector(".sb-primary-action")).toBeNull();
  expect([...view.querySelectorAll("h2")].map((h) => h.textContent)).toEqual([
    "Was der Server garantiert",
    "Was er nicht garantieren kann",
    "Keine Rechtsberatung",
  ]);
  expect(view.querySelectorAll("h3")).toHaveLength(12);
  expect(screen.getByText(/Sie ist keine Rechtsberatung\./)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Zur Datenschutzerklärung" }).getAttribute("href")).toBe("/datenschutz");
});

test("the start names both catalogues with a link to each page, and its answer on anonymity leads to the page", async () => {
  renderApp("/");
  await screen.findByRole("heading", { level: 2, name: "Zwei Kataloge" });
  expect(screen.getByRole("link", { name: "Alle Karten des Team-Checks" }).getAttribute("href")).toBe("/team-check");
  expect(screen.getByRole("link", { name: "Alle Karten des DevEx-Checks" }).getAttribute("href")).toBe("/devex-check");
  expect(screen.getByRole("link", { name: "Alle Garantien und Grenzen" }).getAttribute("href")).toBe("/anonym");
});
