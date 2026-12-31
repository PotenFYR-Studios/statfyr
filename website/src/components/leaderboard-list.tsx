import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { getLeaderboard } from "@/lib/statfyr.functions";
import { McIcon, type McIconName } from "./mc-icons";
import { Avatar, OnlineDot, SampleNote, Skeleton, StateBox } from "./site-ui";
import { bodyUrls } from "@/lib/site";

import type { BoardStat as Stat } from "@/lib/site";
type Period = "daily" | "weekly" | "monthly" | "all_time";
type Entry = { uuid: string; name: string; rank: number; value: number; formatted?: string; online?: boolean };

export function Skin({ name, className }: { name: string; className?: string }) {
  const srcs = bodyUrls(name);
  const [i, setI] = useState(0);
  if (i >= srcs.length) return <div className={`${className} flex items-end justify-center font-mc text-4xl text-muted-foreground`}>?</div>;
  return <img src={srcs[i]} alt={`${name}'s skin`} loading="lazy" onError={() => setI(i + 1)} className={`${className} object-contain [image-rendering:pixelated]`} />;
}

const UNITS: Partial<Record<Stat, string>> = { playerkills: "kills", deaths: "deaths", kdr: "K/D", player_kills: "kills", mob_kills: "mobs", blocks_mined: "blocks", items_crafted: "crafted", jumps: "jumps", sessions: "sessions" };
export function valueWithUnit(stat: Stat, e: Entry) {
  const v = e.formatted ?? (stat.startsWith("distance_") ? (e.value / 100).toLocaleString() + " m"
    : stat === "playtime" || stat.endsWith("_time") ? Math.floor(e.value / 3600) + "h " + Math.floor(e.value % 3600 / 60) + "m"
    : e.value.toLocaleString());
  const u = UNITS[stat];
  return { v, u: u && !/[a-z]/i.test(v) ? u : "" };
}

/** Full-body 3D skin at a random camera angle (picked after hydration → new pose every refresh), with fallbacks. */
function PoseSkin({ name, className, emote, onEmoteEnd }: { name: string; className?: string; emote?: "cheer" | "tilt" | null; onEmoteEnd?: () => void }) {
  const [pose, setPose] = useState<string | null>(null);
  const [i, setI] = useState(0);
  useEffect(() => {
    const side = Math.random() < 0.5 ? -1 : 1;
    const yaw = side * (18 + Math.floor(Math.random() * 30));
    const pitch = Math.floor(Math.random() * 16);
    setPose(`yaw=${yaw}&pitch=${pitch}`);
  }, []);
  const n = encodeURIComponent(name);
  if (!pose) return <div className={className} />;
  // Posed 3D render first (only nmsr supports angles), then the Minotar-first body chain.
  const srcs = [`https://nmsr.nickac.dev/fullbody/${n}?${pose}`, ...bodyUrls(name)];
  if (i >= srcs.length) return <div className={`${className} grid place-items-center font-mc text-4xl text-muted-foreground`}>?</div>;
  return <img key={srcs[i]} src={srcs[i]} alt={`${name}'s skin`} onError={() => setI(i + 1)} onAnimationEnd={onEmoteEnd} className={`${className} pose-in object-contain drop-shadow-[0_12px_14px_rgb(0_0_0/0.55)] ${emote === "cheer" ? "pose-cheer" : emote === "tilt" ? "pose-tilt" : ""}`} />;
}

function PodiumCard({ e, stat, delta }: { e: Entry; stat: Stat; delta?: number | undefined }) {
  const first = e.rank === 1;
  const { v, u } = valueWithUnit(stat, e);
  const h = first ? "h-[15rem] sm:h-[22rem]" : e.rank === 2 ? "h-[14rem] sm:h-[20rem]" : "h-[13rem] sm:h-[19rem]";
  const [emote, setEmote] = useState<"cheer" | "tilt" | null>(null);
  const navigate = useNavigate();
  // Play a quick emote before following the link so the animation is visible.
  const cheer = (ev: React.MouseEvent) => {
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || emote) return;
    ev.preventDefault();
    setEmote(Math.random() < 0.5 ? "cheer" : "tilt");
    setTimeout(() => navigate({ to: "/players/$name", params: { name: e.name } }), 450);
  };
  return (
    <Link to="/players/$name" params={{ name: e.name }} onClick={cheer} className={`${h} group min-w-0 flex-1 max-w-[230px]`}>
      <div className={`podium-card podium-${e.rank} ${first ? "podium-glow" : ""} relative flex h-full flex-col overflow-hidden rounded-2xl border`}>
        <div className="podium-shine pointer-events-none absolute inset-0" />
        <div className="relative flex items-center justify-between px-2.5 pt-2.5 sm:px-4 sm:pt-4">
          <span className="podium-chip rounded-md px-2 py-0.5 font-mc text-sm">#{e.rank}</span>
          <Delta n={delta} />
          <span className="hidden items-center gap-1.5 text-[10px] sm:flex uppercase tracking-wider text-muted-foreground"><OnlineDot online={!!e.online} />{e.online ? "Online" : "Offline"}</span>
        </div>
        <div className="podium-halo relative flex flex-1 items-end justify-center">
          <div aria-hidden className={`podium-trail trail-${e.rank} pointer-events-none absolute inset-0`}>{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <i key={i} style={{ left: `${18 + i * 9}%`, animationDelay: `${i * -0.45}s` }} />)}</div>
          <PoseSkin name={e.name} emote={emote} onEmoteEnd={() => setEmote(null)} className={`relative z-10 ${first ? "h-32 sm:h-56" : "h-28 sm:h-48"} w-full`} />
        </div>
        <div className="podium-base relative z-20 -mt-4 border-t px-2 pb-3 pt-2 sm:px-3 sm:pb-4 sm:pt-3 text-center">
          <p className={`podium-name truncate font-mc ${first ? "text-sm sm:text-xl" : "text-xs sm:text-lg"}`}>{e.name}</p>
          <p className="mt-1 flex flex-wrap items-baseline justify-center gap-x-1.5 sm:mt-1.5">
            <span className={`font-bold [overflow-wrap:anywhere] tabular-nums text-foreground ${first ? "text-sm sm:text-2xl" : "text-sm sm:text-xl"}`}>{v}</span>
            {u && <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground sm:text-xs">{u}</span>}
          </p>
        </div>
      </div>
    </Link>
  );
}

