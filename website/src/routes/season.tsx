import { CountUp } from "@/components/count-up";
import { createFileRoute } from "@tanstack/react-router";
import { socialMeta } from "@/lib/seo";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getServerSummary, getServerTotals } from "@/lib/statfyr.functions";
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
        <section className="tile p-6 lg:col-span-5">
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
        <section className="tile p-6 lg:col-span-7">
          <span className="eyebrow">Community rules</span>
          <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
            {SITE.rules.slice(0, 4).map((rule) => (
              <li key={rule.title} className="border-l-2 border-crimson pl-3">
                <b>{rule.title}</b> {rule.text}
              </li>
            ))}
          </ul>
        </section>
        <section className="tile p-6 lg:col-span-12">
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
        <section className="tile p-6 lg:col-span-12">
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
                      className="flex items-center gap-3 rounded-xl border border-hair/70 bg-ink/50 p-4"
                    >
                      <ItemSprite id={m.id} kind={m.kind} size={32} />
                      <div>
                        <p className="font-mono text-2xl">{m.v?.toLocaleString()}</p>
                        <p className="text-xs text-muted-foreground">{m.k}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>
      </div>
    </>
  );
}

function Fact({ v, k }: { v: string; k: string }) {
  return (
    <div className="rounded-xl border border-hair/70 bg-ink/50 p-4">
      <p className="font-mono text-2xl">
        <CountUp value={v} />
      </p>
      <p className="text-xs text-muted-foreground">{k}</p>
    </div>
  );
}
