import { Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { SITE, avatarUrls } from "@/lib/site";
import { McIcon, type McIconName } from "@/components/mc-icons";
import { BiomeParticles, SignalGauge, SkyCycle } from "@/components/world-fx";

type NavItem = { to: "/" | "/leaderboards" | "/players" | "/season" | "/rules" | "/faq"; label: string; icon: McIconName };
const LEFT: NavItem[] = [
  { to: "/", label: "Home", icon: "grass_block" },
  { to: "/leaderboards", label: "Leaderboards", icon: "golden_helmet" },
  { to: "/players", label: "Players", icon: "player_head" },
];
const RIGHT: NavItem[] = [
  { to: "/season", label: "Season", icon: "clock" },
  { to: "/rules", label: "Rules", icon: "enchanted_book" },
  { to: "/faq", label: "FAQ", icon: "knowledge_book" },
];

function NavLink({ n }: { n: NavItem }) {
  return (
    <Link to={n.to} activeOptions={{ exact: n.to === "/" }}
      className="group relative flex items-center gap-1.5 px-2 xl:px-4 py-2.5 font-mc text-[15px] text-foreground/85 transition-colors hover:text-crimson"
      activeProps={{ className: "!text-crimson after:absolute after:inset-x-2 after:bottom-0 after:h-px after:bg-crimson" }}>
      <McIcon name={n.icon} size={20} className="mc-icon mc-icon-hover" />{n.label}
    </Link>
  );
}

function Logo() {
  return (
    <Link to="/" className="btn-soft relative z-10 flex min-w-0 items-center gap-2 rounded-xl border border-hair/80 bg-ink px-3 py-2.5 hover:border-crimson/50">
      <img alt="" src={SITE.logo || "/server.svg"} className="size-7 object-contain" />
      <span className="max-w-[52vw] truncate font-mc text-xl font-bold leading-none tracking-tight text-crimson lg:max-w-44">{SITE.name}</span>
    </Link>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on(); window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className="fixed inset-x-0 site-width mx-auto top-2 sm:top-4 z-40">
      <div className={`mx-auto flex items-center gap-1 rounded-2xl border px-2 py-1.5 sm:px-3 sm:py-2 backdrop-blur-xl transition-colors duration-300 ${scrolled ? "border-hair bg-ink/90" : "border-hair/60 bg-ink/60"}`}>
        <Logo />
        <nav className="ml-1 hidden items-center min-[1120px]:flex">{[...LEFT, ...RIGHT].map((n) => <NavLink key={n.to} n={n} />)}</nav>
        <div className="ml-auto flex items-center gap-2">
          <SignalGauge />
          {SITE.discordUrl && <a aria-label="Discord" href={SITE.discordUrl} target="_blank" rel="noreferrer"
            className="btn-soft flex items-center gap-2 rounded-lg bg-gradient-to-b from-crimson-glow to-crimson px-4 py-2 font-mc text-[15px] text-crimson-foreground shadow-[0_6px_20px_-6px_var(--crimson)] hover:shadow-[0_10px_30px_-8px_var(--crimson)]">
            <McIcon name="compass" size={20} className="mc-icon" /><span className="hidden sm:inline">Discord</span>
          </a>}
          <button aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)} className="btn-soft rounded-lg p-2.5 hover:bg-hair/40 min-[1120px]:hidden"><McIcon name="iron_door" size={24} className="mc-icon" /></button>
        </div>
      </div>
      {open && (
        <nav className="mx-auto mt-2 grid grid-cols-2 rounded-xl border border-hair bg-ink p-2 max-h-[70dvh] overflow-auto min-[1120px]:hidden">
          {[...LEFT, ...RIGHT].map((n) => (
            <Link key={n.to} to={n.to} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 font-mc text-foreground/85 hover:text-crimson">
              <McIcon name={n.icon} size={22} className="mc-icon" />{n.label}
            </Link>))}
        </nav>
      )}
    </header>
  );
}

function CursorToggle() {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(localStorage.getItem("mc-cursor") === "1"), []);
  useEffect(() => { document.documentElement.classList.toggle("mc-cursor", on); }, [on]);
  return <button type="button" aria-pressed={on} onClick={() => { localStorage.setItem("mc-cursor", on ? "0" : "1"); setOn(!on); }} className="hover:text-foreground">Crosshair: {on ? "On" : "Off"}</button>;
}