/** Soft drifting particles behind the podium cards (pure CSS animation, deterministic layout). */
function PodiumParticles() {
  const dots = Array.from({ length: 14 }, (_, i) => ({
    left: `${(i * 71 + 13) % 100}%`,
    top: `${(i * 37 + 9) % 90}%`,
    size: 2 + ((i * 3) % 4),
    dur: 9 + ((i * 5) % 8),
    delay: -((i * 1.7) % 10),
    drift: 14 + ((i * 7) % 18),
  }));
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {dots.map((d, i) => (
        <span
          key={i}
          className="podium-particle absolute rounded-full"
          style={{
            left: d.left,
            top: d.top,
            width: d.size,
            height: d.size,
            animationDuration: `${d.dur}s`,
            animationDelay: `${d.delay}s`,
            ["--drift" as string]: `${d.drift}px`,
          }}
        />
      ))}
    </div>
  );
}

export function Podium({ entries, title, icon, stat, deltas = {} }: { entries: Entry[]; stat: Stat; title?: string | undefined; icon?: McIconName | undefined; deltas?: Record<string, number> }) {
  const [a, b, c] = entries;
  const order = [b, a, c].filter(Boolean) as Entry[];
  return (
    <div className="podium-stage relative mb-4 overflow-hidden rounded-2xl py-4">
      <PodiumParticles />
      {icon && (
        <>
          <div className="podium-float-l pointer-events-none absolute left-[6%] top-1/2 hidden lg:block"><McIcon name={icon} size={150} className="-rotate-12 opacity-[0.12]" /></div>
          <div className="podium-float-r pointer-events-none absolute right-[6%] top-1/2 hidden lg:block"><McIcon name={icon} size={150} className="rotate-12 -scale-x-100 opacity-[0.12]" /></div>
        </>
      )}
      {title && <h2 className="podium-title relative mb-4 text-center font-mc text-xl sm:text-3xl">{title}</h2>}
      <div className="relative flex items-end justify-center gap-1 sm:gap-4">
        {order.map((e) => <PodiumCard key={e.uuid} e={e} stat={stat} delta={deltas[e.uuid]} />)}
      </div>
      <div className="relative mx-auto mt-4 h-px max-w-2xl bg-gradient-to-r from-transparent via-hair to-transparent" />
    </div>
  );
}

/** Rank movement vs a stored baseline snapshot (kept ~6h so moves stay visible); sample data gets demo moves. */
function useDeltas(key: string, entries: Entry[], mock?: boolean) {
  const [d, setD] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!entries.length) return;
    if (mock) {
      setD(Object.fromEntries(entries.map((e) => {
        const h = [...e.uuid + key].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 3) % 9;
        return [e.uuid, h < 3 ? h + 1 : h > 6 ? -(h - 6) : 0];
      })));
      return;
    }
    const k = `lb-ranks2:${key}`;
    try {
      const snap = JSON.parse(localStorage.getItem(k) ?? "null") as { t: number; r: Record<string, number> } | null;
      const next: Record<string, number> = {};
      if (snap) for (const e of entries) if (snap.r[e.uuid]) next[e.uuid] = snap.r[e.uuid]! - e.rank;
      setD(next);
      if (!snap || Date.now() - snap.t > 6 * 3600_000)
        localStorage.setItem(k, JSON.stringify({ t: Date.now(), r: Object.fromEntries(entries.map((e) => [e.uuid, e.rank])) }));
    } catch { /* storage unavailable */ }
  }, [key, entries, mock]);
  return d;
}

export function Delta({ n }: { n?: number | undefined }) {
  if (!n) return null;
  const up = n > 0;
  return (
    <span title={up ? `Climbed ${n}` : `Dropped ${-n}`} className={`inline-flex items-center gap-0.5 font-mono text-[10px] ${up ? "text-live" : "text-crimson"}`}>
      {up && n >= 2 && <span aria-hidden>🔥</span>}{up ? "▲" : "▼"}{Math.abs(n)}
    </span>
  );
}

