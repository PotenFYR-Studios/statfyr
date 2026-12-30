import { Link } from "@tanstack/react-router";
import { Countdown, useEventPassed } from "@/components/countdown";
import { NewsDesk } from "@/components/news-desk";
import type { NewsPost } from "@/lib/sitedata";

export function NewsCard({ post }: { post: NewsPost }) {
  const done = useEventPassed(post.eventDate);
  return <article className="news-card group">
    <Link to="/news/$slug" params={{ slug: post.slug }} className="news-card-copy block rounded-t-2xl p-4 focus-visible:outline-2 focus-visible:outline-ring">
      <div className="flex items-center justify-between text-[11px] uppercase tracking-wider">
        <span className={`rounded-full border px-2 py-0.5 font-mc ${post.tag === "Update" ? "border-crimson/50 text-crimson-glow" : "border-hair text-muted-foreground"}`}>{post.tag}</span>
        <span className="font-mono text-muted-foreground">{post.date}</span>
      </div>
      <h3 className="mt-2.5 text-lg font-semibold leading-snug">{done && post.openedTitle ? post.openedTitle : post.title}</h3>
      <p className="mt-1.5 text-sm leading-[1.4] text-muted-foreground">{done && post.openedText ? post.openedText : post.text}</p>
      {post.eventDate ? <div className="mt-2"><Countdown date={post.eventDate} compact expiredLabel={post.openedLabel ?? "Now open"} /></div> : null}
    </Link>
    <div className="news-card-scene-space" aria-hidden="true" />
    <NewsDesk scene={post.deskScene ?? "overworld"} />
    <Link to="/news/$slug" params={{ slug: post.slug }} className="news-card-link flex items-center justify-between px-4 py-2 font-mono text-[11px] text-muted-foreground transition-colors hover:text-crimson-glow">
      <span>Read article</span><span aria-hidden="true" className="text-crimson-glow">↗</span>
    </Link>
  </article>;
}