import type { ProfileRaw } from "@/lib/statfyr.functions";
import type { McIconName } from "@/components/mc-icons";

export type Category = "Combat" | "Mobs" | "Mining" | "Crafting" | "Exploration" | "Mastery";
export type Tier = 0 | 1 | 2 | 3; // none, bronze, silver, gold
export const TIER_NAMES = ["Locked", "Bronze", "Silver", "Gold"] as const;
export const TIER_COLORS = ["#555555", "#cd7f32", "#c0c0c0", "#ffcc33"] as const;

/**
 * DIFFICULTY STANDARD (applies to every track so tiers are comparable):
 *   Bronze - easy:     reached within the first few sessions of doing the activity.
 *   Silver - moderate: needs regular, deliberate play over a couple of weeks.
 *   Gold   - hard:     a long-term grind / mastery; only dedicated players get it.
 * Rule of thumb used for the numbers: Silver ~ 8-10x Bronze, Gold ~ 4-5x Silver.
 * Rare/bounded stats (bosses, species, K/D, ancient debris) use the same feel
 * but with smaller, hand-tuned steps.
 */

type Track = { id: string; title: string; cat: Category; unit: string; goals: [number, number, number]; get: (r: ProfileRaw) => number };

const rec = (m: Record<string, number> | undefined, ids: string[]) =>
  ids.reduce((n, id) => n + (m?.[id] ?? m?.[`minecraft:${id}`] ?? 0), 0);
const match = (m: Record<string, number> | undefined, test: (id: string) => boolean) =>
  Object.entries(m ?? {}).reduce((n, [k, v]) => n + (test(k.replace("minecraft:", "")) ? v : 0), 0);
const hours = (r: ProfileRaw) => Math.floor(r.playtimeSeconds / 3600);
const cmKm = (r: ProfileRaw, ids: string[]) => Math.floor(rec(r.custom, ids) / 100000);

const t = (id: string, title: string, cat: Category, unit: string, goals: [number, number, number], get: Track["get"]): Track => ({ id, title, cat, unit, goals, get });

