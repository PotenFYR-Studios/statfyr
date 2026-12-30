# Contributing to Statfyr

Thanks for your interest in contributing! This file covers everything you need to build, test, and submit changes.

## Project Overview

| | |
|---|---|
| Language | Java 8 bytecode for Bukkit, Java 17 for the universal mod |
| Build system | Gradle (Kotlin-free Groovy DSL, `build.gradle` + wrapper) |
| Platform API | Paper 1.16.5, Fabric, Forge and NeoForge, compile-only |
| Runtime support | See the [loader matrix](README.md#choose-a-server-build) |
| HTTP server | `com.sun.net.httpserver` (JDK built-in) |
| Dependencies | **None** bundled beyond the platform API; please keep it that way |

The plugin embeds a REST API directly inside a Minecraft server. The API surface (endpoints, JSON shapes, config keys) is documented in the docs site (`docs/`) and must stay in sync with the code.

StatfyR compiles against the **oldest supported API** and reaches newer/older API surface reflectively through the `in.potenfyr.statfyr.compat` package. Do not call version-specific Paper/Spigot APIs directly — add a compat helper instead.

## Prerequisites

- **JDK 25** for the full build ([Temurin](https://adoptium.net/) recommended, the same distribution CI uses)
- The **Gradle wrapper** is committed, so no Gradle install is required
- For manual testing: any Bukkit-family server on 1.8.x–26.x

## Building

```bash
./gradlew clean build
```

The compiled plugin, universal mod and combined sources archive land in `build/libs/`. Set the version in `gradle.properties` or pass `-Pversion=1.2.3`. Run `bash .github/scripts/build.sh` to reproduce CI with checksum files.

| Folder | Responsibility |
|---|---|
| `src/shared/java` | Java 8 statistics parser, model, metrics and HTTP utilities used in both JARs |
| `src/shared/resources/dashboard` | Built-in web dashboard bundled in both server JARs |
| `src/bukkit` | Plugin code and resources |
| `src/mods/common` | Saved-statistics API and dedicated server lifecycle |
| `src/mods/{fabric,forge,neoforge}` | Loader entry points and metadata. Forge EventBus 7 has a separate compile classpath. |
| `src/test` | Tests for both distributions |

Keep mapped game classes out of the mod adapters. Add loader API versions in `gradle/mods.gradle`. The build compares the compiled adapter classes to the universal JAR and fails if a target produces different bytecode. On a dedicated server, verify startup, query `/api/health`, join before the first save, check `/api/players?online_only=true` and confirm `/api/player/{uuid}` reports `source=live` and changing stats. Reconnect and check `/api/player/{uuid}/sessions` increments once. Restart to verify offline status, retained totals and port cleanup.

Useful tasks:

```bash
./gradlew jar              # build only the plugin JAR
./gradlew modJar           # build only the universal mod
./gradlew buildRelease     # clean, verify and print both artifact paths
./gradlew publishToMavenLocal
```

To build inside Docker (no local JDK required):

```bash
docker run --rm -u "$(id -u):$(id -g)" \
  -e HOME=/tmp -e GRADLE_USER_HOME=/tmp/gradle-home \
  -v /tmp/gradle-home:/tmp/gradle-home \
  -v "$PWD":/workspace -w /workspace \
  eclipse-temurin:25-jdk ./gradlew --no-daemon clean build
```

## Testing Your Changes

There is no automated test suite yet, so verify manually against a local server:

1. Copy the built jar into a test server's `plugins/` folder
2. Start the server, then check `plugins/statfyr/config.yml` was generated
3. Hit the API:

   ```bash
   curl http://localhost:8080/api/health
   curl http://localhost:8080/api/players
   ```

4. Exercise the endpoints you touched, including error paths (bad params, unknown players)

## Documentation

The docs site lives in `docs/` (Vite + React + TypeScript, built with Bun):

```bash
cd docs
bun install
bun run build   # outputs to docs/dist
```

To preview the built site locally:

```bash
python3 -m http.server 4178 --directory docs/dist
```

If your change affects endpoints, JSON shapes, config keys, or commands, update the matching page under `docs/src/` (and the README) in the same PR. The docs must reflect **real** behavior: if something is configurable but not yet enforced by the code, it should be marked that way rather than documented as working.

## Pull Requests

1. Fork the repo and create your branch from `master`
2. Keep PRs focused: one fix or feature per PR
3. Use [conventional commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `refactor:`, `chore:`)
4. Fill out the pull request template

**Checklist before opening:**

- [ ] `./gradlew clean build` succeeds
- [ ] No new bundled dependencies added (or a strong case made for them in the PR description)
- [ ] Docs (`docs/`) and README updated if endpoints, config, commands, or behavior changed
- [ ] Manually tested on a local server, including error responses
- [ ] No secrets, keys, or real player data committed

## CI

- **`build.yml`** verifies the loader matrix and uploads Bukkit, mod and sources archives with SHA-256 checksums. Feature branches, pull requests and manual build runs only produce Actions artifacts.
- **`release.yml`** calls the same build on pushes to `master`, version tags and manual releases. On `master`, the version in `gradle.properties` determines the release. Keeping the version moves its tag forward to the tested commit and replaces the JARs, checksums, release notes and matching `CHANGELOG.md` section. Bump the version to keep an existing release unchanged.

## Reporting Issues

Use the [issue templates](https://github.com/PotenFYR-Studios/statfyr/issues/new/choose). For security vulnerabilities, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.
