import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Cookie, Flag, Download, Footprints, Hand, PersonStanding, RotateCw, Shield, Star, Sword, Target } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { SITE, skinUrls } from "@/lib/site";
import { getPlayerCape } from "@/lib/cape.functions";

type Emote = "idle" | "walk" | "run" | "wave" | "crouch" | "bow" | "shield" | "swing" | "eat";

/** Running figure in Lucide's stroke style (Lucide ships no runner icon). */
function RunIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="15" cy="4" r="2" /><path d="M7 21l3-5 3 2 1 4" /><path d="M10 16l1-6 4 2 3 3" /><path d="M6 11l3-3h4" />
    </svg>
  );
}

/** Interactive 3D skin: drag to rotate, scroll to zoom, icon emote controls, download via texture preview. */
export function SkinViewer({ name, uuid, status, children }: { name: string; uuid?: string | null; status?: React.ReactNode; children?: React.ReactNode }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const viewer = useRef<any>(null);
  const [emote, setEmote] = useState<Emote>("walk");
  const [spin, setSpin] = useState(false);
  const [open, setOpen] = useState(false);
  const [follow, setFollow] = useState(true);
  const [cape, setCape] = useState(true);
  const [ready, setReady] = useState(0);
  const look = useRef({ on: true, x: 0, y: 0, cx: 0, cy: 0 });
  const [failed, setFailed] = useState(false);
  const [skinUrl, setSkinUrl] = useState(() => skinUrls(name)[0]!);
  const capeFn = useServerFn(getPlayerCape);
  const capeQuery = useQuery({
    queryKey: ["cape", name],
    queryFn: () => capeFn({ data: { name, uuid: uuid ?? undefined } }),
    enabled: cape && !failed,
    staleTime: 15 * 60_000,
    retry: false,
  });

  useEffect(() => {
    if (failed) return;
    let observer: IntersectionObserver | undefined;
    let disposed = false;
    const urls = skinUrls(name);
    import("skinview3d").then(async (s) => {
      if (disposed || !ref.current) return;
      const v = new s.SkinViewer({ canvas: ref.current, width: 260, height: 340 });
      viewer.current = { v, s };
      observer = new IntersectionObserver(([entry]) => {
        if (!disposed && entry) v.renderPaused = !entry.isIntersecting;
      });
      observer.observe(ref.current);
      // Narrow FOV + studio lighting reads closer to Minecraft's inventory paperdoll.
      v.fov = 30;
      v.zoom = 0.9;
      const lv = v as any;
      // Hi-DPI: razor-sharp voxels on Retina/4K screens.
      if (lv.renderer) {
        lv.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        lv.renderer.toneMapping = 4; // ACESFilmic
      }
      // 3-point studio lighting: warm key + cool rim, cloned from the bundled
      // light class so we never mix two three.js instances.
      if (lv.globalLight) {
        lv.globalLight.intensity = 1.1;
        const key = lv.globalLight.clone();
        key.color.set(0xfff5ea); key.intensity = 1.1; key.position.set(30, 45, 40);
        const rim = lv.globalLight.clone();
        rim.color.set(0xd0e0ff); rim.intensity = 0.45; rim.position.set(-30, 20, -40);
        v.scene.add(key, rim);
      }
      if (lv.cameraLight) lv.cameraLight.intensity = 0.55;
      v.playerObject.rotation.y = -0.45;
      v.controls.enableZoom = true;
      v.controls.enablePan = false;
      v.animation = new s.WalkingAnimation();
      v.animation.speed = 0.6;
      setReady((n) => n + 1);
      for (const u of urls) {
        if (disposed) return;
        try { await v.loadSkin(u); if (!disposed) setSkinUrl(u); return; } catch { /* try next provider */ }
      }
      if (!disposed) setFailed(true);
    }).catch(() => { if (!disposed) setFailed(true); });
    return () => {
      disposed = true;
      observer?.disconnect();
      viewer.current?.v.dispose();
      viewer.current = null;
    };
  }, [name, failed]);

  useEffect(() => {
    const c = viewer.current; if (!c) return;
    const anims: Record<Emote, () => any> = {
      idle: () => new c.s.IdleAnimation(),
      walk: () => Object.assign(new c.s.WalkingAnimation(), { speed: 0.6 }),
      run: () => Object.assign(new c.s.RunningAnimation(), { speed: 0.8 }),
      wave: () => Object.assign(new c.s.WaveAnimation(), { speed: 0.8 }),
      // runOnce clamps the cycle at the crouched frame, so the pose holds instead of bobbing.
      crouch: () => Object.assign(new c.s.CrouchAnimation(), { runOnce: true }),
      bow: () => pose((s, t) => { s.rightArm.rotation.set(-Math.PI / 2, 0, 0.1); s.leftArm.rotation.set(-Math.PI / 2, 0.5, 0); s.head.rotation.y = 0.3 + Math.sin(t * 2) * 0.02; }),
      shield: () => pose((s) => { s.leftArm.rotation.set(-1.1, 0.6, 0); s.rightArm.rotation.set(-0.3, 0, 0); }),
      swing: () => pose((s, t) => { s.rightArm.rotation.set(-Math.PI / 2 - Math.sin(t * 6) * 1.2, 0, 0); }),
      eat: () => pose((s, t) => { s.rightArm.rotation.set(-1.3 + Math.sin(t * 12) * 0.12, 0.5, 0); s.head.rotation.x = 0.2; }),
    };
    function pose(f: (s: any, t: number) => void) {
      const a = new c.s.IdleAnimation();
      const b = a.animate.bind(a);
      let t = 0;
      a.animate = (p: any, d: number) => { b(p, d); t += d ?? 0.016; f(p.skin, t); };
      return a;
    }
    const anim = anims[emote]();
    const base = anim.animate.bind(anim);
    // Head tracks the cursor on top of whatever emote is playing.
    anim.animate = (p: any, d: number) => {
      base(p, d);
      const h = p.skin.head.rotation, t = look.current;
      if (!t.on) { t.y *= 0.9; t.x *= 0.9; }
      t.cy += (t.y - t.cy) * 0.15; t.cx += (t.x - t.cx) * 0.15;
      if (t.on || Math.abs(t.cy) > 0.001) { h.y = t.cy; h.x = t.cx; }
    };
    c.v.animation = anim;
  }, [emote, ready]);
  useEffect(() => { if (viewer.current) viewer.current.v.autoRotate = spin; }, [spin]);
  useEffect(() => {
    const c = viewer.current; if (!c) return;
    if (!cape) { c.v.resetCape(); return; }
    if (capeQuery.isPending) return;
    let live = true;
    const fallback = () => { if (live && !c.v.disposed) c.v.loadCape(serverCape()); };
    // Real cape resolved server-side (name → premium UUID → Mojang session textures → OptiFine); server cape only when the player owns none.
    if (capeQuery.data) c.v.loadCape(capeQuery.data).catch(fallback); else fallback();
    return () => { live = false; };
  }, [cape, ready, name, capeQuery.data, capeQuery.isPending, failed]);
  useEffect(() => {
    look.current.on = follow;
    if (!follow || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { look.current.on = false; return; }
    const onMove = (e: PointerEvent) => {
      const el = ref.current, c = viewer.current; if (!el || !c || c.v.renderPaused || e.buttons) return;
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / 400;
      const dy = (e.clientY - (r.top + r.height * 0.2)) / 400;
      const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));
      // Compensate for the body's yaw (and orbit) so the face points at the cursor.
      const yaw = clamp(dx, 1.1) - c.v.playerObject.rotation.y - c.v.controls.getAzimuthalAngle();
      look.current.y = clamp(yaw, 1.1);
      look.current.x = clamp(dy, 0.6);
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [follow]);

  async function download() {
    const res = await fetch(skinUrl);
    const url = URL.createObjectURL(await res.blob());
    const a = Object.assign(document.createElement("a"), { href: url, download: `${name}-skin.png` });
    a.click();
    URL.revokeObjectURL(url);
  }

  const btn = "btn-soft inline-flex items-center gap-1.5 rounded-lg border border-hair/60 bg-ink/70 px-2.5 py-1.5 text-xs text-muted-foreground hover:border-hair hover:text-foreground aria-pressed:border-crimson/70 aria-pressed:text-foreground";
  const icon = "btn-soft grid size-9 place-items-center rounded-lg border border-hair/60 bg-ink/70 text-muted-foreground hover:border-hair hover:text-foreground aria-pressed:border-crimson/70 aria-pressed:text-foreground";
  const controls: [string, React.ReactNode, boolean, () => void][] = [
    ["Walk", <Footprints className="size-4" />, emote === "walk", () => setEmote(emote === "walk" ? "idle" : "walk")],
    ["Run", <RunIcon />, emote === "run", () => setEmote(emote === "run" ? "idle" : "run")],
    ["Wave", <Hand className="size-4" />, emote === "wave", () => setEmote(emote === "wave" ? "idle" : "wave")],
    [emote === "crouch" ? "Stand" : "Crouch", <PersonStanding className="size-4" />, emote === "crouch", () => setEmote((e) => (e === "crouch" ? "idle" : "crouch"))],
    ...([["Bow aim", "bow", Target], ["Shield block", "shield", Shield], ["Sword swing", "swing", Sword], ["Eat", "eat", Cookie]] as const).map(([l, k, I]) => [l, <I className="size-4" />, emote === k, () => setEmote(emote === k ? "idle" : k)] as [string, React.ReactNode, boolean, () => void]),
    ["Follow cursor", <Star className="size-4" />, follow, () => setFollow(!follow)],
    ["Cape", <Flag className="size-4" />, cape, () => setCape(!cape)],
    ["Spin", <RotateCw className="size-4" />, spin, () => setSpin(!spin)],
  ];
  return (
    <div className="flex w-full min-w-0 flex-col items-center">
      <div className="relative flex w-full max-w-full flex-col items-center">
        {status && <div className="absolute right-0 top-0 z-10">{status}</div>}
        {failed ? <div className="grid h-[340px] w-[260px] max-w-full place-items-center font-mc text-4xl text-muted-foreground">?</div>
          : <canvas ref={ref} aria-label={`${name}'s skin, drag to rotate`} className="max-w-full cursor-grab active:cursor-grabbing drop-shadow-[0_12px_14px_rgb(0_0_0/0.55)]" />}
        <p className="mt-1 text-[11px] text-muted-foreground">Drag to rotate · scroll to zoom</p>
      </div>
      <div className="mt-3 flex w-full flex-wrap justify-center gap-1.5">
        {controls.map(([label, ic, on, fn]) => (
          <button key={label} type="button" className={icon} aria-label={label} title={label} aria-pressed={on} onClick={fn}>{ic}</button>
        ))}
      </div>
      {children}
      <Button variant="outline" className="btn-soft mt-5 w-full font-mc" onClick={() => setOpen(true)}><Download className="size-4" />Download</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="font-mc">{name}'s skin</DialogTitle></DialogHeader>
          <img src={skinUrl} alt={`${name}'s skin texture`} className="mx-auto w-64 rounded-lg border border-hair/60 bg-ink [image-rendering:pixelated]" />
          <button type="button" className={`${btn} mx-auto`} onClick={download}><Download className="size-3.5" />Download PNG</button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function serverCape() {
  const c = Object.assign(document.createElement("canvas"), { width: 64, height: 32 });
  const g = c.getContext("2d")!;
  g.fillStyle = "#1a0507"; g.fillRect(0, 0, 22, 17);
  for (const ox of [1, 12]) {
    g.fillStyle = "#8f0f1b"; g.fillRect(ox, 1, 10, 16);
    g.fillStyle = "#c81e2c"; g.fillRect(ox, 1, 10, 2); g.fillRect(ox, 15, 10, 2);
    g.fillStyle = "#3a0a0f"; g.fillRect(ox, 1, 1, 16); g.fillRect(ox + 9, 1, 1, 16);
  }
  g.fillStyle = SITE.accent;
  g.fillRect(1, 1, 10, 16);
  g.fillStyle = "#fff"; g.font = "bold 9px monospace";
  g.fillText(SITE.name.charAt(0).toUpperCase(), 3, 12);
  return c;
}
