import { dirname, join } from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, unlinkSync, existsSync, readFileSync, writeFileSync } from "node:fs";

// Nitro traces the native canvas library but misses its adjacent Unicode data.
const file = "dist/server/package.json";
if (existsSync(file)) {
  const manifest = JSON.parse(readFileSync(file, "utf8"));
  for (const name of Object.keys(manifest.dependencies)) {
    if (!name.startsWith("@napi-rs/canvas-")) continue;
    const data = "node_modules/" + name + "/icudtl.dat";
    if (existsSync(data)) copyFileSync(data, "dist/server/" + data);
    // The native modules are packaged below.
    delete manifest.dependencies[name];
  }
  // Include the other supported server platforms in release builds.
  if (process.env.GITHUB_ACTIONS === "true") {
    const lock = readFileSync("bun.lock", "utf8");
    for (const target of ["win32-x64-msvc", "linux-x64-gnu", "linux-arm64-gnu"]) {
      const name = "@napi-rs/canvas-" + target;
      if (existsSync("dist/server/node_modules/" + name + "/package.json")) continue;
      const spec = name + "@" + manifest.dependencies["@napi-rs/canvas"];
      const line = lock.split("\n").find((line) => line.includes('"' + spec + '"'));
      const integrity = line?.match(/sha512-[A-Za-z0-9+/=]+/)?.[0];
      if (!integrity) throw new Error("Missing locked integrity for " + spec);
      const args = ["pack", "--ignore-scripts", "--silent", spec];
      const windows = process.platform === "win32";
      if (windows) args.unshift(join(dirname(process.execPath), "node_modules/npm/bin/npm-cli.js"));
      const archive = execFileSync(windows ? process.execPath : "npm", args, {
        encoding: "utf8",
      }).trim();
      if (!/^napi-rs-canvas-[a-z0-9.-]+\.tgz$/.test(archive)) throw new Error("Unexpected npm archive");
      try {
        const digest = createHash("sha512").update(readFileSync(archive)).digest("base64");
        if ("sha512-" + digest !== integrity) throw new Error("Invalid package " + spec);
        const dest = "dist/server/node_modules/" + name;
        mkdirSync(dest, { recursive: true });
        execFileSync("tar", ["-xzf", archive, "--strip-components=1", "-C", dest]);
      } finally {
        unlinkSync(archive);
      }
    }
  }
  writeFileSync(file, JSON.stringify(manifest, null, 2) + "\n");
}
