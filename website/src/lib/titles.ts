import { SITE } from "./site";
import type { PlayerRank, ProfileRaw } from "@/lib/statfyr.functions";

export type Title = { id: string; label: string; tone: "gold" | "red" | "aqua" | "green" | "purple" };

/** Nameplate titles unlocked from live ranks and lifetime stats (pure, shared by profile and banner). */
export function playerTitles(r: ProfileRaw, ranks: PlayerRank[]): Title[] {
  const rank = (s: string) => ranks.find((x) => x.stat === s)?.rank ?? Infinity;
  const out: Title[] = [];
  if (ranks.some((x) => x.rank === 1)) out.push({ id: "champ", label: "✦ " + SITE.season + " Champion ✦", tone: "gold" });
  if (rank("playerkills") <= 3) out.push({ id: "killer", label: "⚔ Top Killer", tone: "red" });
  if (r.kdr >= 3 && r.kills >= 50) out.push({ id: "cleaver", label: "The Cleaver", tone: "red" });
  if (r.blocksMined >= 100_000) out.push({ id: "deep", label: "⛏ Deepslate Devourer", tone: "aqua" });
  if ((r.mined?.["minecraft:ancient_debris"] ?? 0) >= 64) out.push({ id: "nk", label: "Netherite King", tone: "purple" });
  if (r.mobKills >= 5_000) out.push({ id: "hunter", label: "☠ Mob Hunter", tone: "green" });
  if (r.playtimeSeconds >= 360_000) out.push({ id: "vet", label: "⌛ Veteran", tone: "gold" });
  if (r.distanceKm >= 500) out.push({ id: "walk", label: "➶ Wanderer", tone: "aqua" });
  if (!out.length) out.push({ id: "surv", label: SITE.season + " Player", tone: "green" });
  return out;
}

export const TITLE_HEX: Record<Title["tone"], string> = {
  gold: "#ffcc33", red: "#ff5555", aqua: "#55ffff", green: "#55ff55", purple: "#d16bff",
};
