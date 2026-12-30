import { describe, expect, it } from "vitest";
import { normalizeHealth } from "../lib/health";

describe("Statfyr health normalization", () => {
  it("reads the nested response including zero online players", () => {
    expect(normalizeHealth({ system: { status: "ok", minecraft_version: "26.3", platform: "Purpur 26.3", uptime_seconds: 88 }, players: { online: 0, max: 1000 } })).toMatchObject({ status: "ok", online_players: 0, max_players: 1000, minecraft_version: "26.3", platform: "Purpur 26.3", uptime_seconds: 88 });
  });
  it("preserves older flat responses", () => {
    expect(normalizeHealth({ status: "ok", online_players: 12, minecraft_version: "1.21" })).toMatchObject({ online_players: 12, minecraft_version: "1.21" });
  });
  it("rejects missing player counts rather than inventing one", () => {
    expect(normalizeHealth({ system: { status: "ok" } })).toBeNull();
  });
});