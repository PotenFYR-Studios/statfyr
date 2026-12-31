import { LEADERBOARDS, type BoardStat } from "./site";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { orMock, SAMPLE_DATA_WHEN_OFFLINE, statfyrGet } from "./statfyr.server";
import {
  mockFullPlayer,
  mockHealth,
  mockLeaderboard,
  mockPlayers,
  mockPlayerSessions,
  mockSummary,
} from "./mock-data";
import { normalizeHealth } from "./health";
export type { Health } from "./health";

export type ServerSummary = {
  kills?: number;
  jumps?: number;
  peak_week?: number;
  peak_month?: number;
  average_concurrent?: number;
  unique_players_today?: number;
  unique_players_month?: number;
  new_players_today?: number;
  returning_players_today?: number;
  sessions_per_day?: number;
  average_session_seconds?: number;
  player_kills?: number;
  mob_kills?: number;
  deaths?: number;
  blocks_mined?: number;
  diamonds_mined?: number;
  distance_traveled?: number;
  items_crafted?: number;
  chests_opened?: number;
  online?: number;
  peak_today?: number;
  peak_all_time?: number;
  total_players?: number;
  unique_players_week?: number;
  total_playtime_seconds?: number;
  sessions_total?: number;
};
export type PlayerRow = { uuid: string; name: string; online: boolean };
export type PlayersPage = { total: number; limit: number; page: number; players: PlayerRow[] };
export type LeaderEntry = {
  rank: number;
  uuid: string;
  name: string;
  online: boolean;
  value: number;
  formatted?: string;
};
export type Leaderboard = { stat: string; period: string; total: number; entries: LeaderEntry[] };
export type PlayerSessions = {
  total_playtime?: number;
  average_session?: number;
  longest_session?: number;
  current_session?: number;
  active_time?: number;
  afk_time?: number;
  sessions?: number;
  first_seen?: number;
  last_seen?: number;
};

/** Shape of Statfyr's full /player/:name response (the parts we use). */
export type FullPlayerResponse = {
  uuid: string;
  name: string;
  online: boolean;
  summary?: {
    playTimeTicks?: number | undefined;
    playTimeFormatted?: string;
    deaths?: number | undefined;
    playerKills?: number | undefined;
    mobKills?: number | undefined;
    damageDealt?: number | undefined;
    damageTaken?: number | undefined;
    jumps?: number | undefined;
    distanceCm?: number | undefined;
    distanceKm?: number | undefined;
    chestsOpened?: number | undefined;
    itemsCrafted?: number | undefined;
    itemsBroken?: number | undefined;
    itemsUsed?: number | undefined;
    itemsDropped?: number | undefined;
    itemsPickedUp?: number | undefined;
    blocksMined?: number | undefined;
  };
  mined?: Record<string, number> | undefined;
  used?: Record<string, number> | undefined;
  crafted?: Record<string, number> | undefined;
  killed?: Record<string, number> | undefined;
  killedBy?: Record<string, number> | undefined;
  broken?: Rec;
  pickedUp?: Rec;
  dropped?: Rec;
  stats?: Record<string, Record<string, number>>;
};

export type ProfileTile = { label: string; value: string };
export type ProfileGroup = { title: string; tiles: ProfileTile[] };
export type ProfileBreakdown = {
  title: string;
  kind: "item" | "mob";
  unit: string;
  items: { id: string; name: string; count: number }[];
};
export type ProfileRaw = {
  kills: number;
  deaths: number;
  kdr: number;
  mobKills: number;
  playtimeSeconds: number;
  blocksMined: number;
  damageDealt: number;
  damageTaken: number;
  chests: number;
  distanceKm: number;
  itemsCrafted: number;
  jumps: number;
  itemsUsed?: number | undefined;
  itemsBroken?: number | undefined;
  itemsDropped?: number | undefined;
  itemsPickedUp?: number | undefined;
  mined?: Rec;
  used?: Rec;
  crafted?: Rec;
  killed?: Rec;
  killedBy?: Rec;
  custom?: Rec;
};
type Rec = Record<string, number> | undefined;
export type PlayerProfile = {
  uuid: string;
  name: string;
  online: boolean;
  playtime: string;
  groups: ProfileGroup[];
  breakdowns: ProfileBreakdown[];
  raw: ProfileRaw;
};

