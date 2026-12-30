import { SITE } from "@/lib/site";
import { ARCHETYPES, archetypeAxes, classifyArchetype, type ArchetypeAxis, type ArchetypeId } from "@/lib/archetype";
import type { ProfileRaw } from "@/lib/statfyr.functions";
import { McIcon } from "@/components/mc-icons";
import mapTexture from "@/assets/radar/Map.webp";

const fmtValue = (a: ArchetypeAxis) => {
  const v = a.value;
  if (a.key === "distance") return `${v >= 100 ? Math.round(v).toLocaleString() : v.toFixed(1)} km`;
  if (a.key === "playtime") return `${Math.round(v).toLocaleString()} h`;
  return `${Math.round(v).toLocaleString()} ${a.key === "mined" ? "blocks" : a.key === "crafted" ? "crafted" : "mobs"}`;
};

// Hand-drawn SVG pentagram radar: no  chart library, crisp at any size, map-themed.
const CX = 170, CY = 152, R = 84;
const pt = (i: number, r: number) => {
  const a = ((-90 + i * 72) * Math.PI) / 180;
  return { x: CX + Math.cos(a) * r, y: CY + Math.sin(a) * r };
};
const ring = (f: number) => [0, 1, 2, 3, 4].map((i) => { const p = pt(i, R * f); return `${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join(" ");

function RadarPentagram({ axes }: { axes: ArchetypeAxis[] }) {
  const data = axes.map((a, i) => ({ ...pt(i, Math.max(3, a.score * R)), a }));
  return (
    <svg viewBox="0 0 340 312" className="w-full" role="img" aria-label="Player archetype radar chart">
      {[0.25, 0.5, 0.75, 1].map((f) => <polygon key={f} points={ring(f)} fill={f === 1 ? "rgb(138 109 63 / .08)" : "none"} stroke="#8a6d3f" strokeOpacity={0.42} strokeWidth={1} shapeRendering="crispEdges" />)}
      {[0, 1, 2, 3, 4].map((i) => { const p = pt(i, R); return <line key={i} x1={CX} y1={CY} x2={p.x} y2={p.y} stroke="#8a6d3f" strokeOpacity={0.3} strokeWidth={1} shapeRendering="crispEdges" />; })}
      <polygon points={data.map((d) => `${d.x.toFixed(1)},${d.y.toFixed(1)}`).join(" ")} fill="#a33b2c" fillOpacity={0.32} stroke="#7a4a1f" strokeWidth={2} strokeLinejoin="round" />
      {data.map((d, i) => (
        <g key={d.a.key}>
          <circle cx={d.x} cy={d.y} r={6} fill="transparent">
            <title>{`${d.a.label}: ${fmtValue(d.a)} · ${Math.round(d.a.score * 100)}% intensity`}</title>
          </circle>
          <circle cx={d.x} cy={d.y} r={3} fill="#a33b2c" stroke="#5b3a14" strokeWidth={1} pointerEvents="none" />
          {(() => {
            const p = pt(i, R + 17);
            const anchor = p.x > CX + 6 ? "start" : p.x < CX - 6 ? "end" : "middle";
            const dy = p.y < CY - 6 ? -4 : p.y > CY + 6 ? 11 : 4;
            return <text x={p.x} y={p.y + dy} textAnchor={anchor} className="radar-tick">{d.a.label.toUpperCase()}</text>;
          })()}
        </g>
      ))}
    </svg>
  );
}

export function ArchetypeRadar({ raw }: { raw: ProfileRaw }) {
  const axes = archetypeAxes(raw);
  const verdict = classifyArchetype(raw);
  const a = ARCHETYPES[verdict.id];
  return (
    <section className="mt-8 w-full border-t border-hair/60 pt-6">
      <div className="flex items-center justify-between gap-3">
        <span className="eyebrow">Player archetype</span>
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{SITE.season} · activity map</span>
      </div>
      <div className="map-panel relative mx-auto mt-4 flex aspect-square max-w-md items-center justify-center p-9 sm:p-11" style={{ backgroundImage: `url(${mapTexture})` }}>
        <div className="w-full">
          <RadarPentagram axes={axes} />
        </div>
      </div>
      <div className="mx-auto mt-5 max-w-md border-y border-hair/60 py-5">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center border border-crimson/50 bg-crimson/10 text-crimson">
            <McIcon name={a.icon} size={24} className="mc-icon" />
          </span>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Primary play style</p>
            <p className="mt-0.5 font-mc text-xl text-foreground">The {a.label}</p>
          </div>
        </div>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{a.blurb}</p>
        <div className="mt-5 grid gap-3">
          {(Object.entries(verdict.intensity) as [ArchetypeId, number][]).map(([id, v]) => (
            <div key={id} className="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-3">
              <span className={`font-mc text-[11px] uppercase ${id === verdict.id ? "text-foreground" : "text-muted-foreground"}`}>{ARCHETYPES[id].label}</span>
              <span className="h-2 overflow-hidden bg-hair/50">
                <span className="block h-full transition-[width] duration-500" style={{ width: `${Math.round(v * 100)}%`, background: id === verdict.id ? "var(--crimson)" : "var(--hair)" }} />
              </span>
              <span className={`text-right font-mono text-xs ${id === verdict.id ? "text-foreground" : "text-muted-foreground"}`}>{Math.round(v * 100)}%</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
