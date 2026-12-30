import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getHealth } from "@/lib/statfyr.functions";
import { ItemSprite } from "@/components/item-sprite";

export const BIOMES = [
  { id: "nether", label: "Nether", icon: "minecraft:netherrack" },
  { id: "overworld", label: "Overworld", icon: "minecraft:grass_block" },
  { id: "end", label: "The End", icon: "minecraft:end_stone" },
  { id: "deep", label: "Deep Dark", icon: "minecraft:sculk" },
  { id: "none", label: "Ambience off", icon: "" },
] as const;
type Biome = (typeof BIOMES)[number]["id"];

/** Floating biome dock; the choice tints the global ambience via html[data-biome]. Nether is default. */
export function BiomeSwitcher() {
  const [biome, setBiome] = useState<Biome>("nether");
  const [open, setOpen] = useState(false);
  useEffect(() => { const b = localStorage.getItem("biome") as Biome | null; if (b && BIOMES.some((x) => x.id === b)) setBiome(b); }, []);
  useEffect(() => { document.documentElement.dataset["biome"] = biome; localStorage.setItem("biome", biome); }, [biome]);
  const cur = BIOMES.find((b) => b.id === biome)!;
  return (
    <div className="fixed bottom-4 left-4 z-40 flex items-center gap-1 rounded-xl border border-hair/70 bg-ink/80 p-1 backdrop-blur-md">
      <button type="button" aria-label={`Ambience: ${cur.label}`} aria-expanded={open} onClick={() => setOpen(!open)} className="btn-soft grid size-9 place-items-center rounded-lg hover:bg-hair/40">
        {cur.icon ? <ItemSprite id={cur.icon} kind="item" size={22} /> : <span className="font-mc text-base text-muted-foreground">✕</span>}
      </button>
      {open && BIOMES.filter((b) => b.id !== biome).map((b) => (
        <button key={b.id} type="button" title={b.label} aria-label={b.label} onClick={() => { setBiome(b.id); setOpen(false); }} className="btn-soft grid size-9 place-items-center rounded-lg hover:bg-hair/40">
          {b.icon ? <ItemSprite id={b.icon} kind="item" size={22} /> : <span className="font-mc text-base text-muted-foreground">✕</span>}
        </button>
      ))}
    </div>
  );
}

const P = Array.from({ length: 10 }, (_, i) => ({ l: (i * 37) % 100, d: 14 + (i * 7) % 12, delay: -((i * 3.1) % 20), s: 2 + (i % 3) }));
export function BiomeParticles() {
  return (
    <div aria-hidden className="biome-fx pointer-events-none fixed inset-0 overflow-hidden">
      <div className="biome-tint absolute inset-0" />
      {P.map((p, i) => <span key={i} className="biome-p absolute" style={{ left: `${p.l}%`, width: p.s * 2, height: p.s * 2, animationDuration: `${p.d}s`, animationDelay: `${p.delay}s` }} />)}
    </div>
  );
}

/** Sun/moon arc synced to the visitor's local time; stars appear at night. */
export function SkyCycle() {
  const [h, setH] = useState<number | null>(null);
  useEffect(() => { const t = () => { const d = new Date(); setH(d.getHours() + d.getMinutes() / 60); }; t(); const id = setInterval(t, 60_000); return () => clearInterval(id); }, []);
  if (h == null) return null;
  const day = h >= 6 && h < 18;
  const f = day ? (h - 6) / 12 : ((h + 6) % 24) / 12; // 0..1 across the sky
  const x = 8 + f * 84, y = 30 - Math.sin(f * Math.PI) * 24;
  const dusk = day && (h < 7.5 || h > 16.5);
  return (
    <div aria-hidden className="sky-fx pointer-events-none fixed inset-x-0 top-0 h-[360px] overflow-hidden">
      {!day && STARS.map((s, i) => <span key={i} className="sky-star absolute" style={{ left: `${s.x}%`, top: `${s.y}%`, animationDelay: `${s.d}s` }} />)}
      {dusk && <div className="absolute inset-0 sky-dusk" />}
      <span className={day ? "sky-sun" : "sky-moon"} style={{ left: `${x}%`, top: `${y + 12}%` }} />
    </div>
  );
}
const STARS = Array.from({ length: 34 }, (_, i) => ({ x: (i * 53) % 100, y: (i * 29) % 70, d: (i % 7) * 0.6 }));

/** 5-bar signal meter + pulse for live server health (indicators only, no numbers). */
export function SignalGauge() {
  const fn = useServerFn(getHealth);
  const q = useQuery({ queryKey: ["health"], queryFn: () => fn(), refetchInterval: 30_000 });
  const d = q.data; const ok = !!d?.ok && d.data.status === "ok"; const mock = !!d?.ok && !!d.mock;
  const bars = q.isPending ? 0 : ok ? (mock ? 3 : 5) : 1;
  const label = q.isPending ? "Checking server" : ok ? "Server online" : "Server unreachable";
  return (
    <span role="img" aria-label={label} title={label} className={`signal hidden items-end gap-[2px] px-2 sm:flex ${ok ? "signal-ok" : "signal-bad"}`}>
      {[1, 2, 3, 4, 5].map((b) => <i key={b} style={{ height: 3 + b * 2.4, animationDelay: `${b * 0.12}s` }} className={b <= bars ? "on" : ""} />)}
    </span>
  );
}
