import { SITE } from "@/lib/site";
import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ArrowLeft, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Countdown, useEventPassed } from "@/components/countdown";
import { obsidian, portalTexture, flint, blaze } from "@/components/nether-artwork";

type Drag = { pointer: number; x: number; y: number; startX: number; startY: number };

export function NetherArticleScene({ date, children }: { date: string; children: ReactNode }) {
  const open = useEventPassed(date);
  const [lit, setLit] = useState(false);
  const [armed, setArmed] = useState(false);
  const [entering, setEntering] = useState(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const portalRef = useRef<HTMLButtonElement>(null);
  const drag = useRef<Drag | null>(null);

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    if (lit || event.button !== 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, startX: rect.left + rect.width / 2, startY: rect.top + rect.height / 2 };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    setArmed(true);
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const active = drag.current;
    if (!active || active.pointer !== event.pointerId) return;
    const x = Math.max(32, Math.min(window.innerWidth - 32, active.startX + event.clientX - active.x)) - active.startX;
    const y = Math.max(32, Math.min(window.innerHeight - 32, active.startY + event.clientY - active.y)) - active.startY;
    setOffset({ x, y });
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>) {
    const active = drag.current;
    const target = portalRef.current?.getBoundingClientRect();
    if (active && target && event.type !== "pointercancel") {
      const x = active.startX + event.clientX - active.x;
      const y = active.startY + event.clientY - active.y;
      if (x >= target.left - 24 && x <= target.right + 24 && y >= target.top - 24 && y <= target.bottom + 24) {
        setLit(true);
        setArmed(false);
      }
    }
    drag.current = null;
    setOffset({ x: 0, y: 0 });
    setDragging(false);
  }

  return (
    <>
      <div className="nether-article-layout">
        <div className="nether-article-copy min-w-0">
          <div className="nether-countdown-row">
            <div className="min-w-0 flex-1">
              <p className="mb-3 font-mc text-sm text-crimson-glow">{open ? "The seal is broken" : "The first descent begins in"}</p>
              {open
                ? <p className="font-mc text-lg">The Nether is open. Light the portal and step through.</p>
                : <Countdown date={date} expiredLabel="The Nether is open" />}
            </div>
            <Button
              variant="ghost"
              className="nether-flint"
              aria-label={lit ? "Portal ignited" : armed ? "Flint and steel selected. Activate the portal to ignite it" : "Pick up flint and steel"}
              title={lit ? "Portal ignited" : "Drag to the portal, or select then activate the portal"}
              aria-pressed={armed}
              disabled={lit}
              data-dragging={dragging}
              style={{ "--flint-x": `${offset.x}px`, "--flint-y": `${offset.y}px` } as CSSProperties}
              onPointerDown={startDrag}
              onPointerMove={moveDrag}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onClick={() => { if (!lit) setArmed(true); }}
            >
              <img src={flint} alt="" draggable={false} />
            </Button>
          </div>
          <div className="nether-article-body mt-8 space-y-5">{children}</div>
        </div>
        <aside className="nether-portal-stage" aria-label="Nether portal">
          <Button
            ref={portalRef}
            variant="ghost"
            className="nether-portal"
            data-lit={lit}
            data-armed={armed}
            aria-label={lit ? "Enter the lit Nether portal" : armed ? "Ignite the Nether portal" : "Unlit Nether portal"}
            title={lit ? "Enter the Nether" : armed ? "Ignite portal" : "An unlit obsidian portal"}
            onClick={() => {
              if (lit) setEntering(true);
              else if (armed) { setLit(true); setArmed(false); }
            }}
          >
            <span className="nether-portal-opening" aria-hidden="true">
              {lit && <span className="nether-portal-surface" style={{ backgroundImage: `url(${portalTexture})` }} />}
            </span>
            <span className="nether-portal-frame" aria-hidden="true">
              {Array.from({ length: 20 }, (_, i) => <span key={i} className={i >= 4 && i < 16 && i % 4 !== 0 && i % 4 !== 3 ? "nether-frame-gap" : "nether-frame-block"} style={i >= 4 && i < 16 && i % 4 !== 0 && i % 4 !== 3 ? undefined : { backgroundImage: `url(${obsidian})` }} />)}
            </span>
          </Button>
          <p className="nether-portal-caption font-mc text-sm" aria-live="polite">{lit ? "The gateway awakens." : "A gate. Not yet a way through."}</p>
        </aside>
      </div>
      <div className="nether-blaze-stage">
        <img src={blaze} alt="Minecraft blaze guarding the sealed Nether" className="nether-blaze" draggable={false} />
        <div className="border-l border-hair pl-5">
          <p className="font-mc text-xl">Something is waiting on the other side.</p>
          <p className="mt-2 text-sm text-muted-foreground">And it already knows you are coming.</p>
        </div>
      </div>
      <DialogPrimitive.Root open={entering} onOpenChange={setEntering}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="nether-cinematic-backdrop" />
          <DialogPrimitive.Content className="nether-cinematic" aria-describedby="nether-warning-description">
            <div className="nether-cinematic-copy">
              <p className="mb-6 font-mono text-xs uppercase text-muted-foreground">{SITE.name} · {SITE.season}</p>
              <DialogPrimitive.Title className="font-mc text-4xl leading-tight sm:text-6xl">You are not ready.<br />The Nether can wait.</DialogPrimitive.Title>
              <DialogPrimitive.Description id="nether-warning-description" className="mb-7 mt-6 text-sm text-foreground/75">The seal breaks in</DialogPrimitive.Description>
              <div className="mx-auto w-full max-w-md"><Countdown date={date} expiredLabel="The seal is broken. The Nether is open." /></div>
              <Button variant="ghost" className="mt-10 text-foreground hover:bg-glass" onClick={() => setEntering(false)}><ArrowLeft /> Back to the Overworld</Button>
            </div>
            <Button variant="ghost" size="icon" className="nether-cinematic-close" onClick={() => setEntering(false)} aria-label="Return to the article"><X /></Button>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}