const fmtNum = (v: number) => v.toLocaleString();
const itemName = (k: string) => k.replace(/^minecraft:/, "").replace(/_/g, " ");
const FOOD_ITEM_IDS = new Set([
  "apple",
  "baked_potato",
  "beef",
  "beetroot",
  "beetroot_soup",
  "bread",
  "cake",
  "carrot",
  "chicken",
  "chorus_fruit",
  "cod",
  "cookie",
  "cooked_beef",
  "cooked_chicken",
  "cooked_cod",
  "cooked_mutton",
  "cooked_porkchop",
  "cooked_rabbit",
  "cooked_salmon",
  "dried_kelp",
  "enchanted_golden_apple",
  "glow_berries",
  "golden_apple",
  "golden_carrot",
  "honey_bottle",
  "melon_slice",
  "mushroom_stew",
  "mutton",
  "poisonous_potato",
  "porkchop",
  "potato",
  "pufferfish",
  "pumpkin_pie",
  "rabbit",
  "rabbit_stew",
  "salmon",
  "rotten_flesh",
  "spider_eye",
  "suspicious_stew",
  "sweet_berries",
  "tropical_fish",
]);
const isFood = (id: string) => FOOD_ITEM_IDS.has(id.replace(/^minecraft:/, "").toLowerCase());
const topItems = (
  rec: Record<string, number> | undefined,
  n = 6,
  include: (id: string) => boolean = () => true,
) =>
  Object.entries(rec ?? {})
    .filter(([id, v]) => v > 0 && include(id))
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k, count]) => ({
      id: `${k.startsWith("minecraft:") ? "" : "minecraft:"}${k.replace(/^minecraft:/, "")}`.toLowerCase(),
      name: itemName(k),
      count,
    }));