export function SiteFooter({ children }: { children?: ReactNode }) {
  return (
    <footer className="relative border-t border-hair/60 bg-ink/70 backdrop-blur-md">
      <div className="site-width mx-auto flex flex-wrap items-center justify-between gap-3 py-5 text-sm text-muted-foreground">
        <span>© {SITE.studio} · {SITE.name} · {SITE.season}{SITE.footer && " · " + SITE.footer}</span>
        <div className="flex flex-wrap items-center gap-4">
          {children}
          <Link to="/rules" className="hover:text-foreground">Rules</Link>
          <Link to="/faq" className="hover:text-foreground">FAQ</Link>
          {SITE.discordUrl && <a href={SITE.discordUrl} target="_blank" rel="noreferrer" className="hover:text-foreground">Discord</a>}
          <CursorToggle />
        </div>
      </div>
    </footer>
  );
}

export function Backdrop() {
  return (
    <>
      {SITE.background && <img alt="" src={SITE.background} style={{opacity: SITE.backgroundOpacity / 100}} className="pointer-events-none fixed inset-0 h-full w-full object-cover" />}
      {SITE.effects && <><BiomeParticles /><SkyCycle />
      <div className="pointer-events-none fixed inset-x-0 top-0 h-[520px] sky-glow breathe" />
      <div className="pointer-events-none fixed -right-40 top-[500px] size-[520px] rounded-full blur-3xl red-glow opacity-25 drift-a" />
      <div className="pointer-events-none fixed left-1/2 top-[240px] h-[420px] w-[820px] rounded-full blur-2xl orb-glow" /></>}
    </>
  );
}

export function CopyIp({ compact = false }: { compact?: boolean }) {
  const copy = async () => {
    try { await navigator.clipboard.writeText(SITE.serverIp); toast.success("Server IP copied", { description: SITE.serverIp }); }
    catch { toast.error("Couldn't copy. Select the IP manually."); }
  };
  return (
    <button onClick={copy} className="flex min-w-0 max-w-full items-center gap-2 rounded-xl border border-hair/80 bg-ink/60 px-4 py-3 text-left">
      <span className={`font-mono break-all text-foreground ${compact ? "text-xs" : "text-sm"}`}>{SITE.serverIp}</span>
      <span className="shrink-0 rounded-md bg-hair/80 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground">Copy <span className="text-crimson">IP</span></span>
    </button>
  );
}

export function PageHeader({ eyebrow, title, centered = false, children }: { eyebrow: string; title: string; centered?: boolean; children?: ReactNode }) {
  return (
    <div className={`rise mb-8 ${centered ? "mx-auto max-w-2xl text-center" : ""}`}>
      <span className="eyebrow">{eyebrow}</span>
      <h1 className="mt-2 text-3xl break-words font-bold tracking-tight sm:text-5xl">{title}</h1>
      {children && <p className={`mt-3 max-w-[60ch] text-muted-foreground ${centered ? "mx-auto text-pretty" : ""}`}>{children}</p>}
    </div>
  );
}

const MESSAGES: Record<string, string> = {
  not_configured: "Live stats aren't connected yet. They'll appear here once the stats service is linked.",
  unavailable: "The stats service is offline right now. Try again in a moment.",
  not_found: "Nothing found here.",
};

export function StateBox({ error, empty, children }: { error?: string; empty?: string; children?: ReactNode }) {
  const text = error ? MESSAGES[error] ?? MESSAGES["unavailable"] : empty;
  return (
    <div className="rounded-xl border border-dashed border-hair/80 bg-ink/40 px-4 py-6 text-center text-sm text-muted-foreground">
      {text}{children}
    </div>
  );
}

export function SampleNote({ show, className = "" }: { show?: boolean | undefined; className?: string }) {
  if (!show) return null;
  return (
    <p className={`flex items-center justify-center gap-2 rounded-lg border border-ember/30 bg-ember/10 px-3 py-1.5 text-center text-[11px] font-medium uppercase tracking-wider text-ember ${className}`}>
      <span className="size-1.5 rounded-full bg-ember" /> Sample data · server not connected
    </p>
  );
}

export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-hair/30" />)}
    </div>
  );
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const srcs = avatarUrls(name, size * 2);
  const [i, setI] = useState(0);
  if (i >= srcs.length) return (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-lg bg-hair/40 font-mc text-muted-foreground"
      style={{ width: size, height: size }}>{name[0]?.toUpperCase()}</span>
  );
  return (
    <img
      src={srcs[i]}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      onError={() => setI(i + 1)}
      className="shrink-0 rounded-lg bg-hair/40"
      style={{ width: size, height: size, imageRendering: "pixelated" }}
    />
  );
}

export function OnlineDot({ online }: { online: boolean }) {
  return <span className={`inline-block size-1.5 rounded-full ${online ? "bg-crimson blink" : "bg-hair"}`} />;
}
