import { SITE } from "@/lib/site";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { createFileRoute, Link } from "@tanstack/react-router";
import { socialMeta } from "@/lib/seo";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getPlayer, getPlayerRanks } from "@/lib/statfyr.functions";
import { ItemSprite } from "@/components/item-sprite";
import { ItemLore } from "@/components/item-lore";
import { Achievements } from "@/components/achievements";
import { StatCardActions } from "@/components/stat-card";
import { ArrowLeftRight } from "lucide-react";
import { SignatureBanner } from "@/components/signature-banner";
import { playerTitles } from "@/lib/titles";
import { SkinViewer } from "@/components/skin-viewer";
import { OnlineDot, SampleNote, StateBox } from "@/components/site-ui";
import { ArchetypeRadar } from "@/components/archetype-radar";
import { CountUp } from "@/components/count-up";

export const Route = createFileRoute("/players/$name")({
  head: ({ params }) => {
    const t = `${params.name} | Player Stats · ${SITE.name}`;
    const d = `${SITE.season} stats for ${params.name} on ${SITE.name}: playtime, kills, deaths, blocks mined and more.`;
    return { meta: [{ title: t }, { name: "description", content: d }, { property: "og:title", content: t }, { property: "og:description", content: d }, { property: "og:type", content: "website" }, ...socialMeta(t, `${d} Join at ${SITE.serverIp}.`, `/players/${encodeURIComponent(params.name)}`, params.name)] };
  },
  component: Page,
});

const date = (ms?: number) => (ms ? new Date(ms).toLocaleDateString(undefined, { dateStyle: "medium" }) : "Not available");

