import { SITE } from "./site";

export function socialMeta(title: string, description: string, path = "/", player?: string) {
  const pageUrl = new URL(path, SITE.siteUrl);
  const image = new URL("/api/og.png", SITE.siteUrl);
  image.searchParams.set("title", title);
  image.searchParams.set("description", description);
  if (player) image.searchParams.set("player", player);
  return [
    { property: "og:url", content: pageUrl.toString() },
    { property: "og:site_name", content: SITE.name },
    { property: "og:locale", content: "en_US" },
    { property: "og:image", content: image.toString() },
    { property: "og:image:secure_url", content: image.toString() },
    { property: "og:image:alt", content: `${title} — ${SITE.name} Minecraft` },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:image:type", content: "image/png" },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:image", content: image.toString() },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
  ];
}
