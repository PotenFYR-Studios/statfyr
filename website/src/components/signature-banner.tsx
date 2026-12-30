import { useEffect, useRef, useState } from "react";
import { Download, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SITE, avatarUrls } from "@/lib/site";
import { TITLE_HEX, playerTitles } from "@/lib/titles";
import type { PlayerProfile, PlayerRank } from "@/lib/statfyr.functions";

const W = 500, H = 100;
const THEMES = { nether: ["Nether", "#e11d2e", "#070707"], overworld: ["Overworld", "#22c55e", "#050a06"], end: ["Ender", "#a855f7", "#08050c"], deep: ["Sculk", "#22d3ee", "#030a0c"], diamond: ["Diamond", "#38bdf8", "#040910"], gold: ["Gold", "#facc15", "#0d0902"], slate: ["Slate", "#9ca3af", "#0b0b0d"] } as const;
const FRAMES = { classic: "Accent", gold: "Gold", subtle: "Subtle", none: "None" } as const;
const SETS = { combat: "Combat", grinder: "Grinder", balanced: "Balanced", explorer: "Explorer", slayer: "Slayer" } as const;
type Opts = { theme: keyof typeof THEMES; frame: keyof typeof FRAMES; set: keyof typeof SETS; ip: boolean; avatar: boolean; brand: boolean; accent: string | null };
const fmt = (n: number) => n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : String(n);
/** Hours and minutes only — never seconds. */
function fmtPlaytime(p: PlayerProfile): string {
  const s = p.raw.playtimeSeconds ?? 0;
  if (s > 0) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  return p.playtime.replace(/\s*\b\d+s\b/i, "").trim();
}
function statSet(p: PlayerProfile, set: Opts["set"]): [string, string][] {
  const r = p.raw as any;
  if (set === "grinder") return [["MINED", fmt(r.blocksMined ?? 0)], ["CRAFTED", fmt(r.itemsCrafted ?? 0)], ["PLAYTIME", fmtPlaytime(p)]];
  if (set === "balanced") return [["KILLS", fmt(r.kills ?? 0)], ["MINED", fmt(r.blocksMined ?? 0)], ["PLAYTIME", fmtPlaytime(p)]];
  if (set === "explorer") {
    const km = r.distanceKm ?? 0;
    return [["DISTANCE", `${km >= 100 ? fmt(Math.round(km)) : km.toFixed(1)} KM`], ["JUMPS", fmt(r.jumps ?? 0)], ["PLAYTIME", fmtPlaytime(p)]];
  }
  if (set === "slayer") return [["MOB KILLS", fmt(r.mobKills ?? 0)], ["DAMAGE", fmt(r.damageDealt ?? 0)], ["PLAYTIME", fmtPlaytime(p)]];
  return [["KILLS", (r.kills ?? 0).toLocaleString()], ["K/D", (r.kdr ?? 0).toFixed(2)], ["PLAYTIME", fmtPlaytime(p)]];
}
const load = (src: string) => new Promise<HTMLImageElement | null>((res) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

async function draw(c: HTMLCanvasElement, p: PlayerProfile, title: { label: string; tone: keyof typeof TITLE_HEX }, o: Opts) {
  const [, themeAcc, bg] = THEMES[o.theme];
  const acc = o.accent ?? themeAcc;
  const a = (al: number) => acc + Math.round(al * 255).toString(16).padStart(2, "0");
  await document.fonts.load('700 20px "Monocraft"').catch(() => {});
  c.width = W * 2; c.height = H * 2;
  const g = c.getContext("2d")!; g.scale(2, 2); g.imageSmoothingEnabled = false;
  const mc = (s: number) => `700 ${s}px "Monocraft", monospace`;
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const gl = g.createLinearGradient(0, 0, W, 0); gl.addColorStop(0, a(0.3)); gl.addColorStop(1, a(0));
  g.fillStyle = gl; g.fillRect(0, 0, W, H);
  if (o.frame !== "none") { g.strokeStyle = o.frame === "gold" ? "#f5c542" : o.frame === "classic" ? acc : "#2a2a2a"; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2); }
  let head: HTMLImageElement | null = null;
  if (o.avatar) {
    for (const u of avatarUrls(p.name, 128)) { head = await load(u); if (head) break; }
    if (head) g.drawImage(head, 14, 14, 72, 72);
    g.strokeStyle = acc; g.strokeRect(13, 13, 74, 74);
  }
  g.fillStyle = "#f5f5f5"; g.font = mc(22); g.fillText(p.name, 100, 38);
  g.fillStyle = TITLE_HEX[title.tone]; g.shadowColor = TITLE_HEX[title.tone]; g.shadowBlur = 8;
  g.font = mc(13); g.fillText(title.label, 100, 56); g.shadowBlur = 0;
  const stats = statSet(p, o.set);
  stats.forEach(([k, v], i) => { const x = 100 + i * 92; g.fillStyle = "#f5f5f5"; g.font = mc(14); g.fillText(v, x, 80); g.fillStyle = "#8a8a8a"; g.font = mc(9); g.fillText(k, x, 91); });
  if (o.brand) {
    g.font = mc(14); g.fillStyle = acc; g.textAlign = "right";
    g.fillText(SITE.name, W - 14, 30, 150); g.textAlign = "left";
  }
  if (o.ip) { g.textAlign = "right"; g.fillStyle = "#8a8a8a"; g.font = mc(10); g.fillText(SITE.serverIp, W - 14, 88); g.textAlign = "left"; }
}

