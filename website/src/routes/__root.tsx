import { SITE } from "@/lib/site";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet, Link, createRootRouteWithContext, useRouter, useRouterState, HeadContent, Scripts, type ErrorComponentProps,
} from "@tanstack/react-router";
import { type ReactNode } from "react";
import { Toaster } from "sonner";

import appCss from "../styles.css?url";
import { MinecraftChat } from "@/components/minecraft-chat";
import { BiomeSwitcher } from "@/components/world-fx";
import { Backdrop, SiteFooter, SiteHeader } from "@/components/site-ui";
import { socialMeta } from "@/lib/seo";

function NotFoundComponent() {
  return (
    <div className="mx-auto max-w-md px-6 py-24 text-center">
      <h1 className="font-mono text-7xl font-bold text-crimson">404</h1>
      <h2 className="mt-4 text-xl font-semibold">Lost beyond the world border</h2>
      <p className="mt-2 text-sm text-muted-foreground">This page doesn't exist or has been moved.</p>
      <Link to="/" className="mt-6 inline-flex rounded-lg bg-crimson px-4 py-2 text-sm font-semibold text-crimson-foreground">Back to spawn</Link>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  return (
    <div className="mx-auto max-w-md px-6 py-24 text-center">
      <h1 className="text-xl font-semibold">This page didn't load</h1>
      <p className="mt-2 text-sm text-muted-foreground">Something went wrong. Try again or head back to spawn.</p>
      <div className="mt-6 flex justify-center gap-2">
        <button onClick={() => { router.invalidate(); reset(); }} className="rounded-lg bg-crimson px-4 py-2 text-sm font-semibold text-crimson-foreground">Try again</button>
        <a href="/" className="rounded-lg border border-hair px-4 py-2 text-sm">Go home</a>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: SITE.name },
      { name: "description", content: SITE.intro },
      { name: "author", content: SITE.studio },
      { name: "theme-color", content: SITE.accent },
      { property: "og:type", content: "website" },
      ...socialMeta(SITE.name, SITE.intro),
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: SITE.favicon || SITE.logo || "/server.svg" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@500;700&family=Space+Grotesk:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-site={JSON.stringify(SITE)} style={{
      "--background": SITE.backgroundColor, "--brand-accent": SITE.accent,
      "--foreground": SITE.textColor, "--muted-foreground": SITE.mutedColor,
      "--glass": SITE.panelColor, "--ink": SITE.backgroundColor, "--ink-soft": SITE.panelColor,
      "--hair": SITE.borderColor, "--primary-foreground": SITE.buttonTextColor,
      "--radius-tile": SITE.cardRadius + "px",
    } as React.CSSProperties}>
      <head><HeadContent /></head>
      <body>{children}<Scripts /></body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const admin = useRouterState({ select: state => state.location.pathname.startsWith("/admin") });
  return (
    <QueryClientProvider client={queryClient}>
      <div className="relative flex min-h-screen flex-col">
        <Backdrop />
        <RouteProgress />
        <SiteHeader />
        <main className="relative mx-auto w-full max-w-7xl flex-1 px-6 pb-10 pt-32">
          <Outlet />
        </main>
        <SiteFooter />
      </div>
      {!admin && SITE.effects && <BiomeSwitcher />}
      {!admin && SITE.chat && <MinecraftChat />}
      <Toaster theme="dark" position="bottom-center" />
    </QueryClientProvider>
  );
}

function RouteProgress() {
  const loading = useRouterState({ select: (s) => s.status === "pending" });
  return <div aria-hidden className={`route-progress ${loading ? "is-on" : ""}`} />;
}
