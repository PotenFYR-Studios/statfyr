import { afterEach, expect, it, vi } from "vitest";
import { admin } from "../lib/admin.server";
import { parseSite } from "../config";
import { statfyrGet } from "../lib/statfyr.server";

const origin = "http://127.0.0.1:3000";
const token = "a".repeat(48);
function post(action: string, data = {}, cookie = "", from = origin) {
  const body = JSON.stringify({ action, ...data });
  return admin(
    new Request(origin + "/api/admin", {
      method: "POST",
      body,
      headers: {
        origin: from,
        cookie,
        "content-type": "application/json",
        "content-length": String(Buffer.byteLength(body)),
      },
    }),
  );
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("keeps the API key on trusted transports and filters private server fields", async () => {
  const api = vi.fn(async () =>
    Response.json({
      online: 0,
      total_players: 2,
      sessions_total: 4,
      total_playtime_seconds: 73,
      server_id: "private",
    }),
  );
  vi.stubGlobal("fetch", api);
  vi.stubEnv("STATFYR_API_KEY", token);
  vi.stubEnv("STATFYR_API_URL", "http://example.org");
  expect((await statfyrGet("/server/summary")).ok).toBe(false);
  expect(api).not.toHaveBeenCalled();
  vi.stubEnv("STATFYR_API_URL", "https://example.org/api/");
  const result = await statfyrGet("/server/summary");
  expect(api).toHaveBeenCalledWith(
    "https://example.org/api/server/summary",
    expect.objectContaining({
      headers: expect.objectContaining({ Authorization: "Bearer " + token }),
      redirect: "error",
    }),
  );
  expect(result).toEqual({
    ok: true,
    data: { online: 0, total_players: 2, sessions_total: 4, total_playtime_seconds: 73 },
  });
});

it("requires a separate server credential, a trusted origin and a live session", async () => {
  vi.stubEnv("STATFYR_ADMIN_ORIGIN", origin);
  vi.stubEnv("STATFYR_ADMIN_TOKEN", "");
  expect((await post("login", { token })).status).toBe(503);
  vi.stubEnv("STATFYR_ADMIN_TOKEN", token);
  expect((await post("save")).status).toBe(401);
  expect((await post("login", { token: "incorrect" })).status).toBe(401);
  expect((await post("login", { token }, "", "https://example.org")).status).toBe(403);
  const response = await post("login", { token });
  const header = response.headers.get("set-cookie")!;
  expect(header).toContain("HttpOnly; SameSite=Strict");
  const cookie = header.split(";")[0]!;
  expect((await post("check", {}, cookie)).status).toBe(200);
  expect((await post("save", { revision: "stale" }, cookie)).status).toBe(409);
  expect((await post("logout", {}, cookie)).status).toBe(200);
  expect((await post("check", {}, cookie)).status).toBe(401);
});

it("keeps credentials and unsafe links out of public settings", () => {
  expect(parseSite({ name: "Oak", background: "/branding/oak.webp" }).name).toBe("Oak");
  expect(() => parseSite({ STATFYR_API_KEY: "secret" })).toThrow();
  expect(() => parseSite({ discordUrl: "javascript:alert(1)" })).toThrow();
  expect(() => parseSite({ logo: "/branding/../.env" })).toThrow();
  expect(() => parseSite({ backgroundOpacity: 101 })).toThrow();
  expect(() => parseSite({ boardRows: 0 })).toThrow();
  expect(() => parseSite({ defaultBoard: "invalid" })).toThrow();
});

it("recovers rank and pagination from older mod responses", async () => {
  const player = { uuid: "id", name: "Alex", online: false };
  vi.stubEnv("STATFYR_API_URL", "http://127.0.0.1:8080");
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ players: [player], total: 1 }))
      .mockResolvedValueOnce(
        Response.json({
          stat: "jumps",
          period: "all_time",
          total: 2,
          entries: [{ ...player, value: 0 }],
        }),
      ),
  );
  expect(await statfyrGet("/players?limit=24&page=1")).toMatchObject({
    data: { limit: 24, page: 1 },
  });
  expect(await statfyrGet("/leaderboard/jumps?limit=1&page=2")).toMatchObject({
    data: { entries: [{ rank: 2, value: 0 }] },
  });
});
