import { SITE } from "@/lib/site";
import { createFileRoute, Link } from "@tanstack/react-router";
import { socialMeta } from "@/lib/seo";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { z } from "zod";
import { getLeaderboard, getPlayers } from "@/lib/statfyr.functions";
import { Avatar, OnlineDot, SampleNote, StateBox } from "@/components/site-ui";
import { PlayerWheel, useWheelUnlock } from "@/components/player-wheel";

const T = () => "Player Directory | " + SITE.name + " " + SITE.season;
const D = () => "Search every player who has joined " + SITE.name + " " + SITE.season + " and open their full stats profile.";

export const Route = createFileRoute("/players/")({
  validateSearch: z.object({ sort: z.enum(["name", "playerkills", "mob_kills", "playtime", "blocks_mined", "kdr"]).optional(), q: z.string().optional(), online: z.boolean().optional(), page: z.number().int().min(1).optional() }),
  head: () => ({ meta: [{ title: T() }, { name: "description", content: D() }, { property: "og:title", content: T() }, { property: "og:description", content: D() }, { property: "og:type", content: "website" }, ...socialMeta(T(), `${D()} Join at ${SITE.serverIp}.`, "/players")] }),
  component: Page,
});

const SORTS = [{ id: "name", l: "A to Z" }, { id: "playerkills", l: "Kills" }, { id: "mob_kills", l: "Mob kills" }, { id: "playtime", l: "Playtime" }, { id: "blocks_mined", l: "Mined" }, { id: "kdr", l: "K/D" }] as const;