export const TRACKS: Track[] = [
  // ───────────── Combat ─────────────
  t("pk", "Player Slayer", "Combat", "player kills", [5, 30, 125], (r) => r.kills),
  // K/D now needs 10+ kills to count, so a lucky 3-0 start can't unlock it.
  t("kd", "K/D Dominator", "Combat", "K/D (x10)", [12, 25, 50], (r) => (r.kills >= 10 ? Math.floor(r.kdr * 10) : 0)),
  t("dd", "Heavy Hitter", "Combat", "damage dealt", [8000, 80000, 400000], (r) => Math.floor(r.damageDealt)),
  t("dt", "Iron Body", "Combat", "damage taken", [5000, 40000, 200000], (r) => Math.floor(r.damageTaken)),
  t("df", "Death Defier", "Combat", "hours with 5 or fewer deaths", [5, 30, 100], (r) => (r.deaths <= 5 ? hours(r) : 0)),
  t("hs", "Hardened Survivor", "Combat", "deaths", [10, 50, 200], (r) => r.deaths),
  t("bs", "Bladesmith", "Combat", "sword swings", [150, 1500, 8000], (r) => match(r.used, (k) => k.endsWith("_sword"))),
  t("ss", "Sharpshooter", "Combat", "shots", [50, 400, 2500], (r) => rec(r.used, ["bow", "crossbow"])),

  // ───────────── Mobs ─────────────
  t("mh", "Monster Hunter", "Mobs", "mobs", [100, 1000, 6000], (r) => r.mobKills),
  t("zc", "Zombie Cleaver", "Mobs", "zombies", [50, 400, 2500], (r) => rec(r.killed, ["zombie", "husk", "drowned", "zombie_villager"])),
  t("sk", "Skeleton Shatterer", "Mobs", "skeletons", [40, 300, 1800], (r) => rec(r.killed, ["skeleton", "stray", "bogged"])),
  t("cd", "Creeper Defuser", "Mobs", "creepers", [20, 150, 800], (r) => rec(r.killed, ["creeper"])),
  t("ex", "Exterminator", "Mobs", "spiders", [30, 200, 1200], (r) => rec(r.killed, ["spider", "cave_spider"])),
  t("vh", "Void Hunter", "Mobs", "endermen", [10, 60, 300], (r) => rec(r.killed, ["enderman"])),
  t("be", "Blaze Extinguisher", "Mobs", "blazes", [10, 75, 400], (r) => rec(r.killed, ["blaze"])),
  t("nh", "Nether Hunter", "Mobs", "nether mobs", [30, 250, 1500], (r) => rec(r.killed, ["piglin", "zombified_piglin", "hoglin", "wither_skeleton", "ghast", "magma_cube"])),
  t("as", "Apex Slayer", "Mobs", "bosses", [1, 4, 12], (r) => rec(r.killed, ["wither", "ender_dragon", "elder_guardian", "warden"])),
  t("fm", "Fauna Master", "Mobs", "species", [8, 18, 30], (r) => Object.values(r.killed ?? {}).filter((v) => v > 0).length),

  // ───────────── Mining ─────────────
  t("bb", "Block Buster", "Mining", "blocks", [2500, 30000, 200000], (r) => r.blocksMined),
  t("sm", "Stone Mason", "Mining", "stone", [1000, 12000, 80000], (r) => rec(r.mined, ["stone", "cobblestone"])),
  t("de", "Deep Excavator", "Mining", "deepslate", [500, 6000, 40000], (r) => rec(r.mined, ["deepslate", "cobbled_deepslate"])),
  t("db", "Diamond Baron", "Mining", "diamond ores", [8, 50, 250], (r) => rec(r.mined, ["diamond_ore", "deepslate_diamond_ore"])),
  t("nk", "Netherite King", "Mining", "ancient debris", [3, 16, 64], (r) => rec(r.mined, ["ancient_debris"])),
  t("ip", "Iron Prospector", "Mining", "iron ores", [50, 400, 2500], (r) => rec(r.mined, ["iron_ore", "deepslate_iron_ore"])),
  t("gf", "Gold Fever", "Mining", "gold ores", [30, 200, 1200], (r) => rec(r.mined, ["gold_ore", "deepslate_gold_ore", "nether_gold_ore"])),
  t("cm", "Coal Miner", "Mining", "coal ores", [100, 700, 4000], (r) => rec(r.mined, ["coal_ore", "deepslate_coal_ore"])),
  t("nm", "Nether Miner", "Mining", "netherrack", [1000, 10000, 60000], (r) => rec(r.mined, ["netherrack"])),
  t("oc", "Obsidian Cleaver", "Mining", "obsidian", [15, 80, 400], (r) => rec(r.mined, ["obsidian", "crying_obsidian"])),

  // ───────────── Crafting ─────────────
  t("ma", "Master Artisan", "Crafting", "items crafted", [500, 5000, 40000], (r) => r.itemsCrafted),
  t("lj", "Lumberjack", "Crafting", "logs", [100, 800, 5000], (r) => match(r.mined, (k) => k.endsWith("_log") || k.endsWith("_stem"))),
  t("ch", "Master Chef", "Crafting", "meals", [40, 250, 1500], (r) => rec(r.crafted, ["bread", "cake", "pumpkin_pie"]) + match(r.used, (k) => k.startsWith("cooked_") || k === "bread")),
  t("tb", "Torch Bearer", "Crafting", "lights", [100, 600, 4000], (r) => rec(r.crafted, ["torch", "lantern", "soul_torch"])),
  t("bk", "Blacksmith", "Crafting", "ingots and armor", [50, 300, 1500], (r) => match(r.crafted, (k) => k.endsWith("_ingot") || /(iron|gold|diamond|netherite)_(helmet|chestplate|leggings|boots)/.test(k))),
  t("dm", "Demolitionist", "Crafting", "explosives", [16, 80, 400], (r) => rec(r.crafted, ["tnt", "firework_rocket"])),
  t("rt", "Redstone Tinkerer", "Crafting", "redstone parts", [30, 200, 1200], (r) => rec(r.crafted, ["repeater", "comparator", "piston", "sticky_piston", "observer", "redstone_torch", "hopper"])),
  t("mb", "Masonry Builder", "Crafting", "bricks", [100, 800, 8000], (r) => match(r.crafted, (k) => k.includes("brick") || k.endsWith("_wall"))),

  // ───────────── Exploration ─────────────
  t("wt", "World Trekker", "Exploration", "km", [15, 120, 800], (r) => Math.floor(r.distanceKm)),
  t("sp", "Sprinter", "Exploration", "km sprinted", [8, 50, 300], (r) => cmKm(r, ["sprint_one_cm"])),
  t("dv", "Deep Diver", "Exploration", "km swum", [2, 8, 40], (r) => cmKm(r, ["swim_one_cm", "walk_under_water_one_cm"])),
  t("av", "Aviator", "Exploration", "km flown", [4, 30, 150], (r) => cmKm(r, ["fly_one_cm", "aviate_one_cm"])),
  t("bh", "Bunny Hopper", "Exploration", "jumps", [2000, 20000, 100000], (r) => r.jumps),
  t("tr", "Treasure Raider", "Exploration", "chests", [25, 150, 800], (r) => r.chests),
  t("ho", "Hoarder", "Exploration", "items picked up", [2000, 25000, 120000], (r) => r.itemsPickedUp ?? 0),
  t("gs", "Generous Soul", "Exploration", "items dropped", [200, 2000, 12000], (r) => r.itemsDropped ?? 0),

  // ───────────── Mastery ─────────────
  t("rg", "Server Regular", "Mastery", "hours", [5, 25, 100], hours),
  t("vt", "Server Veteran", "Mastery", "hours", [40, 150, 400], hours),
  t("wh", "Workhorse", "Mastery", "items used", [1000, 10000, 50000], (r) => r.itemsUsed ?? 0),
  t("gb", "Gear Breaker", "Mastery", "tools broken", [2, 10, 50], (r) => r.itemsBroken ?? 0),
  t("gg", "Golden Gourmet", "Mastery", "golden apples", [5, 25, 100], (r) => rec(r.used, ["golden_apple", "enchanted_golden_apple"])),
  t("ew", "Ender Warper", "Mastery", "ender pearls", [10, 60, 250], (r) => rec(r.used, ["ender_pearl"])),
];

