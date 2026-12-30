import type { ProfileRaw } from "@/lib/statfyr.functions";
import type { McIconName } from "@/components/mc-icons";

/**
 * Player Archetype Radar — five pentagram axes (mining, crafting, combat,
 * distance, playtime) scored 0..1 against season reference maxima.
 */
export type ArchetypeAxis = { key: string; label: string; icon: McIconName; value: number; score: number };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** A direct percentage of the configured limit. */
const score = (v: number, ref: number) => (v <= 0 ? 0 : clamp01(v / ref));

const AXES: { key: string; label: string; icon: McIconName; value: (r: ProfileRaw) => number; archetype?: ArchetypeId; ref?: number }[] = [
  { key: "mined", label: "Blocks mined", icon: "diamond_pickaxe", value: (r) => r.blocksMined, archetype: "miner" },
  { key: "crafted", label: "Crafted", icon: "crafting_table", value: (r) => r.itemsCrafted, archetype: "architect" },
  { key: "mobs", label: "Mobs killed", icon: "diamond_sword", value: (r) => r.mobKills, archetype: "warrior" },
  { key: "distance", label: "Distance", icon: "iron_boots", value: (r) => r.distanceKm, archetype: "nomad" },
  { key: "playtime", label: "Playtime", icon: "clock", value: (r) => r.playtimeSeconds / 3600, ref: 500 },
];

export function archetypeAxes(raw: ProfileRaw): ArchetypeAxis[] {
  const { intensity } = classifyArchetype(raw);
  return AXES.map((a) => {
    const value = a.value(raw);
    return { key: a.key, label: a.label, icon: a.icon, value, score: a.archetype ? intensity[a.archetype] : score(value, a.ref!) };
  });
}

export type ArchetypeId = "warrior" | "architect" | "miner" | "nomad";

export const ARCHETYPES: Record<ArchetypeId, { label: string; icon: McIconName; blurb: string }> = {
  warrior: { label: "Warrior", icon: "diamond_sword", blurb: "Sword first, questions later. The grind pit fears them." },
  architect: { label: "Architect", icon: "crafting_table", blurb: "Crafting benches smoke at the seams around this builder." },
  miner: { label: "Miner", icon: "diamond_pickaxe", blurb: "Lives below y=0. Bring a shovel and a friend — they dig." },
  nomad: { label: "Nomad", icon: "iron_boots", blurb: "Boots worn to the soles; the border is just a suggestion." },
};

/** Per-hour intensity for each classifiable axis, normalized against ref rates. */
const RATES: { id: ArchetypeId; perHour: (r: ProfileRaw) => number; ref: number }[] = [
  { id: "warrior", perHour: (r) => r.mobKills, ref: 6_000 },
  { id: "architect", perHour: (r) => r.itemsCrafted, ref: 5_000 },
  { id: "miner", perHour: (r) => r.blocksMined, ref: 40_000 },
  { id: "nomad", perHour: (r) => r.distanceKm, ref: 90 },
];

export type ArchetypeVerdict = { id: ArchetypeId; intensity: Record<ArchetypeId, number> };

/** Classify by playtime-normalized intensity so marathon players don't win by hours alone. */
export function classifyArchetype(raw: ProfileRaw): ArchetypeVerdict {
  const hours = raw.playtimeSeconds / 3600;
  const intensity = Object.fromEntries(
    RATES.map((r) => {
      const perHour = hours >= 0.25 ? r.perHour(raw) / hours : r.perHour(raw);
      return [r.id, score(perHour, r.ref)];
    }),
  ) as ArchetypeVerdict["intensity"];
  const id = RATES.reduce((best, r) => (intensity[r.id] > intensity[best] ? r.id : best), RATES[0]!.id);
  return { id, intensity };
}

/** Top entry of the minecraft:killed_by map — the player's arch-nemesis. */
export function nemesis(raw: ProfileRaw): { id: string; name: string; count: number } | null {
  const [top] = Object.entries(raw.killedBy ?? {})
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1]);
  if (!top) return null;
  const [key, count] = top;
  return { id: key.toLowerCase(), name: key.replace(/^minecraft:/, "").replace(/_/g, " "), count };
}
