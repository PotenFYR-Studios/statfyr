# AI_RULES.md

## Tech Stack

- **Framework:** TanStack Start — full-stack React 19 with SSR, built on Vite and Nitro. Deploys as a standalone Node server (`dist/`) or via the Vercel preset (`VERCEL=1`).
- **Routing:** TanStack Router with file-based routes in `src/routes/` (root layout: `src/routes/__root.tsx`). `src/routeTree.gen.ts` is generated — never edit it.
- **Language:** TypeScript everywhere. Path alias `@/` maps to `src/`.
- **Styling:** Tailwind CSS v4 via `@tailwindcss/vite`; the single stylesheet is `src/styles.css`. No CSS modules, styled-components, or inline style objects for theming.
- **UI kit:** shadcn/ui components in `src/components/ui/` (pre-installed, built on Radix UI primitives and `cva`).
- **Client data:** TanStack Query — the `QueryClient` is created in the root route context.
- **Server logic:** TanStack Start server functions (`createServerFn`) in `src/lib/*.functions.ts`; server-only modules are named `*.server.ts`.
- **Validation:** zod for all external/untrusted input (server function params, API responses, form data).
- **Icons:** lucide-react only.
- **Testing:** Vitest + React Testing Library + jsdom; tests live in `src/test/`.

## Library Rules — What to Use for What

| Task | Use | Do NOT use |
|---|---|---|
| Standard UI primitives (buttons, dialogs, dropdowns, tabs, etc.) | Existing shadcn/ui components from `src/components/ui/` | Installing other component libraries (MUI, Chakra, Ant Design); editing files in `src/components/ui/` |
| Custom/composed UI | New components in `src/components/`, built from shadcn/ui + Tailwind classes | One-off unstyled HTML when a `ui/` component exists |
| Styling | Tailwind utility classes; merge conditional classes with `cn()` from `src/lib/utils.ts` (clsx + tailwind-merge) | Inline `style={{}}` for layout/theme, arbitrary new CSS files |
| Routing & navigation | `@tanstack/react-router`: new pages as files in `src/routes/`, links via `<Link to="...">` | React Router, manual `window.location` navigation |
| Data fetching on the client | `useQuery` from `@tanstack/react-query` calling exported server functions | Raw `fetch` in components, ad-hoc global state (Redux, Zustand) |
| Server-side work (APIs, secrets, external calls) | `createServerFn` in `src/lib/*.functions.ts`; server-only helpers in `*.server.ts` | Fetching secrets or third-party APIs from client components |
| Input validation & schemas | zod at every boundary (server function inputs, external API payloads, form schemas) | Manual ad-hoc validation |
| Forms | react-hook-form + `@hookform/resolvers` with a zod schema | Hand-rolled controlled-form state for non-trivial forms |
| Notifications/toasts | sonner (`<Toaster />` is mounted in the root route) | alert/confirm dialogs, custom toast implementations |
| Charts | recharts | Canvas/D3 hand-rolled charts |
| Dates & times | date-fns | Moment.js, native `Date` arithmetic |
| Icons | lucide-react | Inline SVG icon sets, icon fonts |
| Animation | Tailwind + `tw-animate-css` classes | Framer Motion / GSAP unless explicitly requested |

## Structure & Conventions

- All source code lives in `src/`: routes in `src/routes/`, reusable components in `src/components/`, hooks in `src/hooks/`, logic and server code in `src/lib/`, tests in `src/test/`.
- Shared site constants come from `src/config.ts` and `src/lib/site.ts` — don't hardcode server IP, URLs, or branding in components.
- Keep routes thin: put data loading and business logic in `src/lib/` (server functions) and presentational pieces in `src/components/`.
- Before finishing any change, run type checks; run the production build after dependency, config, or routing changes.
