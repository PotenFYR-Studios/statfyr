import { describe, expect, it } from "vitest";
import { archetypeAxes, classifyArchetype, nemesis } from "@/lib/archetype";
import type { ProfileRaw } from "@/lib/statfyr.functions";

const raw = (over: Partial<ProfileRaw> = {}): ProfileRaw => ({
  kills: 0, deaths: 0, kdr: 0, mobKills: 0, playtimeSeconds: 0, blocksMined: 0,
  damageDealt: 0, damageTaken: 0, chests: 0, distanceKm: 0, itemsCrafted: 0, jumps: 0,
  ...over,
});

describe("archetype", () => {
  it("scores all five pentagram axes between 0 and 1", () => {
    const axes = archetypeAxes(raw({ blocksMined: 150_000, itemsCrafted: 20_000, mobKills: 7_500, distanceKm: 1_200, playtimeSeconds: 450_000 }));
    expect(axes.map((a) => a.key)).toEqual(["mined", "crafted", "mobs", "distance", "playtime"]);
    for (const a of axes) expect(a.score).toBeGreaterThanOrEqual(0);
    for (const a of axes) expect(a.score).toBeLessThanOrEqual(1);
  });

  it("classifies a grinder by per-hour intensity, not raw totals", () => {
    // Both mined 100k blocks, but the first did it in 5 hours while the second played 500.
    const fast = classifyArchetype(raw({ blocksMined: 100_000, playtimeSeconds: 5 * 3600 }));
    const slow = classifyArchetype(raw({ blocksMined: 100_000, playtimeSeconds: 500 * 3600, mobKills: 60_000 }));
    expect(fast.id).toBe("miner");
    expect(slow.id).toBe("warrior");
  });

  it("classifies nomads and architects from their dominant rates", () => {
    expect(classifyArchetype(raw({ distanceKm: 300, playtimeSeconds: 20 * 3600 })).id).toBe("nomad");
    expect(classifyArchetype(raw({ itemsCrafted: 40_000, playtimeSeconds: 20 * 3600 })).id).toBe("architect");
  });

  it("handles empty profiles without dividing by zero", () => {
    expect(classifyArchetype(raw()).id).toBe("warrior");
    expect(archetypeAxes(raw()).every((a) => a.score === 0)).toBe(true);
  });
});

describe("nemesis", () => {
  it("returns the top minecraft:killed_by entry", () => {
    const foe = nemesis(raw({ killedBy: { "minecraft:zombie": 3, "minecraft:creeper": 14 } }));
    expect(foe).toEqual({ id: "minecraft:creeper", name: "creeper", count: 14 });
  });

  it("is null when the player was never slain by a mob", () => {
    expect(nemesis(raw())).toBeNull();
    expect(nemesis(raw({ killedBy: { "minecraft:creeper": 0 } }))).toBeNull();
  });
});
