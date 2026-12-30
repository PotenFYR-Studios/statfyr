import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { decodePng } from "./png-decode";

const TIMEOUT = 8000;

/** Downloads a raw cape texture and returns it as a data URL, rejecting anything skinview3d can't render (legacy 2:1 or modern 92x64 layouts only). */
async function fetchCapePng(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) });
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    const img = await decodePng(bytes);
    if (!img || (img.height * 2 !== img.width && img.width * 64 !== img.height * 92)) return null;
    return `data:image/png;base64,${Buffer.from(bytes).toString("base64")}`;
  } catch {
    return null;
  }
}

/** Username → premium Mojang UUID. 204/404 means the name isn't a premium account. */
async function premiumUuid(name: string): Promise<string | null> {
  try {
    const res = await fetch(`https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(name)}`, { signal: AbortSignal.timeout(TIMEOUT) });
    if (res.status !== 200) return null;
    const d = (await res.json()) as { id?: string };
    return typeof d.id === "string" ? d.id : null;
  } catch {
    return null;
  }
}

/** Mojang-owned cape (Migrator, MineCon, …) from the profile's signed texture payload. */
async function mojangCape(uuid: string): Promise<string | null> {
  try {
    const res = await fetch(`https://sessionserver.mojang.com/session/minecraft/profile/${uuid}`, { signal: AbortSignal.timeout(TIMEOUT) });
    if (!res.ok) return null;
    const d = (await res.json()) as { properties?: { name: string; value: string }[] };
    const value = d.properties?.find((p) => p.name === "textures")?.value;
    if (!value) return null;
    const { textures } = JSON.parse(Buffer.from(value, "base64").toString("utf8")) as { textures?: { CAPE?: { url?: string } } };
    const url = textures?.CAPE?.url?.replace("http://", "https://");
    return url ? fetchCapePng(url) : null;
  } catch {
    return null;
  }
}

const cache = new Map<string, { at: number; data: string | null }>();
const TTL = 30 * 60_000;

/** Resolve the real cape for a player: premium UUID via Mojang, session textures first, OptiFine second. Null = they own no cape. */
async function resolveCape(name: string, uuid: string | undefined): Promise<string | null> {
  const key = name.toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  if (cache.size > 500) cache.clear();

  // Statfyr's uuid can be offline-mode, so also confirm via the name → premium uuid lookup.
  const ids = [...(uuid ? [uuid] : [])];
  const premium = await premiumUuid(name);
  if (premium && !ids.includes(premium)) ids.push(premium);
  let data: string | null = null;
  for (const id of ids) {
    data = await mojangCape(id);
    if (data) break;
  }
  data ??= await fetchCapePng(`https://optifine.net/capes/${encodeURIComponent(name)}.png`);

  cache.set(key, { at: Date.now(), data });
  return data;
}

export const getPlayerCape = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({
    name: z.string().trim().regex(/^[A-Za-z0-9_]{1,16}$/),
    uuid: z.string().regex(/^[0-9a-fA-F-]{32,36}$/).optional(),
  }).parse(d))
  .handler(async ({ data }): Promise<string | null> => resolveCape(data.name, data.uuid));