export const CAT_ICON: Record<Category, McIconName> = {
  Combat: "diamond_sword", Mobs: "skeleton_skull", Mining: "diamond_pickaxe",
  Crafting: "crafting_table", Exploration: "compass", Mastery: "clock",
};

export type TrackResult = Track & { value: number; tier: Tier; next: number | null; progress: number };

export function evaluate(r: ProfileRaw): TrackResult[] {
  return TRACKS.map((tr) => {
    const value = Math.max(0, tr.get(r) || 0);
    const tier = tr.goals.filter((g) => value >= g).length as Tier;
    const g: number[] = tr.goals;
    const next = tier < 3 ? (g[tier] ?? null) : null;
    const prev = tier > 0 ? (g[tier - 1] ?? 0) : 0;
    const progress = next ? Math.min(1, (value - prev) / (next - prev)) : 1;
    return { ...tr, value, tier, next, progress };
  });
}

/** Most prestigious first, then closest to the next tier. */
export const ranked = (list: TrackResult[]) => [...list].sort((a, b) => b.tier - a.tier || b.progress - a.progress);

export function tally(list: TrackResult[]) {
  const n = (k: number) => list.filter((x) => x.tier >= k).length;
  const [bronze, silver, gold] = [n(1), n(2), n(3)];
  return { bronze, silver, gold, total: bronze + silver + gold, max: list.length * 3 };
}