import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { SITE } from "./site";

const statusSchema = z.object({
  online: z.boolean(),
  players: z.object({ online: z.number().int().nonnegative(), max: z.number().int().nonnegative().optional() }).optional(),
  version: z.string().optional(),
  software: z.string().optional(),
});

export type MinecraftStatus =
  | { state: "online"; players: number; capacity?: number | undefined; version?: string | undefined; software?: string | undefined }
  | { state: "offline"; players: 0 }
  | { state: "unavailable" };

/** Public Java server ping, independent of Statfyr and never backed by sample counts. */
export const getMinecraftStatus = createServerFn({ method: "GET" }).handler(async (): Promise<MinecraftStatus> => {
  if (SITE.serverIp === "play.example.com") return { state: "unavailable" };
  try {
    const response = await fetch(`https://api.mcsrvstat.us/3/${encodeURIComponent(SITE.serverIp)}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return { state: "unavailable" };
    const result = statusSchema.safeParse(await response.json());
    if (!result.success) return { state: "unavailable" };
    const status = result.data;
    if (!status.online) return { state: "offline", players: 0 };
    if (!status.players) return { state: "unavailable" };
    return { state: "online", players: status.players.online, capacity: status.players.max, version: status.version, software: status.software };
  } catch {
    return { state: "unavailable" };
  }
});