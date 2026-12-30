import { describe, expect, it } from "vitest";
import { compactCount, parseCreatorFeed } from "@/lib/creator-feed";

const entry = (id: string, extra = '') => `<entry><yt:videoId>${id}</yt:videoId><title>Mine &amp; craft</title><media:group>${extra}<media:community><media:statistics views="77954"/></media:community></media:group></entry>`;
const wrap = (body: string) => `<feed xmlns:yt="urn:youtube" xmlns:media="urn:media">${body}</feed>`;

describe("creator feeds", () => {
  it("reads titles, views and safe thumbnails and limits to three", () => {
    const videos = parseCreatorFeed(wrap(Array.from({ length: 4 }, () => entry("49dpi4Fluzg", '<media:thumbnail url="https://i1.ytimg.com/vi/49dpi4Fluzg/hqdefault.jpg"/>')).join('')));
    expect(videos).toHaveLength(3);
    expect(videos[0]).toMatchObject({ title: 'Mine & craft', views: 77954, thumbnail: 'https://i1.ytimg.com/vi/49dpi4Fluzg/hqdefault.jpg' });
  });
  it("uses official thumbnails instead of untrusted URLs", () => {
    expect(parseCreatorFeed(wrap(entry('49dpi4Fluzg', '<media:thumbnail url="https://example.com/image.jpg"/>')))[0]?.thumbnail).toBe('https://i.ytimg.com/vi/49dpi4Fluzg/hqdefault.jpg');
  });
  it("rejects malformed XML and entity declarations", () => {
    expect(() => parseCreatorFeed('<feed>')).toThrow();
    expect(() => parseCreatorFeed('<!DOCTYPE feed><feed/>')).toThrow();
    expect(parseCreatorFeed(wrap(''))).toEqual([]);
  });
  it("formats K and M without rounding to 1000K", () => {
    expect([999, 1000, 38000, 77954, 999999, 1_250_000].map(compactCount)).toEqual(['999', '1K', '38K', '78K', '1M', '1.3M']);
  });
});