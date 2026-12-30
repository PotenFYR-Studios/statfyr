import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import hero from "@/assets/hero.jpg";
import { CopyIp } from "@/components/site-ui";
import { NewsCard } from "@/components/news-card";
import { ServerStatus } from "@/components/server-status";
import { LeaderboardList } from "@/components/leaderboard-list";
import { SITE } from "@/lib/site";
import { CreatorCard } from "@/components/creator-card";
import { HOME_PAGE, NEWS, CREATORS, RULES_PAGE } from "@/lib/sitedata";
import { socialMeta } from "@/lib/seo";
import { getCreatorProfile } from "@/lib/creator.functions";

const TITLE = () => SITE.name + " " + SITE.season + " | " + SITE.tagline;
const DESC = () => SITE.intro;

export const Route = createFileRoute("/")({
  loader: () =>
    Promise.all(
      (SITE.showCreators ? CREATORS : []).map(async (creator) => ({
        channelId: creator.channelId,
        profile: await getCreatorProfile({ data: { channelId: creator.channelId } }),
      })),
    ),
  head: () => ({
    meta: [
      { title: TITLE() },
      { name: "description", content: DESC() },
      { property: "og:title", content: TITLE() },
      { property: "og:description", content: DESC() },
      { property: "og:type", content: "website" },
      ...socialMeta(TITLE(), `${DESC()} Join at ${SITE.serverIp}.`, "/"),
    ],
  }),
  component: Index,
});

const TABS = [
  { id: "playerkills", label: "Kills" },
  { id: "playtime", label: "Playtime" },
  { id: "blocks_mined", label: "Mined" },
  { id: "deaths", label: "Deaths" },
] as const;

