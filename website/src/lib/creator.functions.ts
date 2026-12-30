import { createServerFn } from "@tanstack/react-start";
import { CREATORS } from "@/lib/sitedata";
import { parseCreatorFeed, type CreatorFeed } from "@/lib/creator-feed";
import { parseYouTubeProfile, parseFeedIdentity, type CreatorProfile } from "@/lib/creator-profile";
export type { CreatorProfile } from "@/lib/creator-profile";
const CACHE_MS = 5 * 60 * 1000;
const profileCache = new Map<string, { expiresAt: number; profile: CreatorProfile }>();
const feedCache = new Map<string, { expiresAt: number; data: CreatorFeed }>();
export const getCreatorProfile = createServerFn({ method: "GET" })
 .inputValidator((data: { channelId: string }) => {
   if (!data || !CREATORS.some((creator) => creator.channelId === data.channelId)) throw new Error("Unknown channel");
   return { channelId: data.channelId };
 })
 .handler(async ({ data }): Promise<CreatorProfile | null> => {
  const cached = profileCache.get(data.channelId);
  if (cached && cached.expiresAt > Date.now()) return cached.profile;
  const previousProfile = cached?.profile ?? null;
  let profile: CreatorProfile | null = null;
  try {
    const response = await fetch(`https://www.youtube.com/channel/${encodeURIComponent(data.channelId)}/about?hl=en`, {
      headers: { accept: "text/html", "accept-language": "en-US,en;q=0.9" },
      signal: AbortSignal.timeout(8_000),
    });
    if (response.ok) profile = parseYouTubeProfile(await response.text(), data.channelId);
  } catch { /* Try the public channel feed when the channel page is unavailable. */ }
  if (!profile) {
    if (previousProfile) return previousProfile;
    try {
      const feed = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(data.channelId)}`, { signal: AbortSignal.timeout(8_000) });
      if (feed.ok) profile = parseFeedIdentity(await feed.text(), data.channelId);
    } catch { /* Leave unknown counts unavailable instead of inventing data. */ }
  }
  if (!profile) return previousProfile;
  if (profile.avatar) {
    // Serve the small icon with the profile so browser-side image restrictions
    // cannot leave a broken channel portrait on self-hosted sites.
    try {
      const iconUrl = profile.avatar.replace(/=s\d+/, "=s160");
      const icon = await fetch(iconUrl, { signal: AbortSignal.timeout(4_000), redirect: "error" });
      const contentType = icon.headers.get("content-type")?.split(";")[0];
      if (icon.ok && contentType && ["image/jpeg", "image/png", "image/webp"].includes(contentType)) {
        const bytes = await icon.arrayBuffer();
        if (bytes.byteLength <= 150_000) profile.avatar = `data:${contentType};base64,${Buffer.from(bytes).toString("base64")}`;
      }
    } catch { /* Preserve the provider URL and browser skin fallback chain. */ }
  }
  profileCache.set(data.channelId, { profile, expiresAt: Date.now() + (profile.followers === null ? 60_000 : CACHE_MS) });
  return profile;
});

export const getCreatorUploads = createServerFn({ method: "GET" })
  .inputValidator((data: { channelId: string }) => {
    if (!data || !CREATORS.some((creator) => creator.channelId === data.channelId)) throw new Error("Unknown channel");
    return { channelId: data.channelId };
  })
  .handler(async ({ data }): Promise<CreatorFeed> => {
    const cached = feedCache.get(data.channelId);
    if (cached && cached.expiresAt > Date.now()) return cached.data;
    try {
      const response = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(data.channelId)}`, {
        headers: { accept: "application/atom+xml, application/xml" }, signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) throw new Error("Feed unavailable");
      const result = { videos: parseCreatorFeed(await response.text()), error: null };
      feedCache.set(data.channelId, { data: result, expiresAt: Date.now() + CACHE_MS });
      return result;
    } catch {
      return { videos: [], error: "Uploads couldn’t load right now." };
    }
  });