function Page() {
  const { name } = Route.useParams();
  const fn = useServerFn(getPlayer);
  const q = useQuery({ queryKey: ["player", name], queryFn: () => fn({ data: { name } }), retry: false });
  const rankFn = useServerFn(getPlayerRanks);
  const rq = useQuery({ queryKey: ["player-ranks", name], queryFn: () => rankFn({ data: { name } }), retry: false, staleTime: 60_000 });
  const ranks = rq.data ?? [];

  if (q.isLoading) return <div className="grid gap-4 lg:grid-cols-12"><div className="tile h-64 animate-pulse lg:col-span-4" /><div className="tile h-64 animate-pulse lg:col-span-8" /></div>;
  if (q.isError || !q.data) return <StateBox error={/^[A-Za-z0-9_-]+$/.test(name) ? "unavailable" : "not_found"} />;
  const { profile, sessions } = q.data;
  if (!profile.ok) return (
    <StateBox error={profile.error}>
      {profile.error === "not_found" && <p className="mt-2">No player called “{name}” has joined {SITE.name}. <Link to="/players" className="text-crimson">Browse players</Link></p>}
    </StateBox>
  );
  const p = profile.data;

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <section className="tile rise flex flex-col items-center self-start p-4 sm:p-5 text-center lg:col-span-4">
        <SampleNote show={profile.mock} className="mb-5 w-full" />
        <SkinViewer key={p.name} name={p.name} uuid={p.uuid}
          status={<p className="flex items-center gap-1.5 rounded-full border border-hair/60 bg-ink/70 px-2.5 py-1 text-xs text-muted-foreground"><OnlineDot online={p.online} />{p.online ? "Online" : "Offline"}</p>}>
          <div className="mt-5 w-full border-t border-hair/60 pt-5">
            <h1 className="break-all text-3xl font-bold tracking-tight">{p.name}</h1>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-2 gap-y-1">{playerTitles(p.raw, ranks).slice(0, 3).map((t, i) => <span key={t.id} className="flex items-center gap-2">{i > 0 && <span className="text-muted-foreground">•</span>}<span className={`nameplate nameplate-${t.tone} font-mc text-sm`}>{t.label}</span></span>)}</div>
            {ranks.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-2">
                {ranks.map((r) => {
                  const pct = Math.max(1, Math.ceil((r.rank / Math.max(r.total, 1)) * 100));
                  const medal = r.rank === 1 ? "rank-gold" : r.rank === 2 ? "rank-silver" : r.rank === 3 ? "rank-bronze" : "border-hair/70 text-muted-foreground hover:border-crimson/60";
                  return (
                    <Link key={r.stat} to="/leaderboards" search={{ stat: r.stat as never }} title={`#${r.rank} of ${r.total} players`}
                      className={`relative truncate overflow-hidden rounded-md border px-2 py-1 text-center font-mc text-xs ${medal} hover:text-foreground`}>
                      #{r.rank} in {r.label}{r.rank > 3 && r.total >= 20 && pct <= 10 ? ` · Top ${pct}%` : ""}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </SkinViewer>
        <StatCardActions profile={p} ranks={ranks} />
        <div className="mt-2 grid w-full grid-cols-2 gap-2">
          <SignatureBanner profile={p} ranks={ranks} />
          <Link to="/players/compare" search={{ a: p.name }} className="btn-soft inline-flex items-center justify-center gap-1.5 rounded-lg border border-hair/70 bg-ink/70 px-3 py-2 text-xs font-semibold text-foreground hover:border-crimson/60"><ArrowLeftRight className="size-3.5" />Compare</Link>
        </div>
        <div className="mt-6 w-full space-y-2 text-sm">
          <Row k="Playtime" v={p.playtime} />
          <Row k="UUID" v={p.uuid ? `${p.uuid.slice(0, 8)}…` : "Not available"} />
          {sessions && <>
            <Row k="Sessions" v={sessions.sessions?.toLocaleString() ?? "Not available"} />
            {([
              ["Tracked playtime", sessions.total_playtime], ["Current session", sessions.current_session],
              ["Average session", sessions.average_session], ["Longest session", sessions.longest_session],
              ["Active time", sessions.active_time], ["AFK time", sessions.afk_time],
            ] as const).map(([label, n]) => n == null ? null : <Row key={label} k={label}
              v={Math.floor(n / 3600) + "h " + Math.floor(n / 60 % 60) + "m " + Math.floor(n % 60) + "s"} />)}
            <Row k="First seen" v={date(sessions.first_seen)} />
            <Row k="Last seen" v={p.online ? "Now" : date(sessions.last_seen)} />
          </>}
        </div>
        {!sessions && <p className="text-sm text-muted-foreground">Session history is unavailable.</p>}
        <ArchetypeRadar raw={p.raw} />
        <Paperdoll raw={p.raw} />
      </section>
      <div className="grid min-w-0 grid-cols-1 content-start gap-4 lg:col-span-8">
        <Achievements raw={p.raw} />
        {p.breakdowns.length > 0 && (
          <section className="tile rise p-4 sm:p-6">
            <span className="eyebrow">Top breakdowns</span>
            <div className="mt-4 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {p.breakdowns.map((b) => (
                <div key={b.title}>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">{b.title}</p>
                  <ul className="space-y-1.5">
                    {b.items.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-2 border-b border-hair/40 pb-1.5 text-sm">
                        <ItemLore id={item.id} kind={b.kind} name={item.name} count={item.count} unit={b.unit}>
                          <span className="flex min-w-0 cursor-help items-center gap-2"><ItemSprite id={item.id} kind={b.kind} size={20} /><span className="truncate capitalize">{item.name}</span></span>
                        </ItemLore>
                        <span className="shrink-0 font-mono text-xs text-muted-foreground">{item.count.toLocaleString()}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}
        {p.groups.map((group) => (
          <section key={group.title} className="tile rise p-4 sm:p-6">
            <span className="eyebrow">{group.title}</span>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {group.tiles.map((t) => (
                <div key={t.label} className="rounded-xl border border-hair/70 bg-ink/50 p-4">
                  <p className="font-mono text-lg sm:text-2xl [overflow-wrap:anywhere]"><CountUp value={t.value} /></p>
                  <p className="text-xs text-muted-foreground">{t.label}</p>
                </div>
              ))}
            </div>
          </section>
        ))}
        {p.raw.custom && <StatExplorer values={p.raw.custom} />}
      </div>
    </div>
  );
}

function StatExplorer({ values }: { values: Record<string, number> }) {
  const [filter, setFilter] = useState("");
  const stats = Object.entries(values).sort(([a], [b]) => a.localeCompare(b));
  if (!stats.length) return null;
  const matches = stats.filter(([id]) => id.includes(filter.trim().toLowerCase().replaceAll(" ", "_")));
  return <details className="tile p-4 sm:p-6">
    <summary className="cursor-pointer font-mc text-lg">Minecraft counters ({stats.length})</summary>
    <Link to="/season" hash="counters" className="mt-2 inline-block text-sm text-crimson">Browse world counters →</Link>
    <Input type="search" aria-label="Filter counters" placeholder="Search counters" value={filter}
      onChange={e => setFilter(e.target.value)} className="my-4" />
    <div className="space-y-2 text-sm">
      {matches.map(([id, value]) => <Row key={id} k={id.replace(/^minecraft:/, "").replaceAll("_", " ")} v={value.toLocaleString()} />)}
      {!matches.length && <p>No matching counters.</p>}
    </div>
  </details>;
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-2 [overflow-wrap:anywhere] border-t border-hair/60 pt-2"><span className="text-muted-foreground">{k}</span><span className="font-mono">{v}</span></div>;
}

const TIERS = ["netherite", "diamond", "iron", "golden", "chainmail", "turtle", "stone", "leather", "wooden"];
const SLOTS = ["helmet", "chestplate", "leggings", "boots", "sword", "pickaxe", "axe", "bow"];
/** Best-tier gear across every crafted/used/picked-up/broken item (not just the top-6 breakdowns). */
function Paperdoll({ raw }: { raw: { crafted?: Record<string, number> | undefined; used?: Record<string, number> | undefined; custom?: Record<string, number> | undefined } }) {
  const ids = new Set<string>();
  for (const rec of [raw.crafted, raw.used]) for (const [k, v] of Object.entries(rec ?? {})) if (v > 0) ids.add(`minecraft:${k.replace(/^minecraft:/, "").toLowerCase()}`);
  const all = [...ids].map((id) => ({ id, name: id.replace(/^minecraft:/, "").replace(/_/g, " "), kind: "item" }));
  const tier = (id: string) => { const i = TIERS.findIndex((t) => id.includes(t)); return i < 0 ? 99 : i; };
  const gear = SLOTS.map((slot) => all
    .filter((i) => { const n = i.id.replace(/^minecraft:/, ""); return slot === "axe" ? n.endsWith("_axe") && !n.endsWith("pickaxe") : slot === "bow" ? n === "bow" || n === "crossbow" : n.endsWith(slot); })
    .sort((a, b) => tier(a.id) - tier(b.id))[0]);
  if (!gear.some(Boolean)) return null;
  return (
    <div className="mt-6 w-full">
      <p className="mb-2 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">Best gear</p>
      <div className="grid grid-cols-4 gap-1.5">
        {gear.map((g, i) => (
          <div key={SLOTS[i]} title={g ? g.name : `No ${SLOTS[i]}`} className="grid aspect-square place-items-center rounded-md border border-hair/60 bg-ink/70">
            {g ? <ItemSprite id={g.id} kind={g.kind as never} size={28} /> : <span className="text-[9px] uppercase text-muted-foreground/50">{SLOTS[i]}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
