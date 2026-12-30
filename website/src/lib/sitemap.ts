import { SITE } from "./site";
import { NEWS } from "./sitedata";

const STATIC = ["/", "/leaderboards", "/players", "/players/compare", "/season", "/rules", "/faq"];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function renderSitemap(base = SITE.siteUrl): string {
  const paths = [...STATIC, ...NEWS.map((n) => `/news/${encodeURIComponent(n.slug)}`)];
  const urls = paths.map((p) => `  <url><loc>${esc(new URL(p, base).href)}</loc></url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function renderRobots(base = SITE.siteUrl): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${new URL("/sitemap.xml", base).href}\n`;
}
