import artwork from "./breakdown-artwork.json";
import itemFallbacksRaw from "../assets/breakdown-sprites/26.3.item.json";
import mobFallbacks from "../assets/breakdown-sprites/26.3.mob.json";

const ITEMS: Record<string, number> = artwork.items;
const MOBS: Record<string, number> = artwork.mobs;
const ITEM_FALLBACKS: Record<string, { texture: string }> = itemFallbacksRaw.items ?? itemFallbacksRaw;

export function spriteSource(id: string, kind: "item" | "mob") {
  const key = id.replace(/^minecraft:/, "").toLowerCase();
  const namespaced = id.startsWith("minecraft:") ? id : `minecraft:${key}`;

  if (kind === "mob") {
    const index = MOBS[key];
    if (index !== undefined) return artwork.images[index];
    const mobs = mobFallbacks as Record<string, { texture: string } | undefined>;
    return mobs[key]?.texture ?? mobs[namespaced]?.texture;
  }

  if (ITEMS[key] !== undefined) {
    return artwork.images[ITEMS[key]];
  }

  return ITEM_FALLBACKS[key]?.texture ?? ITEM_FALLBACKS[namespaced]?.texture;
}

/** Minecraft item/block texture, or a mob head, with a lettered fallback tile. */
export function ItemSprite({ id, kind, size = 24 }: { id: string; kind: "item" | "mob"; size?: number }) {
  const src = spriteSource(id, kind);
  const box = { width: size, height: size };
  if (!src) {
    return <span style={box} aria-hidden="true" className="grid shrink-0 place-items-center rounded-sm border border-hair/70 bg-ink font-mc text-[10px] uppercase text-muted-foreground">{id.replace(/^minecraft:/, "").charAt(0)}</span>;
  }
  return <img src={src} alt="" style={box} loading="lazy" className="shrink-0 object-contain [image-rendering:pixelated]" />;
}
