import { z } from "zod";

const system = z.object({
  status: z.string(),
  plugin_version: z.string().optional(),
  minecraft_version: z.string().optional(),
  server_version: z.string().optional(),
  uptime_seconds: z.number().nonnegative().optional(),
  platform: z.string().optional(),
  all_time_only: z.boolean().optional(),
});
const healthSchema = z.union([
  z.object({ system, players: z.object({ online: z.number().int().nonnegative(), max: z.number().int().nonnegative().optional() }) }),
  system.extend({ online_players: z.number().int().nonnegative(), max_players: z.number().int().nonnegative().optional() }),
]);

/** Accept both the current nested Statfyr payload and older flat health responses. */
export function normalizeHealth(payload: unknown) {
  const parsed = healthSchema.safeParse(payload);
  if (!parsed.success) return null;
  const data = parsed.data;
  if ("system" in data) return { ...data.system, online_players: data.players.online, max_players: data.players.max };
  return data;
}

export type Health = NonNullable<ReturnType<typeof normalizeHealth>>;
