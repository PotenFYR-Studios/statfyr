import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";

export default defineConfig(({ command }) => {
  // Vercel sets VERCEL=1 during its builds; it needs the Vercel preset and its
  // own Build Output API output directory. Local builds keep the standalone
  // Node server under dist/ so `node --env-file=.env dist/server/index.mjs` works.
  const onVercel = process.env["VERCEL"] === "1";
  return {
    server: { host: "127.0.0.1", port: 3000, strictPort: true },
    resolve: { dedupe: ["react", "react-dom", "@tanstack/react-router", "@tanstack/react-start"] },
    plugins: [
      tailwindcss(),
      tsconfigPaths({ projects: ["./tsconfig.json"] }),
      tanstackStart({ server: { entry: "server" } }),
      react(),
      ...(command === "build"
        ? [
            nitro(
              onVercel
                ? { preset: "vercel" }
                : {
                    preset: "node-server",
                    output: { dir: "dist", serverDir: "dist/server", publicDir: "dist/public" },
                  },
            ),
          ]
        : []),
    ],
  };
});
