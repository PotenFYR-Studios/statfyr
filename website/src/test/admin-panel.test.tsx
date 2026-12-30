import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Admin } from "../routes/admin";
import { SITE } from "../config";

afterEach(() => vi.unstubAllGlobals());

it("shows the editor after login and saves the selected public fields", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ message: "Please sign in" }, { status: 401 }))
    .mockResolvedValueOnce(Response.json({ revision: "first", message: "Signed in" }))
    .mockResolvedValueOnce(Response.json({ message: "Settings changed" }, { status: 409 }));
  vi.stubGlobal("fetch", fetch);
  render(<Admin />);
  await screen.findByText("Please sign in");
  expect(screen.queryByText("Publish changes")).toBeNull();
  fireEvent.change(screen.getByLabelText("Admin token"), { target: { value: "test-token" } });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
  fireEvent.change(await screen.findByLabelText("Server name"), { target: { value: "Birch" } });
  fireEvent.click(screen.getByRole("button", { name: "Homepage" }));
  fireEvent.click(screen.getByLabelText("Server status"));
  fireEvent.change(screen.getByLabelText("First leaderboard"), { target: { value: "playtime" } });
  fireEvent.click(screen.getByRole("button", { name: "Community" }));
  fireEvent.click(screen.getByText("FAQ (0)"));
  fireEvent.click(screen.getByText("+ Add question"));
  fireEvent.change(screen.getByLabelText("Question"), { target: { value: "Where?" } });
  fireEvent.change(screen.getByLabelText("Answer"), { target: { value: "At spawn." } });
  fireEvent.click(screen.getByRole("button", { name: "Appearance" }));
  fireEvent.change(screen.getByLabelText("Page background"), {
    target: { value: "/branding/map.jpg" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Publish changes" }));
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Settings changed"));
  const body = fetch.mock.calls[2]![1].body;
  expect(body).not.toContain("test-token");
  expect(JSON.parse(body)).toMatchObject({
    action: "save",
    revision: "first",
    settings: {
      ...SITE,
      name: "Birch",
      background: "/branding/map.jpg",
      showStatus: false,
      defaultBoard: "playtime",
      faq: [{ q: "Where?", a: "At spawn." }],
    },
  });
});
