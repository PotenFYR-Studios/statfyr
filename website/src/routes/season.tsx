import { useState } from "react";
import { CountUp } from "@/components/count-up";
import { createFileRoute } from "@tanstack/react-router";
import { socialMeta } from "@/lib/seo";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getServerSummary, getServerTotals, getWorldCounters } from "@/lib/statfyr.functions";
import { CopyIp, PageHeader, SampleNote, StateBox } from "@/components/site-ui";
import { ItemSprite } from "@/components/item-sprite";
import { SITE } from "@/lib/site";
import { SEASON_PAGE } from "@/lib/sitedata";

const T = () => SITE.season + " | " + SITE.name;
const D = () => SITE.intro;

export const Route = createFileRoute("/season")({
  head: () => ({
    meta: [
      { title: T() },
      { name: "description", content: D() },
      { property: "og:title", content: T() },
      { property: "og:description", content: D() },
      { property: "og:type", content: "website" },
      ...socialMeta(T(), `${D()} Join at ${SITE.serverIp}.`, "/season"),
    ],
  }),
  component: Page,
});

function Page() {
  const fn = useServerFn(getServerSummary);
  const q = useQuery({ queryKey: ["summary"], queryFn: () => fn(), staleTime: 60_000 });
  const summary = q.data?.ok ? q.data.data : null;
  const totals = useServerFn(getServerTotals);
  const fallback = useQuery({
    queryKey: ["server-totals"],
    queryFn: () => totals(),
    staleTime: 300_000,
    enabled:
      !!summary &&
      !!q.data?.ok &&
      !q.data.mock &&
      (summary.diamonds_mined == null || summary.player_kills == null),
  });
  const old = fallback.data;
  const t = !old
    ? summary
    : {
        player_kills: old.playerKills,
        mob_kills: old.mobKills,
        blocks_mined: old.blocksMined,
        deaths: old.deaths,
        items_crafted: old.itemsCrafted,
        chests_opened: old.chests,
        distance_traveled: old.distanceKm * 100000,
        diamonds_mined: old.diamondsMined,
        ...summary,
      };
  const milestones = t
    ? [
        { k: "Jumps", v: t.jumps, id: "slime_ball", kind: "item" as const },
        { k: "All kills", v: t.kills, id: "iron_sword", kind: "item" as const },
        { k: "Diamonds mined", v: t.diamonds_mined, id: "diamond", kind: "item" as const },
        { k: "Blocks mined", v: t.blocks_mined, id: "diamond_pickaxe", kind: "item" as const },
        { k: "Mobs slain", v: t.mob_kills, id: "zombie", kind: "mob" as const },
        { k: "Player kills", v: t.player_kills, id: "diamond_sword", kind: "item" as const },
        { k: "Player deaths", v: t.deaths, id: "skeleton", kind: "mob" as const },
        { k: "Items crafted", v: t.items_crafted, id: "crafting_table", kind: "item" as const },
        { k: "Chests opened", v: t.chests_opened, id: "barrel", kind: "item" as const },
        {
          k: "Km traveled",
          v: t.distance_traveled == null ? undefined : Math.round(t.distance_traveled / 100000),
          id: "iron_boots",
          kind: "item" as const,
        },
      ].filter((m) => m.v != null)
    : [];
  const r = q.data;
  const s = r?.ok ? r.data : null;
  const hours =
    s?.total_playtime_seconds != null
      ? Math.round(s.total_playtime_seconds / 3600).toLocaleString()
      : null;
  const stats = s
    ? [
        ["Online now", s.online],
        ["Weekly peak", s.peak_week],
        ["Monthly peak", s.peak_month],
        ["Average online", s.average_concurrent?.toFixed(1)],
        ["Unique today", s.unique_players_today],
        ["Unique this month", s.unique_players_month],
        ["New today", s.new_players_today],
        ["Returning today", s.returning_players_today],
        ["Sessions per day", s.sessions_per_day?.toFixed(1)],
        [
          "Average session",
          s.average_session_seconds == null
            ? null
            : Math.round(s.average_session_seconds / 60) + " min",
        ],
        ["Total players", s.total_players],
        ["Peak online", s.peak_all_time],
        ["Players this week", s.unique_players_week],
        ["Sessions played", s.sessions_total],
        ["Hours played", hours],
        ["Peak today", s.peak_today],
      ].filter(([, v]) => v != null)
    : [];

  return (
    <>
      <PageHeader eyebrow={SITE.season} title={SITE.tagline}>
        {SEASON_PAGE.intro}
      </PageHeader>
      <div className="grid gap-4 lg:grid-cols-12">
        <section className="tile p-4 sm:p-6 lg:col-span-5">
          <span className="eyebrow">The world</span>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {SEASON_PAGE.facts.map((f) => (
              <Fact key={f.k} v={f.v} k={f.k} />
            ))}
          </div>
          <div className="mt-6">
            <CopyIp />
          </div>
        </section>
        <section className="tile p-4 sm:p-6 lg:col-span-7">
          <span className="eyebrow">Community rules</span>
          <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
            {SITE.rules.slice(0, 4).map((rule) => (
              <li key={rule.title} className="border-l-2 border-crimson pl-3">
                <b>{rule.title}</b> {rule.text}
              </li>
            ))}
          </ul>
        </section>
        <section className="tile p-4 sm:p-6 lg:col-span-12">
          <span className="eyebrow">Season in numbers</span>
          <div className="mt-4">
            {q.isLoading ? (
              <div className="h-24 animate-pulse rounded-lg bg-hair/30" />
            ) : !r || !r.ok ? (
              <StateBox error={r && !r.ok ? r.error : "unavailable"} />
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {stats.map(([k, v]) => (
                  <Fact
                    key={String(k)}
                    v={typeof v === "number" ? v.toLocaleString() : String(v)}
                    k={String(k)}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
        <section className="tile p-4 sm:p-6 lg:col-span-12">
          <span className="eyebrow">Community milestones</span>
          <p className="mt-1 text-xs text-muted-foreground">
            All-time totals across tracked players.
          </p>
          <div className="mt-4">
            {q.isLoading || (fallback.isLoading && !milestones.length) ? (
              <div className="h-24 animate-pulse rounded-lg bg-hair/30" />
            ) : !milestones.length ? (
              <StateBox error="unavailable" />
            ) : (
              <>
                <SampleNote show={!!(q.data?.ok && q.data.mock)} className="mb-3" />
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {milestones.map((m) => (
                    <div
                      key={m.k}
                      className="flex min-w-0 flex-col items-start gap-2 rounded-xl border border-hair/70 bg-ink/50 p-3 md:flex-row md:items-center"
                    >
                      <ItemSprite id={m.id} kind={m.kind} size={32} />
                      <div className="min-w-0 max-w-full">
                        <p className="font-mono text-lg sm:text-2xl [overflow-wrap:anywhere]">{m.v?.toLocaleString()}</p>
                        <p className="text-xs text-muted-foreground">{m.k}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>
        <WorldCounters />
      </div>
    </>
  );
}

function Fact({ v, k }: { v: string; k: string }) {
  return (
    <div className="rounded-xl border border-hair/70 bg-ink/50 p-4">
      <p className="font-mono text-lg sm:text-2xl [overflow-wrap:anywhere]">
        <CountUp value={v} />
      </p>
      <p className="text-xs text-muted-foreground">{k}</p>
    </div>
  );
}

const categories = { mined: "Blocks mined", picked_up: "Items picked up", dropped: "Items dropped" };

function WorldCounters() {
  const [category, setCategory] = useState<keyof typeof categories>("mined");
  const [q, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const get = useServerFn(getWorldCounters);
  const { data, isLoading } = useQuery({
    queryKey: ["world-counters", category, q, page],
    queryFn: () => get({ data: { category, q, page } }),
    refetchInterval: query => query.state.data && "pending" in query.state.data ? 3000 : false,
    staleTime: 60_000,
  });
  const result = data && "values" in data ? data : null;
  const pages = result ? Math.ceil(result.total / result.limit) : 0;
  return (
    <section id="counters" className="tile scroll-mt-24 p-4 sm:p-6 lg:col-span-12">
      <h2 className="font-mc text-lg">World counters</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Lifetime totals from saved player stats. Zero means no recorded activity for this ID.
      </p>
      <div className="my-4 flex flex-wrap gap-2">
        <select aria-label="Counter category" value={category} onChange={e => {
          setCategory(e.target.value as keyof typeof categories);
          setPage(1);
        }} className="rounded-lg border border-hair bg-ink p-2 max-sm:w-full">
          {Object.entries(categories).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <form className="flex min-w-0 flex-1 gap-2" onSubmit={e => {
          e.preventDefault();
          setQuery(String(new FormData(e.currentTarget).get("q")).trim().toLowerCase().replaceAll(" ", "_"));
          setPage(1);
        }}>
          <input name="q" type="search" aria-label="Search world counters" placeholder="Block or item"
            maxLength={64} pattern="[A-Za-z0-9_ ]*" className="min-w-0 flex-1 rounded-lg border border-hair bg-ink/60 px-3 py-2" />
          <button className="rounded-lg bg-crimson px-3 py-2 text-sm font-semibold text-crimson-foreground">Search</button>
        </form>
      </div>
      {result ? <>
        <p className="mb-3 text-xs text-muted-foreground" role="status">
          {result.total.toLocaleString()} matches · Updated {new Date(result.updated_at).toLocaleTimeString()}
          {result.skipped > 0 && " · Partial totals, unreadable files skipped: " + result.skipped}
        </p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Object.entries(result.values).map(([id, value]) => (
            <div key={id} className="flex items-center gap-3 rounded-lg border border-hair/60 bg-ink/50 p-3 text-sm">
              <ItemSprite id={id} kind="item" size={24} />
              <span className="min-w-0 capitalize [overflow-wrap:anywhere]">{id.replaceAll("_", " ")}</span>
              <span className="ml-auto font-mono tabular-nums">{value.toLocaleString()}</span>
            </div>
          ))}
        </div>
        {pages > 1 && <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <button disabled={page === 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-hair p-2 disabled:opacity-40">Previous</button>
          <span>{page} / {pages}</span>
          <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="rounded-lg border border-hair p-2 disabled:opacity-40">Next</button>
        </div>}
      </> : <p role="status" className="text-sm text-muted-foreground">
        {isLoading || data ? "Reading saved world statistics…" : "World counters are unavailable."}
      </p>}
    </section>
  );
}
