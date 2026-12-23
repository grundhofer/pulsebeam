import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { useTeams } from "../store/teams";
import { renderApp } from "../test-app";
import { fakeSockets } from "../test-socket";

const TEAM = "ab".repeat(32);
const TOKEN = "cd".repeat(16);

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const submit = () =>
  fireEvent.click(screen.getByRole("button", { name: /Erst Namen eingeben|Team anlegen|Noch mal versuchen/ }));
const typeName = (value: string) => fireEvent.change(screen.getByLabelText("Name des Teams"), { target: { value } });
const typeSize = (value: string) => fireEvent.change(screen.getByLabelText("Teamgröße"), { target: { value } });

test("the primary action stays enabled: a press says at the field what is wrong and focuses it", async () => {
  const fetched = vi.spyOn(globalThis, "fetch");
  renderApp("/neu");
  await screen.findByRole("heading", { level: 1, name: "Team anlegen" });
  submit();
  expect(screen.getByText("Name des Teams fehlt.")).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByLabelText("Name des Teams"));

  typeName("Team Nord");
  typeSize("1");
  submit();
  expect(screen.getByText("Die Teamgröße muss zwischen 2 und 50 liegen.")).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByLabelText("Teamgröße"));
  expect(fetched).not.toHaveBeenCalled();
});

test("a small team hears what three answers can give away, under the size", async () => {
  renderApp("/neu");
  await screen.findByRole("heading", { level: 1, name: "Team anlegen" });
  expect(screen.queryByText(/können Kolleginnen und Kollegen/)).toBeNull();
  typeSize("4");
  expect(screen.getByText(/Bei weniger als 5 Personen können Kolleginnen und Kollegen/)).toBeTruthy();
});

test("the two catalogues are offered, the Team-Check first and chosen", async () => {
  renderApp("/neu");
  await screen.findByRole("heading", { level: 1, name: "Team anlegen" });
  const team = screen.getByRole<HTMLInputElement>("radio", { name: "Team-Check" });
  const devex = screen.getByRole<HTMLInputElement>("radio", { name: "DevEx-Check" });
  expect(team.checked).toBe(true);
  expect(devex.checked).toBe(false);
});

test("a team that could not be made says why and keeps what was typed", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 429 }));
  renderApp("/neu");
  await screen.findByRole("heading", { level: 1, name: "Team anlegen" });
  typeName("Team Nord");
  submit();
  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    "Von hier wurden gerade zu viele Teams angelegt. Deine Angaben sind noch da; versuch es in einer Minute noch mal.",
  );
  expect(screen.getByLabelText<HTMLInputElement>("Name des Teams").value).toBe("Team Nord");
  expect(useTeams.getState().teams).toEqual([]);
});

test("a team that was made is known with its admin token, and the app goes to its room", async () => {
  fakeSockets();
  const team = { id: TEAM, name: "Team Nord", catalogue: "devex", size: 8, createdAt: 1, deleteAt: 2 };
  const fetched = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation((input) =>
      Promise.resolve(
        String(input) === "/api/teams"
          ? new Response(JSON.stringify({ teamId: TEAM, adminToken: TOKEN }), { status: 200 })
          : new Response(JSON.stringify({ team }), { status: 200 }),
      ),
    );
  renderApp("/neu");
  await screen.findByRole("heading", { level: 1, name: "Team anlegen" });
  typeName("  Team Nord ");
  fireEvent.click(screen.getByRole("radio", { name: "DevEx-Check" }));
  typeSize("8");
  submit();
  await waitFor(() => expect(useTeams.getState().teams).toHaveLength(1));
  expect(JSON.parse(String(fetched.mock.calls[0]?.[1]?.body))).toEqual({
    name: "Team Nord",
    catalogue: "devex",
    size: 8,
  });
  expect(useTeams.getState().adminTokens).toEqual({ [TEAM]: TOKEN });
  // the token went nowhere: the request for the team names its address alone
  await waitFor(() =>
    expect(fetched.mock.calls.map(([url]) => String(url))).toEqual(["/api/teams", `/api/teams/${TEAM}`]),
  );
});

test("a catalogue's page leads here with its catalogue chosen", async () => {
  renderApp("/neu?katalog=devex");
  await screen.findByRole("heading", { level: 1, name: "Team anlegen" });
  expect((screen.getByRole("radio", { name: /DevEx-Check/ }) as HTMLInputElement).checked).toBe(true);
});

test("an unknown catalogue in the address leaves the Team-Check chosen", async () => {
  renderApp("/neu?katalog=nichts");
  await screen.findByRole("heading", { level: 1, name: "Team anlegen" });
  expect((screen.getByRole("radio", { name: /Team-Check/ }) as HTMLInputElement).checked).toBe(true);
});
