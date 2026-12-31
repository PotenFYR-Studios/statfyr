import { useMemo, useState } from "react";
import type { ProfileRaw } from "@/lib/statfyr.functions";
import { McIcon } from "@/components/mc-icons";
import { CAT_ICON, TIER_COLORS, TIER_NAMES, evaluate, ranked, tally, type Category, type TrackResult } from "@/lib/achievements";

const CATS: ("All" | Category)[] = ["All", "Combat", "Mobs", "Mining", "Crafting", "Exploration", "Mastery"];

function Badge({ a }: { a: TrackResult }) {
  const color = TIER_COLORS[a.tier];
  return (
    <div className={`flex items-center gap-3 rounded-xl border p-3 ${a.tier ? "bg-ink/60" : "border-hair/50 bg-ink/30 opacity-70"}`}
      style={a.tier ? { borderColor: `${color}99`, boxShadow: `0 0 14px ${color}22` } : undefined}
      title={`${a.value.toLocaleString()} ${a.unit}`}>
      <span className={`grid size-10 shrink-0 place-items-center rounded-md border-2 ${a.tier ? "" : "grayscale"}`} style={{ borderColor: color }}>
        <McIcon name={CAT_ICON[a.cat]} size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate font-mc text-sm text-foreground">{a.title}</p>
          <span className="shrink-0 font-mc text-[10px] uppercase" style={{ color }}>{TIER_NAMES[a.tier]}</span>
        </div>
        <p className="truncate text-xs text-muted-foreground">
          {a.next === null
            ? "Max tier completed"
            : `Next: ${TIER_NAMES[a.tier + 1]} at ${a.next.toLocaleString()} ${a.unit} · ${(a.next - a.value).toLocaleString()} to go`}
        </p>
        {a.next !== null && (
          <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-hair/50">
            <div className="h-full" style={{ width: `${a.progress * 100}%`, background: TIER_COLORS[a.tier + 1] }} />
          </div>
        )}
      </div>
    </div>
  );
}

export function Achievements({ raw }: { raw: ProfileRaw }) {
  const list = useMemo(() => ranked(evaluate(raw)), [raw]);
  const t = tally(list);
  const [open, setOpen] = useState(false);
  const [cat, setCat] = useState<(typeof CATS)[number]>("All");
  const shown = open ? list.filter((a) => cat === "All" || a.cat === cat) : list.slice(0, 6);
  return (
    <section className="tile rise p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="eyebrow">Achievements</span>
        <span className="font-mono text-xs text-muted-foreground">
          {t.total} / {t.max} · <span style={{ color: TIER_COLORS[3] }}>{t.gold} Gold</span> · <span style={{ color: TIER_COLORS[2] }}>{t.silver} Silver</span> · <span style={{ color: TIER_COLORS[1] }}>{t.bronze} Bronze</span>
        </span>
      </div>
      {open && (
        <div className="mt-4 flex flex-wrap gap-2">
          {CATS.map((c) => (
            <button key={c} onClick={() => setCat(c)}
              className={`rounded-md border px-3 py-1 font-mc text-xs transition-colors ${cat === c ? "border-crimson text-foreground" : "border-hair text-muted-foreground hover:text-foreground"}`}>{c}</button>
          ))}
        </div>
      )}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {shown.map((a) => <Badge key={a.id} a={a} />)}
      </div>
      <button onClick={() => setOpen(!open)} className="mt-4 font-mc text-xs text-muted-foreground transition-colors hover:text-foreground">
        {open ? "Show less" : `Show all ${list.length} tracks`}
      </button>
    </section>
  );
}
