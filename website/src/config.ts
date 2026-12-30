import { z } from "zod";
import defaults from "../site.example.json";

const label = z.string().trim().min(1).max(100);
const text = z.string().trim().min(1).max(2000);
const url = z
  .string()
  .url()
  .refine((value) => {
    if (!URL.canParse(value)) return false;
    const parsed = new URL(value);
    return ["http:", "https:"].includes(parsed.protocol) && !parsed.username && !parsed.password;
  });
const image = z.union([
  z.literal(""),
  url,
  z.string().regex(/^\/branding\/[a-zA-Z0-9_-]+\.(?:png|jpe?g|webp|gif)$/),
]);
const color = z.string().regex(/^#[a-fA-F0-9]{6}$/);
const percent = z.number().int().min(0).max(100);
const schema = z
  .object({
    name: label,
    studio: label,
    season: label,
    tagline: label,
    intro: text,
    serverIp: z
      .string()
      .regex(/^[a-zA-Z0-9._:[\]-]+$/)
      .max(255),
    siteUrl: url,
    discordUrl: z.union([url, z.literal("")]),
    spawn: label,
    border: label,
    gameMode: label,
    accent: color,
    backgroundColor: color,
    panelColor: color,
    textColor: color,
    mutedColor: color,
    buttonTextColor: color,
    borderColor: color,
    cardRadius: z.number().int().min(0).max(40),
    backgroundOpacity: percent,
    heroOpacity: percent,
    announcement: z.string().max(300),
    footer: z.string().max(300),
    joinLabel: label,
    joinSteps: z.array(label).min(1),
    newsHeading: label,
    creatorsHeading: label,
    showStatus: z.boolean(),
    showSearch: z.boolean(),
    showLeaderboard: z.boolean(),
    showWorld: z.boolean(),
    showRules: z.boolean(),
    showFaq: z.boolean(),
    showCommunity: z.boolean(),
    showNews: z.boolean(),
    showCreators: z.boolean(),
    boardRows: z.number().int().min(1).max(25),
    cycleSeconds: z.number().int().min(0).max(120),
    defaultBoard: z.enum(["playerkills", "playtime", "blocks_mined", "deaths"]),
    background: image,
    hero: image,
    logo: image,
    favicon: image,
    effects: z.boolean(),
    chat: z.boolean(),
    rules: z.array(z.object({ title: label, text })).min(1),
    faq: z.array(z.object({ q: label, a: text })),
    news: z.array(
      z.object({
        slug: z.string().regex(/^[a-z0-9-]+$/),
        title: label,
        date: label,
        tag: label,
        text,
        body: z.array(text),
        deskScene: z.enum(["overworld", "nether", "website", "end"]).optional(),
        eventDate: z.string().datetime({ offset: true }).optional(),
        openedTitle: label.optional(),
        openedText: text.optional(),
        openedBody: z.array(text).optional(),
        countdownLabel: label.optional(),
        openedLabel: label.optional(),
      }),
    ),
    creators: z.array(
      z.object({
        name: label,
        mc: label,
        platform: label,
        url,
        channelId: z.string().regex(/^UC[\w-]{22}$/),
      }),
    ),
  })
  .strict()
  .superRefine((site, ctx) => {
    for (const group of ["news", "creators"] as const) {
      const ids = new Set<string>();
      site[group].forEach((entry, index) => {
        const id = "slug" in entry ? entry.slug : entry.channelId;
        if (ids.has(id))
          ctx.addIssue({
            code: "custom",
            path: [group, index],
            message: "Use a unique slug or channel ID.",
          });
        ids.add(id);
      });
    }
  });

export function parseSite(settings: unknown) {
  return schema.parse({ ...defaults, ...z.record(z.string(), z.unknown()).parse(settings) });
}

const settings =
  typeof document === "undefined"
    ? (globalThis as typeof globalThis & { statfyrSite?: unknown }).statfyrSite
    : JSON.parse(document.documentElement.dataset["site"] ?? "{}");
export const SITE = parseSite(settings ?? {});
if (typeof document === "undefined") {
  const env = import.meta.env;
  Object.assign(
    SITE,
    parseSite({
      ...SITE,
      serverIp: env["VITE_SERVER_IP"] || SITE.serverIp,
      discordUrl: env["VITE_DISCORD_URL"] || SITE.discordUrl,
      siteUrl: env["VITE_SITE_URL"] || SITE.siteUrl,
    }),
  );
}