function OptionRow({ label, options, value, onPick }: {
  label: string;
  options: Record<string, string>;
  value: string;
  onPick: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="w-12 text-[11px] uppercase tracking-wider text-muted-foreground">{label}</span>
      {Object.keys(options).map((id) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onPick(id)}
          className={`rounded-md border px-2 py-1 text-xs ${value === id ? "border-crimson text-foreground" : "border-hair/70 text-muted-foreground"}`}>{options[id]}</button>
      ))}
    </div>
  );
}

export function SignatureBanner({ profile, ranks }: { profile: PlayerProfile; ranks: PlayerRank[] }) {
  const [open, setOpen] = useState(false);
  const titles = playerTitles(profile.raw, ranks);
  const [ti, setTi] = useState(0);
  const [o, setO] = useState<Opts>({ theme: "nether", frame: "classic", set: "combat", ip: true, avatar: true, brand: true, accent: null });
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (!open) return; { const t = setTimeout(() => ref.current && draw(ref.current, profile, titles[ti] ?? titles[0]!, o), 30); return () => clearTimeout(t); } }, [open, ti, profile, o]); // eslint-disable-line react-hooks/exhaustive-deps
  const download = () => ref.current?.toBlob((b) => { if (!b) return; const u = URL.createObjectURL(b); Object.assign(document.createElement("a"), { href: u, download: `${profile.name}-signature.png` }).click(); URL.revokeObjectURL(u); });
  const themeLabels = Object.fromEntries(Object.entries(THEMES).map(([k, v]) => [k, v[0]]));
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-soft inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-hair/70 bg-ink/70 px-3 py-2 text-xs font-semibold text-foreground hover:border-crimson/60"><Sparkles className="size-3.5" />Banner</button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle className="font-mc">Signature banner</DialogTitle></DialogHeader>
          <div className="sig-preview relative overflow-hidden rounded-md"><canvas ref={ref} className="block h-auto w-full" style={{ aspectRatio: "5 / 1" }} /></div>
          <div className="flex flex-wrap gap-1.5">
            {titles.map((t, i) => (
              <button key={t.id} type="button" aria-pressed={ti === i} onClick={() => setTi(i)}
                className={`rounded-md border px-2 py-1 font-mc text-xs ${ti === i ? "border-crimson" : "border-hair/70"}`} style={{ color: TITLE_HEX[t.tone] }}>{t.label}</button>
            ))}
          </div>
          <OptionRow label="Theme" options={themeLabels} value={o.theme} onPick={(id) => setO({ ...o, theme: id as Opts["theme"], accent: null })} />
          <OptionRow label="Stats" options={{ ...SETS }} value={o.set} onPick={(id) => setO({ ...o, set: id as Opts["set"] })} />
          <OptionRow label="Frame" options={{ ...FRAMES }} value={o.frame} onPick={(id) => setO({ ...o, frame: id as Opts["frame"] })} />
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="w-12 text-[11px] uppercase tracking-wider text-muted-foreground">Accent</span>
            <input type="color" aria-label="Custom accent color" value={o.accent ?? THEMES[o.theme][1]} onChange={(e) => setO({ ...o, accent: e.target.value })}
              className="size-7 cursor-pointer rounded-md border border-hair/70 bg-transparent p-0.5" />
            <button type="button" aria-pressed={o.accent === null} onClick={() => setO({ ...o, accent: null })}
              className={`rounded-md border px-2 py-1 text-xs ${o.accent === null ? "border-crimson text-foreground" : "border-hair/70 text-muted-foreground"}`}>Auto</button>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <label className="flex items-center gap-2"><input type="checkbox" className="accent-crimson" checked={o.avatar} onChange={(e) => setO({ ...o, avatar: e.target.checked })} />Show avatar</label>
            <label className="flex items-center gap-2"><input type="checkbox" className="accent-crimson" checked={o.brand} onChange={(e) => setO({ ...o, brand: e.target.checked })} />Show brand</label>
            <label className="flex items-center gap-2"><input type="checkbox" className="accent-crimson" checked={o.ip} onChange={(e) => setO({ ...o, ip: e.target.checked })} />Show server IP</label>
          </div>
          <button type="button" onClick={download} className="btn-soft inline-flex items-center justify-center gap-2 rounded-lg bg-crimson px-4 py-2 text-sm font-semibold text-crimson-foreground"><Download className="size-4" />Download PNG (500×100)</button>
        </DialogContent>
      </Dialog>
    </>
  );
}