/** Turn the full player response into curated, duplicate-free profile data. */
export function buildProfile(full: FullPlayerResponse): PlayerProfile {
  const raw = full.stats ?? {};
  const custom = raw["minecraft:custom"] ?? {};
  full = {
    ...full,
    mined: full.mined ?? raw["minecraft:mined"],
    used: full.used ?? raw["minecraft:used"],
    crafted: full.crafted ?? raw["minecraft:crafted"],
    killed: full.killed ?? raw["minecraft:killed"],
    killedBy: full.killedBy ?? raw["minecraft:killed_by"],
    dropped: full.dropped ?? raw["minecraft:dropped"],
    broken: full.broken ?? raw["minecraft:broken"],
    pickedUp: full.pickedUp ?? raw["minecraft:picked_up"],
  };
  const sum = (record: Rec) => record && Object.values(record).reduce((a, n) => a + n, 0);
  const s = { ...full.summary };
  s.playTimeTicks ??= custom["minecraft:play_time"] ?? custom["minecraft:play_one_minute"];
  s.playerKills ??= custom["minecraft:player_kills"] ?? full.killed?.["minecraft:player"];
  s.mobKills ??= custom["minecraft:mob_kills"];
  s.deaths ??= custom["minecraft:deaths"];
  s.jumps ??= custom["minecraft:jump"];
  s.damageDealt ??= custom["minecraft:damage_dealt"];
  s.damageTaken ??= custom["minecraft:damage_taken"];
  s.blocksMined ??= sum(full.mined);
  s.itemsCrafted ??= sum(full.crafted);
  s.itemsUsed ??= sum(full.used);
  s.itemsBroken ??= sum(full.broken);
  s.itemsPickedUp ??= sum(full.pickedUp);
  s.itemsDropped ??= sum(full.dropped);
  s.chestsOpened ??= custom["minecraft:open_chest"];
  const show = (n?: number) => (n == null ? "Not available" : fmtNum(n));
  // Statfyr's summary chestsOpened can lag the raw custom stat; show whichever is greater.
  const chests = Math.max(
    full.stats?.["minecraft:custom"]?.["minecraft:chest_opened"] ?? 0,
    s.chestsOpened ?? 0,
  );
  const kills = s.playerKills ?? 0;
  const deaths = s.deaths ?? 0;
  const kdr = deaths > 0 ? (kills / deaths).toFixed(2) : kills.toFixed(2);
  const distances = Object.entries(custom)
    .filter(([key]) => key.endsWith("_one_cm"))
    .map(([, n]) => n);
  if (s.distanceCm == null && distances.length) s.distanceCm = distances.reduce((a, n) => a + n, 0);
  const km = s.distanceKm ?? (s.distanceCm != null ? s.distanceCm / 100000 : null);
  const groups: ProfileGroup[] = [
    {
      title: "Combat",
      tiles: [
        { label: "Player kills", value: show(s.playerKills) },
        { label: "Mob kills", value: show(s.mobKills) },
        { label: "Deaths", value: show(s.deaths) },
        {
          label: "K / D ratio",
          value: s.playerKills == null || s.deaths == null ? "Not available" : kdr,
        },
        { label: "Damage dealt", value: show(s.damageDealt) },
        { label: "Damage taken", value: show(s.damageTaken) },
      ],
    },
    {
      title: "Activity",
      tiles: [
        { label: "Blocks mined", value: show(s.blocksMined) },
        { label: "Items crafted", value: show(s.itemsCrafted) },
        { label: "Items broken", value: show(s.itemsBroken) },
        { label: "Items used", value: show(s.itemsUsed) },
        { label: "Items picked up", value: show(s.itemsPickedUp) },
        { label: "Items dropped", value: show(s.itemsDropped) },
        {
          label: "Chests opened",
          value:
            s.chestsOpened == null && custom["minecraft:chest_opened"] == null
              ? "Not available"
              : fmtNum(chests),
        },
        { label: "Jumps", value: show(s.jumps) },
        {
          label: "Distance traveled",
          value:
            km != null
              ? `${km >= 100 ? Math.round(km).toLocaleString() : km.toFixed(1)} km`
              : "Not available",
        },
      ],
    },
  ];
  const breakdowns: ProfileBreakdown[] = [
    {
      title: "Most mined",
      kind: "item" as const,
      unit: "Blocks Mined",
      items: topItems(full.mined),
    },
    { title: "Most used", kind: "item" as const, unit: "Times Used", items: topItems(full.used) },
    {
      title: "Eaten food",
      kind: "item" as const,
      unit: "Times Eaten",
      items: topItems(full.used, 6, isFood),
    },
    {
      title: "Most crafted",
      kind: "item" as const,
      unit: "Items Crafted",
      items: topItems(full.crafted),
    },
    {
      title: "Most picked up",
      kind: "item" as const,
      unit: "Items",
      items: topItems(full.pickedUp),
    },
    { title: "Most dropped", kind: "item" as const, unit: "Items", items: topItems(full.dropped) },
    { title: "Most broken", kind: "item" as const, unit: "Items", items: topItems(full.broken) },
    {
      title: "Most defeated",
      kind: "mob" as const,
      unit: "Times Defeated",
      items: topItems(full.killed),
    },
    {
      title: "Killed by",
      kind: "mob" as const,
      unit: "Times Killed By",
      items: topItems(full.killedBy),
    },
  ].filter((b) => b.items.length > 0);
  return {
    uuid: full.uuid,
    name: full.name,
    online: full.online,
    playtime:
      s.playTimeFormatted ??
      (s.playTimeTicks == null
        ? "Not available"
        : Math.floor(s.playTimeTicks / 72000) +
          "h " +
          Math.floor((s.playTimeTicks / 1200) % 60) +
          "m"),
    groups,
    breakdowns,
    raw: {
      kills,
      deaths,
      kdr: Number(kdr),
      mobKills: s.mobKills ?? 0,
      playtimeSeconds: Math.round((s.playTimeTicks ?? 0) / 20),
      blocksMined: s.blocksMined ?? 0,
      damageDealt: s.damageDealt ?? 0,
      damageTaken: s.damageTaken ?? 0,
      chests,
      distanceKm: km ?? 0,
      itemsCrafted: s.itemsCrafted ?? 0,
      jumps: s.jumps ?? 0,
      itemsUsed: s.itemsUsed ?? 0,
      itemsBroken: s.itemsBroken ?? 0,
      itemsDropped: s.itemsDropped ?? 0,
      itemsPickedUp: s.itemsPickedUp ?? 0,
      mined: full.mined,
      used: full.used,
      crafted: full.crafted,
      killed: full.killed,
      killedBy: full.killedBy,
      custom: (full.stats?.["minecraft:custom"] ?? {}) as Record<string, number>,
    },
  };
}

const name = z
  .string()
  .trim()
  .min(1)
  .max(36)
  .regex(/^[A-Za-z0-9_-]+$/);
const STATS = ["player_kills", ...LEADERBOARDS.map((board) => board.id)] as [
  BoardStat,
  ...BoardStat[],
];

export const getHealth = createServerFn({ method: "GET" }).handler(async () => {
  const result = await statfyrGet<unknown>("/health");
  if (!result.ok) return orMock(result, mockHealth);
  const data = normalizeHealth(result.data);
  return data ? { ok: true as const, data } : { ok: false as const, error: "unavailable" };
});
export const getServerSummary = createServerFn({ method: "GET" }).handler(async () =>
  orMock(await statfyrGet<ServerSummary>("/server/summary"), mockSummary),
);

