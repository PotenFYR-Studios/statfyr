import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import type { SITE } from "@/lib/site";

const fields = {
  rules: { title: "Rule title", text: "Description" },
  faq: { q: "Question", a: "Answer" },
  creators: {
    name: "Creator name",
    mc: "Minecraft username",
    platform: "Platform",
    url: "Channel URL",
    channelId: "YouTube channel ID",
  },
  news: {
    title: "Headline",
    slug: "URL slug",
    date: "Display date",
    tag: "Category",
    text: "Summary",
    body: "Article paragraphs",
    deskScene: "Card artwork",
    eventDate: "Event date with time zone",
    countdownLabel: "Countdown label",
    openedLabel: "After event label",
    openedTitle: "After event headline",
    openedText: "After event summary",
    openedBody: "After event paragraphs",
  },
};
type Group = keyof typeof fields;
type Entry = (typeof SITE)[Group][number];
const names = { rules: "rule", faq: "question", news: "article", creators: "creator" };
const empty: Record<Group, Entry> = {
  rules: { title: "", text: "" },
  faq: { q: "", a: "" },
  creators: { name: "", mc: "", platform: "YouTube", url: "", channelId: "" },
  news: { title: "", slug: "", date: "", tag: "Update", text: "", body: [] },
};

export function CommunityEditor({
  group,
  rows,
  change,
}: {
  group: Group;
  rows: Entry[];
  change: (rows: Entry[]) => void;
}) {
  const name = names[group];
  function move(from: number, to: number) {
    const next = [...rows];
    next.splice(to, 0, ...next.splice(from, 1));
    change(next);
  }
  return (
    <div className="grid gap-4">
      {rows.map((row, index) => (
        <fieldset
          key={index}
          className="grid min-w-0 gap-3 rounded-xl border border-hair bg-ink/40 p-4 sm:grid-cols-2"
        >
          <legend className="px-2 font-mc capitalize">
            {name} {index + 1}
          </legend>
          {Object.entries(fields[group]).map(([field, label]) => {
            const value = (row as Record<string, string | string[]>)[field];
            const paragraphs = field === "body" || field === "openedBody";
            const long = paragraphs || ["text", "a", "openedText"].includes(field);
            const update = (input: string) => {
              const optional = !Object.hasOwn(empty[group], field);
              const data = optional && !input ? undefined : paragraphs ? input.split("\n") : input;
              change(rows.map((entry, i) => (i === index ? { ...entry, [field]: data } : entry)));
            };
            const text = Array.isArray(value) ? value.join("\n") : (value ?? "");
            return (
              <label key={field} className={long ? "grid gap-1 sm:col-span-2" : "grid gap-1"}>
                {label}
                {field === "deskScene" ? (
                  <select
                    className="h-9 rounded-md border bg-ink px-2"
                    value={text}
                    onChange={(e) => update(e.target.value)}
                  >
                    <option value="">Default</option>
                    {["overworld", "nether", "end", "website"].map((scene) => (
                      <option key={scene}>{scene}</option>
                    ))}
                  </select>
                ) : long ? (
                  <Textarea
                    value={text}
                    placeholder={paragraphs ? "One paragraph per line" : ""}
                    onChange={(e) => update(e.target.value)}
                  />
                ) : (
                  <Input
                    value={text}
                    placeholder={
                      field === "eventDate"
                        ? "2027-01-01T18:00:00Z"
                        : field === "slug"
                          ? "spawn-tour"
                          : ""
                    }
                    onChange={(e) => update(e.target.value)}
                  />
                )}
              </label>
            );
          })}
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!index}
              onClick={() => move(index, index - 1)}
            >
              Move up
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={index === rows.length - 1}
              onClick={() => move(index, index + 1)}
            >
              Move down
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={group === "rules" && rows.length === 1}
              onClick={() => change(rows.filter((_, i) => i !== index))}
            >
              Remove {name}
            </Button>
          </div>
        </fieldset>
      ))}
      <Button
        type="button"
        variant="outline"
        className="border-dashed"
        onClick={() => change([...rows, empty[group]])}
      >
        + Add {name}
      </Button>
    </div>
  );
}
