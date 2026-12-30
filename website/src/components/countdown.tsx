import { useEffect, useState } from "react";

type Remaining = { days: number; hours: number; minutes: number; seconds: number };

function remaining(target: number, now: number): Remaining {
  const total = Math.max(0, Math.floor((target - now) / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Live countdown to an ISO date. Renders a quiet skeleton until hydrated so
 * SSR and first paint never disagree, then ticks once per second.
 */
export function Countdown({
  date,
  compact = false,
  expiredLabel = "The wait is over",
}: {
  date: string;
  compact?: boolean;
  expiredLabel?: string;
}) {
  const target = new Date(date).getTime();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (now === null) {
    return compact ? (
      <span className="inline-block h-4 w-40 rounded bg-ink/80" aria-hidden />
    ) : (
      <div className="grid max-w-md grid-cols-4 gap-2" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="rounded-xl border border-hair/60 bg-ink/60 px-2 py-4">
            <div className="mx-auto h-7 w-10 rounded bg-ink" />
          </div>
        ))}
      </div>
    );
  }

  const left = remaining(target, now);
  if (target <= now) {
    return (
      <p className={`font-mc ${compact ? "text-xs text-crimson-glow" : "text-lg text-crimson-glow"}`}>
        {expiredLabel}
      </p>
    );
  }

  if (compact) {
    return (
      <span className="font-mono text-xs text-crimson-glow" suppressHydrationWarning>
        Opens in {left.days}d {pad(left.hours)}h {pad(left.minutes)}m
      </span>
    );
  }

  const cells: [string, string][] = [
    [String(left.days), "Days"],
    [pad(left.hours), "Hours"],
    [pad(left.minutes), "Minutes"],
    [pad(left.seconds), "Seconds"],
  ];

  return (
    <div className="grid max-w-md grid-cols-4 gap-2" role="timer" aria-live="off">
      {cells.map(([value, label]) => (
        <div key={label} className="rounded-xl border border-hair/60 bg-ink/70 px-2 py-4 text-center shadow-[inset_0_1px_0_0_hsl(0_0%_100%/4%)]">
          <div className="font-mc text-2xl text-foreground sm:text-3xl">{value}</div>
          <div className="mt-1 text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
        </div>
      ))}
    </div>
  );
}

/** True once the given ISO date has passed; re-checks every second, false until hydrated. */
export function useEventPassed(date?: string) {
  const [passed, setPassed] = useState(false);
  useEffect(() => {
    if (!date) return;
    const t = new Date(date).getTime();
    const check = () => setPassed(Date.now() >= t);
    check();
    const id = setInterval(check, 1000);
    return () => clearInterval(id);
  }, [date]);
  return passed;
}
