import { createFileRoute } from "@tanstack/react-router";
import { socialMeta } from "@/lib/seo";
import { PageHeader } from "@/components/site-ui";
import { SITE } from "@/lib/site";
import { FAQ_PAGE } from "@/lib/sitedata";
import { MinecraftBook } from "@/components/minecraft-book";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const T = () => "FAQ & How to Join | " + SITE.name + " " + SITE.season;
const D = () => "How to join " + SITE.name + ", the server IP, where spawn is, and answers to common questions.";

export const Route = createFileRoute("/faq")({
  head: () => ({ meta: [{ title: T() }, { name: "description", content: D() }, { property: "og:title", content: T() }, { property: "og:description", content: D() }, { property: "og:type", content: "website" }, ...socialMeta(T(), `${D()} Join at ${SITE.serverIp}.`, "/faq")] }),
  component: Page,
});

function Page() {
  const pages = [
    <article className="book-entry">
      <h2>How to join</h2>
      <ol>{FAQ_PAGE.joinSteps.map((step) => <li key={step}>{step}</li>)}</ol>
      <div className="mt-6 border-t border-book-muted/25 pt-4">
        <p className="break-all font-mc font-bold">{SITE.serverIp}</p>
        <Button variant="link" className="h-auto px-0 text-book-ink underline decoration-book-muted underline-offset-4" onClick={async () => {
          try { await navigator.clipboard.writeText(SITE.serverIp); toast.success("Server IP copied"); }
          catch { toast.error("Couldn't copy. Select the IP instead."); }
        }}>Copy server IP</Button>
      </div>
    </article>,
    ...Array.from({ length: Math.ceil(FAQ_PAGE.faq.length / 2) }, (_, page) => (
      <div>{FAQ_PAGE.faq.slice(page * 2, page * 2 + 2).map(({ q, a }) => (
        <article key={q} className="book-entry"><h2>{q}</h2><p>{a}</p></article>
      ))}</div>
    )),
  ];
  return (
    <>
      <PageHeader centered eyebrow="Help" title="FAQ" />
      <div id="join" className="scroll-mt-24"><MinecraftBook title="Server handbook" pages={pages} tabs={[{ label: "Join", page: 0 }, { label: "Server", page: 1 }, { label: "World", page: 2 }, { label: "Help", page: pages.length - 1 }]} /></div>
      {SITE.discordUrl && <div className="mt-7 flex justify-center">
        <Button asChild variant="outline" className="font-mc">
          <a href={SITE.discordUrl} target="_blank" rel="noreferrer">Join the Discord ↗</a>
        </Button>
      </div>}
    </>
  );
}
