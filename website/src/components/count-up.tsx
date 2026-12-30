import { useEffect, useState } from "react";

/** Rolls the leading number in a stat string up from 0 once on mount; non-numeric text renders as-is. */
export function CountUp({ value }: { value: string | number }) {
  const s = String(value);
  const m = s.match(/^([\d,]+(?:\.\d+)?)(.*)$/);
  const target = m ? Number(m[1]!.replace(/,/g, "")) : NaN;
  const [n, setN] = useState(target);
  useEffect(() => {
    if (!Number.isFinite(target) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => { const p = Math.min(1, (t - t0) / 900); setN(target * (1 - (1 - p) ** 3)); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  if (!m) return <>{s}</>;
  const dec = m[1]!.split(".")[1]?.length ?? 0;
  return <>{n.toLocaleString(undefined, { minimumFractionDigits: dec, maximumFractionDigits: dec })}{m[2]}</>;
}
