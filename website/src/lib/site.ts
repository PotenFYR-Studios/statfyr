export { SITE } from "../config";

export const LEADERBOARDS = [
  { id: "playerkills", label: "Kills" },
  { id: "playtime", label: "Playtime" },
  { id: "blocks_mined", label: "Mined" },
  { id: "deaths", label: "Deaths" },
  { id: "kdr", label: "K/D" },
  { id: "mob_kills", label: "Mob kills" },
  { id: "distance_traveled", label: "Distance" },
  { id: "items_crafted", label: "Crafted" },
  { id: "kills", label: "All kills" },
  { id: "sessions", label: "Sessions" },
  { id: "jumps", label: "Jumps" },
  { id: "diamonds_mined", label: "Diamond ore" },
  { id: "items_used", label: "Items used" },
  { id: "items_picked_up", label: "Picked up" },
  { id: "items_dropped", label: "Dropped" },
  { id: "blocks_broken", label: "Items broken" },
  { id: "chests_opened", label: "Chests" },
  { id: "damage_dealt", label: "Damage dealt" },
  { id: "damage_taken", label: "Damage taken" },
  { id: "distance_walked", label: "Walking" },
  { id: "distance_sprinted", label: "Sprinting" },
  { id: "distance_swum", label: "Swimming" },
  { id: "distance_flown", label: "Flying" },
  { id: "active_time", label: "Active time" },
  { id: "afk_time", label: "AFK time" },
  { id: "balance", label: "Balance" },
] as const;
export type BoardStat = typeof LEADERBOARDS[number]["id"] | "player_kills";

/** Unregistered (offline-mode) names get Steve or Alex deterministically, like vanilla. */
export function defaultSkin(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return h & 1 ? "MHF_Alex" : "MHF_Steve";
}

// Skin chain: Minotar (freshest from Mojang) → mc-heads → Steve/Alex.
export const avatarUrls = (name: string, size = 64) => {
  const n = encodeURIComponent(name), d = defaultSkin(name);
  return [`https://minotar.net/helm/${n}/${size}.png`, `https://mc-heads.net/avatar/${n}/${size}`, `https://minotar.net/helm/${d}/${size}.png`, `https://mc-heads.net/avatar/${d}/${size}`];
};
export const skinUrls = (name: string) => {
  const n = encodeURIComponent(name), d = defaultSkin(name);
  return [`https://minotar.net/skin/${n}`, `https://mc-heads.net/skin/${n}`, `https://minotar.net/skin/${d}`, `https://mc-heads.net/skin/${d}`];
};
export const bodyUrls = (name: string) => {
  const n = encodeURIComponent(name), d = defaultSkin(name);
  return [`https://minotar.net/body/${n}/256.png`, `https://mc-heads.net/body/${n}/right`, `https://visage.surgeplay.com/full/256/${n}`, `https://minotar.net/body/${d}/256.png`, `https://mc-heads.net/body/${d}/right`];
};
export const avatarUrl = (name: string, size = 64) => avatarUrls(name, size)[0]!;
