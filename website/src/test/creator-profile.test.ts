import { describe, expect, it } from "vitest";
import { parseYouTubeProfile, parseFeedIdentity } from "@/lib/creator-profile";

const channelId = "UC1234567890123456789012";
const page = (header: unknown, id = channelId, avatar = "https://yt3.googleusercontent.com/portrait=s900") => `<script>var ytInitialData = ${JSON.stringify({ metadata: { channelMetadataRenderer: { externalId: id, title: "Example", vanityChannelUrl: "http://www.youtube.com/@ExampleMC", avatar: { thumbnails: [{ url: avatar }] } } }, header })};</script>`;

describe("YouTube channel profiles", () => {
  it("reads current channel metadata and modern subscriber counts", () => {
    expect(parseYouTubeProfile(page({ pageHeaderRenderer: { content: { pageHeaderViewModel: { metadata: { contentMetadataViewModel: { metadataRows: [{ metadataParts: [{ text: { content: "195K subscribers" } }] }] } } } } } }), channelId)).toEqual({ name: "Example", handle: "@ExampleMC", followers: 195000, avatar: "https://yt3.googleusercontent.com/portrait=s900" });
  });
  it("reads legacy subscriber counts", () => {
    expect(parseYouTubeProfile(page({ c4TabbedHeaderRenderer: { subscriberCountText: { simpleText: "1.25M subscribers" } } }), channelId)?.followers).toBe(1250000);
  });
  it("keeps hidden subscribers unknown rather than zero", () => {
    expect(parseYouTubeProfile(page({}), channelId)?.followers).toBeNull();
  });
  it("rejects a mismatched channel", () => {
    expect(parseYouTubeProfile(page({}, "UCother"), channelId)).toBeNull();
  });
  it("never accepts an unrelated avatar host", () => {
    expect(parseYouTubeProfile(page({}, channelId, "https://example.com/portrait"), channelId)?.avatar).toBe("");
  });
  it("uses RSS identity without fabricating subscribers or portraits", () => {
    expect(parseFeedIdentity(`<feed><yt:channelId>${channelId.slice(2)}</yt:channelId><title>Example</title></feed>`, channelId)).toEqual({ name: "Example", handle: "", followers: null, avatar: "" });
  });
  it("handles malformed pages", () => {
    expect(parseYouTubeProfile("var ytInitialData = {invalid};", channelId)).toBeNull();
  });
});