export const getWorldCounters = createServerFn({ method: "GET" })
  .validator(z.object({
    category: z.enum(["mined", "picked_up", "dropped"]),
    q: z.string().regex(/^[a-z0-9_]{0,64}$/),
    page: z.number().int().min(1).max(10000),
  }))
  .handler(async ({ data }) => {
    const result = await statfyrGet<unknown>(
      "/server/counters?category=" + data.category + "&q=" + data.q + "&page=" + data.page + "&limit=12",
    );
    if (!result.ok) return null;
    const response = z.union([
      z.object({ pending: z.literal(true) }),
      z.object({
        total: z.number().int().nonnegative(),
        limit: z.number().int().positive(),
        updated_at: z.number(),
        skipped: z.number().int().nonnegative(),
        values: z.record(z.string().regex(/^[a-z0-9_]+$/), z.number().nonnegative()),
      }),
    ]).safeParse(result.data);
    return response.success ? response.data : null;
  });

export type ServerTotals = {
  players: number;
  playerKills: number;
  mobKills: number;
  deaths: number;
  blocksMined: number;
  diamondsMined: number;
  distanceKm: number;
  itemsCrafted: number;
  chests: number;
  mock?: boolean;
};
let legacyTotals: { expires: number; result: Promise<ServerTotals | null> } | undefined;

// Earlier API builds have no aggregate counters. Avoid a burst of simultaneous player requests.
async function sumProfiles(): Promise<ServerTotals | null> {
  const total = {
    players: 0,
    playerKills: 0,
    mobKills: 0,
    deaths: 0,
    blocksMined: 0,
    diamondsMined: 0,
    distanceKm: 0,
    itemsCrafted: 0,
    chests: 0,
  };
  const seen = new Set<string>();
  for (let page = 1; ; page++) {
    const list = await statfyrGet<PlayersPage>(`/players?limit=100&page=${page}`);
    if (!list.ok || (!list.data.players.length && total.players < list.data.total)) return null;
    for (const row of list.data.players) {
      if (seen.has(row.uuid)) return null;
      seen.add(row.uuid);
      const response = await statfyrGet<FullPlayerResponse>(
        `/player/${encodeURIComponent(row.uuid)}`,
      );
      if (!response.ok) return null;
      const p = buildProfile(response.data).raw;
      total.players++;
      total.playerKills += p.kills;
      total.mobKills += p.mobKills;
      total.deaths += p.deaths;
      total.blocksMined += p.blocksMined;
      total.distanceKm += p.distanceKm;
      total.itemsCrafted += p.itemsCrafted;
      total.chests += p.chests;
      total.diamondsMined +=
        (p.mined?.["minecraft:diamond_ore"] ?? 0) +
        (p.mined?.["minecraft:deepslate_diamond_ore"] ?? 0);
    }
    if (total.players >= list.data.total) return total;
  }
}

export const getServerTotals = createServerFn({ method: "GET" }).handler(
  async (): Promise<ServerTotals | null> => {
    const summary = await statfyrGet<ServerSummary>("/server/summary");
    if (!summary.ok) return null;
    const s = summary.data;
    if (s.player_kills != null && s.diamonds_mined != null) {
      return {
        players: s.total_players ?? 0,
        playerKills: s.player_kills,
        mobKills: s.mob_kills ?? 0,
        deaths: s.deaths ?? 0,
        blocksMined: s.blocks_mined ?? 0,
        diamondsMined: s.diamonds_mined,
        distanceKm: (s.distance_traveled ?? 0) / 100000,
        itemsCrafted: s.items_crafted ?? 0,
        chests: s.chests_opened ?? 0,
      };
    }
    if (!legacyTotals || legacyTotals.expires <= Date.now()) {
      legacyTotals = { expires: Date.now() + 300_000, result: sumProfiles() };
    }
    return legacyTotals.result;
  },
);

