import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getHealth } from "@/lib/statfyr.functions";
import { getMinecraftStatus } from "@/lib/minecraft-status.functions";

export function formatUptime(s?: number) {
  if (s == null) return "Not available";
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d ? `${d}d ${String(h).padStart(2, "0")}h` : `${h}h ${String(m).padStart(2, "0")}m`;
}

export function ServerStatus() {
  const fn = useServerFn(getHealth);
  const q = useQuery({ queryKey: ["health"], queryFn: () => fn(), refetchInterval: 30_000 });
  const health = q.data?.ok && !q.data.mock ? q.data.data : null;
  const statusFn = useServerFn(getMinecraftStatus);
  const statusQuery = useQuery({ queryKey: ["minecraft-status"], queryFn: () => statusFn(), enabled: !q.isPending && !health, staleTime: 30_000, refetchInterval: 60_000, retry: 1 });
  const status = health ? health.status === "ok"
    ? { state: "online" as const, players: health.online_players, version: health.minecraft_version, capacity: health.max_players }
    : { state: "offline" as const, players: 0 }
    : statusQuery.data;
  const checking = q.isPending || (!health && statusQuery.isPending);
  const online = status?.state === "online";
  return (
    <>
      <div className="flex items-center justify-between">
        <span className="eyebrow">Server Status</span>
        {checking ? <span className="text-xs text-muted-foreground">Checking…</span> : (
          <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${online ? "text-crimson" : "text-ember"}`}>
            <span className={`size-1.5 rounded-full ${online ? "bg-crimson blink" : "bg-ember"}`} /> {online ? "Online" : status?.state === "offline" ? "Offline" : "Unavailable"}
          </span>
        )}
      </div>
      {checking ? <div className="mt-5 h-28 animate-pulse rounded-lg bg-hair/30" /> : status && status.state !== "unavailable" ? (
        <>
          <div className="mt-5 flex items-end gap-2">
            <span className="text-5xl font-bold tracking-tight">{status.players.toLocaleString()}</span>
            <span className="mb-1.5 text-sm text-muted-foreground">players online</span>
          </div>
          {status.state === "online" && <div className="mt-6 space-y-2 text-sm">
            {status.capacity != null && <Row k="Capacity" v={String(status.capacity)} />}
            {health?.platform && <Row k="Platform" v={health.platform} />}
            {health?.plugin_version && <Row k="Statfyr" v={health.plugin_version} />}
            <Row k="Version" v={status.version ?? health?.minecraft_version ?? health?.server_version ?? "Not available"} />
            {health?.uptime_seconds != null && <Row k="Uptime" v={formatUptime(health.uptime_seconds)} />}
          </div>}
          <p className="mt-4 text-xs text-muted-foreground">{health ? "Live server status · Statfyr" : "Server ping · mcsrvstat.us"}</p>
        </>
      ) : <p className="mt-5 text-sm text-muted-foreground">Player count is unavailable. Checking again shortly.</p>}
    </>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between border-t border-hair/60 pt-2"><span className="text-muted-foreground">{k}</span><span className="font-mono">{v}</span></div>;
}
