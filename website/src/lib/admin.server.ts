import { randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { loadImage } from "@napi-rs/canvas";
import { ZodError } from "zod";
import { parseSite, SITE } from "../config";
import { refreshSite } from "./sitedata";
import { statfyrGet } from "./statfyr.server";
import { normalizeHealth } from "./health";

const sessions = new Map<string, number>();
const lifetime = 3600;
let failures: number[] = [];
let revision = randomBytes(16).toString("hex");

const maxImage = 5 * 1024 * 1024;
async function readArtwork(file: File) {
  if (!file.size || file.size > maxImage) return null;
  const bytes = Buffer.from(await file.arrayBuffer());
  const start = bytes.toString("hex", 0, 12);
  const ext = start.startsWith("89504e470d0a1a0a")
    ? "png"
    : start.startsWith("ffd8ff")
      ? "jpg"
      : /^47494638(37|39)61/.test(start)
        ? "gif"
        : /^52494646.{8}57454250/.test(start)
          ? "webp"
          : null;
  if (!ext) return null;
  const decoded = await loadImage(bytes).catch(() => null);
  if (!decoded || !decoded.width || !decoded.height || decoded.width * decoded.height > 16777216)
    return null;
  return { path: "/branding/" + randomBytes(16).toString("hex") + "." + ext, bytes };
}

export async function admin(request: Request) {
  const headers = new Headers({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  const reply = (status: number, message: string) =>
    Response.json({ message, ...(status === 200 && { revision }) }, { status, headers });
  const key = process.env["STATFYR_ADMIN_TOKEN"];
  const origin = process.env["STATFYR_ADMIN_ORIGIN"] || "http://127.0.0.1:3000";
  const secure = origin.startsWith("https://");
  if (
    !key ||
    key.length < 32 ||
    key === process.env["STATFYR_API_KEY"] ||
    (!secure && !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin))
  ) {
    return reply(503, "Admin access is disabled. Check the server environment.");
  }
  const type = request.headers.get("content-type");
  const multipart = type?.startsWith("multipart/form-data;");
  if (
    request.method !== "POST" ||
    request.headers.get("origin") !== origin ||
    (!multipart && type !== "application/json")
  )
    return reply(403, "Use the configured admin origin.");
  const length = Number(request.headers.get("content-length"));
  if (!length || length > (multipart ? 21 * 1024 * 1024 : 131072))
    return reply(413, "Request too large.");
  let body = multipart ? null : await request.json().catch(() => null);
  const cookie = secure ? "__Host-statfyr" : "statfyr_local";
  const session = request.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((c) => c.startsWith(cookie + "="))
    ?.slice(cookie.length + 1);
  const setCookie = (value: string, age: number) =>
    headers.set(
      "Set-Cookie",
      `${cookie}=${value}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Strict${secure ? "; Secure" : ""}`,
    );
  const now = Date.now();
  for (const [id, expiry] of sessions) if (expiry <= now) sessions.delete(id);
  if (body?.action === "login") {
    failures = failures.filter((time) => now - time < 60000);
    if (failures.length >= 10) return reply(429, "Too many attempts. Try again in one minute.");
    const candidate = Buffer.from(typeof body.token === "string" ? body.token : "");
    if (
      candidate.length !== Buffer.byteLength(key) ||
      !timingSafeEqual(candidate, Buffer.from(key))
    ) {
      failures.push(now);
      return reply(401, "Invalid admin token.");
    }
    const id = randomBytes(32).toString("hex");
    if (session) sessions.delete(session);
    if (sessions.size >= 20) sessions.delete(sessions.keys().next().value!);
    sessions.set(id, now + lifetime * 1000);
    setCookie(id, lifetime);
    return reply(200, "Signed in.");
  }
  if (!session || !sessions.has(session)) return reply(401, "Sign in to manage this site.");
  if (body?.action === "check") return reply(200, "");
  if (body?.action === "probe") {
    const result = await statfyrGet("/health");
    if (!result.ok)
      return reply(
        502,
        result.status === 401 || result.status === 403
          ? "Statfyr denied access. Check the API key and allowed IP addresses."
          : result.status === 429
            ? "Statfyr is rate limiting the website."
            : "Cannot reach Statfyr. Check the API URL and TLS.",
      );
    const health = normalizeHealth(result.data);
    return health
      ? reply(
          200,
          `Statfyr ${health.plugin_version ?? ""} · ${health.platform ?? "Minecraft"} · ${health.online_players} online`,
        )
      : reply(502, "The server responded without a recognized Statfyr health report.");
  }
  if (body?.action === "logout") {
    sessions.delete(session);
    setCookie("", 0);
    return reply(200, "Signed out.");
  }
  try {
    const form = multipart ? await request.formData().catch(() => null) : null;
    if (form) {
      const payload = form.get("payload");
      if (typeof payload !== "string" || Buffer.byteLength(payload) > 131072)
        return reply(400, "Invalid settings payload.");
      try {
        body = JSON.parse(payload);
      } catch {
        return reply(400, "Invalid settings payload.");
      }
    }
    if (body?.action !== "save") return reply(400, "Unknown admin action.");
    if (body.revision !== revision) return reply(409, "Settings changed. Reload before saving.");
    const settings = parseSite(body.settings);
    const uploads = [];
    for (const field of ["background", "hero", "logo", "favicon"] as const) {
      const file = form?.get(field);
      if (!file || typeof file === "string") continue;
      const image = await readArtwork(file);
      if (!image)
        return reply(
          400,
          "Check " + field + ". Use PNG, JPG, WebP or GIF up to 5 MiB and 16 megapixels.",
        );
      settings[field] = image.path;
      uploads.push(image);
    }
    if (!sessions.has(session) || body.revision !== revision)
      return reply(409, "Session or settings changed. Reload before saving.");
    if (uploads.length) mkdirSync("branding", { recursive: true });
    for (const image of uploads) writeFileSync("." + image.path, image.bytes, { flag: "wx" });
    const temp = "site.json." + randomBytes(8).toString("hex");
    writeFileSync(temp, JSON.stringify(settings, null, 2) + "\n", { flag: "wx", mode: 0o600 });
    renameSync(temp, "site.json");
    refreshSite(settings);
    revision = randomBytes(16).toString("hex");
    return reply(200, "Changes published.");
  } catch (error) {
    if (error instanceof ZodError) {
      const issue = error.issues[0]!;
      return reply(400, issue.path.join(".") + " " + issue.message);
    }
    return reply(500, "Could not save site.json. Check the website folder permissions.");
  }
}

export function branding(path: string) {
  if (
    [SITE.logo, SITE.hero, SITE.background, SITE.favicon].includes(path) &&
    /^\/branding\/[\w-]+\.(png|jpe?g|webp|gif)$/.test(path)
  ) {
    try {
      return new Response(readFileSync("." + path), {
        headers: {
          "Content-Type": "image/" + path.split(".").pop()!.replace("jpg", "jpeg"),
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {
      /* Unavailable artwork is a missing asset. */
    }
  }
  return new Response(null, { status: 404 });
}
