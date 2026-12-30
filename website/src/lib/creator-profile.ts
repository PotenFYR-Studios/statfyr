export type CreatorProfile = {
  name: string;
  handle: string;
  followers: number | null;
  avatar: string;
};

type RecordValue = Record<string, unknown>;
const record = (value: unknown): RecordValue =>
  value && typeof value === "object" && !Array.isArray(value) ? value as RecordValue : {};

function subscriberCount(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = value.match(/^([\d,]+(?:\.\d+)?)\s*([KMB])?\s+subscribers?$/i);
  if (!match) return null;
  const count = Number(match[1]?.replace(/,/g, "")) * ({ K: 1_000, M: 1_000_000, B: 1_000_000_000 }[match[2]?.toUpperCase() ?? ""] ?? 1);
  return Number.isFinite(count) && count >= 0 ? Math.round(count) : null;
}

function findSubscribers(value: unknown): number | null {
  const direct = subscriberCount(value);
  if (direct !== null) return direct;
  if (!value || typeof value !== "object") return null;
  for (const child of Object.values(value)) {
    const count = findSubscribers(child);
    if (count !== null) return count;
  }
  return null;
}

// Parse only YouTube's channel metadata, never arbitrary page text or scripts.
export function parseYouTubeProfile(html: string, channelId: string): CreatorProfile | null {
  if (html.length > 3_000_000) return null;
  const match = html.match(/(?:var\s+ytInitialData|window\["ytInitialData"\])\s*=\s*(\{.*?\});/s);
  if (!match?.[1]) return null;
  try {
    const data = record(JSON.parse(match[1]));
    const metadata = record(record(data["metadata"])["channelMetadataRenderer"]);
    if (metadata["externalId"] !== channelId || typeof metadata["title"] !== "string") return null;
    const canonical = metadata["vanityChannelUrl"];
    let handle = "";
    if (typeof canonical === "string") {
      const url = new URL(canonical);
      if (url.hostname === "www.youtube.com" && /^\/@[\w.-]+$/.test(url.pathname)) handle = url.pathname.slice(1);
    }
    const thumbnails = record(metadata["avatar"])["thumbnails"];
    const candidate = Array.isArray(thumbnails) ? record(thumbnails[0])["url"] : null;
    let avatar = "";
    if (typeof candidate === "string") {
      const url = new URL(candidate);
      if (url.protocol === "https:" && url.hostname.endsWith(".googleusercontent.com")) avatar = url.href;
    }
    return { name: metadata["title"].slice(0, 80), handle: handle.slice(0, 64), followers: findSubscribers(data["header"]), avatar };
  } catch {
    return null;
  }
}

export function parseFeedIdentity(xml: string, channelId: string): CreatorProfile | null {
  const id = xml.match(/<yt:channelId>([^<]+)<\/yt:channelId>/)?.[1];
  const name = xml.match(/<title>([^<]+)<\/title>/)?.[1];
  if ((id !== channelId && `UC${id}` !== channelId) || !name) return null;
  return { name: name.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">"), handle: "", followers: null, avatar: "" };
}