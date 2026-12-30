import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { ItemSprite, spriteSource } from "../components/item-sprite";

describe("portable breakdown sprites", () => {
  it.each(["wheat", "potatoes", "carrots", "beetroots", "stone", "coal_ore", "dark_oak_stairs", "spruce_slab", "cobblestone_wall", "white_bed", "creeper_head", "barrel", "diamond_ore", "iron_pickaxe"])("embeds the %s texture", (id) => {
    expect(spriteSource(id, "item")).toMatch(/^data:image\/png;base64,/);
  });
  it.each(["sheep", "pig", "zombie", "creeper", "skeleton", "bat", "zombie_villager"])("embeds the %s portrait", (id) => {
    expect(spriteSource(id, "mob")).toMatch(/^data:image\/png;base64,/);
  });
  it("normalizes namespaces and uses the correct crop alias", () => {
    expect(spriteSource("minecraft:potatoes", "item")).toBe(spriteSource("potato", "item"));
  });
  it("changes pictures immediately when the identifier changes", () => {
    const { container, rerender } = render(<ItemSprite id="unknown_custom_block" kind="item" />);
    expect(container.querySelector("img")).toBeNull();
    rerender(<ItemSprite id="iron_pickaxe" kind="item" />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe(spriteSource("iron_pickaxe", "item"));
  });
});