function Index() {
  const creatorProfile = Route.useLoaderData();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>(SITE.defaultBoard);
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const paused = useRef(false);

  useEffect(() => {
    if (
      !SITE.showLeaderboard ||
      !SITE.cycleSeconds ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const id = window.setInterval(() => {
      if (paused.current) return;
      setTab((cur) => TABS[(TABS.findIndex((t) => t.id === cur) + 1) % TABS.length]!.id);
    }, SITE.cycleSeconds * 1000);
    return () => window.clearInterval(id);
  }, []);

  const links = [SITE.showRules, SITE.showFaq, SITE.showCommunity].filter(Boolean).length;
  const linkWidth =
    links === 3 ? "lg:col-span-4" : links === 2 ? "lg:col-span-6" : "lg:col-span-12";
  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {SITE.announcement && (
        <p className="tile break-words border-l-4 border-l-crimson px-5 py-3 lg:col-span-12">
          {SITE.announcement}
        </p>
      )}
      <section
        className={
          "tile rise relative overflow-hidden " +
          (SITE.showSearch || SITE.showStatus ? "lg:col-span-8 lg:row-span-2" : "lg:col-span-12")
        }
      >
        <img
          src={SITE.hero || hero}
          alt=""
          width={1600}
          height={912}
          style={{ opacity: SITE.heroOpacity / 100 }}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/75 to-transparent" />
        <div className="absolute inset-0 pixel-grid opacity-40 [mask-image:linear-gradient(to_right,black,transparent_70%)]" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 size-80 rounded-full blur-3xl red-glow" />
        <div className="relative flex h-full min-h-[460px] flex-col justify-between p-8">
          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-live/45 bg-live/12 px-3 py-1 font-mc text-[11px] uppercase tracking-wider text-live">
            {SITE.season} · {SITE.gameMode}
          </div>
          <div>
            <h1 className="max-w-[14ch] break-words text-5xl font-bold leading-[0.92] tracking-tight sm:text-7xl">
              {SITE.tagline}
            </h1>
            <p className="mt-5 max-w-[42ch] text-[15px] leading-relaxed text-muted-foreground">
              {HOME_PAGE.intro}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to="/faq"
                hash="join"
                className="flex items-center gap-2 rounded-xl bg-crimson px-6 py-3 text-sm font-semibold text-crimson-foreground shadow-[0_10px_30px_-10px_var(--crimson)] transition-colors hover:bg-crimson/85"
              >
                {SITE.joinLabel}
              </Link>
              <CopyIp />
            </div>
          </div>
        </div>
      </section>

      {SITE.showStatus && (
        <section
          className={
            "tile tile-lift rise p-6 " +
            (SITE.showStatus && SITE.showSearch ? "lg:col-span-4" : "lg:col-span-4 lg:row-span-2")
          }
          style={{ animationDelay: "60ms" }}
        >
          <ServerStatus />
        </section>
      )}

      {SITE.showSearch && (
        <section
          className={
            "tile tile-lift rise p-6 " +
            (SITE.showStatus && SITE.showSearch ? "lg:col-span-4" : "lg:col-span-4 lg:row-span-2")
          }
          style={{ animationDelay: "120ms" }}
        >
          <span className="eyebrow">Find a player</span>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigate({ to: "/players", search: { q: search.trim() } });
            }}
            className="mt-4 flex items-center gap-3 rounded-xl border border-hair/80 bg-ink/60 px-4 py-2"
          >
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value.replace(/[^A-Za-z0-9_]/g, ""))}
              maxLength={16}
              placeholder="Search username…"
              aria-label="Search username"
              className="w-full bg-transparent py-1 font-mono text-sm outline-none placeholder:text-muted-foreground"
            />
            <button className="rounded-md bg-hair/80 px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Go
            </button>
          </form>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              to="/players"
              search={{ online: true }}
              className="rounded-lg border border-hair/70 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              Online now
            </Link>
            <Link
              to="/players"
              className="rounded-lg border border-hair/70 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              All players
            </Link>
            <Link
              to="/leaderboards"
              className="rounded-lg border border-hair/70 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              Top 25
            </Link>
          </div>
        </section>
      )}

      {SITE.showLeaderboard && (
        <section
          className={
            "tile tile-lift rise p-6 " +
            (SITE.showWorld && SITE.showLeaderboard ? "lg:col-span-7" : "lg:col-span-12")
          }
          style={{ animationDelay: "180ms" }}
          onPointerEnter={() => {
            paused.current = true;
          }}
          onPointerLeave={() => {
            paused.current = false;
          }}
          onFocusCapture={() => {
            paused.current = true;
          }}
          onBlurCapture={() => {
            paused.current = false;
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link to="/leaderboards" className="eyebrow hover:text-foreground">
              Leaderboards →
            </Link>
            <div className="flex gap-1 rounded-lg border border-hair/70 p-1 text-xs">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`rounded-md px-3 py-1 transition-colors ${tab === t.id ? "bg-crimson font-medium text-crimson-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div key={tab} className="page-in mt-4">
            <LeaderboardList stat={tab} limit={SITE.boardRows} />
          </div>
        </section>
      )}

      {SITE.showWorld && (
        <section
          className={
            "tile tile-lift rise p-6 " +
            (SITE.showWorld && SITE.showLeaderboard ? "lg:col-span-5" : "lg:col-span-12")
          }
          style={{ animationDelay: "240ms" }}
        >
          <Link to="/season" className="eyebrow hover:text-foreground">
            Season Facts →
          </Link>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Fact v={SITE.spawn} k="World spawn" />
            <Fact v={SITE.border} k="World border" />
            <Fact v={SITE.season} k="Current season" />
            <Fact v={SITE.gameMode} k="Game mode" />
          </div>
        </section>
      )}

      {SITE.showRules && (
        <section
          className={"tile tile-lift rise p-6 " + linkWidth}
          style={{ animationDelay: "300ms" }}
        >
          <Link to="/rules" className="eyebrow hover:text-foreground">
            Rules · quick read →
          </Link>
          <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
            {RULES_PAGE.rules.slice(0, 3).map((r, i) => (
              <li
                key={r.title}
                className={`border-l-2 pl-3 ${["border-crimson", "border-cyan", "border-ember"][i]}`}
              >
                {(r.text.split(". ")[0] ?? r.text).replace(/\.$/, "")}.
              </li>
            ))}
          </ul>
        </section>
      )}

      {SITE.showFaq && (
        <section
          className={"tile tile-lift rise p-6 " + linkWidth}
          style={{ animationDelay: "360ms" }}
        >
          <Link to="/faq" className="eyebrow hover:text-foreground">
            FAQ →
          </Link>
          <div className="mt-4 space-y-3 text-sm">
            <div className="border-t border-hair/60 pt-3">
              <p className="font-medium">How do I join?</p>
              <p className="text-xs text-muted-foreground">
                Copy the IP and add it in Multiplayer.
              </p>
            </div>
            <div className="border-t border-hair/60 pt-3">
              <p className="font-medium">Where's spawn?</p>
              <p className="text-xs text-muted-foreground">
                At {SITE.spawn}. World border · {SITE.border}.
              </p>
            </div>
          </div>
        </section>
      )}

      {SITE.showCommunity &&
        (SITE.discordUrl ? (
          <section className={"tile p-6 " + linkWidth}>
            <span className="eyebrow">Community</span>
            <p className="my-4">Meet other players on {SITE.name}.</p>
            <a className="text-crimson" href={SITE.discordUrl} target="_blank" rel="noreferrer">
              Join Discord ↗
            </a>
          </section>
        ) : (
          <section className={"tile p-6 " + linkWidth}>
            <span className="eyebrow">Player stats</span>
            <p className="my-4">See how two players compare.</p>
            <Link className="text-crimson" to="/players/compare">
              Compare players →
            </Link>
          </section>
        ))}
      {SITE.showNews && NEWS.length > 0 && (
        <section className="tile rise p-6 lg:col-span-12" style={{ animationDelay: "480ms" }}>
          <div className="flex items-end justify-between gap-3">
            <div>
              <span className="eyebrow">Latest news</span>
              <h2 className="mt-1 font-mc text-2xl">{SITE.newsHeading}</h2>
            </div>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {NEWS.map((post) => (
              <NewsCard key={post.slug} post={post} />
            ))}
          </div>
        </section>
      )}

      {SITE.showCreators && CREATORS.length > 0 && (
        <section
          className="tile rise relative overflow-hidden p-6 lg:col-span-12"
          style={{ animationDelay: "540ms" }}
        >
          <div className="pointer-events-none absolute -top-32 left-1/2 h-64 w-[600px] -translate-x-1/2 rounded-full blur-3xl red-glow opacity-20 breathe" />
          <div className="relative">
            <span className="eyebrow">Content creators</span>
            <h2 className="mt-1 font-mc text-2xl">{SITE.creatorsHeading}</h2>
          </div>
          <div className="relative mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {CREATORS.map((creator) => (
              <CreatorCard
                key={creator.channelId}
                creator={creator}
                profile={
                  creatorProfile.find((item) => item.channelId === creator.channelId)?.profile ??
                  null
                }
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Fact({ v, k }: { v: string; k: string }) {
  return (
    <div className="group rounded-xl border border-hair/70 bg-ink/50 p-4 transition-colors hover:border-crimson/50">
      <p className="font-mc text-2xl">{v}</p>
      <p className="text-xs text-muted-foreground">{k}</p>
    </div>
  );
}
