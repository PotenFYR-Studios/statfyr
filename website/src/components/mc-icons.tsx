// Official Minecraft item sprites (Mojang, 16/32px) bundled locally.
// Rendered with image-rendering: pixelated so they stay crisp at any size.
import diamondSword from "@/assets/mc-icons/diamond_sword.png";
import clock from "@/assets/mc-icons/clock.png";
import diamondPickaxe from "@/assets/mc-icons/diamond_pickaxe.png";
import skeletonSkull from "@/assets/mc-icons/skeleton_skull.png";
import bow from "@/assets/mc-icons/bow.png";
import bone from "@/assets/mc-icons/bone.png";
import ironBoots from "@/assets/mc-icons/iron_boots.png";
import craftingTable from "@/assets/mc-icons/crafting_table.png";
import grassBlock from "@/assets/mc-icons/grass_block.png";
import goldenHelmet from "@/assets/mc-icons/golden_helmet.png";
import playerHead from "@/assets/mc-icons/player_head.png";
import enchantedBook from "@/assets/mc-icons/enchanted_book.png";
import knowledgeBook from "@/assets/mc-icons/knowledge_book.png";
import compass from "@/assets/mc-icons/compass.png";
import ironDoor from "@/assets/mc-icons/iron_door.png";

export const MC_ICONS = {
  diamond_sword: diamondSword,
  clock,
  diamond_pickaxe: diamondPickaxe,
  skeleton_skull: skeletonSkull,
  bow,
  bone,
  iron_boots: ironBoots,
  crafting_table: craftingTable,
  grass_block: grassBlock,
  golden_helmet: goldenHelmet,
  player_head: playerHead,
  enchanted_book: enchantedBook,
  knowledge_book: knowledgeBook,
  compass,
  iron_door: ironDoor,
} as const;

export type McIconName = keyof typeof MC_ICONS;

export function McIcon({
  name,
  size = 24,
  className = "",
}: {
  name: McIconName;
  size?: number;
  className?: string;
}) {
  return (
    <img
      src={MC_ICONS[name]}
      alt=""
      width={size}
      height={size}
      draggable={false}
      className={`shrink-0 select-none ${className}`}
      style={{ width: size, height: size, imageRendering: "pixelated" }}
    />
  );
}
