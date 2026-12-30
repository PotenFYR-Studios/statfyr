# Statfyr website

## Install

1. Install Node.js 22.9+ on the Minecraft server PATH. Release JARs include native canvas support for Linux glibc x64 and ARM64 and Windows x64. Local builds include the build host’s native library.
2. Install the plugin JAR in `plugins/` or the mod JAR in `mods/`. Start Minecraft. The JAR launches the site on loopback and supplies the API address and key. The default website port is 3000.
3. The plugin stores website data in `plugins/statfyr/website/`. Mods use `config/statfyr/website/`. First boot generates a random 256-bit token in `.env` unless already configured. To disable login, set `STATFYR_ADMIN_TOKEN=` explicitly. To migrate an existing site, stop the old process and copy `.env`, `site.json` and `branding/` into the data folder before starting.

Open [the website](http://127.0.0.1:3000) or [the admin panel](http://127.0.0.1:3000/admin). Sign in with the generated `STATFYR_ADMIN_TOKEN` from the private `.env` file. **Check Statfyr connection** tests the actual API even in preview mode. **Publish changes** writes `site.json` and reloads the site. A single writable Node process owns this file. Back up `site.json`, `.env` and `branding/` before replacing a deployment.

For a public site, proxy HTTPS to the Node port. Set both `STATFYR_ADMIN_ORIGIN` and the public website URL to your HTTPS origin. For the plugin, set `enabled: true` and `website-url: "https://stats.example.org"` in `plugins/statfyr/dashboard.yml`. For mods use `enabled=true` and `website-url=https://stats.example.org` in `config/statfyr-dashboard.properties`. Substitute your own domain and restart. Set `website-port` explicitly to 3000 when adding a public URL to an older config. Port 0 disables automatic launch. The classic dashboard is used with port 0 and an empty URL. Filtered public dashboard mode also disables automatic launch.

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

For manual installation, create `branding/` in the website data directory. Use letters, numbers, dashes or underscores in filenames and lowercase PNG, JPG, JPEG, GIF or WebP extensions. Only configured files are served. Use your own artwork or images you have permission to publish.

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
| `HOST`, `PORT` | Development only. The embedded server uses loopback and `website-port`. |
| `STATFYR_API_URL` | Supplied by the JAR. For development use the Statfyr base URL, with or without `/api`. Use HTTPS for remote servers. Redirects are refused. |
| `STATFYR_API_KEY` | Supplied privately by the JAR. |
| `STATFYR_ADMIN_TOKEN` | Independent, randomly generated administrator credential. Empty, short or reused API credentials disable login. |
| `STATFYR_ADMIN_ORIGIN` | Exact browser origin including any nonstandard port, without a trailing slash. HTTP is accepted only on localhost and 127.0.0.1. |
| `STATFYR_SAMPLE_DATA` | Set to `true` for preview data. Default is off. |

Never put secrets into `site.json`, public files, or variables beginning with `VITE_`. Restrict filesystem access to the service account. Proxy the application only. Do not expose the private API or serve the extracted directory directly. Preserve the Origin header and allow 21 MiB multipart requests to `/api/admin`. JSON settings are limited to 128 KiB. Admin sessions use HttpOnly, SameSite Strict cookies with Secure on HTTPS. Sessions expire after an hour, on logout or when Node restarts. Ten failed logins in one minute temporarily block further attempts on that process. To rotate a generated token, remove its line from `.env` and restart.

The full site exposes player names, UUIDs, join and session times, counters, rankings and recorded economy balances through its own server functions. It does not inherit the Java public dashboard filters. If those disclosures are inappropriate, restrict access to Node or use the filtered built-in dashboard. External skin, font, status, creator and image providers may receive visitor requests or public server and player identifiers.

## Statistics and compatibility

The mod reports all-time leaderboards. Periods, active and AFK time, and Vault balances require the plugin and relevant tracking. Older APIs may lack pagination, ranks or summary counters. The site uses available raw counters and can sum player profiles when aggregates are missing. That fallback is subject to the API rate limit. Upgrade both components together for a single summary request and full player K/D rankings. The old K/D fallback uses the first 100 players on each input board.

## Build from source

Run `./gradlew clean build` in the repository root to test and package all builds. For website-only development, run `bun install --frozen-lockfile`, `bun run build`, `bun run check` and `bun run start` from `website/`. The source template is `site.example.json`. Existing builds can use `VITE_SERVER_IP`, `VITE_SITE_URL`, `VITE_DISCORD_URL` and `VITE_SAMPLE_DATA_WHEN_OFFLINE` as public build-time overrides. Remove those overrides when managing values through the panel.
