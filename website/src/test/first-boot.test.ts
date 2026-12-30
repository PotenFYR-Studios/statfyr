import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";

it("creates one private admin token on first boot and reuses it without logging it", () => {
  const cwd = mkdtempSync(join(tmpdir(), "statfyr-boot-"));
  try {
    copyFileSync("start.mjs", join(cwd, "start.mjs"));
    mkdirSync(join(cwd, "dist/server"), { recursive: true });
    writeFileSync(
      join(cwd, "dist/server/index.mjs"),
      `import { parseEnv } from "node:util";
       import { readFileSync } from "node:fs";
       const saved = parseEnv(readFileSync(".env", "utf8")).STATFYR_ADMIN_TOKEN;
       if (saved !== process.env.STATFYR_ADMIN_TOKEN) process.exit(1);`,
    );
    const env = { ...process.env };
    delete env["STATFYR_ADMIN_TOKEN"];
    const boot = () => execFileSync("node", ["start.mjs"], { cwd, env, encoding: "utf8" });
    const first = boot();
    const config = join(cwd, ".env");
    const saved = readFileSync(config, "utf8");
    expect(saved.trim()).toMatch(/^STATFYR_ADMIN_TOKEN=[a-f0-9]{64}$/);
    expect(first + boot()).not.toContain(saved.trim().split("=")[1]);
    expect(readFileSync(config, "utf8")).toBe(saved);
    writeFileSync(config, "STATFYR_ADMIN_TOKEN=");
    boot();
    expect(readFileSync(config, "utf8")).toBe("STATFYR_ADMIN_TOKEN=");
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