export const getLeaderboard = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z
      .object({
        stat: z.enum(STATS),
        period: z.enum(["daily", "weekly", "monthly", "all_time"]).default("all_time"),
        limit: z.number().int().min(1).max(100).default(10),
        page: z.number().int().min(1).max(500).default(1),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    if (data.stat === "kdr") {
      // Older builds only have separate boards for player kills and deaths.
      const direct = await statfyrGet<Leaderboard>(
        `/leaderboard/player_kdr?period=${data.period}&limit=${data.limit}&page=${data.page}`,
      );
      if (direct.ok && (direct.data.total || data.page > 1))
        return { ...direct, data: { ...direct.data, stat: "kdr" } };
      const q = `?period=${data.period}&limit=100&page=1`;
      const [k, d] = await Promise.all([
        statfyrGet<Leaderboard>(`/leaderboard/playerkills${q}`),
        statfyrGet<Leaderboard>(`/leaderboard/deaths${q}`),
      ]);
      if (!k.ok) return orMock(k, () => mockLeaderboard("kdr", data.period, data.limit, data.page));
      if (!d.ok) return orMock(d, () => mockLeaderboard("kdr", data.period, data.limit, data.page));
      const deaths = new Map(d.data.entries.map((e) => [e.uuid, e.value]));
      const all = k.data.entries
        .map((e) => {
          const de = deaths.get(e.uuid) ?? 0;
          const v = de > 0 ? e.value / de : e.value;
          return { ...e, value: v, formatted: v.toFixed(2) };
        })
        .sort((a, b) => b.value - a.value)
        .map((e, i) => ({ ...e, rank: i + 1 }));
      const s = (data.page - 1) * data.limit;
      return {
        ok: true as const,
        data: {
          stat: "kdr",
          period: data.period,
          total: all.length,
          entries: all.slice(s, s + data.limit),
        },
      };
    }
    return orMock(
      await statfyrGet<Leaderboard>(
        `/leaderboard/${data.stat}?period=${data.period}&limit=${data.limit}&page=${data.page}`,
      ),
      () => mockLeaderboard(data.stat, data.period, data.limit, data.page),
    );
  });

export const getPlayers = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z
      .object({
        search: z
          .string()
          .trim()
          .max(32)
          .regex(/^[A-Za-z0-9_]*$/)
          .default(""),
        page: z.number().int().min(1).max(1000).default(1),
        onlineOnly: z.boolean().default(false),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const q = new URLSearchParams({ limit: "24", page: String(data.page), order: "asc" });
    if (data.search) q.set("search", data.search);
    if (data.onlineOnly) q.set("online_only", "true");
    return orMock(await statfyrGet<PlayersPage>(`/players?${q}`), () =>
      mockPlayers(data.search, data.onlineOnly, data.page),
    );
  });

/** Every player name (all pages), for the player wheel. */
export const getAllPlayerNames = createServerFn({ method: "GET" }).handler(
  async (): Promise<string[]> => {
    const names: string[] = [];
    for (let page = 1; page <= 20; page++) {
      const r = await statfyrGet<PlayersPage>(`/players?limit=100&page=${page}&order=asc`);
      if (!r.ok)
        return page === 1 && SAMPLE_DATA_WHEN_OFFLINE
          ? mockPlayers("", false, 1).players.map((p) => p.name)
          : names;
      names.push(...r.data.players.map((p) => p.name));
      if (r.data.players.length < r.data.limit || names.length >= r.data.total) break;
    }
    return names;
  },
);

export const getPlayer = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ name }).parse(d))
  .handler(async ({ data }) => {
    const n = encodeURIComponent(data.name);
    const [full, sessions] = await Promise.all([
      statfyrGet<FullPlayerResponse>(`/player/${n}`),
      statfyrGet<PlayerSessions>(`/player/${n}/sessions`),
    ]);
    if (!full.ok) {
      if (full.error !== "not_found" && SAMPLE_DATA_WHEN_OFFLINE) {
        return {
          profile: { ok: true as const, data: buildProfile(mockFullPlayer(data.name)), mock: true },
          sessions: mockPlayerSessions(data.name),
        };
      }
      return { profile: { ok: false as const, error: full.error }, sessions: null };
    }
    return {
      profile: { ok: true as const, data: buildProfile(full.data) },
      sessions: sessions.ok ? sessions.data : null,
    };
  });

/** Where a player sits on the main boards (searches the top 100 of each). */
const RANK_STATS = [
  { stat: "playerkills", label: "Kills" },
  { stat: "playtime", label: "Playtime" },
  { stat: "blocks_mined", label: "Mined" },
  { stat: "mob_kills", label: "Mob kills" },
] as const;
export type PlayerRank = { stat: string; label: string; rank: number; total: number };
export const getPlayerRanks = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ name }).parse(d))
  .handler(async ({ data }) => {
    const lower = data.name.toLowerCase();
    const boards = await Promise.all(
      RANK_STATS.map(async (r): Promise<PlayerRank | null> => {
        const res = orMock(
          await statfyrGet<Leaderboard>(`/leaderboard/${r.stat}?period=all_time&limit=100&page=1`),
          () => mockLeaderboard(r.stat, "all_time", 100, 1),
        );
        if (!res.ok) return null;
        const e = res.data.entries.find((x) => x.name.toLowerCase() === lower);
        return e ? { stat: r.stat, label: r.label, rank: e.rank, total: res.data.total } : null;
      }),
    );
    return boards.filter((b): b is PlayerRank => b !== null);
  });
