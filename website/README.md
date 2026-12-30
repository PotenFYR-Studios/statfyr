# Statfyr website

## Install

1. Install the matching `-plugin.jar` in `plugins/` or `-mod.jar` in `mods/`. Start Minecraft with Statfyr on `127.0.0.1:8080`.
2. Extract the website ZIP **outside any public static directory**. Use Node.js 22.9 or newer. For a different OS or CPU than the build host, run `npm install --prefix dist/server --omit=dev` to install the matching native canvas library.
3. Copy `.env.example` to `.env`. If Statfyr uses authentication, set `STATFYR_API_KEY` to its bearer key. Keep the key out of public settings.
4. Run `node start.mjs` in the extracted folder. On first boot, the website generates a random 256-bit admin token and saves it to `.env`. The folder and file must be writable for this step. Existing tokens in the environment or file are preserved. To disable login, set `STATFYR_ADMIN_TOKEN=` explicitly before starting.

Open [the website](http://127.0.0.1:3000) or [the admin panel](http://127.0.0.1:3000/admin). Sign in with the generated `STATFYR_ADMIN_TOKEN` from the private `.env` file. **Check Statfyr connection** tests the actual API even in preview mode. **Publish changes** writes `site.json` and reloads the site. A single writable Node process owns this file. Back up `site.json`, `.env` and `branding/` before replacing a deployment.

For a public site, proxy HTTPS to the Node port. Set both `STATFYR_ADMIN_ORIGIN` and the public website URL to your HTTPS origin. For the plugin, set `enabled: true` and `website-url: "https://stats.example.org"` in `plugins/statfyr/dashboard.yml`. For mods use `enabled=true` and `website-url=https://stats.example.org` in `config/statfyr-dashboard.properties`. Substitute your own domain and restart. A blank URL selects the built-in dashboard.

## Customization reference

Use the editor or change the following public fields in `site.json` and restart Node. Defaults are placeholders. Publishing does not reset gameplay statistics.

| Group | Fields | Meaning |
| --- | --- | --- |
| Identity | `name`, `studio`, `tagline`, `intro` | Header, owner, homepage, page titles and share cards |
| Links | `serverIp`, `siteUrl`, `discordUrl` | Minecraft address including optional port, public origin and optional invite. Leave the invite blank to hide Discord links. |
| World | `season`, `gameMode`, `spawn`, `border` | Display labels for the homepage, world page and FAQ |
| Homepage | `showStatus`, `showSearch`, `showLeaderboard`, `showWorld`, `showRules`, `showFaq`, `showCommunity`, `showNews`, `showCreators` | Show or hide sections. Direct page links remain accessible. |
| Rankings | `boardRows`, `cycleSeconds`, `defaultBoard` | Homepage row count, rotation interval (0 disables it) and starting metric |
| Copy | `announcement`, `footer`, `joinLabel`, `joinSteps`, `newsHeading`, `creatorsHeading` | Public messages, headings and joining instructions |
| Appearance | `cardRadius`, `backgroundOpacity`, `heroOpacity` | Corner radius in pixels and image opacity percentages |
| Colors | `accent`, `backgroundColor`, `panelColor`, `textColor`, `mutedColor`, `buttonTextColor`, `borderColor` | Six-digit hex colors such as `#279c83` |
| Images | `logo`, `favicon`, `hero`, `background` | HTTPS image URL or a local path such as `/branding/spawn.webp`. Empty strings use defaults. |
| Effects | `effects`, `chat` | Booleans for ambient effects and the command overlay |
| Community | `rules`, `faq`, `news`, `creators` | JSON arrays. Keep at least one rule. Empty news and creator lists hide those sections. |

Upload images in Appearance and review the preview before publishing. PNG, JPEG, GIF and WebP files can be up to 5 MiB and 16 megapixels each. Publishing retains older artwork on disk. Back up both `site.json` and `branding/`.

For manual installation, create `branding/` next to `start.mjs`. Use letters, numbers, dashes or underscores in filenames and lowercase PNG, JPG, JPEG, GIF or WebP extensions. Only configured files are served. Use your own artwork or images you have permission to publish.

Use Community to add, reorder and edit entries. The example below is for manual edits to `site.json`. Replace the sample creator channel ID before enabling it.

```json
{
  "rules": [{ "title": "Respect builds", "text": "Ask before changing another player's build." }],
  "faq": [{ "q": "When is the next event?", "a": "Saturday at 18:00 UTC." }],
  "news": [{
    "slug": "spawn-tour", "tag": "Event", "date": "Saturday",
    "title": "Spawn tour", "text": "Meet at the fountain.",
    "body": ["Bring a boat for the canal tour."], "deskScene": "overworld"
  }],
  "creators": [{
    "name": "Example", "mc": "Example", "platform": "YouTube",
    "url": "https://www.youtube.com/@Example", "channelId": "UC1234567890123456789012"
  }]
}
```

News also accepts `eventDate` with a timezone, `openedTitle`, `openedText`, `openedBody`, `countdownLabel` and `openedLabel`. Scene options are `overworld`, `nether`, `website` and `end`.

## Security and privacy

| Private environment setting | Purpose |
| --- | --- |
| `HOST`, `PORT` | Node listens locally on `127.0.0.1:3000` by default. |
| `STATFYR_API_URL` | Statfyr base URL, with or without `/api`. Use HTTPS for remote servers. Redirects are refused. |
| `STATFYR_API_KEY` | Private bearer key, used only by Node. |
| `STATFYR_ADMIN_TOKEN` | Independent, randomly generated administrator credential. Empty, short or reused API credentials disable login. |
| `STATFYR_ADMIN_ORIGIN` | Exact browser origin including any nonstandard port, without a trailing slash. HTTP is accepted only on localhost and 127.0.0.1. |
| `STATFYR_SAMPLE_DATA` | Set to `true` for preview data. Default is off. |

Never put secrets into `site.json`, public files, or variables beginning with `VITE_`. Restrict filesystem access to the service account. Proxy the application only. Do not expose the private API or serve the extracted directory directly. Preserve the Origin header and allow 21 MiB multipart requests to `/api/admin`. JSON settings are limited to 128 KiB. Admin sessions use HttpOnly, SameSite Strict cookies with Secure on HTTPS. Sessions expire after an hour, on logout or when Node restarts. Ten failed logins in one minute temporarily block further attempts on that process. To rotate a generated token, remove its line from `.env` and restart. You can also run `node start.mjs --init-admin` to generate it before starting the service.

The standalone site exposes player names, UUIDs, join and session times, counters, rankings and recorded economy balances through its own server functions. It does not inherit the Java public dashboard filters. If those disclosures are inappropriate, restrict access to Node or use the filtered built-in dashboard. External skin, font, status, creator and image providers may receive visitor requests or public server and player identifiers.

## Statistics and compatibility

The mod reports all-time leaderboards. Periods, active and AFK time, and Vault balances require the plugin and relevant tracking. Older APIs may lack pagination, ranks or summary counters. The site uses available raw counters and can sum player profiles when aggregates are missing. That fallback is subject to the API rate limit. Upgrade both components together for a single summary request and full player K/D rankings. The old K/D fallback uses the first 100 players on each input board.

## Build from source

Run `./gradlew clean build` in the repository root to test and package all builds. For website-only development, run `bun install --frozen-lockfile`, `bun run build`, `bun run check` and `bun run start` from `website/`. The source template is `site.example.json`. Existing builds can use `VITE_SERVER_IP`, `VITE_SITE_URL`, `VITE_DISCORD_URL` and `VITE_SAMPLE_DATA_WHEN_OFFLINE` as public build-time overrides. Remove those overrides when managing values through the panel.
