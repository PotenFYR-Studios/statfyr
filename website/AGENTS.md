<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Gameplay stats and primary live status come from Statfyr via server functions in src/lib/statfyr.functions.ts; keep its key server-side. Normalize nested and legacy health responses through health.ts. Use mcsrvstat.us only when real Statfyr health is unavailable, never let a fallback override live health or treat zero players as offline.
- Server IP and Discord link live only in src/lib/site.ts (env VITE_SERVER_IP / VITE_DISCORD_URL) so they are not duplicated.

- Stats fall back to labelled sample data (src/lib/mock-data.ts via orMock) when Statfyr is not configured/unreachable, never on real 404s — the site owner wants a populated preview before the server is connected.

- FAQ uses the paginated MinecraftBook presentation component (Rules does not — it renders an accessible rule-card grid); content remains in sitedata.ts so editing text does not require changing the book artwork or controls.
- Embed the tiny book textures as data URLs in book-artwork.ts instead of host-specific asset proxy paths so Rules and FAQ work on self-hosted deployments as well as Lovable.
- News card desks use a reusable pointer-event component with local transforms and bounded positions; keep the article link separate from draggable controls to prevent accidental navigation and avoid a physics runtime.
- News landscape images are bundled imports behind pointer-transparent overlays so scenery never obstructs draggable objects or depends on host-specific asset URLs.
- Nether article ignition stays in a dedicated client presentation component using pointer capture and keyboard selection; its accessible cinematic dialog reuses the article's configured event date so the countdown never diverges.
- Embed Nether artwork as data URLs in a shared artwork module so the same sourced images load on Vercel and self-hosted deployments without a host-specific asset proxy.
- Profile ranks and season milestones are derived server-side from Statfyr leaderboards and per-player full stats (totals cached 5 min) because Statfyr has no aggregate endpoint.
- Embed item/block textures and sourced mob portraits in a shared breakdown artwork catalog; resolve block model textures and crop aliases before rendering, so Vercel and self-hosted pages need no external sprite requests and unknown ids retain a lettered fallback.
- Player skins/avatars resolve through ordered URL lists in site.ts (Minotar, then mc-heads, then deterministic Steve/Alex) so fresh Mojang skins show first and offline-mode names never break images.
- Creator upload windows fetch configured YouTube channel feeds through a cached public server function and parse XML with fast-xml-parser, so browser CORS never blocks uploads and no API key is needed.
- Creator profiles read public YouTube channel metadata keyed by configured channel ID, with RSS identity fallback and nullable subscriber counts, so private third-party providers and cross-channel data cannot break cards.
- Use standard Vite/TanStack plugins and Nitro's Node server preset without Cloud auth middleware or hosted telemetry, so development and production run independently on the owner's machine.
- Ambient world effects (biome dock, sky cycle, portal transition, signal gauge, resource chips) live in one client component module using CSS animations and a small rAF loop, so no physics or particle runtime is added.
