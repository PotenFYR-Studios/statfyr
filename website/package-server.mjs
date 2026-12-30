import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";

// Nitro traces the native canvas library but misses its adjacent Unicode data.
const file = "dist/server/package.json";
if (existsSync(file)) {
  const manifest = JSON.parse(readFileSync(file, "utf8"));
  for (const name of Object.keys(manifest.dependencies)) {
    if (!name.startsWith("@napi-rs/canvas-")) continue;
    const data = "node_modules/" + name + "/icudtl.dat";
    if (existsSync(data)) copyFileSync(data, "dist/server/" + data);
    // npm can select the host's native package when deploying to another OS.
    delete manifest.dependencies[name];
  }
  writeFileSync(file, JSON.stringify(manifest, null, 2) + "\n");
}
