package in.potenfyr.statfyr.http;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import in.potenfyr.statfyr.Statfyr;
import in.potenfyr.statfyr.config.ConfigManager;
import in.potenfyr.statfyr.util.ResponseUtil;

import java.io.IOException;
import java.net.InetAddress;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.logging.Level;

/**
 * Central API router.
 * Responsibilities:
 * - route dispatching
 * - auth
 * - rate limiting
 * - CORS
 * - request logging
 * - error handling
 */
public final class Router implements HttpHandler {

    private final RequestLimit limit = new RequestLimit();
    private final boolean publicMode;

    /**
     * Longest prefix match wins.
     */
    private final LinkedHashMap<String, HttpHandler> routes =
            new LinkedHashMap<>();

    private final Statfyr plugin;

    public Router(Statfyr plugin) {
        this(plugin, false);
    }

    Router(Statfyr plugin, boolean publicMode) {
        this.plugin = plugin;
        this.publicMode = publicMode;
    }

    public void addHandler(
            String pathPrefix,
            HttpHandler handler
    ) {

        routes.put(
                pathPrefix,
                handler
        );
    }

    // -------------------------------------------------------------------------
    // HttpHandler
    // -------------------------------------------------------------------------

    @Override
    public void handle(HttpExchange exchange)
            throws IOException {

        long start =
                System.currentTimeMillis();

        try {

            ConfigManager config =
                    plugin.getConfigManager();

            applyCors(exchange);

            // OPTIONS preflight
            if ("OPTIONS".equalsIgnoreCase(
                    exchange.getRequestMethod()
            )) {

                exchange.sendResponseHeaders(
                        204,
                        -1
                );

                return;
            }

            // GET only (HEAD is answered with the same status and no body)
            boolean isHead =
                    "HEAD".equalsIgnoreCase(
                            exchange.getRequestMethod()
                    );

            if (!isHead && !"GET".equalsIgnoreCase(
                    exchange.getRequestMethod()
            )) {

                ResponseUtil.sendMethodNotAllowed(
                        exchange
                );

                return;
            }

            if (!allowRequest(exchange)) return;
            if (PublicDashboard.policy(exchange) == null && !isAuthorized(exchange)) {
                ResponseUtil.sendUnauthorized(exchange);
                return;
            }

            String requestPath = PublicDashboard.path(exchange);

            HttpHandler matchedHandler =
                    findHandler(requestPath);

            if (matchedHandler == null) {

                ResponseUtil.sendNotFound(
                        exchange,
                        "No endpoint found for path: "
                                + requestPath
                );

                return;
            }

            logRequest(exchange);

            matchedHandler.handle(exchange);

            long executionTime =
                    System.currentTimeMillis()
                            - start;

            if (config.isDebug()) {

                plugin.getLogger().info(
                        "[HTTP] "
                                + exchange.getRequestURI().getRawPath()
                                + " completed in "
                                + executionTime
                                + "ms"
                );
            }

        } catch (Exception exception) {

            plugin.getLogger().log(
                    Level.SEVERE,
                    "Unhandled exception in HTTP request handler",
                    exception
            );

            try {

                ResponseUtil.sendInternalError(
                        exchange,
                        "Internal server error"
                );

            } catch (IOException ignored) {
            }
        }
    }

    // -------------------------------------------------------------------------
    // Routing
    // -------------------------------------------------------------------------

    HttpHandler findHandler(
            String requestPath
    ) {

        // Exact match
        if (routes.containsKey(requestPath)) {

            return routes.get(requestPath);
        }

        HttpHandler bestMatch = null;

        int bestLength = -1;

        for (Map.Entry<String, HttpHandler> entry
                : routes.entrySet()) {

            String prefix =
                    entry.getKey();

            if (prefix.endsWith("/") && requestPath.startsWith(prefix)
                    && prefix.length() > bestLength) {

                bestMatch =
                        entry.getValue();

                bestLength =
                        prefix.length();
            }
        }

        return bestMatch;
    }

    // -------------------------------------------------------------------------
    // Auth
    // -------------------------------------------------------------------------

    private boolean isAuthorized(HttpExchange exchange) {
        ConfigManager config = plugin.getConfigManager();
        if (!config.isAuthEnabled()) return !publicMode;
        if (publicMode && !(exchange instanceof com.sun.net.httpserver.HttpsExchange)
                && !exchange.getLocalAddress().getAddress().isLoopbackAddress()) return false;
        return RequestAuth.bearer(exchange.getRequestHeaders(), config.getApiKey());
    }

