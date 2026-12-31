import { SITE } from "@/lib/site";
import { createFileRoute, Link } from "@tanstack/react-router";
import { socialMeta } from "@/lib/seo";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { getPlayer, getPlayers, type ProfileRaw } from "@/lib/statfyr.functions";
import { skinUrls } from "@/lib/site";
import { PageHeader, SampleNote, StateBox } from "@/components/site-ui";
import { Button } from "@/components/ui/button";
import { McIcon } from "@/components/mc-icons";
import { ARCHETYPES, classifyArchetype, nemesis } from "@/lib/archetype";

const T = () => "Compare Players | " + SITE.name + " " + SITE.season;
const D =
  () => "Compare kills, K/D, playtime and blocks mined for two players on " + SITE.name + ".";

export const Route = createFileRoute("/players/compare")({
  validateSearch: z.object({
    a: z.string().optional(),
    b: z.string().optional(),
  }),

  head: () => ({
    meta: [
      { title: T() },
      { name: "description", content: D() },
      { property: "og:title", content: T() },
      { property: "og:description", content: D() },
      { property: "og:type", content: "website" },
      ...socialMeta(
        T(),
        `${D()} Join at ${SITE.serverIp}.`,
        "/players/compare",
      ),
    ],
  }),

  component: Page,
});

const ROWS: {
  key: { [K in keyof ProfileRaw]-?: ProfileRaw[K] extends number ? K : never }[keyof ProfileRaw];
  label: string;
  lowerWins?: boolean;
  fmt?: (v: number) => string;
}[] = [
  { key: "kills", label: "Player kills" },
  { key: "kdr", label: "K / D ratio", fmt: (v) => v.toFixed(2) },
  { key: "deaths", label: "Deaths", lowerWins: true },
  { key: "mobKills", label: "Mob kills" },
  {
    key: "playtimeSeconds",
    label: "Playtime",
    fmt: (v) =>
      `${Math.floor(v / 3600)}h ${Math.floor((v % 3600) / 60)}m`,
  },
  { key: "blocksMined", label: "Blocks mined" },
  { key: "damageDealt", label: "Damage dealt" },
  { key: "damageTaken", label: "Damage taken", lowerWins: true },
  { key: "itemsCrafted", label: "Items crafted" },
  { key: "chests", label: "Chests opened" },
  {
    key: "distanceKm",
    label: "Distance (km)",
    fmt: (v) => v.toFixed(1),
  },
];

const clean = (s: string) =>
  s.replace(/[^A-Za-z0-9_]/g, "").slice(0, 16);

function usePlayer(name?: string) {
  const fn = useServerFn(getPlayer);

  return useQuery({
    queryKey: ["player", name],
    queryFn: () => fn({ data: { name: name! } }),
    enabled: !!name,
    retry: false,
  });
}

