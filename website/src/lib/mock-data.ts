// Sample data used only when the Statfyr API isn't connected/reachable.
// Every response built from here is flagged `mock: true` so the UI can label it.
import type { FullPlayerResponse, Health, Leaderboard, PlayerSessions, PlayersPage, ServerSummary } from "./statfyr.functions";

export const MOCK_NAMES = ["Notch", "Dream", "Technoblade", "jeb_", "Grian", "TommyInnit", "Mumbo", "xisuma", "Ph1LzA", "Skeppy", "BadBoyHalo", "GeorgeNotFound", "Sapnap", "Etho", "iskall85", "Tango", "Scar", "Impulse", "Bdubs", "Keralis", "Stressmonster", "Cubfan135", "Docm77", "Hypno"];

function rng(seed: string) {
  let s = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 233280, 7);
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}
const uuid = (n: string) => `mock-${n.toLowerCase()}`;
const isOnline = (n: string) => rng(n + "on")() > 0.55;

export const mockHealth = (): Health => ({ status: "ok", online_players: MOCK_NAMES.filter(isOnline).length, minecraft_version: "1.21.4", uptime_seconds: 3 * 86400 + 7 * 3600, server_version: "Paper-1.21.4" });

export const mockSummary = (): ServerSummary => ({ online: MOCK_NAMES.filter(isOnline).length, peak_today: 18, peak_all_time: 64, total_players: MOCK_NAMES.length, unique_players_week: 21, total_playtime_seconds: 1_284_000, sessions_total: 3120, blocks_mined: 32451, player_kills: 102, deaths: 316, items_crafted: 2144 });

const fmtValue = (stat: string, v: number) =>
  stat === "playtime" ? `${Math.floor(v / 60)}h ${v % 60}m` : stat === "kdr" ? (v / 100).toFixed(2) : stat === "distance_traveled" ? `${v.toLocaleString()} m` : v.toLocaleString();

export function mockLeaderboard(stat: string, period: string, limit: number, page: number): Leaderboard {
  const r = rng(stat + period);
  const names = [...MOCK_NAMES].sort(() => r() - 0.5);
  let v = 1500 + Math.floor(r() * 4000);
  const all = names.map((name, i) => {
    v = Math.max(1, Math.floor(v * (0.78 + r() * 0.18)));
    return { rank: i + 1, uuid: uuid(name), name, online: isOnline(name), value: v, formatted: fmtValue(stat, v) };
  });
  return { stat, period, total: all.length, entries: all.slice((page - 1) * limit, page * limit) };
}

export function mockPlayers(search: string, onlineOnly: boolean, page: number): PlayersPage {
  const list = MOCK_NAMES.filter((n) => n.toLowerCase().includes(search.toLowerCase()) && (!onlineOnly || isOnline(n)));
  const limit = 24;
  return { total: list.length, limit, page, players: list.slice((page - 1) * limit, page * limit).map((name) => ({ uuid: uuid(name), name, online: isOnline(name) })) };
}

const MOCK_BLOCKS = ["minecraft:stone", "minecraft:coal_ore", "minecraft:iron_ore", "minecraft:dirt", "minecraft:spruce_log", "minecraft:cobblestone", "minecraft:deepslate", "minecraft:wheat", "minecraft:oak_log", "minecraft:gravel"];
const MOCK_ITEMS = ["minecraft:iron_pickaxe", "minecraft:iron_sword", "minecraft:torch", "minecraft:bread", "minecraft:stone_axe", "minecraft:crafting_table", "minecraft:baked_potato", "minecraft:arrow"];
const MOCK_MOBS = ["minecraft:zombie", "minecraft:skeleton", "minecraft:creeper", "minecraft:spider", "minecraft:pig", "minecraft:sheep", "minecraft:cow"];

const MOCK_CRAFTED = ["minecraft:torch", "minecraft:oak_planks", "minecraft:bread", "minecraft:iron_ingot", "minecraft:arrow", "minecraft:chest", "minecraft:furnace", "minecraft:golden_apple"];

export function mockFullPlayer(name: string): FullPlayerResponse {
  const r = rng(name);
  const n = (max: number) => Math.floor(r() * max);
  const kills = n(900) + 20, deaths = n(400) + 10, mins = n(9000) + 120;
  const pick = (pool: string[], count: number, max: number) =>
    Object.fromEntries([...pool].sort(() => r() - 0.5).slice(0, count).map((k) => [k, n(max) + 1]));
  return {
    uuid: uuid(name), name, online: isOnline(name),
    summary: {
      playTimeTicks: mins * 60 * 20, playTimeFormatted: `${Math.floor(mins / 60)}h ${mins % 60}m`,
      deaths, playerKills: kills, mobKills: n(6000), damageDealt: n(90000), damageTaken: n(40000),
      jumps: n(40000), distanceKm: +(r() * 900).toFixed(1), chestsOpened: n(300),
      itemsCrafted: n(12000), itemsUsed: n(20000), itemsDropped: n(3000), itemsPickedUp: n(30000), blocksMined: n(90000),
    },
    mined: { ...pick(MOCK_BLOCKS, 8, 5000), "minecraft:diamond_ore": n(60) },
    used: pick(MOCK_ITEMS, 7, 800),
    killed: pick(MOCK_MOBS, 6, 400),
    crafted: { ...pick(MOCK_CRAFTED, 6, 600), "minecraft:diamond_sword": 2, "minecraft:iron_helmet": 1, "minecraft:diamond_chestplate": 1, "minecraft:iron_leggings": 1, "minecraft:iron_boots": 1, "minecraft:bow": 2 },
    killedBy: pick(MOCK_MOBS, 4, 40),
  };
}

export function mockPlayerSessions(name: string): PlayerSessions {
  const r = rng(name + "sess");
  const n = (max: number) => Math.floor(r() * max);
  return { sessions: n(400) + 5, first_seen: Date.now() - n(90) * 864e5 - 864e5, last_seen: Date.now() - n(48) * 36e5 };
}
