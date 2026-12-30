import { z } from "zod";

const player = z.object({ uuid: z.string(), name: z.string(), online: z.boolean() });
const count = z.number().nonnegative();
const players = z.object({
  players: player.array(),
  page: count.optional(),
  limit: count.optional(),
  total: count,
});
const board = z.object({
  stat: z.string(),
  period: z.string(),
  total: count,
  entries: player
    .extend({ rank: count.optional(), value: z.number(), formatted: z.string().optional() })
    .array(),
});
const summary = z
  .object({
    peak_week: count,
    peak_month: count,
    unique_players_today: count,
    unique_players_month: count,
    average_concurrent: count,
    average_session_seconds: count,
    sessions_per_day: count,
    new_players_today: count,
    returning_players_today: count,
    kills: count,
    jumps: count,
    total_players: count,
    online: count,
    total_playtime_seconds: count,
    sessions_total: count,
    peak_today: count,
    peak_all_time: count,
    unique_players_week: count,
    player_kills: count,
    mob_kills: count,
    deaths: count,
    blocks_mined: count,
    diamonds_mined: count,
    distance_traveled: count,
    items_crafted: count,
    chests_opened: count,
  })
  .partial();
const sessions = z
  .object({
    sessions: count,
    first_seen: count,
    last_seen: count,
    total_playtime: count,
    average_session: count,
    longest_session: count,
    current_session: count,
    active_time: count,
    afk_time: count,
    uuid: z.string(),
    player: z.string(),
    online: z.boolean(),
  })
  .partial();

export type StatfyrResult<T> =
  { ok: true; data: T; mock?: boolean } | { ok: false; error: string; status?: number };

/** When false, the site shows the offline/not-connected state instead of sample data. */
export const SAMPLE_DATA_WHEN_OFFLINE =
  (process.env["STATFYR_SAMPLE_DATA"] ?? import.meta.env["VITE_SAMPLE_DATA_WHEN_OFFLINE"]) ===
  "true";

export async function statfyrGet<T>(path: string): Promise<StatfyrResult<T>> {
  const base = process.env["STATFYR_API_URL"] || "http://127.0.0.1:8080";
  const key = process.env["STATFYR_API_KEY"];
  if (!URL.canParse(base)) return { ok: false, error: "not_configured" };
  const api = new URL(base);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(api.hostname);
  if (
    api.username ||
    api.password ||
    api.search ||
    api.hash ||
    (api.protocol !== "https:" && !(local && api.protocol === "http:"))
  ) {
    return { ok: false, error: "not_configured" };
  }
  const url = base.replace(/\/+$/, "").replace(/\/api$/, "") + "/api" + path;
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json", ...(key ? { Authorization: `Bearer ${key}` } : {}) },
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.error(`Statfyr ${path} failed [${res.status}]`);
      return {
        ok: false,
        error: res.status === 404 ? "not_found" : "unavailable",
        status: res.status,
      };
    }
    const data = await res.json();
    // Only pass the website's fields through to the public server functions.
    if (path.startsWith("/players?") || path.startsWith("/leaderboard/")) {
      const params = new URL(url).searchParams;
      const page = Number(params.get("page")) || 1;
      const limit = Number(params.get("limit")) || 10;
      if (path.startsWith("/players?")) {
        const list = players.parse(data);
        return {
          ok: true,
          data: { ...list, page: list.page ?? page, limit: list.limit || limit } as T,
        };
      }
      const list = board.parse(data);
      return {
        ok: true,
        data: {
          ...list,
          entries: list.entries.map((row, i) => ({
            ...row,
            rank: row.rank ?? (page - 1) * limit + i + 1,
          })),
        } as T,
      };
    }
    const schema =
      path === "/server/summary" ? summary : path.endsWith("/sessions") ? sessions : null;
    return { ok: true, data: (schema ? schema.parse(data) : data) as T };
  } catch (e) {
    console.error("Statfyr unreachable", path, (e as Error).message);
    return { ok: false, error: "unavailable" };
  }
}

/** Fall back to sample data when the API is not connected or unreachable (never for real 404s). */
export function orMock<T>(r: StatfyrResult<T>, mock: () => T): StatfyrResult<T> {
  if (r.ok || r.error === "not_found" || !SAMPLE_DATA_WHEN_OFFLINE) return r;
  return { ok: true, data: mock(), mock: true };
}
