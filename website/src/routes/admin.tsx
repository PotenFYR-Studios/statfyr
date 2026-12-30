import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { McIcon } from "@/components/mc-icons";
import { SITE } from "@/lib/site";
import { parseSite } from "@/config";
import { CommunityEditor } from "@/components/community-editor";
import hero from "@/assets/hero.jpg";
import { ZodError } from "zod";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Site settings | " + SITE.name },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: Admin,
});

const groups = [
  ["Identity", "name", "studio", "tagline", "intro", "serverIp", "siteUrl", "discordUrl", "footer"],
  ["World", "season", "gameMode", "spawn", "border", "joinLabel", "joinSteps"],
  [
    "Homepage",
    "announcement",
    "showStatus",
    "showSearch",
    "showLeaderboard",
    "showWorld",
    "showRules",
    "showFaq",
    "showCommunity",
    "showNews",
    "showCreators",
    "newsHeading",
    "creatorsHeading",
    "defaultBoard",
    "boardRows",
    "cycleSeconds",
  ],
  [
    "Appearance",
    "accent",
    "backgroundColor",
    "panelColor",
    "textColor",
    "mutedColor",
    "buttonTextColor",
    "borderColor",
    "cardRadius",
    "heroOpacity",
    "backgroundOpacity",
    "logo",
    "favicon",
    "hero",
    "background",
    "effects",
    "chat",
  ],
  ["Community", "rules", "faq", "news", "creators"],
] as const;
const images = ["logo", "hero", "favicon", "background"] as const;
type ImageKey = (typeof images)[number];
type Uploads = Partial<Record<ImageKey, File>>;
const ranges = {
  cardRadius: [0, 40, "px"],
  heroOpacity: [0, 100, "%"],
  backgroundOpacity: [0, 100, "%"],
  cycleSeconds: [0, 120, "s"],
  boardRows: [1, 25, ""],
} as const;
const labels: Record<string, string> = {
  name: "Server name",
  studio: "Owner or team",
  serverIp: "Minecraft address",
  siteUrl: "Public website URL",
  discordUrl: "Discord invite",
  intro: "Introduction",
  gameMode: "Game mode",
  backgroundColor: "Background color",
  hero: "Homepage image",
  background: "Page background",
  effects: "World effects",
  chat: "Command chat",
  faq: "FAQ",
  joinLabel: "Join button text",
  joinSteps: "Join instructions (one step per line)",
  footer: "Footer note",
  panelColor: "Card color",
  textColor: "Text color",
  mutedColor: "Secondary text",
  buttonTextColor: "Button text",
  borderColor: "Borders",
  cardRadius: "Card corners",
  heroOpacity: "Homepage image opacity",
  backgroundOpacity: "Page background opacity",
  showStatus: "Server status",
  showSearch: "Player search",
  showLeaderboard: "Leaderboard",
  showWorld: "World facts",
  showRules: "Rules preview",
  showFaq: "FAQ preview",
  showCommunity: "Community or comparison",
  showNews: "News",
  showCreators: "Creators",
  newsHeading: "News heading",
  creatorsHeading: "Creators heading",
  defaultBoard: "First leaderboard",
  boardRows: "Leaderboard rows",
  cycleSeconds: "Rotation interval (0 pauses)",
  announcement: "Announcement (optional)",
};

