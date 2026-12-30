/** Vanilla rarity tiers, as shown on item lore labels. */
export type Rarity = "common" | "uncommon" | "rare" | "epic";

export const RARITY_LABEL: Record<Rarity, string> = {
  common: "Common",
  uncommon: "Uncommon",
  rare: "Rare",
  epic: "Epic",
};

/** Items vanilla Java Edition rates above common (everything else is Common). */
const ITEM_RARITY: Record<string, Rarity> = {
  // Epic
  enchanted_golden_apple: "epic",
  beacon: "epic",
  trident: "epic",
  mace: "epic",
  command_block: "epic",
  chain_command_block: "epic",
  repeating_command_block: "epic",
  command_block_minecart: "epic",
  structure_block: "epic",
  jigsaw: "epic",
  debug_stick: "epic",
  // Rare
  golden_apple: "rare",
  conduit: "rare",
  music_disc_5: "rare",
  music_disc_11: "rare",
  music_disc_13: "rare",
  music_disc_blocks: "rare",
  music_disc_cat: "rare",
  music_disc_chirp: "rare",
  music_disc_far: "rare",
  music_disc_mall: "rare",
  music_disc_mellohi: "rare",
  music_disc_otherside: "rare",
  music_disc_pigstep: "rare",
  music_disc_relic: "rare",
  music_disc_stal: "rare",
  music_disc_strad: "rare",
  music_disc_wait: "rare",
  // Uncommon
  nether_star: "uncommon",
  dragon_egg: "uncommon",
  dragon_head: "uncommon",
  elytra: "uncommon",
  totem_of_undying: "uncommon",
  heart_of_the_sea: "uncommon",
  enchanted_book: "uncommon",
};

/** Vanilla doesn't rate mobs, so tiers follow how hard each one is to find. */
const MOB_RARITY: Record<string, Rarity> = {
  // Bosses
  ender_dragon: "epic",
  wither: "epic",
  warden: "epic",
  // Rare spawns
  elder_guardian: "rare",
  evoker: "rare",
  shulker: "rare",
  piglin_brute: "rare",
  ravager: "rare",
  breeze: "rare",
  bogged: "rare",
  sniffer: "rare",
  allay: "rare",
  mooshroom: "rare",
  skeleton_horse: "rare",
  zombie_horse: "rare",
  illusioner: "rare",
  giant: "rare",
  endermite: "rare",
  vex: "rare",
  // Structure-bound or unusual hostiles
  wither_skeleton: "uncommon",
  guardian: "uncommon",
  blaze: "uncommon",
  hoglin: "uncommon",
  piglin: "uncommon",
  zombified_piglin: "uncommon",
  phantom: "uncommon",
  drowned: "uncommon",
  husk: "uncommon",
  stray: "uncommon",
  witch: "uncommon",
  vindicator: "uncommon",
  pillager: "uncommon",
  silverfish: "uncommon",
};

export function rarityOf(id: string, kind: "item" | "mob"): Rarity {
  const key = id.replace(/^minecraft:/, "").toLowerCase();
  return (kind === "mob" ? MOB_RARITY[key] : ITEM_RARITY[key]) ?? "common";
}