export function Rows({ entries, stat, deltas = {}, champ }: { entries: Entry[]; stat: Stat; deltas?: Record<string, number>; champ?: string | undefined }) {
  return (
    <div className="mx-auto max-w-3xl space-y-2">
      {entries.map((e, i) => {
        const prev = entries[i - 1];
        // Race line: how far this entry trails the rank above (or leads #2).
        const race = prev && prev.rank === e.rank - 1
          ? `${(prev.value - e.value).toLocaleString()} behind #${prev.rank}`
          : entries[1]?.rank === 2 && e.rank === 1
            ? `leads #2 by ${(e.value - entries[1].value).toLocaleString()}`
            : null;
        const body = (
          <>
            <span className="flex w-8 sm:w-10 shrink-0 flex-col items-center"><span className="font-mc text-sm sm:text-lg text-muted-foreground">#{e.rank}</span><Delta n={deltas[e.uuid]} /></span>
            <span className="hidden min-[380px]:block"><Avatar name={e.name} /></span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{e.name}</p>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><OnlineDot online={!!e.online} />{e.online ? "Online" : "Offline"}</p>
            </div>
            <span className="ml-auto flex max-w-[42%] flex-col text-right [overflow-wrap:anywhere] items-end gap-0.5">
              <span className="flex flex-wrap justify-end items-baseline gap-x-1.5"><span className={`font-mono text-sm ${e.rank === 1 ? "text-crimson" : "text-foreground"}`}>{valueWithUnit(stat, e).v}</span><span className="text-[10px] uppercase tracking-wider text-muted-foreground">{valueWithUnit(stat, e).u}</span></span>
              {race && <span className="text-[10px] tabular-nums text-muted-foreground/80">{race}</span>}
            </span>
          </>
        );
        const cls = "flex min-w-0 flex-1 items-center gap-2 sm:gap-4 rounded-xl border border-hair/50 bg-ink/60 px-2 sm:px-4 py-2.5 transition-colors hover:border-hair hover:bg-ink";
        const foe = champ && champ !== e.name ? champ : entries.find((x) => x.name !== e.name)?.name;
        return (
          <div key={e.uuid} className="group relative flex items-center gap-1">
            <Link to="/players/$name" params={{ name: e.name }} className={cls}>{body}</Link>
            {foe && <Link to="/players/compare" search={{ a: e.name, b: foe }} title={`Duel ${e.name} vs ${foe}`} className="shrink-0 sm:absolute sm:left-1/2 sm:top-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 rounded-md border border-crimson/60 bg-ink px-2 py-3 sm:py-1 font-mc text-xs text-crimson sm:opacity-0 transition-opacity hover:bg-crimson hover:text-crimson-foreground focus:opacity-100 group-hover:opacity-100">VS</Link>}
          </div>
        );
      })}
    </div>
  );
}

export function LeaderboardList({ stat, period = "all_time", limit = 4, filter = "", podium = false, title, icon }: { stat: Stat; period?: Period; limit?: number; filter?: string; podium?: boolean; title?: string | undefined; icon?: McIconName | undefined }) {
  const fn = useServerFn(getLeaderboard);
  const q = useQuery({ queryKey: ["lb", stat, period, limit], queryFn: () => fn({ data: { stat, period, limit, page: 1 } }), staleTime: 60_000 });
  const deltas = useDeltas(`${stat}:${period}`, q.data?.ok ? ((q.data.data.entries ?? []) as Entry[]) : [], q.data?.ok ? q.data.mock : false);
  if (q.isLoading) return <Skeleton rows={limit > 6 ? 8 : limit} />;
  const r = q.data;
  if (q.isError || !r) return <StateBox error="unavailable" />;
  if (!r.ok) return <StateBox error={r.error} />;
  const entries = (r.data.entries ?? []) as Entry[];
  if (!entries.length) return <StateBox empty={stat === "balance" ? "No balances recorded. This board requires Vault and an economy provider." : "No entries yet for this board."} />;
  const name = filter.trim().toLowerCase();
  if (name) {
    const matches = entries.filter(e => e.name.toLowerCase().includes(name));
    return <><SampleNote show={r.mock} className="mb-3" />{matches.length
      ? <Rows entries={matches} stat={stat} deltas={deltas} champ={entries[0]?.name} />
      : <StateBox empty="No matching player in the top 25." />}</>;
  }
  if (!podium) return <><SampleNote show={r.mock} className="mb-3" /><Rows entries={entries} stat={stat} deltas={deltas} champ={entries[0]?.name} /></>;
  return (
    <>
      <SampleNote show={r.mock} className="mb-4" />
      <Podium entries={entries.slice(0, 3)} title={title} icon={icon} stat={stat} deltas={deltas} />
      <Rows entries={entries.slice(3)} stat={stat} deltas={deltas} champ={entries[0]?.name} />
    </>
  );
}
