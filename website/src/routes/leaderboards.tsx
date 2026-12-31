import { SITE } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { socialMeta } from "@/lib/seo";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getHealth } from "@/lib/statfyr.functions";
import { z } from "zod";
import { McIcon, type McIconName } from "@/components/mc-icons";
import { LeaderboardList } from "@/components/leaderboard-list";
import { Button } from "@/components/ui/button";
import { LEADERBOARDS } from "@/lib/site";

const T = () => "Leaderboards | " + SITE.name + " " + SITE.season;
const D = () =>
  "Top players on " +
  SITE.name +
  " by kills, playtime, blocks mined, K/D and more, live from the server.";
const ids = LEADERBOARDS.map((l) => l.id) as [string, ...string[]];

export const Route = createFileRoute("/leaderboards")({
  validateSearch: z.object({ stat: z.enum(ids).optional(), period: z.enum(["all_time", "monthly", "weekly", "daily"]).optional() }),
  head: () => ({
    meta: [
      { title: T() },
      { name: "description", content: D() },
      { property: "og:title", content: T() },
      { property: "og:description", content: D() },
      { property: "og:type", content: "website" },
      ...socialMeta(T(), `${D()} Join at ${SITE.serverIp}.`, "/leaderboards"),
    ],
  }),
  component: Page,
});

const PERIODS = [
  { id: "all_time", l: "All time" },
  { id: "monthly", l: "Month" },
  { id: "weekly", l: "Week" },
  { id: "daily", l: "Today" },
] as const;

const ICONS: Record<string, McIconName> = {
  playerkills: "diamond_sword",
  playtime: "clock",
  blocks_mined: "diamond_pickaxe",
  deaths: "skeleton_skull",
  kdr: "bow",
  mob_kills: "bone",
  distance_traveled: "iron_boots",
  items_crafted: "crafting_table",
};

function Page() {
  const health = useServerFn(getHealth);
  const { data } = useQuery({ queryKey: ["health"], queryFn: () => health(), staleTime: 30_000 });
  const allTimeOnly = data?.ok && data.data.all_time_only;
  const { stat, period = "all_time" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const active = (stat ?? "playerkills") as (typeof LEADERBOARDS)[number]["id"];
  const [compact, setCompact] = useState(false);
  const [filter, setFilter] = useState("");
  return (
    <>
      <label className="mb-3 flex items-center justify-between gap-2 font-mc text-sm sm:text-lg">
        Leaderboards
        <select
          aria-label="Statistic" className="min-w-0 max-w-[52%] rounded-lg border border-hair bg-ink p-2 text-sm"
          value={active}
          onChange={(event) => navigate({ search: { period, stat: event.target.value } })}
        >
          {LEADERBOARDS.map((board) => (
            <option key={board.id} value={board.id}>
              {board.label}
            </option>
          ))}
        </select>
      </label>
      <div className="mb-4 grid grid-cols-4 gap-1.5 sm:grid-cols-8 sm:gap-2">
        {LEADERBOARDS.slice(0, 8).map((l) => {
          const icon = ICONS[l.id] ?? "diamond_sword";
          const on = active === l.id;
          return (
            <Button
              variant="outline"
              key={l.id}
              aria-pressed={on}
              onClick={() => navigate({ search: { period, stat: l.id } })}
              className={`btn-soft group flex h-auto min-w-0 flex-col items-center gap-1 rounded-lg border px-0 py-2 shadow-none hover:bg-ink hover:text-foreground ${
                on
                  ? "border-crimson/70 bg-ink"
                  : "border-hair/50 bg-ink/80 hover:border-hair hover:bg-ink"
              }`}
            >
              <McIcon name={icon} size={26} className="mc-icon mc-icon-hover" />
              <span
                className={`text-xs font-medium transition-colors duration-300 ease-in-out ${on ? "text-foreground" : "text-muted-foreground"}`}
              >
                {l.label}
              </span>
            </Button>
          );
        })}
      </div>

      <section className="tile p-3 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <span className="eyebrow">
            {LEADERBOARDS.find((l) => l.id === active)?.label} · Top 25
          </span>
          {!allTimeOnly && <div className="grid grid-cols-4 max-sm:w-full rounded-lg border border-hair/70 p-1 text-xs">
            {PERIODS.map((p) => (
              <button
                key={p.id}
                aria-pressed={period === p.id}
                onClick={() => navigate({ search: { stat, period: p.id } })}
                className={`rounded-md sm:px-3 py-2 ${period === p.id ? "bg-crimson font-medium text-crimson-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                {p.l}
              </button>
            ))}
          </div>}
        </div>
        <div className="mb-4 flex items-center gap-2">
          <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)}
            aria-label="Find player in top 25" placeholder="Find in top 25…"
            className="min-w-0 flex-1 rounded-lg border border-hair bg-ink/60 px-3 py-2 sm:text-sm" />
          <button aria-pressed={compact} onClick={() => setCompact(!compact)}
            className="rounded-lg border border-hair px-3 py-2.5 text-xs aria-pressed:border-crimson aria-pressed:text-crimson">
            Compact
          </button>
        </div>
        {allTimeOnly && ["balance", "active_time", "afk_time"].includes(active) ? (
          <p className="py-6 text-muted-foreground">
            This metric requires the server plugin. The mod tracks session counts and playtime.
          </p>
        ) : (
          <LeaderboardList
            stat={active}
            period={allTimeOnly ? "all_time" : period}
            limit={25}
            podium={!compact}
            filter={filter}
            title={`Top ${LEADERBOARDS.find((l) => l.id === active)?.label ?? ""}`}
            icon={ICONS[active]}
          />
        )}
      </section>
    </>
  );
}
