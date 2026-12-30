import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Dices, X } from "lucide-react";
import { Skin } from "./leaderboard-list";
import { Avatar } from "./site-ui";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getAllPlayerNames } from "@/lib/statfyr.functions";

const KEY = "statfyr-wheel";

export function useWheelUnlock() {
  const [on, setOn] = useState(false);
  useEffect(() => { if (localStorage.getItem(KEY) === "1") setOn(true); }, []);
  const unlock = () => {
    if (on) return;
    localStorage.setItem(KEY, "1");
    setOn(true);
    toast.success("You discovered a hidden feature!", { description: "A spin wheel is now next to the search box." });
  };
  return [on, unlock] as const;
}

export function PlayerWheel({ names: fallback }: { names: string[] }) {
  const allFn = useServerFn(getAllPlayerNames);
  const all = useQuery({ queryKey: ["all-player-names"], queryFn: () => allFn(), staleTime: 300_000 });
  const names = all.data?.length ? all.data : fallback;
  const [open, setOpen] = useState(false);
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [pick, setPick] = useState<string | null>(null);
  const [list, setList] = useState<string[]>([]);
  const [up, setUp] = useState(0);
  useEffect(() => { if (open && !spinning && !pick && all.data?.length) shuffle(); }, [all.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const shuffle = () => {
    const a = [...names];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
    setList(a.slice(0, 16));
  };
  const seg = 360 / Math.max(list.length, 1);

  const spin = () => {
    if (spinning || !list.length) return;
    const i = Math.floor(Math.random() * list.length);
    setPick(null);
    setSpinning(true);
    // Pointer sits at the top; land segment i's centre under it.
    const next = angle - (angle % 360) + 360 * 5 + (360 - (i * seg + seg / 2));
    setAngle(next);
    setTimeout(() => { setSpinning(false); setUp(next); setPick(list[i]!); }, 4200);
  };

  return (
    <>
      <button onClick={() => { shuffle(); setOpen(true); setPick(null); }} title="Spin the wheel" aria-label="Open the player wheel"
        className="pop-in inline-flex items-center gap-1.5 rounded-lg border border-crimson/60 bg-ink/70 px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-ink">
        <Dices className="size-3.5 text-crimson" />Spin
      </button>
      {open && createPortal(
        <div role="dialog" aria-modal aria-label="Player wheel" className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-background/80 p-3 backdrop-blur-sm sm:p-4" onClick={() => !spinning && setOpen(false)}>
          <div className="tile relative my-auto w-full max-w-md p-5 text-center sm:p-6" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setOpen(false)} disabled={spinning} aria-label="Close" className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"><X className="size-4" /></button>
            <span className="eyebrow">Player Wheel</span>
            <div className="relative mx-auto mt-5 aspect-square w-full max-w-[min(300px,72vw)] sm:max-w-[320px]">
              <div aria-hidden className="wheel-flare" data-spin={spinning} />
              <div aria-hidden className="wheel-rim" data-spin={spinning}>{Array.from({ length: 24 }).map((_, i) => <span key={i} style={{ transform: `rotate(${i * 15}deg)`, animationDelay: `${(i % 2) * 0.18}s` }} />)}</div>
              <div aria-hidden className="absolute left-1/2 top-[-6px] z-20 -translate-x-1/2 border-x-[10px] border-t-[16px] border-x-transparent border-t-[#f7b500] drop-shadow-[0_0_6px_#f7b500]" />
              <div className="absolute inset-[7%] rounded-full"
                style={{
                  transform: `rotate(${angle}deg)`, transition: spinning ? "transform 4.2s cubic-bezier(.15,.85,.2,1)" : "none",
                  background: `conic-gradient(${list.map((_, i) => `${i % 2 ? "#f5a623" : "#c4161c"} ${i * seg}deg ${(i + 1) * seg}deg`).join(",")})`,
                }}>
                {list.map((n, i) => {
                  const c = ((i * seg + seg / 2) * Math.PI) / 180;
                  return (
                    <span key={n} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${50 + 38 * Math.sin(c)}%`, top: `${50 - 38 * Math.cos(c)}%` }}>
                      <span className="block" style={{ transform: `rotate(${-up}deg)`, transition: spinning ? "none" : "transform .8s cubic-bezier(.2,.8,.2,1)" }}>
                        <Avatar name={n} size={24} />
                      </span>
                    </span>
                  );
                })}
              </div>
              <div className="absolute inset-[28%] z-10 grid place-items-center overflow-hidden rounded-full border-4 border-[#f7b500] bg-background shadow-[0_0_18px_-4px_#f7b500]">
                {pick ? <Skin key={pick} name={pick} className="pop-in h-[90%] w-full" /> : <span className="font-mc text-xs text-muted-foreground">{spinning ? "Spinning…" : "?"}</span>}
              </div>
            </div>
            {pick ? (
              <div className="mt-5">
                <p className="font-mc text-xl">{pick}</p>
                <Link to="/players/$name" params={{ name: pick }} className="mt-3 inline-block rounded-lg bg-crimson px-4 py-2 text-sm font-semibold text-crimson-foreground">View profile</Link>
              </div>
            ) : (
              <button onClick={spin} disabled={spinning || !list.length} className="mt-5 rounded-lg bg-crimson px-5 py-2 text-sm font-semibold text-crimson-foreground disabled:opacity-50">{spinning ? "Spinning…" : "Spin the wheel"}</button>
            )}
            {pick && <button onClick={() => { shuffle(); setPick(null); }} className="mt-2 block w-full text-xs text-muted-foreground hover:text-foreground">Spin again</button>}
          </div>
        </div>, document.body
      )}
    </>
  );
}