    private boolean allowRequest(HttpExchange exchange) throws IOException {
        if (!isIpAllowed(exchange)) {
            ResponseUtil.sendForbidden(exchange, "IP not allowed");
            return false;
        }
        if (!isRateLimitAllowed(exchange)) {
            ResponseUtil.sendTooManyRequests(exchange, "Rate limit exceeded");
            return false;
        }
        return true;
    }

    // Dashboard assets contain no credentials. Peer reports use their own shared key.
    HttpHandler auxiliary(String path, String method, HttpHandler handler) {
        return exchange -> {
            if (!allowRequest(exchange)) return;
            String requested = exchange.getRequestURI().getPath();
            if (!path.equals(requested) && !(path.equals("/dashboard") && requested.equals("/dashboard/"))) {
                ResponseUtil.sendNotFound(exchange, "Unknown endpoint");
            } else if (!method.equals(exchange.getRequestMethod())) {
                ResponseUtil.sendMethodNotAllowed(exchange);
            } else {
                handler.handle(exchange);
            }
        };
    }

    // -------------------------------------------------------------------------
    // Rate Limiting
    // -------------------------------------------------------------------------

    private boolean isRateLimitAllowed(HttpExchange exchange) {
        ConfigManager config = plugin.getConfigManager();
        return (!publicMode && !config.isEnableRateLimit()) || limit.allow(exchange.getRemoteAddress().getAddress(),
                config.getRateLimitRequests(), config.getRateLimitWindowSeconds());
    }

    // -------------------------------------------------------------------------
    // IP Whitelist
    // -------------------------------------------------------------------------

    private boolean isIpAllowed(HttpExchange exchange) {

        ConfigManager config =
                plugin.getConfigManager();

        if (!config.isEnableIpWhitelist()) {
            return true;
        }

        String ip =
                getClientIp(exchange);

        // Normalize localhost IPv6
        if ("0:0:0:0:0:0:0:1".equals(ip)) {
            ip = "127.0.0.1";
        }

        for (String allowedIp
                : config.getAllowedIps()) {

            if (allowedIp.equalsIgnoreCase(ip)) {
                return true;
            }
        }

        if (config.isDebug()) {

            plugin.getLogger().warning(
                    "[Whitelist] Blocked IP: " + ip
            );
        }

        return false;
    }

    // -------------------------------------------------------------------------
    // CORS
    // -------------------------------------------------------------------------

    private void applyCors(
            HttpExchange exchange
    ) {

        ConfigManager config =
                plugin.getConfigManager();

        if (!config.isEnableCors()) {
            return;
        }

        String origin =
                exchange.getRequestHeaders()
                        .getFirst("Origin");

        String allowed =
                resolveAllowedOrigin(config, origin);

        if (allowed == null) {

            // Origin not on the whitelist: send no CORS headers so the
            // browser blocks the request.
            return;
        }

        exchange.getResponseHeaders().set(
                "Access-Control-Allow-Origin",
                allowed
        );

        exchange.getResponseHeaders().set(
                "Vary",
                "Origin"
        );

        exchange.getResponseHeaders().set(
                "Access-Control-Allow-Methods",
                "GET, OPTIONS"
        );

        exchange.getResponseHeaders().set(
                "Access-Control-Allow-Headers",
                "Authorization, Content-Type"
        );
    }

    /**
     * @param config active configuration
     * @param origin request Origin header (may be null)
     * @return the value to echo back, or {@code null} when the origin is not
     *         allowed. A {@code "*"} entry in the whitelist allows everything.
     */
    private static String resolveAllowedOrigin(
            ConfigManager config,
            String origin
    ) {

        if (origin == null || origin.isEmpty()) {

            // Non-browser client (curl, HTTP libs): CORS is irrelevant.
            return "*";
        }

        for (String allowed : config.getAllowedOrigins()) {

            if ("*".equals(allowed) || allowed.equalsIgnoreCase(origin)) {
                return origin;
            }
        }

        return null;
    }

    // -------------------------------------------------------------------------
    // Logging
    // -------------------------------------------------------------------------

    private void logRequest(
            HttpExchange exchange
    ) {

        if (!plugin.getConfigManager()
                .isDebug()) {

            return;
        }

        plugin.getLogger().info(
                "[HTTP] "
                        + Instant.now()
                        + " "
                        + exchange.getRequestMethod()
                        + " "
                        + exchange.getRequestURI().getRawPath()
                        + " "
                        + getClientIp(exchange)
        );
    }

    // -------------------------------------------------------------------------
    // Utils
    // -------------------------------------------------------------------------

    private String getClientIp(
            HttpExchange exchange
    ) {

        InetAddress address =
                exchange.getRemoteAddress()
                        .getAddress();

        return address != null
                ? address.getHostAddress()
                : "unknown";
    }

}
