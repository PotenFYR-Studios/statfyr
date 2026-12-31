## 1.0.0 — 2026-12-31

Install `Statfyr-1.0.0-plugin.jar` in `plugins/` or `Statfyr-1.0.0-mod.jar` in `mods/` for Fabric, Forge or NeoForge. Fabric also requires Fabric API. Both JARs include the website and admin panel. Install Node.js 22.9+ on the server for automatic startup.

Built from [71a7016](https://github.com/PotenFYR-Studios/statfyr/commit/71a7016767ec28f36a6b27b0a515e60c3c23361a).

[Full changelog](https://github.com/PotenFYR-Studios/statfyr/compare/e20eca5e29b0dfc155d309b41dafee7d5a47857e...v1.0.0)

### Features

- add compact rankings, shareable periods and a responsive world counter browser ([b9d74cc](https://github.com/PotenFYR-Studios/statfyr/commit/b9d74cc))
- add 3,862 searchable world counters for mined blocks and picked-up or dropped items ([00fdeb7](https://github.com/PotenFYR-Studios/statfyr/commit/00fdeb7))
- add public dashboard privacy controls, configurable mod binding and responsive player views ([da89fb1](https://github.com/PotenFYR-Studios/statfyr/commit/da89fb1))
- track live counters, online players and persistent sessions on Fabric, Forge and NeoForge ([32ad136](https://github.com/PotenFYR-Studios/statfyr/commit/32ad136))
- serve the built-in Statfyr dashboard on Fabric, Forge and NeoForge ([7e2f7c9](https://github.com/PotenFYR-Studios/statfyr/commit/7e2f7c9))
- build Statfyr 1.0.0 for Bukkit, Fabric, Forge and NeoForge ([a4d4be2](https://github.com/PotenFYR-Studios/statfyr/commit/a4d4be2))

### Bug Fixes

- release native libraries and clean up the embedded runtime on shutdown ([e32e90c](https://github.com/PotenFYR-Studios/statfyr/commit/e32e90c))

### Performance

- bound the name cache and reduce repeated player lookups and allocations ([811fc1f](https://github.com/PotenFYR-Studios/statfyr/commit/811fc1f))

### Documentation

- fix broken badges and wrong-repo references ([096fc9f](https://github.com/PotenFYR-Studios/statfyr/commit/096fc9f))
- point README documentation links at the unified hub (docs.potenfyr.in/repo) ([6228e03](https://github.com/PotenFYR-Studios/statfyr/commit/6228e03))
- retire per-repo docs site — consolidated into PotenFYR-Studios/docs ([35e9738](https://github.com/PotenFYR-Studios/statfyr/commit/35e9738))

### Continuous Integration

- retire obsolete Bukkit JARs and checksums after successful uploads ([71a7016](https://github.com/PotenFYR-Studios/statfyr/commit/71a7016))
- reuse Gradle loader dependencies and retry failed artifact downloads ([2b5c56d](https://github.com/PotenFYR-Studios/statfyr/commit/2b5c56d))
- publish verified builds on master and replace same-version release notes and assets ([890ac62](https://github.com/PotenFYR-Studios/statfyr/commit/890ac62))

### Chores

- split license into LICENSE (Apache-2.0) + COMMONS-CLAUSE ([039d229](https://github.com/PotenFYR-Studios/statfyr/commit/039d229))

### Other Changes

- Retire GitLab mirror [skip actions] ([18db03c](https://github.com/PotenFYR-Studios/statfyr/commit/18db03c))
- Enable GitLab mirroring [skip actions] ([151624b](https://github.com/PotenFYR-Studios/statfyr/commit/151624b))
- Patch Vite and Zod, migrate admin validation and resolve website dependency alerts ([498ac9b](https://github.com/PotenFYR-Studios/statfyr/commit/498ac9b))
- Embed the website and admin panel in both JARs and manage their lifecycle with Statfyr ([8474421](https://github.com/PotenFYR-Studios/statfyr/commit/8474421))
- Integrate customizable Statfyr website, authenticated admin and first-boot setup into plugin and mod builds ([c2c3bc5](https://github.com/PotenFYR-Studios/statfyr/commit/c2c3bc5))

---

## 1.0.2-BETA — 2026-10-08

[Full changelog](https://github.com/PotenFYR-Studios/statfyr/compare/b42e98d469a467144cfb2903fad76d69743d7e36...e20eca5e29b0dfc155d309b41dafee7d5a47857e)

### Features

- live stats pipeline with batched, stale-safe persistence ([5b85490](https://github.com/PotenFYR-Studios/statfyr/commit/5b85490))
- add DashboardConfig and dashboard.yml for web dashboard configuration ([e160779](https://github.com/PotenFYR-Studios/statfyr/commit/e160779))

### Bug Fixes

- derive leaderboard kills from the minecraft:killed category ([582f796](https://github.com/PotenFYR-Studios/statfyr/commit/582f796))

### Documentation

- 1.0.2 [skip ci] ([c86adca](https://github.com/PotenFYR-Studios/statfyr/commit/c86adca))
- repoint commit links to rewritten history ([3f39868](https://github.com/PotenFYR-Studios/statfyr/commit/3f39868))
- 1.0.1-BETA [skip ci] ([d41fc86](https://github.com/PotenFYR-Studios/statfyr/commit/d41fc86))

### Tests

- tolerate loaded concurrency runners ([7a81bc7](https://github.com/PotenFYR-Studios/statfyr/commit/7a81bc7))

### Chores

- release 1.0.2-BETA ([e20eca5](https://github.com/PotenFYR-Studios/statfyr/commit/e20eca5))
- release 1.0.2 ([9112839](https://github.com/PotenFYR-Studios/statfyr/commit/9112839))
- normalize line endings (.gitattributes) ([3c508a5](https://github.com/PotenFYR-Studios/statfyr/commit/3c508a5))

### Other Changes

- Fixed concurrency bug ([1faa5f6](https://github.com/PotenFYR-Studios/statfyr/commit/1faa5f6))
- Merge branch 'master' of https://github.com/PotenFYR-Studios/statfyr ([d8d57a5](https://github.com/PotenFYR-Studios/statfyr/commit/d8d57a5))
- Added bugs now fixing them ([f30c820](https://github.com/PotenFYR-Studios/statfyr/commit/f30c820))
- Fixed File storage issues ([fd87269](https://github.com/PotenFYR-Studios/statfyr/commit/fd87269))
- Fixed things ([ee39b68](https://github.com/PotenFYR-Studios/statfyr/commit/ee39b68))
- Added Fix to Bug Later ([675056d](https://github.com/PotenFYR-Studios/statfyr/commit/675056d))
- Minor fixes later ([ead4329](https://github.com/PotenFYR-Studios/statfyr/commit/ead4329))


---

## 1.0.2 — 2026-10-08

[Full changelog](https://github.com/PotenFYR-Studios/statfyr/compare/b42e98d469a467144cfb2903fad76d69743d7e36...9112839382fb4edbe0f5a3f3505aedf5f7fa4f97)

### Features

- live stats pipeline with batched, stale-safe persistence ([5b85490](https://github.com/PotenFYR-Studios/statfyr/commit/5b85490))
- add DashboardConfig and dashboard.yml for web dashboard configuration ([e160779](https://github.com/PotenFYR-Studios/statfyr/commit/e160779))

### Bug Fixes

- derive leaderboard kills from the minecraft:killed category ([582f796](https://github.com/PotenFYR-Studios/statfyr/commit/582f796))

### Documentation

- repoint commit links to rewritten history ([3f39868](https://github.com/PotenFYR-Studios/statfyr/commit/3f39868))
- 1.0.1-BETA [skip ci] ([d41fc86](https://github.com/PotenFYR-Studios/statfyr/commit/d41fc86))

### Tests

- tolerate loaded concurrency runners ([7fd9feb](https://github.com/PotenFYR-Studios/statfyr/commit/7fd9feb))

### Chores

- release 1.0.2 ([891325f](https://github.com/PotenFYR-Studios/statfyr/commit/891325f))
- normalize line endings (.gitattributes) ([3c508a5](https://github.com/PotenFYR-Studios/statfyr/commit/3c508a5))

### Other Changes

- Fixed concurrency bug ([1faa5f6](https://github.com/PotenFYR-Studios/statfyr/commit/1faa5f6))
- Merge branch 'master' of https://github.com/PotenFYR-Studios/statfyr ([d8d57a5](https://github.com/PotenFYR-Studios/statfyr/commit/d8d57a5))
- Added bugs now fixing them ([f30c820](https://github.com/PotenFYR-Studios/statfyr/commit/f30c820))
- Fixed File storage issues ([fd87269](https://github.com/PotenFYR-Studios/statfyr/commit/fd87269))
- Fixed things ([ee39b68](https://github.com/PotenFYR-Studios/statfyr/commit/ee39b68))
- Added Fix to Bug Later ([675056d](https://github.com/PotenFYR-Studios/statfyr/commit/675056d))
- Minor fixes later ([ead4329](https://github.com/PotenFYR-Studios/statfyr/commit/ead4329))


---

## 1.0.1-BETA — 2026-10-06

[Full changelog](https://github.com/PotenFYR-Studios/statfyr/compare/46635ca08b6b515bc8cc1d837f71487f2be32b05...b42e98d469a467144cfb2903fad76d69743d7e36)

### Bug Fixes

- make changelog merge idempotent and preserve CHANGELOG intro ([1971957](https://github.com/PotenFYR-Studios/statfyr/commit/1971957))

### Documentation

- 1.0.0-BETA [skip ci] ([9a14c35](https://github.com/PotenFYR-Studios/statfyr/commit/9a14c35))
- 1.0.0-BETA [skip ci] ([8af521b](https://github.com/PotenFYR-Studios/statfyr/commit/8af521b))

### Chores

- 1.0.1-BETA ([b42e98d](https://github.com/PotenFYR-Studios/statfyr/commit/b42e98d))


---

## 1.0.0-BETA — 2026-10-06

[Full changelog](https://github.com/PotenFYR-Studios/statfyr/commits/46635ca08b6b515bc8cc1d837f71487f2be32b05)

### Features

- Gradle migration, MC 1.8.x–26.x support, analytics platform, release CI ([46635ca](https://github.com/PotenFYR-Studios/statfyr/commit/46635ca))
- redesigned OG card rendered from a committed script ([baa992c](https://github.com/PotenFYR-Studios/statfyr/commit/baa992c))
- add Microsoft Clarity analytics and fix the Windows dist path ([0b590d0](https://github.com/PotenFYR-Studios/statfyr/commit/0b590d0))

### Bug Fixes

- refresh the org star-history chart repo list ([b201de6](https://github.com/PotenFYR-Studios/statfyr/commit/b201de6))
- remove pulsing animations and border beam from docs site ([b02d6ff](https://github.com/PotenFYR-Studios/statfyr/commit/b02d6ff))
- resolve asset base from serving url so github.io project pages render ([f0fa3d4](https://github.com/PotenFYR-Studios/statfyr/commit/f0fa3d4))

### Documentation

- drop 'blazing-fast' marketing phrasing, regenerate OG card ([22a35db](https://github.com/PotenFYR-Studios/statfyr/commit/22a35db))
- star history above footer banner, drop empty vigilfyr from chart, rename views badge to view ([316c447](https://github.com/PotenFYR-Studios/statfyr/commit/316c447))
- org-standard contributing section with live community widgets and org-wide star history ([2221556](https://github.com/PotenFYR-Studios/statfyr/commit/2221556))
- org-standard revamp of README, docs site, LICENSE and community files ([83acc2e](https://github.com/PotenFYR-Studios/statfyr/commit/83acc2e))

### Continuous Integration

- standardize on master branch (remove main/beta/plugin-alpha refs) ([94dcf52](https://github.com/PotenFYR-Studios/statfyr/commit/94dcf52))

### Chores

- drop APICordon from the org star-history chart ([d91f550](https://github.com/PotenFYR-Studios/statfyr/commit/d91f550))
- remove local agent artifacts from repo and ignore them ([a310fcd](https://github.com/PotenFYR-Studios/statfyr/commit/a310fcd))

### Other Changes

- Add MIT License ([6555f5d](https://github.com/PotenFYR-Studios/statfyr/commit/6555f5d))
- Changed Version to beta ([074dd7f](https://github.com/PotenFYR-Studios/statfyr/commit/074dd7f))
- Made the README.md accurate ([ab31e64](https://github.com/PotenFYR-Studios/statfyr/commit/ab31e64))
- Made the README.md accurate ([6b149a2](https://github.com/PotenFYR-Studios/statfyr/commit/6b149a2))
- A few changes tested 1.16.5 ([ced4205](https://github.com/PotenFYR-Studios/statfyr/commit/ced4205))
- A few changes tested 1.16.5 ([7edbcf7](https://github.com/PotenFYR-Studios/statfyr/commit/7edbcf7))
- Fixed config.yml version ([7e5396f](https://github.com/PotenFYR-Studios/statfyr/commit/7e5396f))
- Added build.yml ([c2cf80b](https://github.com/PotenFYR-Studios/statfyr/commit/c2cf80b))
- Clean ignored files ([35e69f9](https://github.com/PotenFYR-Studios/statfyr/commit/35e69f9))
- Fixed git ignore ([7094dad](https://github.com/PotenFYR-Studios/statfyr/commit/7094dad))
- Rewrite plugin-alpha ([309f769](https://github.com/PotenFYR-Studios/statfyr/commit/309f769))


---

## Unreleased

All notable changes are recorded above, newest first. The same changelog is
published with every GitHub Release by the release workflow. The format follows
[Keep a Changelog](https://keepachangelog.com/) and commits follow
[Conventional Commits](https://www.conventionalcommits.org/). Build from source
with `./gradlew build`.
