# Statfyr 1.0.0 security review

## Summary

The review covered HTTP access controls, dashboard credentials, peer reporting, TLS configuration and release workflows. The changes below are in the local 1.0.0 build. Existing installations retain their configuration. **Rotate any key previously served by the dashboard** and check which interfaces and browser origins are allowed.

## High priority

1. **Dashboard credentials.** The dashboard could send the configured bearer key to every visitor. The page now receives only an authentication flag. It asks for a key in a secure browser context, keeps it in memory and restricts authenticated requests to the same origin without redirects. The legacy embedding setting is ignored. See [DashboardHandler.java](src/shared/java/in/potenfyr/statfyr/http/handlers/DashboardHandler.java#L39) and [dashboard login](src/shared/resources/dashboard/index.html#L646).
2. **Missing credentials.** Enabling authentication with an empty key previously disabled authentication. A protected API now denies requests until a key is configured. Both builds require one unambiguous credential header. See [ConfigManager.java](src/bukkit/java/in/potenfyr/statfyr/config/ConfigManager.java#L979) and [RequestAuth.java](src/shared/java/in/potenfyr/statfyr/http/RequestAuth.java#L11).
3. **Peer report integrity.** New configurations disable report ingestion. Existing hubs require a matching, nonblank report key. Senders skip unconfigured hubs and do not follow redirects with the shared key. Configure the same dedicated key on each peer and use HTTPS. See [NetworkReportHandler.java](src/bukkit/java/in/potenfyr/statfyr/http/handlers/NetworkReportHandler.java#L44) and [NetworkPusher.java](src/bukkit/java/in/potenfyr/statfyr/integrations/NetworkPusher.java#L141).

## Medium priority

4. **Exposure and request controls.** New installations use loopback and disable CORS. API rate limits now apply before authentication. Metrics follow the same access rules, so protected Prometheus scrapers need credentials. Dashboard and peer requests also check IP restrictions and request limits. See [config.yml](src/bukkit/resources/config.yml#L20) and [Router.java](src/bukkit/java/in/potenfyr/statfyr/http/Router.java#L234).
5. **Browser output and logs.** The dashboard escapes quotes in generated attributes, prevents framing and encodes the inline configuration for a script context. Router debug messages omit query strings. See [dashboard rendering](src/shared/resources/dashboard/index.html#L350), [response headers](src/shared/java/in/potenfyr/statfyr/http/handlers/DashboardHandler.java#L44) and [request logging](src/bukkit/java/in/potenfyr/statfyr/http/Router.java#L499).
6. **Release integrity.** Checkout avoids persisting Git credentials. Release inputs are validated, and manual rebuilds of existing tags must use the matching commit. Build and release jobs verify the same archives and SHA-256 files. See [release workflow](.github/workflows/release.yml#L50) and [build script](.github/scripts/build.sh#L1).

## Verification and limits

The Gradle suite checks credential handling, route matching, saved-statistics requests and a verified local TLS connection with a temporary keystore. Local checks also covered dashboard request behavior with a simulated DOM, workflow syntax, changelog generation and artifact checksums. The review did not include a deployed server, a live browser session or a full third-party dependency advisory review.

Both builds default to loopback. Public dashboard mode uses a separate read-only allowlist and filters JSON before compression. Tests cover default redactions, masks, explicit disclosure, disallowed routes, missing credentials, non-loopback configuration and per-address request limits. Redacted identities can still be inferred from rankings or public activity on small servers. A proxy shares a single address budget. Use TLS and configure ingress limits for public deployments. Private Bukkit deployments with public dashboard mode off still require explicit API authentication for remote access.

Guidance consulted includes the [OWASP REST Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html) and [OWASP AJAX Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/AJAX_Security_Cheat_Sheet.html).
