import { XMLParser, XMLValidator } from "fast-xml-parser";

export type CreatorVideo = { id: string; title: string; url: string; thumbnail: string; views: number | null };
export type CreatorFeed = { videos: CreatorVideo[]; error: string | null };

export function compactCount(value: number) {
  if (value < 1000) return String(value);
  const divisor = value >= 1_000_000 ? 1_000_000 : 1000;
  const scaled = Math.round(value / divisor * 10) / 10;
  if (divisor === 1000 && scaled >= 1000) return "1M";
  return `${scaled}${divisor === 1_000_000 ? "M" : "K"}`;
}

export function parseCreatorFeed(xml: string): CreatorVideo[] {
  if (xml.length > 500_000 || /<!DOCTYPE|<!ENTITY/i.test(xml) || XMLValidator.validate(xml) !== true) {
    throw new Error("Invalid feed");
  }
  const parser = new XMLParser({ ignoreAttributes: false, parseTagValue: false, processEntities: true });
  const feed = parser.parse(xml)?.feed;
  if (!feed || typeof feed !== "object") throw new Error("Invalid feed");
  const entries = Array.isArray(feed.entry) ? feed.entry : feed.entry ? [feed.entry] : [];
  return entries.flatMap((entry: Record<string, any>): CreatorVideo[] => {
    const id = entry["yt:videoId"];
    const title = entry["title"];
    if (typeof id !== "string" || !/^[A-Za-z0-9_-]{11}$/.test(id) || typeof title !== "string") return [];
    const group = entry["media:group"];
    const thumbnails = group?.["media:thumbnail"];
    const candidate = (Array.isArray(thumbnails) ? thumbnails[0] : thumbnails)?.["@_url"];
    let thumbnail = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
    try {
      const url = new URL(candidate);
      if (url.protocol === "https:" && (url.hostname === "ytimg.com" || url.hostname.endsWith(".ytimg.com"))) thumbnail = url.href;
    } catch { /* Use the official thumbnail derived from the video id. */ }
    const raw = group?.["media:community"]?.["media:statistics"]?.["@_views"];
    const count = raw === undefined ? NaN : Number(raw);
    return [{ id, title: title.slice(0, 300), url: `https://www.youtube.com/watch?v=${id}`, thumbnail, views: Number.isFinite(count) && count >= 0 ? Math.floor(count) : null }];
  }).slice(0, 3);
}