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
  validateSearch: z.object({ stat: z.enum(ids).optional() }),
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
  const { stat } = Route.useSearch();
  const navigate = Route.useNavigate();
  const active = (stat ?? "playerkills") as (typeof LEADERBOARDS)[number]["id"];
  const [period, setPeriod] = useState<(typeof PERIODS)[number]["id"]>("all_time");
  return (
    <>
      <label className="mb-4 flex flex-wrap items-center gap-3 font-mc">
        All statistics
        <select
          className="rounded-lg border border-hair bg-ink p-2"
          value={active}
          onChange={(event) => navigate({ search: { stat: event.target.value } })}
        >
          {LEADERBOARDS.map((board) => (
            <option key={board.id} value={board.id}>
              {board.label}
            </option>
          ))}
        </select>
      </label>
      <div className="no-scrollbar -mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pt-2 pb-2">
        {LEADERBOARDS.map((l) => {
          const icon = ICONS[l.id] ?? "diamond_sword";
          const on = active === l.id;
          return (
            <Button
              variant="outline"
              key={l.id}
              aria-pressed={on}
              onClick={() => navigate({ search: { stat: l.id } })}
              className={`btn-soft group flex h-[104px] min-w-[112px] flex-1 flex-col items-center gap-2 rounded-lg border px-3 py-3 shadow-none hover:bg-ink hover:text-foreground ${
                on
                  ? "border-crimson/70 bg-ink"
                  : "border-hair/50 bg-ink/80 hover:border-hair hover:bg-ink"
              }`}
            >
              <McIcon name={icon} size={36} className="mc-icon mc-icon-hover" />
              <span
                className={`font-mc text-xs tracking-wide uppercase transition-colors duration-300 ease-in-out ${on ? "text-foreground" : "text-muted-foreground"}`}
              >
                {l.label}
              </span>
              <span
                className={`h-0.5 rounded-full transition-all duration-300 ease-in-out ${on ? "w-8 bg-crimson" : "w-0 bg-hair group-hover:w-4"}`}
              />
            </Button>
          );
        })}
      </div>

      <section className="tile p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <span className="eyebrow">
            {LEADERBOARDS.find((l) => l.id === active)?.label} · Top 25
          </span>
          <div className="flex gap-1 rounded-lg border border-hair/70 p-1 text-xs">
            {PERIODS.filter((p) => !allTimeOnly || p.id === "all_time").map((p) => (
              <button
                key={p.id}
                onClick={() => setPeriod(p.id)}
                className={`rounded-md px-3 py-1 ${period === p.id ? "bg-crimson font-medium text-crimson-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                {p.l}
              </button>
            ))}
          </div>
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
            podium
            title={`Top ${LEADERBOARDS.find((l) => l.id === active)?.label ?? ""}`}
            icon={ICONS[active]}
          />
        )}
      </section>
    </>
  );
}
