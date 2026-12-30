import { buildProfile, type FullPlayerResponse, type Leaderboard } from "./statfyr.functions";
import { orMock, statfyrGet } from "./statfyr.server";
import { mockFullPlayer, mockLeaderboard } from "./mock-data";
import { SITE, skinUrls } from "./site";
import { decodePng, skinFace } from "./png-decode";
import type { OgCard } from "./og-image";

const RANKS = [
  { stat: "playerkills", label: "Kills" },
  { stat: "playtime", label: "Playtime" },
  { stat: "blocks_mined", label: "Mined" },
  { stat: "mob_kills", label: "Mob kills" },
] as const;

async function fetchFace(name: string) {
  for (const url of skinUrls(name)) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
      if (!res.ok) continue;
      const img = await decodePng(new Uint8Array(await res.arrayBuffer()));
      if (img && img.width >= 64 && img.height >= 32) return skinFace(img);
    } catch { /* try next provider */ }
  }
  return undefined;
}

/** Player-specific OG card: real skin face, stats and leaderboard ranks. */
export async function loadPlayerCard(name: string): Promise<OgCard | null> {
  if (!/^[A-Za-z0-9_.-]{1,32}$/.test(name)) return null;
  const n = encodeURIComponent(name),
  lower = name.toLowerCase();
  const [full, face, ranks] = await Promise.all([
    statfyrGet<FullPlayerResponse>(`/player/${n}`),
    fetchFace(name),
    Promise.all(RANKS.map(async (r) => {
      const res = orMock(await statfyrGet<Leaderboard>(`/leaderboard/${r.stat}?period=all_time&limit=100&page=1`), () => mockLeaderboard(r.stat, "all_time", 100, 1));
      const e = res.ok ? res.data.entries.find((x) => x.name.toLowerCase() === lower) : undefined;
      return e ? { label: r.label, rank: e.rank } : null;
    })),
  ]);
  const data = orMock(full, () => mockFullPlayer(name));
  if (!data.ok) return null;
  const p = buildProfile(data.data);
  const found = ranks.filter((r): r is NonNullable<typeof r> => r !== null).sort((a, b) => a.rank - b.rank);
  const best = found[0];
  return {
    title: p.name,
    description: best ? `#${best.rank} in ${best.label} on the server` : SITE.season + " player",
    ...(face ? { face } : {}),
    tiles: [["KILLS", p.raw.kills.toLocaleString("en-US")], ["K/D", p.raw.kdr.toFixed(2)], ["PLAYTIME", p.playtime], ["MINED", p.raw.blocksMined.toLocaleString("en-US")]],
    pills: found.length ? found.map((r) => `#${r.rank} ${r.label}`) : [SITE.gameMode, SITE.tagline],
  };
}
