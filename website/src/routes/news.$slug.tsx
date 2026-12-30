import { SITE } from "@/lib/site";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { socialMeta } from "@/lib/seo";
import { NEWS } from "@/lib/sitedata";
import { Countdown, useEventPassed } from "@/components/countdown";
import { NetherArticleScene } from "@/components/nether-article-scene";

export const Route = createFileRoute("/news/$slug")({
  loader: ({ params }) => {
    const post = NEWS.find((n) => n.slug === params.slug);
    if (!post) throw notFound();
    return post;
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.title} | ${SITE.name} News` : "News | " + SITE.name;
    const description = loaderData?.text ?? "News from " + SITE.name;
    return { meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "article" },
      ...socialMeta(title, `${description} Join ${SITE.name} at ${SITE.serverIp}.`, `/news/${encodeURIComponent(loaderData?.slug ?? "")}`),
    ] };
  },
  component: NewsArticle,
  notFoundComponent: NewsNotFound,
});

function NewsArticle() {
  const post = Route.useLoaderData();
  const done = useEventPassed(post.eventDate);
  const isNether = post.deskScene === "nether" && Boolean(post.eventDate);
  return (
    <article className={`mx-auto w-full px-4 pb-20 ${isNether ? "max-w-6xl pt-4" : "max-w-3xl pt-28"}`}>
      <Link to="/" className="font-mono text-xs text-muted-foreground transition-colors hover:text-foreground">
        ← Back to home
      </Link>
      <div className="mt-6 flex items-center gap-3 text-[11px] uppercase tracking-wider">
        <span className={`rounded-full border px-2 py-0.5 font-mc ${post.tag === "Update" ? "border-crimson/50 text-crimson-glow" : "border-hair text-muted-foreground"}`}>
          {post.tag}
        </span>
        <span className="font-mono text-muted-foreground">{post.date}</span>
      </div>
      <h1 className="mt-4 font-mc text-3xl leading-tight sm:text-4xl">{done && post.openedTitle ? post.openedTitle : post.title}</h1>
      <p className="mt-4 border-l-2 border-crimson/60 pl-4 text-base leading-relaxed text-muted-foreground">{done && post.openedText ? post.openedText : post.text}</p>
      {isNether && post.eventDate ? (
        <NetherArticleScene key={post.slug} date={post.eventDate}>
          {(done && post.openedBody ? post.openedBody : post.body).map((para, i) => <p key={i} className="leading-relaxed text-foreground/90">{para}</p>)}
        </NetherArticleScene>
      ) : <>
      {post.eventDate ? (
        <div className="mt-6 rounded-2xl border border-hair/60 bg-ink/50 p-5">
          <p className="font-mc text-sm text-crimson-glow">{done ? (post.openedLabel ?? "Now open") : (post.countdownLabel ?? "Opens in")}</p>
          {!done && <div className="mt-3"><Countdown date={post.eventDate} expiredLabel={post.openedLabel ?? "Now open"} /></div>}
        </div>
      ) : null}
      <div className="mt-8 space-y-5">
        {(done && post.openedBody ? post.openedBody : post.body).map((para, i) => (
          <p key={i} className="leading-relaxed text-foreground/90">{para}</p>
        ))}
      </div>
      </>}
    </article>
  );
}

function NewsNotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-3xl flex-col items-center justify-center px-4 pt-28 text-center">
      <h1 className="font-mc text-3xl">Article not found</h1>
      <p className="mt-3 text-sm text-muted-foreground">This news post doesn't exist or was removed.</p>
      <Link to="/" className="mt-6 rounded-lg bg-crimson px-5 py-2.5 text-sm font-semibold text-crimson-foreground transition-colors hover:bg-crimson/85">
        Back to home
      </Link>
    </div>
  );
}