function PlayerSearchInput({
  value,
  onChange,
  exclude,
  label,
  placeholder,
}: {
  value: string;
  onChange: (name: string) => void;
  exclude: string;
  label: string;
  placeholder: string;
}) {
  const playersFn = useServerFn(getPlayers);
  const [search, setSearch] = useState(value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [delayedSearch, setDelayedSearch] = useState(value);

  useEffect(() => setSearch(value), [value]);
  useEffect(() => {
    const timer = setTimeout(() => setDelayedSearch(search), 180);
    return () => clearTimeout(timer);
  }, [search]);

  const suggestions = useQuery({
    queryKey: ["player-suggestions", delayedSearch],
    queryFn: () => playersFn({ data: { search: delayedSearch, page: 1, onlineOnly: false } }),
    enabled: delayedSearch.length > 0,
    staleTime: 30_000,
  });
  const matches = suggestions.data?.ok
    ? suggestions.data.data.players.filter((player) => player.name.toLowerCase() !== exclude.toLowerCase())
    : [];
  const showSuggestions = open && (suggestions.isLoading || matches.length > 0);

  const select = (name: string) => {
    setSearch(name);
    onChange(name);
    setOpen(false);
    setActive(-1);
  };

  return (
    <div className="relative min-w-0 flex-1">
      <input
        value={search}
        onChange={(e) => {
          const next = clean(e.target.value);
          setSearch(next);
          onChange(next);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!showSuggestions) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(i + 1, matches.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
          if (e.key === "Escape") setOpen(false);
          if (e.key === "Enter" && active >= 0) { e.preventDefault(); select(matches[active]!.name); }
        }}
        placeholder={placeholder}
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={showSuggestions}
        aria-controls={`${label}-suggestions`}
        className="w-full rounded-lg border border-hair/70 bg-ink/60 px-3 py-2 font-mono text-sm outline-none focus:border-crimson/60"
      />
      {showSuggestions && (
        <div id={`${label}-suggestions`} role="listbox" className="absolute z-30 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-hair bg-ink/95 p-1 shadow-xl backdrop-blur-md">
          {suggestions.isLoading ? (
            <p className="px-3 py-2 text-xs text-muted-foreground">Searching players…</p>
          ) : matches.map((player, index) => (
            <button
              key={player.uuid}
              type="button"
              role="option"
              aria-selected={active === index}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => select(player.name)}
              onMouseEnter={() => setActive(index)}
              className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left font-mono text-sm ${active === index ? "bg-hair/60 text-foreground" : "text-foreground/85 hover:bg-hair/40"}`}
            >
              <span>{player.name}</span>
              <span className={`size-2 rounded-full ${player.online ? "bg-live" : "bg-hair"}`} aria-label={player.online ? "Online" : "Offline"} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

type Skin3DProps = {
  name: string;
  flip?: boolean;
};

function Skin3D({ name, flip = false }: Skin3DProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const viewer = useRef<any>(null);

  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (failed) return;
    let observer: IntersectionObserver | undefined;
    let disposed = false;

    const urls = skinUrls(name);

    import("skinview3d").then(async (s) => {
      if (disposed || !ref.current) return;

      try {
        const v = new s.SkinViewer({
          canvas: ref.current,
          width: 240,
          height: 300,
        });

        viewer.current = { v, s };
        observer = new IntersectionObserver(([entry]) => {
          if (!disposed && entry) v.renderPaused = !entry.isIntersecting;
        });
        observer.observe(ref.current);
        v.zoom = 0.85;
        v.fov = 50;

        v.globalLight.intensity = 2.4;
        v.cameraLight.intensity = 0.7;

        v.controls.enableZoom = false;
        v.controls.enablePan = false;
        v.controls.enableRotate = false;

        v.animation = new s.WalkingAnimation();
        v.animation.speed = 0.6;

        for (const url of urls) {
          if (disposed) return;
          try {
            await v.loadSkin(url);

            return;
          } catch {
            // Try the next skin provider.
          }
        }

        if (!disposed) {
          setFailed(true);
        }
      } catch {
        if (!disposed) {
          setFailed(true);
        }
      }
    }).catch(() => { if (!disposed) setFailed(true); });

    return () => {
      disposed = true;
      observer?.disconnect();

      viewer.current?.v.dispose();
      viewer.current = null;
    };
  }, [name, failed]);

  if (failed) {
    return (
      <div className="mx-auto flex aspect-square w-full max-w-40 items-center justify-center rounded-xl bg-ink/40 text-xs text-muted-foreground sm:max-w-56">
        Skin unavailable
      </div>
    );
  }

  return (
    <div className="relative mx-auto aspect-square w-full max-w-40 overflow-hidden sm:max-w-56">
      <canvas
        ref={ref}
        aria-label={`${name}'s 3D Minecraft skin`}
        draggable={false}
        onDragStart={(e) => e.preventDefault()}
        className={`pointer-events-none h-full w-full select-none drop-shadow-[0_12px_14px_rgb(0_0_0/0.55)] ${
          flip ? "-scale-x-100" : ""
        }`}
      />
    </div>
  );
}

function Page() {
  const { a, b } = Route.useSearch();
  const navigate = Route.useNavigate();

  const [ta, setA] = useState(a ?? "");
  const [tb, setB] = useState(b ?? "");

  const qa = usePlayer(a);
  const qb = usePlayer(b);

  const pa = qa.data?.profile.ok ? qa.data.profile : null;
  const pb = qb.data?.profile.ok ? qb.data.profile : null;

  let winsA = 0;
  let winsB = 0;

  const rows =
    pa && pb
      ? ROWS.map((r) => {
          const va = pa.data.raw[r.key];
          const vb = pb.data.raw[r.key];

          const aWins =
            va !== vb &&
            (r.lowerWins ? va < vb : va > vb);

          const bWins = va !== vb && !aWins;

          if (aWins) winsA++;
          if (bWins) winsB++;

          return {
            ...r,
            va,
            vb,
            aWins,
            bWins,
          };
        })
      : [];

  const fmt = (
    r: (typeof ROWS)[number],
    v: number,
  ) =>
    r.fmt
      ? r.fmt(v)
      : v.toLocaleString();

  const diff = (
    r: (typeof ROWS)[number],
    d: number,
  ) =>
    `${d > 0 ? "+" : ""}${
      r.fmt
        ? r
            .fmt(Math.abs(d))
            .replace(/^/, d < 0 ? "-" : "")
        : d.toLocaleString()
    }`;

  return (
    <>
      <PageHeader
        eyebrow="Head to head"
        title="Compare players"
      >
        Pick two survivors and see who comes out on top.
      </PageHeader>

      <form
        className="tile mb-4 grid sm:flex items-center gap-2 p-4"
        onSubmit={(e) => {
          e.preventDefault();

          navigate({
            search: {
              a: ta || undefined,
              b: tb || undefined,
            },
          });
        }}
      >
        <PlayerSearchInput
          value={ta}
          onChange={setA}
          exclude={tb}
          label="First player"
          placeholder="First player"
        />

        <span className="hidden sm:block font-mc text-crimson">
          VS
        </span>

        <PlayerSearchInput
          value={tb}
          onChange={setB}
          exclude={ta}
          label="Second player"
          placeholder="Second player"
        />

        <Button
          type="submit"
          className="btn-soft font-mc"
          disabled={!ta || !tb}
        >
          Fight
        </Button>
      </form>

      {!a || !b ? (
        <StateBox empty="Enter two usernames to compare them." />
      ) : qa.isLoading || qb.isLoading ? (
        <div className="tile h-96 animate-pulse" />
      ) : !pa || !pb ? (
        <StateBox error="not_found">
          <p className="mt-2">
            Could not find {!pa ? a : b}.{" "}
            <Link
              to="/players"
              className="text-crimson"
            >
              Browse players
            </Link>
          </p>
        </StateBox>
      ) : (
        <section className="tile rise p-4 sm:p-6">
          <SampleNote
            show={!!(pa.mock || pb.mock)}
            className="mb-4"
          />

          <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-1 sm:gap-4 text-center [overflow-wrap:anywhere]">
            {[pa.data, pb.data].map((p, i) => {
              const arch = ARCHETYPES[classifyArchetype(p.raw).id];
              const foe = nemesis(p.raw);
              const won = i === 0 ? winsA > winsB : winsB > winsA;
              return (
                <Link
                  key={p.name}
                  to="/players/$name"
                  params={{ name: p.name }}
                  draggable={false}
                  onDragStart={(e) => e.preventDefault()}
                  className={`group min-w-0 select-none ${
                    i === 1 ? "order-3" : ""
                  }`}
                >
                  <Skin3D
                    name={p.name}
                    flip={i === 1}
                  />

                  <p className={`mt-2 truncate font-mc text-lg group-hover:text-crimson sm:text-2xl ${i === 0 ? "text-crimson" : "text-[#38bdf8]"} ${won ? "" : "opacity-80"}`}>
                    {p.name}
                  </p>

                  <p className="mt-1 flex items-center justify-center gap-1.5 font-mc text-[11px] uppercase tracking-wider text-muted-foreground">
                    <McIcon name={arch.icon} size={14} className="mc-icon" />
                    The {arch.label}
                  </p>

                  <p className="font-mono text-xs text-muted-foreground">
                    {i === 0 ? winsA : winsB} stats won
                  </p>

                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {foe
                      ? (
                        <>
                          Nemesis: <span className="capitalize">{foe.name}</span> ×{foe.count.toLocaleString()}
                        </>
                      )
                      : "No mob nemesis yet"}
                  </p>
                </Link>
              );
            })}

            <span className="order-2 self-center font-mc text-lg sm:text-3xl text-crimson">
              VS
            </span>
          </div>

          <p className="mt-4 text-center font-mc text-sm text-muted-foreground">
            {winsA === winsB
              ? "Dead even. Settle it on the server."
              : `${
                  winsA > winsB
                    ? pa.data.name
                    : pb.data.name
                } takes it ${Math.max(
                  winsA,
                  winsB,
                )} to ${Math.min(
                  winsA,
                  winsB,
                )}.`}
          </p>

          {(winsA > 0 || winsB > 0) && (
            <div className="mx-auto mt-3 flex h-2 max-w-3xl gap-0.5 overflow-hidden rounded-full">
              <span className="h-full bg-crimson" style={{ width: `${(winsA / (winsA + winsB)) * 100}%` }} />
              <span className="h-full" style={{ width: `${(winsB / (winsA + winsB)) * 100}%`, background: "#38bdf8" }} />
            </div>
          )}

          <CombatRadar rows={rows} a={pa.data.name} b={pb.data.name} />

          <div className="mx-auto mt-6 max-w-3xl space-y-3">
            {rows.map((r) => {
              const t = Math.abs(r.va) + Math.abs(r.vb) || 1;
              const sa = r.lowerWins ? Math.abs(r.vb) / t : Math.abs(r.va) / t;
              return (
                <div key={r.key} className="text-sm">
                  <div className="grid grid-cols-2 items-center gap-x-2 gap-y-1 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] [overflow-wrap:anywhere]">
                    <span className={`flex flex-wrap items-center sm:justify-end gap-1 font-mono ${r.aWins ? "font-bold text-crimson" : "text-muted-foreground opacity-60"}`}>
                      {r.aWins && <span className="text-[10px] text-live">{diff(r, r.va - r.vb)}</span>}
                      {r.aWins && <span aria-label="Winner">👑</span>}
                      {fmt(r, r.va)}
                    </span>
                    <span className="max-sm:order-first max-sm:col-span-2 sm:w-32 text-center text-xs uppercase tracking-wider text-muted-foreground">{r.label}</span>
                    <span className={`flex flex-wrap items-center max-sm:justify-end gap-1 font-mono ${r.bWins ? "font-bold text-[#38bdf8]" : "text-muted-foreground opacity-60"}`}>
                      {fmt(r, r.vb)}
                      {r.bWins && <span aria-label="Winner">👑</span>}
                      {r.bWins && <span className="text-[10px] text-live">{diff(r, r.vb - r.va)}</span>}
                    </span>
                  </div>
                  <div className="mt-1.5 flex h-2 gap-0.5 overflow-hidden rounded-sm bg-ink">
                    <span className={`h-full bg-crimson transition-[width] duration-700 ${r.aWins ? "" : "opacity-30"}`} style={{ width: `${sa * 100}%` }} />
                    <span className={`h-full flex-1 ${r.bWins ? "" : "opacity-30"}`} style={{ background: "#38bdf8" }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}

const AXES = ["kills", "kdr", "mobKills", "damageDealt", "deaths", "damageTaken"] as const;
function CombatRadar({ rows, a, b }: { rows: { key: string; label: string; va: number; vb: number; lowerWins?: boolean }[]; a: string; b: string }) {
  const ax = AXES.map((k) => rows.find((r) => r.key === k)).filter(Boolean) as typeof rows;
  if (ax.length < 3) return null;
  const C = 110, R = 85;
  const pt = (i: number, f: number) => { const t = (i / ax.length) * Math.PI * 2 - Math.PI / 2; return `${C + Math.cos(t) * R * f},${C + Math.sin(t) * R * f}`; };
  const score = (r: (typeof ax)[number], v: number) => { const m = Math.max(r.va, r.vb) || 1; const n = Math.max(0.08, v / m); return r.lowerWins ? Math.max(0.08, 1.08 - n) : n; };
  const poly = (side: "va" | "vb") => ax.map((r, i) => pt(i, score(r, r[side]))).join(" ");
  return (
    <div className="mx-auto mt-6 max-w-sm">
      <p className="eyebrow mb-2 text-center">Combat radar</p>
      <svg viewBox="0 0 220 220" className="w-full" role="img" aria-label={`Combat radar: ${a} vs ${b}`}>
        {[0.33, 0.66, 1].map((f) => <polygon key={f} points={ax.map((_, i) => pt(i, f)).join(" ")} fill="none" stroke="currentColor" className="text-hair" />)}
        <polygon points={poly("va")} className="fill-crimson/25 stroke-crimson" strokeWidth={2} />
        <polygon points={poly("vb")} fill="#38bdf833" stroke="#38bdf8" strokeWidth={2} />
        {ax.map((r, i) => { const [x, y] = pt(i, 1.2).split(",").map(Number); return <text key={r.key} x={x} y={y} textAnchor="middle" dominantBaseline="middle" className="fill-muted-foreground text-[8px] uppercase">{r.label}</text>; })}
      </svg>
      <p className="flex flex-wrap justify-center gap-4 text-xs [overflow-wrap:anywhere]"><span className="text-crimson">■ {a}</span><span style={{ color: "#38bdf8" }}>■ {b}</span></p>
    </div>
  );
}
