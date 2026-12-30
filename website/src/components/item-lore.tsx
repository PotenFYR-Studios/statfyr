import type { ReactNode } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { RARITY_LABEL, rarityOf } from "@/lib/rarity";

const titleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * Classic vanilla item tooltip: near-black fill, dark purple border, pixel-font
 * lore lines with the item name colored by rarity and a formatted rarity label.
 */
export function ItemLore({ id, kind, name, count, unit, children }: {
  id: string;
  kind: "item" | "mob";
  name: string;
  count: number;
  unit: string;
  children: ReactNode;
}) {
  const rarity = rarityOf(id, kind);
  const key = id.replace(/^minecraft:/, "").toLowerCase();
  return (
    <TooltipProvider delayDuration={120}>
      <Tooltip>
        <TooltipTrigger asChild>{children}</TooltipTrigger>
        <TooltipContent side="top" sideOffset={6} className="mc-lore z-50 max-w-72 min-w-44 px-3 py-2">
          <p className={`mc-rarity-${rarity} font-mc text-[15px] leading-snug`}>{titleCase(name)}</p>
          <p className="mc-lore-line mt-2 font-mc text-sm leading-snug text-[#aaaaaa]">{unit}: {count.toLocaleString()}</p>
          <p className="mc-lore-line font-mc text-sm leading-snug text-[#aaaaaa]">
            Rarity: <span className={`mc-rarity-${rarity}`}>{RARITY_LABEL[rarity]}</span>
          </p>
          <p className="mc-lore-id mt-1 font-mc text-[13px] italic leading-snug text-[#555555]">minecraft:{key}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