function Page() {
  const { q = "", online = false, page = 1, sort = "name" } = Route.useSearch();
  const [wheel, unlock] = useWheelUnlock();
  const tri = (e: React.MouseEvent) => { if (e.detail === 3) unlock(); };
  const lbFn = useServerFn(getLeaderboard);
  const lb = useQuery({
    queryKey: ["players-sorted", sort], enabled: sort !== "name",
    queryFn: () => lbFn({ data: { stat: sort as Exclude<typeof sort, "name">, period: "all_time", limit: 100, page: 1 } }),
  });
  const navigate = Route.useNavigate();
  const [text, setText] = useState(q);
  useEffect(() => {
    const t = setTimeout(() => { if (text !== q) navigate({ search: { q: text || undefined, online: online || undefined } }); }, 300);
    return () => clearTimeout(t);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  const fn = useServerFn(getPlayers);
  const query = useQuery({
    queryKey: ["players", q, online, page],
    queryFn: () => fn({ data: { search: q.replace(/[^A-Za-z0-9_]/g, ""), onlineOnly: online, page } }),
    placeholderData: keepPreviousData,
  });
  const r = query.data;
  const pages = r?.ok ? Math.max(1, Math.ceil(r.data.total / r.data.limit)) : 1;

  const sortBar = (
    <div className="no-scrollbar mb-4 flex items-center gap-1 overflow-x-auto rounded-lg border border-hair/70 p-1 text-xs">
      <span className="px-2 text-muted-foreground">Sort</span>
      {SORTS.map((o) => (
        <button key={o.id} onClick={() => navigate({ search: { sort: o.id === "name" ? undefined : o.id } })}
          className={`shrink-0 rounded-md px-3 py-1 font-mc ${sort === o.id ? "bg-crimson text-crimson-foreground" : "text-muted-foreground hover:text-foreground"}`}>{o.l}</button>
      ))}
      <Link to="/players/compare" className="ml-auto shrink-0 px-2 text-muted-foreground hover:text-crimson">Compare →</Link>
    </div>
  );

  if (sort !== "name") {
    const r2 = lb.data;
    const entries = r2?.ok ? r2.data.entries.filter((e) => e.name.toLowerCase().includes(text.toLowerCase()) && (!online || e.online)) : [];
    return (
      <section className="tile p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <span className="eyebrow cursor-default select-none" onClick={tri}>Players · by {SORTS.find((s) => s.id === sort)?.l}</span>
          <div className="flex flex-1 items-center justify-end gap-2">
          {wheel && entries.length > 0 && <PlayerWheel names={entries.map((e) => e.name)} />}
          <input value={text} onChange={(e) => setText(e.target.value.replace(/[^A-Za-z0-9_]/g, ""))} maxLength={16} placeholder="Filter username…" aria-label="Filter username"
            className="w-full min-w-0 flex-1 rounded-lg border border-hair/70 bg-ink/60 px-3 py-1.5 font-mono text-xs outline-none focus:border-crimson/60 sm:w-56 sm:flex-none" />
          </div>
        </div>
        {sortBar}
        {r2?.ok && <SampleNote show={r2.mock} className="mb-4" />}
        {lb.isLoading ? <div className="h-64 animate-pulse rounded-xl bg-hair/30" /> : !r2 || !r2.ok ? <StateBox error={r2 && !r2.ok ? r2.error : "unavailable"} /> : !entries.length ? <StateBox empty="No players match." /> : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {entries.map((e) => (
              <Link key={e.uuid} to="/players/$name" params={{ name: e.name }} className="flex items-center gap-4 rounded-xl border border-hair/50 bg-ink/60 px-4 py-3 transition-colors hover:border-hair hover:bg-ink">
                <span className={`w-8 font-mc text-sm ${e.rank <= 3 ? "text-crimson" : "text-muted-foreground"}`}>#{e.rank}</span>
                <Avatar name={e.name} />
                <div className="min-w-0"><p className="truncate text-sm font-medium">{e.name}</p>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><OnlineDot online={e.online} />{e.online ? "Online" : "Offline"}</p></div>
                <span className="ml-auto font-mono text-xs">{e.formatted ?? e.value.toLocaleString()}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="tile p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <span className="eyebrow cursor-default select-none" onClick={tri}>Players{r?.ok ? ` · ${r.data.total.toLocaleString()} total` : ""}</span>
        <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
          {wheel && r?.ok && r.data.players.length > 0 && <PlayerWheel names={r.data.players.map((p) => p.name)} />}
          <input value={text} onChange={(e) => setText(e.target.value.replace(/[^A-Za-z0-9_]/g, ""))} maxLength={16}
            placeholder="Search username…" aria-label="Search username"
            className="w-full min-w-0 rounded-lg border border-hair/70 bg-ink/60 px-3 py-1.5 font-mono text-xs outline-none focus:border-crimson/60 sm:w-56" />
          <div className="flex gap-1 rounded-lg border border-hair/70 p-1 text-xs">
            {[{ v: false, l: "All" }, { v: true, l: "Online" }].map((o) => (
              <button key={o.l} onClick={() => navigate({ search: { q: q || undefined, online: o.v || undefined } })}
                className={`rounded-md px-3 py-1 ${online === o.v ? "bg-crimson font-medium text-crimson-foreground" : "text-muted-foreground hover:text-foreground"}`}>{o.l}</button>
            ))}
          </div>
        </div>
      </div>
      {sortBar}
      {r?.ok && <SampleNote show={r.mock} className="mb-4" />}
      {query.isLoading ? (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 9 }).map((_, i) => <div key={i} className="h-[62px] animate-pulse rounded-xl bg-hair/30" />)}</div>
      ) : !r ? <StateBox error="unavailable" /> : !r.ok ? <StateBox error={r.error} /> : !r.data.players.length ? (
        <StateBox empty={q ? `No players matching “${q}”.` : "No players yet."} />
      ) : (
        <>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {r.data.players.map((p) => (
              <Link key={p.uuid} to="/players/$name" params={{ name: p.name }} className="flex items-center gap-4 rounded-xl border border-hair/50 bg-ink/60 px-4 py-3 transition-colors hover:border-hair hover:bg-ink">
                <Avatar name={p.name} />
                <div className="min-w-0"><p className="truncate text-sm font-medium">{p.name}</p>
                  <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><OnlineDot online={p.online} />{p.online ? "Online" : "Offline"}</p></div>
                <span className="ml-auto text-xs text-muted-foreground">View →</span>
              </Link>
            ))}
          </div>
          {pages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-3 text-sm">
              <button disabled={page <= 1} onClick={() => navigate({ search: (s) => ({ ...s, page: page - 1 }) })} className="rounded-lg border border-hair px-3 py-1.5 disabled:opacity-40">Prev</button>
              <span className="font-mono text-muted-foreground">{page} / {pages}</span>
              <button disabled={page >= pages} onClick={() => navigate({ search: (s) => ({ ...s, page: page + 1 }) })} className="rounded-lg border border-hair px-3 py-1.5 disabled:opacity-40">Next</button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
