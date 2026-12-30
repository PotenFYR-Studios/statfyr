import { useEffect, useRef, type CSSProperties, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import grass from "@/assets/news-objects/grass.png";
import pickaxe from "@/assets/news-objects/pickaxe.png";
import sword from "@/assets/news-objects/sword.png";
import compass from "@/assets/news-objects/compass.png";
import crafting from "@/assets/news-objects/crafting.png";
import lantern from "@/assets/news-objects/lantern.png";
import portal from "@/assets/news-objects/portal.png";
import obsidian from "@/assets/news-objects/obsidian.png";
import lava from "@/assets/news-objects/lava.png";
import magma from "@/assets/news-objects/magma.png";
import blaze from "@/assets/news-objects/blaze.png";
import star from "@/assets/news-objects/star.png";
import laptop from "@/assets/news-objects/laptop.png";
import map from "@/assets/news-objects/map.png";
import crown from "@/assets/news-objects/crown.png";
import sign from "@/assets/news-objects/sign.png";
import chest from "@/assets/news-objects/chest.png";
import overworldBackground from "@/assets/news-backgrounds/overworld.jpg";
import netherBackground from "@/assets/news-backgrounds/nether.jpg";
import endBackground from "@/assets/news-backgrounds/end.jpg";
import endFrame from "@/assets/news-objects/end-frame.png";
import enderEye from "@/assets/news-objects/ender-eye.png";
import endStone from "@/assets/news-objects/end-stone.png";
import dragonEgg from "@/assets/news-objects/dragon-egg.png";
import websiteBackground from "@/assets/news-backgrounds/website.jpg";

const BACKGROUNDS: Record<string, string> = { overworld: overworldBackground, nether: netherBackground, end: endBackground, website: websiteBackground };

type Item = { name: string; image: string; x: number; y: number; size: number; angle: number; glow?: string | undefined };
const item = (name: string, image: string, x: number, y: number, size: number, angle = 0, glow?: string): Item => ({ name, image, x, y, size, angle, glow });
const SCENES: Record<string, Item[]> = {
  overworld: [item("Grass block", grass, 9, 57, 58, -8), item("Crafting table", crafting, 25, 25, 61, 3), item("Diamond pickaxe", pickaxe, 49, 33, 76, -12), item("Compass", compass, 67, 73, 53, 10), item("Diamond sword", sword, 86, 30, 78, 12), item("Lantern", lantern, 33, 80, 46, -4, "warm")],
  nether: [item("Magma block", magma, 9, 71, 52, -6, "warm"), item("Obsidian block", obsidian, 27, 45, 54, 5), item("Nether portal", portal, 51, 35, 116, -3, "portal"), item("Lava bucket", lava, 75, 78, 49, 8, "warm"), item("Blaze", blaze, 88, 27, 69, -4, "warm"), item("Nether star", star, 27, 13, 35, 8, "warm")],
  end: [item("End stone", endStone, 10, 66, 54, -6), item("Eye of Ender", enderEye, 28, 20, 38, 8, "portal"), item("End portal frame", endFrame, 50, 36, 96, 2, "portal"), item("Dragon egg", dragonEgg, 72, 76, 50, 6, "portal"), item("Diamond sword", sword, 88, 30, 72, 12), item("Crown", crown, 30, 80, 40, -6)],
  website: [item("Minecraft map", map, 20, 73, 81, -9), item("Grass block", grass, 10, 26, 50, -5), item("Laptop", laptop, 49, 43, 112, 2, "screen"), item("Crown", crown, 72, 18, 40, -8), item("New website sign", sign, 89, 51, 66, 7), item("Chest", chest, 76, 85, 53, -4)],
};

export function NewsDesk({ scene }: { scene: string }) {
  return <div className={`news-desk news-desk-${scene}`} role="group" aria-label={`${scene} miniature objects`}>
    <img className="news-desk-landscape" src={BACKGROUNDS[scene] ?? overworldBackground} alt="" aria-hidden="true" draggable={false} loading="lazy" width={1152} height={576} />
    <div className="desk-particles" aria-hidden="true"><i /><i /><i /><i /></div>
    {(SCENES[scene] ?? SCENES["overworld"] ?? []).map((object) => <DeskObject key={object.name} object={object} />)}
  </div>;
}

function DeskObject({ object }: { object: Item }) {
  const ref = useRef<HTMLButtonElement>(null);
  const position = useRef({ x: 0, y: 0 });
  const drag = useRef<{ id: number; x: number; y: number; originX: number; originY: number; lastX: number } | null>(null);

  const place = (x: number, y: number) => {
    const node = ref.current;
    const parent = node?.parentElement;
    if (!node || !parent) return;
    const margin = 9;
    position.current = {
      x: Math.max(margin, Math.min(x, parent.clientWidth - node.offsetWidth - margin)),
      y: Math.max(margin, Math.min(y, parent.clientHeight - node.offsetHeight - margin)),
    };
    node.style.setProperty("--object-x", `${position.current.x}px`);
    node.style.setProperty("--object-y", `${position.current.y}px`);
  };

  useEffect(() => {
    const node = ref.current;
    const parent = node?.parentElement;
    if (!node || !parent) return;
    let initialized = false;
    const resize = new ResizeObserver(() => {
      if (!initialized) {
        const sceneTop = parent.clientHeight - 146;
        place((parent.clientWidth - node.offsetWidth) * object.x / 100, sceneTop + (112 - node.offsetHeight) * object.y / 100);
        initialized = true;
      } else place(position.current.x, position.current.y);
    });
    resize.observe(parent);
    return () => resize.disconnect();
  }, [object]);

  const release = (event: PointerEvent<HTMLButtonElement>) => {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    event.currentTarget.dataset["dragging"] = "false";
    event.currentTarget.style.setProperty("--drag-tilt", "0deg");
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };

  return <Button ref={ref} type="button" variant="ghost"
    className={`desk-object ${object.glow ? `desk-object-${object.glow}` : ""}`}
    style={{ "--object-size": `${object.size * .78}px`, "--object-angle": `${object.angle}deg` } as CSSProperties}
    aria-label={`Move ${object.name}`} title={object.name}
    onClick={(e) => e.stopPropagation()}
    onPointerDown={(e) => {
      if (e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, originX: position.current.x, originY: position.current.y, lastX: e.clientX };
      const siblings = e.currentTarget.parentElement?.querySelectorAll<HTMLElement>(".desk-object");
      siblings?.forEach((node) => { node.style.zIndex = ""; });
      e.currentTarget.style.zIndex = "10";
      e.currentTarget.dataset["dragging"] = "true";
    }}
    onPointerMove={(e) => {
      const active = drag.current;
      if (!active || active.id !== e.pointerId) return;
      place(active.originX + e.clientX - active.x, active.originY + e.clientY - active.y);
      e.currentTarget.style.setProperty("--drag-tilt", `${Math.max(-9, Math.min(9, (e.clientX - active.lastX) * .5))}deg`);
      active.lastX = e.clientX;
    }}
    onPointerUp={release} onPointerCancel={release}
    onLostPointerCapture={() => { drag.current = null; if (ref.current) ref.current.dataset["dragging"] = "false"; }}
    onKeyDown={(e) => {
      const offsets: Record<string, [number, number]> = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] };
      const offset = offsets[e.key];
      if (!offset) return;
      e.preventDefault(); place(position.current.x + offset[0], position.current.y + offset[1]);
    }}>
    <img src={object.image} alt="" draggable={false} loading="lazy" width={280} height={280} />
  </Button>;
}