export function Admin() {
  const [revision, setRevision] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(true);
  const [draft, setDraft] = useState(SITE);
  const [uploads, setUploads] = useState<Uploads>({});
  const [previews, setPreviews] = useState<Partial<Record<ImageKey, string>>>({});
  useEffect(() => {
    const urls: Partial<Record<ImageKey, string>> = {};
    for (const key of images) {
      const file = uploads[key];
      if (file) urls[key] = URL.createObjectURL(file);
    }
    setPreviews(urls);
    return () => Object.values(urls).forEach((url) => URL.revokeObjectURL(url));
  }, [uploads]);
  const imageSrc = (key: ImageKey) =>
    previews[key] ?? (/^(https?:\/\/|\/branding\/)/.test(draft[key]) ? draft[key] : "");
  const [tab, setTab] = useState<string>("Identity");
  async function send(action: string, data = {}) {
    setBusy(true);
    try {
      const payload = JSON.stringify({ action, ...data });
      const form = new FormData();
      if (action === "save")
        for (const key of images) {
          const file = uploads[key];
          if (file) form.set(key, file);
        }
      const multipart = [...form.keys()].length > 0;
      if (multipart) form.set("payload", payload);
      const response = await fetch("/api/admin", {
        method: "POST",
        ...(multipart
          ? { body: form }
          : { headers: { "Content-Type": "application/json" }, body: payload }),
      });
      const result = await response.json();
      setMessage(result.message);
      if (response.ok && action === "save") {
        sessionStorage.setItem("statfyr-published", tab);
        location.reload();
        return;
      }
      if (response.ok && action !== "probe")
        setRevision(action === "logout" ? "" : result.revision);
      if (response.ok && action === "check") {
        const saved = sessionStorage.getItem("statfyr-published");
        if (saved) {
          setTab(saved);
          setMessage("Changes published.");
          sessionStorage.removeItem("statfyr-published");
        }
      }
      if (response.status === 401) setRevision("");
      if (response.ok && action === "logout") {
        setDraft(SITE);
        setUploads({});
      }
    } catch {
      setMessage("Could not reach the admin service.");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void send("check");
  }, []);
  if (!revision)
    return (
      <form
        className="tile mx-auto mt-10 grid max-w-md gap-5 p-8"
        method="post"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          void send("login", { token: new FormData(form).get("token") });
          form.reset();
        }}
      >
        <McIcon name="golden_helmet" size={40} />
        <h1 className="font-mc text-3xl">Server admin</h1>
        <p className="text-sm text-muted-foreground">
          Use STATFYR_ADMIN_TOKEN from the website’s private .env file.
        </p>
        <label className="grid gap-2 text-sm">
          Admin token
          <Input type="password" name="token" autoComplete="current-password" required />
        </label>
        <Button disabled={busy} className="bg-crimson text-crimson-foreground hover:bg-crimson/80">
          Sign in
        </Button>
        <p role="status" className="text-sm text-muted-foreground">
          {message}
        </p>
      </form>
    );

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        try {
          void send("save", { revision, settings: parseSite(draft) });
        } catch (error) {
          if (!(error instanceof ZodError)) throw error;
          const issue = error.issues[0]!;
          const key = String(issue.path[0]);
          setTab(groups.find((group) => group.some((field) => field === key))?.[0] ?? "Identity");
          const path = issue.path
            .map((part) =>
              typeof part === "number" ? "#" + (part + 1) : labels[String(part)] || String(part),
            )
            .join(" ");
          setMessage(path + " · " + issue.message);
        }
      }}
    >
      <div className="mb-6 flex items-center justify-between">
        <div>
          <span className="eyebrow">Server admin</span>
          <h1 className="font-mc text-4xl">Site settings</h1>
        </div>
        <Button variant="outline" type="button" disabled={busy} onClick={() => send("logout")}>
          Sign out
        </Button>
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="tile min-w-0 p-4 sm:p-6">
          <div className="mb-6 flex flex-wrap gap-2">
            {groups.map(([name]) => (
              <Button
                key={name}
                type="button"
                variant="outline"
                aria-pressed={tab === name}
                className="font-mc aria-pressed:border-crimson aria-pressed:text-crimson"
                onClick={() => setTab(name)}
              >
                {name}
              </Button>
            ))}
          </div>
          {groups.map(([name, ...keys]) => (
            <fieldset disabled={busy} hidden={tab !== name} key={name} className="min-w-0">
              <legend className="sr-only">{name}</legend>
              {name === "Appearance" && (
                <p className="mb-4 text-sm text-muted-foreground">
                  Choose a PNG, JPG, WebP or GIF up to 5 MiB, or paste an image URL. Files upload
                  when you publish.
                </p>
              )}
              {name === "Community" && (
                <p className="mb-4 text-sm text-muted-foreground">
                  Add and reorder entries. The first three rules appear on the homepage. FAQ entries
                  follow the server facts.
                </p>
              )}
              {name === "Homepage" && (
                <p className="mb-4 text-sm text-muted-foreground">
                  Choose homepage sections. Hiding a section leaves its page and data accessible.
                </p>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                {keys.map((key) => {
                  const value = draft[key];
                  const title = labels[key] ?? key.charAt(0).toUpperCase() + key.slice(1);
                  if (key === "news" || key === "rules" || key === "faq" || key === "creators") {
                    return (
                      <details
                        key={key}
                        className="rounded-xl border border-hair p-4 text-sm sm:col-span-2"
                      >
                        <summary className="cursor-pointer font-mc text-base open:mb-4">
                          {title} ({draft[key].length})
                        </summary>
                        <div className="pt-4">
                          <CommunityEditor
                            group={key}
                            rows={draft[key]}
                            change={(rows) => setDraft({ ...draft, [key]: rows })}
                          />
                        </div>
                      </details>
                    );
                  }
                  if (images.some((field) => field === key)) {
                    const field = key as ImageKey;
                    const src = imageSrc(field);
                    return (
                      <div
                        key={key}
                        className="grid min-w-0 gap-3 rounded-xl border border-hair p-3 sm:col-span-2 sm:grid-cols-[5rem_1fr]"
                      >
                        <div className="grid h-20 place-items-center overflow-hidden rounded-lg bg-ink">
                          {src ? (
                            <img
                              src={src}
                              alt={title + " preview"}
                              referrerPolicy="no-referrer"
                              className="size-20 object-contain"
                            />
                          ) : (
                            <McIcon name="grass_block" size={32} />
                          )}
                        </div>
                        <div className="grid min-w-0 gap-2">
                          <label className="grid gap-1 text-sm">
                            {title}
                            <Input
                              placeholder="https://… or /branding/file.png"
                              value={draft[field]}
                              onChange={(e) => {
                                setDraft({ ...draft, [field]: e.target.value });
                                setUploads({ ...uploads, [field]: undefined });
                              }}
                            />
                          </label>
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="cursor-pointer rounded-md border border-hair px-3 py-1.5 text-sm focus-within:ring-2">
                              Choose file
                              <input
                                className="sr-only"
                                type="file"
                                aria-label={"Upload " + title}
                                accept="image/png,image/jpeg,image/webp,image/gif"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = "";
                                  if (!file) return;
                                  if (
                                    file.size > 5 * 1024 * 1024 ||
                                    ![
                                      "image/png",
                                      "image/jpeg",
                                      "image/webp",
                                      "image/gif",
                                    ].includes(file.type)
                                  ) {
                                    setMessage("Use PNG, JPEG, GIF or WebP up to 5 MiB.");
                                    return;
                                  }
                                  setDraft({ ...draft, [field]: "" });
                                  setUploads({ ...uploads, [field]: file });
                                  setMessage("");
                                }}
                              />
                            </label>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setDraft({ ...draft, [field]: "" });
                                setUploads({ ...uploads, [field]: undefined });
                              }}
                            >
                              Clear
                            </Button>
                            <span className="truncate text-xs text-muted-foreground">
                              {uploads[field]?.name}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  }
                  return (
                    <label
                      key={key}
                      className={`grid gap-2 text-sm ${Array.isArray(value) || key === "intro" ? "sm:col-span-2" : ""}`}
                    >
                      {title}
                      {Array.isArray(value) ? (
                        <Textarea
                          value={value.join("\n")}
                          className="min-h-32"
                          onChange={(e) =>
                            setDraft({ ...draft, joinSteps: e.target.value.split("\n") })
                          }
                        />
                      ) : typeof value === "number" ? (
                        <div className="flex gap-3">
                          <input
                            className="min-w-0 flex-1 accent-crimson"
                            type="range"
                            min={ranges[key as keyof typeof ranges][0]}
                            max={ranges[key as keyof typeof ranges][1]}
                            value={value}
                            onChange={(e) => setDraft({ ...draft, [key]: e.target.valueAsNumber })}
                          />
                          <span className="font-mono">
                            {value}
                            {ranges[key as keyof typeof ranges][2]}
                          </span>
                        </div>
                      ) : key === "defaultBoard" ? (
                        <select
                          className="rounded-md border bg-ink px-3 py-2"
                          value={draft.defaultBoard}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              defaultBoard: e.target.value as typeof SITE.defaultBoard,
                            })
                          }
                        >
                          <option value="playerkills">Kills</option>
                          <option value="playtime">Playtime</option>
                          <option value="blocks_mined">Blocks mined</option>
                          <option value="deaths">Deaths</option>
                        </select>
                      ) : typeof value === "boolean" ? (
                        <input
                          type="checkbox"
                          className="size-5 accent-crimson"
                          checked={value}
                          onChange={(e) => setDraft({ ...draft, [key]: e.target.checked })}
                        />
                      ) : key === "intro" ? (
                        <Textarea
                          value={value}
                          onChange={(e) => setDraft({ ...draft, intro: e.target.value })}
                        />
                      ) : (
                        <Input
                          type={key === "accent" || key.endsWith("Color") ? "color" : "text"}
                          value={value}
                          onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                        />
                      )}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
        </section>
        <aside className="grid h-fit min-w-0 gap-4 lg:sticky lg:top-32 lg:max-h-[calc(100dvh-9rem)] lg:overflow-y-auto">
          <div className="flex items-center justify-between">
            <span className="eyebrow">Live preview</span>
            <a href="/" target="_blank" rel="noreferrer" className="text-xs hover:underline">
              View published site ↗
            </a>
          </div>
          <div
            className="relative isolate overflow-hidden break-words rounded-2xl border p-4"
            style={{
              backgroundColor: draft.backgroundColor,
              color: draft.textColor,
              borderColor: draft.borderColor,
            }}
          >
            {imageSrc("background") && (
              <img
                alt=""
                referrerPolicy="no-referrer"
                src={imageSrc("background")}
                className="absolute inset-0 -z-10 size-full object-cover"
                style={{ opacity: draft.backgroundOpacity / 100 }}
              />
            )}
            <div
              className="flex items-center gap-2 rounded-xl p-2 font-mc"
              style={{ color: draft.accent, backgroundColor: draft.panelColor }}
            >
              {imageSrc("logo") && (
                <img
                  src={imageSrc("logo")}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="size-7 object-contain"
                />
              )}
              <span className="truncate">{draft.name}</span>
            </div>
            {draft.announcement && (
              <p className="my-2 line-clamp-2 text-xs">{draft.announcement}</p>
            )}
            <div
              className="relative isolate mt-3 overflow-hidden border p-4"
              style={{
                borderRadius: draft.cardRadius,
                borderColor: draft.borderColor,
                backgroundColor: draft.backgroundColor,
              }}
            >
              <img
                src={imageSrc("hero") || hero}
                alt=""
                referrerPolicy="no-referrer"
                className="absolute inset-0 -z-10 size-full object-cover"
                style={{ opacity: draft.heroOpacity / 100 }}
              />
              <div
                className="absolute inset-0 -z-10"
                style={{
                  background: "linear-gradient(to right," + draft.backgroundColor + ",transparent)",
                }}
              />
              <span className="font-mc text-xs">
                {draft.season} · {draft.gameMode}
              </span>
              <p className="my-3 text-2xl font-bold">{draft.tagline}</p>
              <p className="line-clamp-4 text-sm" style={{ color: draft.mutedColor }}>
                {draft.intro}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
                <span
                  className="rounded-lg px-3 py-2"
                  style={{ background: draft.accent, color: draft.buttonTextColor }}
                >
                  {draft.joinLabel}
                </span>
                <span className="break-all font-mono">{draft.serverIp}</span>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              {groups[2]
                .slice(1)
                .filter((key) => key.startsWith("show") && draft[key as keyof typeof draft])
                .map((key) => (
                  <span
                    key={key}
                    className="rounded-lg border px-2 py-1"
                    style={{ background: draft.panelColor, borderColor: draft.borderColor }}
                  >
                    {labels[key]}
                  </span>
                ))}
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            These settings are public. Keep passwords and API keys out of this form.
          </p>
          <Button
            disabled={busy}
            size="lg"
            className="bg-crimson font-mc text-crimson-foreground hover:bg-crimson/80"
          >
            Publish changes
          </Button>
          <Button disabled={busy} type="button" variant="outline" onClick={() => send("probe")}>
            Check Statfyr connection
          </Button>
          <Button
            disabled={busy}
            type="button"
            variant="ghost"
            onClick={() => {
              if (window.confirm("Discard all unpublished changes?")) {
                setDraft(SITE);
                setUploads({});
                setMessage("Draft reset to published settings.");
              }
            }}
          >
            Discard changes
          </Button>
          <p role="status" className="text-sm">
            {message}
          </p>
        </aside>
      </div>
    </form>
  );
}
