import { readFileSync, existsSync, appendFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

const embedded = process.argv.includes("--embedded");
if (embedded) {
  // The Java parent owns stdin. Exit even when Minecraft terminates unexpectedly.
  process.stdin.on("end", () => process.exit(0)).resume();
} else {
  process.chdir(fileURLToPath(new URL(".", import.meta.url)));
}
if (existsSync(".env")) process.loadEnvFile(".env");
const initOnly = process.argv.includes("--init-admin");
if (process.env.STATFYR_ADMIN_TOKEN === undefined) {
  const token = randomBytes(32).toString("hex");
  appendFileSync(".env", "\nSTATFYR_ADMIN_TOKEN=" + token + "\n", { mode: 0o600 });
  process.env.STATFYR_ADMIN_TOKEN = token;
  console.log("Admin token created in the private .env file. Keep it secret.");
} else if (initOnly) {
  throw new Error("STATFYR_ADMIN_TOKEN is already configured.");
}
if (initOnly) process.exit(0);
process.env.HOST ??= "127.0.0.1";
process.env.PORT ??= "3000";
if (embedded) process.env.STATFYR_ADMIN_ORIGIN ??= "http://127.0.0.1:" + process.env.PORT;
if (embedded && !existsSync("site.json")) {
  const { copyFileSync, constants } = await import("node:fs");
  copyFileSync(new URL("site.json", import.meta.url), "site.json", constants.COPYFILE_EXCL);
}
if (existsSync("site.json")) {
  globalThis.statfyrSite = JSON.parse(readFileSync("site.json", "utf8").replace(/^\uFEFF/, ""));
}
await import("./dist/server/index.mjs");
