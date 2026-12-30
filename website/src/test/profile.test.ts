import { expect, it } from "vitest";
import { buildProfile } from "../lib/statfyr.functions";

it("uses raw counters for missing summary data and preserves explicit zero values", () => {
  const profile = buildProfile({
    uuid: "test",
    name: "Alex",
    online: false,
    summary: { deaths: 0 },
    stats: {
      "minecraft:custom": {
        "minecraft:play_time": 72000,
        "minecraft:walk_one_cm": 200000,
        "minecraft:deaths": 5,
      },
      "minecraft:mined": { "minecraft:stone": 42 },
      "minecraft:broken": { "minecraft:iron_pickaxe": 3 },
    },
  });
  expect(profile.raw).toMatchObject({ blocksMined: 42, itemsBroken: 3, distanceKm: 2, deaths: 0 });
  expect(profile.playtime).toBe("1h 0m");
  expect(profile.groups[0]!.tiles).toContainEqual({
    label: "Damage dealt",
    value: "Not available",
  });
  expect(profile.breakdowns.some((group) => group.title === "Most broken")).toBe(true);
});
