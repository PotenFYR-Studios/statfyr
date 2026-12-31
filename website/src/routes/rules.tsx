import { createFileRoute } from "@tanstack/react-router";
import { socialMeta } from "@/lib/seo";
import { PageHeader } from "@/components/site-ui";
import { RULES_PAGE } from "@/lib/sitedata";
import { McIcon, type McIconName } from "@/components/mc-icons";
import { SITE } from "@/lib/site";

const T = () => "Server Rules | " + SITE.name + " " + SITE.season;
const D = () => "The rules of " + SITE.name + " " + SITE.season + ". Play fair, respect builds, and keep the server healthy.";

export const Route = createFileRoute("/rules")({
  head: () => ({ meta: [{ title: T() }, { name: "description", content: D() }, { property: "og:title", content: T() }, { property: "og:description", content: D() }, { property: "og:type", content: "website" }, ...socialMeta(T(), `${D()} Join at ${SITE.serverIp}.`, "/rules")] }),
  component: Page,
});

const ICONS: McIconName[] = [
  "diamond_sword",
  "diamond_pickaxe",
  "clock",
  "skeleton_skull",
  "bow",
  "player_head",
  "iron_door",
  "golden_helmet",
];

function Page() {
  return (
    <>
      <PageHeader centered eyebrow="Play fair" title="Rules">{RULES_PAGE.intro}</PageHeader>

      <ol className="grid gap-4 sm:grid-cols-2">
        {RULES_PAGE.rules.map(({ title, text }, i) => (
          <li key={title} className="rise" style={{ animationDelay: `${i * 60}ms` }}>
            <article className="tile tile-lift group relative h-full overflow-hidden p-4 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <span className="mc-slot"><McIcon name={ICONS[i % ICONS.length]!} size={30} className="mc-icon mc-icon-hover" /></span>
                <span className="font-mc text-sm text-muted-foreground/60 transition-colors group-hover:text-crimson">
                  Rule {String(i + 1).padStart(2, "0")}
                </span>
              </div>
              <h2 className="mt-5 font-mc text-lg font-bold leading-snug">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
              <span aria-hidden className="absolute inset-x-6 bottom-0 h-px bg-gradient-to-r from-transparent via-crimson/70 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
            </article>
          </li>
        ))}
      </ol>

      {SITE.discordUrl && <aside className="tile rise relative mt-8 overflow-hidden p-4 sm:p-6" style={{ animationDelay: "520ms" }}>
        <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-[480px] -translate-x-1/2 rounded-full blur-3xl red-glow opacity-20 breathe" />
        <div className="relative flex flex-col items-center gap-4 text-center sm:flex-row sm:justify-between sm:text-left">
          <div>
            <h2 className="font-mc text-lg font-bold">Punished or need to report someone?</h2>
            <p className="mt-1 max-w-[62ch] text-sm text-muted-foreground">
              Appeals and reports go through our Discord. Open a ticket with screenshots, clips or other evidence and staff will take a look.
            </p>
          </div>
          <a href={SITE.discordUrl} target="_blank" rel="noreferrer"
            className="btn-soft shrink-0 rounded-lg bg-crimson px-5 py-2.5 text-sm font-semibold text-crimson-foreground shadow-[0_10px_30px_-10px_var(--crimson)] hover:bg-crimson/85">
            Open a ticket on Discord ↗
          </a>
        </div>
      </aside>}
    </>
  );
}
