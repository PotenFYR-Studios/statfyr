import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SITE, avatarUrls } from "@/lib/site";
import { MC_ICONS } from "@/components/mc-icons";
import { CAT_ICON, TIER_COLORS, evaluate, ranked, tally } from "@/lib/achievements";
import type { PlayerProfile, PlayerRank } from "@/lib/statfyr.functions";

const W = 1200, H = 630;

function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function drawCard(p: PlayerProfile, ranks: PlayerRank[]) {
  await Promise.all([document.fonts.load('700 64px "Monocraft"'), document.fonts.load('500 24px "Monocraft"')]).catch(() => {});
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  const mc = (size: number, weight = 700) => `${weight} ${size}px "Monocraft", monospace`;
  // Canvas pixels cannot read CSS variables, so the card uses the site palette literally.
  const RED = SITE.accent, WHITE = "#f5f5f5", MUTED = "#8a8a8a", LINE = "#2a2a2a";

  g.fillStyle = "#070707"; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W * 0.25, 0, 0, W * 0.25, 0, 700);
  glow.addColorStop(0, "rgba(225,29,46,0.28)"); glow.addColorStop(1, "rgba(225,29,46,0)");
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  g.strokeStyle = LINE; g.lineWidth = 4; g.strokeRect(24, 24, W - 48, H - 48);

  g.textBaseline = "alphabetic";
  g.fillStyle = WHITE; g.font = mc(40); g.fillText(SITE.name, 64, 100, 680);
  g.textAlign = "right"; g.fillStyle = MUTED; g.font = mc(24, 500); g.fillText(SITE.season.toUpperCase(), W - 64, 98, 350); g.textAlign = "left";

  let head: HTMLImageElement | null = null;
  for (const u of avatarUrls(p.name, 256)) { head = await loadImage(u); if (head) break; }
  g.imageSmoothingEnabled = false;
  if (head) g.drawImage(head, 64, 150, 220, 220);
  else { g.fillStyle = LINE; g.fillRect(64, 150, 220, 220); }
  g.strokeStyle = RED; g.lineWidth = 4; g.strokeRect(62, 148, 224, 224);

  g.fillStyle = WHITE; g.font = mc(64); g.fillText(p.name, 320, 220);
  g.fillStyle = MUTED; g.font = mc(26, 500);
  const best = [...ranks].sort((a, b) => a.rank - b.rank)[0];
  g.fillText(best ? `#${best.rank} in ${best.label} on the server` : SITE.season + " player", 320, 268);

  const stats: [string, string][] = [
    ["KILLS", p.raw.kills.toLocaleString()], ["K/D", p.raw.kdr.toFixed(2)],
    ["PLAYTIME", p.playtime], ["MINED", p.raw.blocksMined.toLocaleString()],
  ];
  stats.forEach(([k, v], i) => {
    const x = 320 + i * 205;
    g.fillStyle = "#111111"; g.fillRect(x, 300, 190, 110);
    g.strokeStyle = LINE; g.lineWidth = 2; g.strokeRect(x, 300, 190, 110);
    g.fillStyle = WHITE; g.font = mc(v.length > 8 ? 26 : 36); g.fillText(v, x + 16, 358);
    g.fillStyle = MUTED; g.font = mc(18, 500); g.fillText(k, x + 16, 392);
  });

  if (ranks.length) {
    g.font = mc(22, 500);
    let x = 64;
    for (const r of ranks) {
      const t = `#${r.rank} ${r.label}`;
      const w = g.measureText(t).width + 32;
      g.strokeStyle = RED; g.lineWidth = 2; g.strokeRect(x, 450, w, 44);
      g.fillStyle = WHITE; g.fillText(t, x + 16, 480);
      x += w + 14;
    }
  }

  const ach = ranked(evaluate(p.raw));
  const tl = tally(ach);
  const top = ach.filter((a) => a.tier > 0).slice(0, 4);
  for (let i = 0; i < top.length; i++) {
    const a = top[i]!; const x = W - 64 - (top.length - i) * 62;
    const icon = await loadImage(MC_ICONS[CAT_ICON[a.cat]] as string);
    g.fillStyle = "#111111"; g.fillRect(x, 150, 52, 52);
    g.strokeStyle = TIER_COLORS[a.tier]; g.lineWidth = 4; g.strokeRect(x, 150, 52, 52);
    if (icon) g.drawImage(icon, x + 10, 160, 32, 32);
  }
  g.textAlign = "right"; g.font = mc(16, 500); g.fillStyle = MUTED;
  g.fillText(`ACHIEVEMENTS ${tl.total}/${tl.max}`, W - 64, 228);
  g.font = mc(16);
  let tierX = W - 64;
  for (const [label, color] of [
    [`${tl.bronze} BRONZE`, TIER_COLORS[1]],
    [`${tl.silver} SILVER`, TIER_COLORS[2]],
    [`${tl.gold} GOLD`, TIER_COLORS[3]],
  ] as const) {
    g.fillStyle = color;
    g.fillText(label, tierX, 252);
    tierX -= g.measureText(label).width + 14;
  }
  g.textAlign = "left";

  g.fillStyle = LINE; g.fillRect(64, 530, W - 128, 2);
  g.fillStyle = MUTED; g.font = mc(22, 500); g.fillText("JOIN THE SERVER", 64, 572);
  g.textAlign = "right"; g.fillStyle = WHITE; g.font = mc(30); g.fillText(SITE.serverIp, W - 64, 574);
  return c;
}

export function StatCardActions({ profile, ranks }: { profile: PlayerProfile; ranks: PlayerRank[] }) {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      const c = await drawCard(profile, ranks);
      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
      if (!blob) throw new Error("no blob");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = `${profile.name}-stats.png`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch { toast.error("Could not create the card. Try again."); }
    setBusy(false);
  };
  const copy = async () => {
    const r = profile.raw;
    const rankLine = ranks.map((x) => `#${x.rank} ${x.label}`).join(" · ");
    const md = [
      `**${profile.name}** | ${SITE.name} ${SITE.season}`,
      `> ⚔️ Kills: **${r.kills.toLocaleString()}** · K/D: **${r.kdr.toFixed(2)}** · 💀 Deaths: **${r.deaths.toLocaleString()}**`,
      `> ⏱️ Playtime: **${profile.playtime}** · ⛏️ Mined: **${r.blocksMined.toLocaleString()}**`,
      rankLine ? `> 🏆 ${rankLine}` : null,
      `Join: \`${SITE.serverIp}\``,
    ].filter(Boolean).join("\n");
    try { await navigator.clipboard.writeText(md); toast.success("Stat card copied. Paste it in Discord."); }
    catch { toast.error("Clipboard is blocked in this browser."); }
  };
  return (
    <div className="mt-2 grid w-full grid-cols-2 gap-2">
      <Button variant="outline" size="sm" className="btn-soft h-auto min-h-9 whitespace-normal px-1 font-mc text-xs" disabled={busy} onClick={download}>{busy ? "Drawing…" : "Download card"}</Button>
      <Button variant="outline" size="sm" className="btn-soft h-auto min-h-9 whitespace-normal px-1 font-mc text-xs" onClick={copy}>Copy for Discord</Button>
    </div>
  );
}
