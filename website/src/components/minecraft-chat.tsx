import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { SITE } from "@/lib/site";

type Tone = "hint" | "ok" | "err" | "info";
type Line = { id: number; text: string; tone: Tone };

const HELP: [string, string][] = [
  ["/help", "Show this list"],
  ["/leaderboard", "Open the leaderboards"],
  ["/players", "Browse player profiles"],
  ["/season", "Season information"],
  ["/rules", "Open the rule book"],
  ["/faq", "Open the FAQ book"],
  ["/ip", "Copy the server IP"],
  ["/discord", "Join the Discord"],
  ["/spawn", "Teleport to the home page"],
  ["/seed", "Reveal the world seed"],
  ["/kill", "Not recommended"],
  ["/clear", "Clear the chat"],
];

const DEATHS = ["fell out of the world", "experienced kinetic energy", "tried to swim in lava", "was blown up by Creeper", "hit the ground too hard"];

let nextId = 1;

export function MinecraftChat() {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("/");
  const [lines, setLines] = useState<Line[]>([]);
  const [dead, setDead] = useState<"dead" | "joke" | null>(null);
  const history = useRef<string[]>([]);
  const histIdx = useRef(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "/" || open || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (document.querySelector("[role=dialog]")) return;
      e.preventDefault();
      setValue("/");
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onDown = (e: PointerEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight }); }, [lines, open]);

  const say = (...items: [string, Tone][]) =>
    setLines((l) => [...l, ...items.map(([text, tone]) => ({ id: nextId++, text, tone }))].slice(-40));

  const go = (to: string, label: string) => { say([`Teleporting to ${label}...`, "ok"]); navigate({ to }); };

  const run = (raw: string) => {
    const input = raw.trim();
    if (!input || input === "/") return;
    history.current = [input, ...history.current.filter((h) => h !== input)].slice(0, 30);
    histIdx.current = -1;
    say([`> ${input}`, "info"]);
    if (!input.startsWith("/")) { say(["<You> " + input, "info"], ["Nobody is listening here. Try /help", "hint"]); return; }
    const [cmd, ...args] = input.slice(1).toLowerCase().split(/\s+/);
    switch (cmd) {
      case "help": case "?":
        say(["--- Showing help ---", "hint"], ...HELP.map(([c, d]) => [`${c}  ${d}`, "hint"] as [string, Tone]));
        break;
      case "leaderboard": case "leaderboards": case "lb": case "top": go("/leaderboards", "the leaderboards"); break;
      case "players": case "list": go("/players", "the players"); break;
      case "season": go("/season", SITE.season); break;
      case "rules": go("/rules", "the rule book"); break;
      case "faq": go("/faq", "the FAQ"); break;
      case "spawn": case "home": go("/", "spawn (" + SITE.spawn + ")"); break;
      case "ip":
        navigator.clipboard?.writeText(SITE.serverIp).then(
          () => say([`Copied ${SITE.serverIp} to your clipboard!`, "ok"]),
          () => say([`Server IP: ${SITE.serverIp}`, "info"]),
        );
        break;
      case "discord":
        if (!SITE.discordUrl) { say(["No invite configured.", "err"]); break; }
        say([`Opening ${SITE.discordUrl}`, "ok"]);
        window.open(SITE.discordUrl, "_blank", "noopener,noreferrer");
        break;
      case "gamemode": case "gm": case "give": case "tp": case "fly": case "creative":
        say(["You do not have permission to perform this command.", "err"]); break;
      case "op": case "deop": say(["Operator commands are unavailable here.", "err"]); break;
      case "kill":
        say([`You ${DEATHS[Math.floor(Math.random() * DEATHS.length)]}`, "err"]);
        setOpen(false);
        setDead("dead");
        break;
      case "time":
        if (args[0] === "set") say([`Set the time to ${args[1] === "night" ? "13000" : "1000"}`, "ok"]);
        else say(["Usage: /time set <day|night>", "hint"]);
        break;
      case "seed": say(["Seed: [classified]. Explore it yourself.", "hint"]); break;
      case "me": say([`* You ${args.join(" ") || "wave"}`, "info"]); break;
      case "clear": setLines([]); break;
      default: say([`Unknown command "${cmd}". Type /help for help.`, "err"]);
    }
  };

  const suggestions = value.startsWith("/") && value.length > 1
    ? HELP.filter(([c]) => c.startsWith(value.toLowerCase().split(/\s/)[0]!)).slice(0, 5)
    : HELP.slice(0, 5);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
    else if (e.key === "Enter") { e.preventDefault(); run(value); setValue(""); }
    else if (e.key === "Tab") {
      e.preventDefault();
      const first = suggestions[0]?.[0];
      if (first && value.startsWith("/")) setValue(first + " ");
    }
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      const h = history.current;
      if (!h.length) return;
      e.preventDefault();
      const i = Math.max(-1, Math.min(h.length - 1, histIdx.current + (e.key === "ArrowUp" ? 1 : -1)));
      histIdx.current = i;
      setValue(i === -1 ? "" : h[i]!);
    }
  };

  const respawn = () => { setDead(null); navigate({ to: "/" }); window.scrollTo({ top: 0 }); };
  const deleteWorld = () => {
    setDead("joke");
    window.setTimeout(respawn, 2200);
  };

  return (
    <>
      {dead && (
        <div className="mc-death" role="dialog" aria-modal="true" aria-label="You died">
          <div className="mc-death-panel">
            <h2 className="mc-death-title">You died!</h2>
            <p className="mc-death-score">Score: 0</p>
            {dead === "joke" ? (
              <p className="mc-death-joke">Just joking. Your world is safe.</p>
            ) : (
              <div className="mc-death-btns">
                <button className="mc-death-btn" onClick={deleteWorld}>Delete world</button>
                <button className="mc-death-btn" onClick={respawn}>Spectate world</button>
              </div>
            )}
          </div>
        </div>
      )}
      {open && (
        <div ref={boxRef} className="mc-chat" role="region" aria-label="Server chat">
          {lines.length > 0 && (
            <div ref={logRef} className="mc-chat-log" aria-live="polite">
              {lines.map((l) => <p key={l.id} className={`mc-chat-${l.tone}`}>{l.text}</p>)}
            </div>
          )}
          <div className="mc-chat-suggest" aria-hidden="true">
            {suggestions.map(([c, d]) => (
              <button key={c} type="button" tabIndex={-1} onMouseDown={(e) => { e.preventDefault(); setValue(c + " "); inputRef.current?.focus(); }}>
                {c} <span className="mc-chat-suggest-desc">{d}</span>
              </button>
            ))}
          </div>
          <input
            ref={inputRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onKeyDown}
            className="mc-chat-input"
            aria-label="Type a command, try /help"
            spellCheck={false}
            autoComplete="off"
            maxLength={100}
          />
        </div>
      )}
    </>
  );
}
