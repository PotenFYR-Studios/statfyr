package in.potenfyr.statfyr.http;

import com.sun.net.httpserver.HttpExchange;
import in.potenfyr.statfyr.Statfyr;
import in.potenfyr.statfyr.compat.ServerVersion;
import in.potenfyr.statfyr.config.ConfigManager;
import in.potenfyr.statfyr.http.handlers.ArchiveHandler;
import in.potenfyr.statfyr.http.handlers.CustomMetricHandler;
import in.potenfyr.statfyr.http.handlers.DashboardHandler;
import in.potenfyr.statfyr.http.handlers.HealthHandler;
import in.potenfyr.statfyr.http.handlers.LeaderboardHandler;
import in.potenfyr.statfyr.http.handlers.MetricsHandler;
import in.potenfyr.statfyr.http.handlers.NetworkHandler;
import in.potenfyr.statfyr.http.handlers.NetworkReportHandler;
import in.potenfyr.statfyr.http.handlers.PlayerAnalyticsHandler;
import in.potenfyr.statfyr.http.handlers.PlayerStatsHandler;
import in.potenfyr.statfyr.http.handlers.PlayerSummaryHandler;
import in.potenfyr.statfyr.http.handlers.PlayersListHandler;
import in.potenfyr.statfyr.http.handlers.ServerHandler;
import in.potenfyr.statfyr.util.JsonBuilder;
import in.potenfyr.statfyr.util.ResponseUtil;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Embedded HTTP server.
 * <p>
 * Supports:
 * - HTTP
 * - HTTPS
 * - async routing
 * - future websocket support
 */
public final class HttpServer {

    private static final int STOP_DELAY_SECONDS = 1;

    private final Statfyr plugin;

    private com.sun.net.httpserver.HttpServer server;

    private final EmbeddedWebsite website = new EmbeddedWebsite();
    private WorldCounters counters;
    private boolean running = false;

    public HttpServer(Statfyr plugin) {

        this.plugin = plugin;
    }

    // -------------------------------------------------------------------------
    // Start
    // -------------------------------------------------------------------------

    public void start() throws Exception {

        ConfigManager config =
                plugin.getConfigManager();

        InetSocketAddress address =
                new InetSocketAddress(
                        config.getBindAddress(),
                        config.getPort()
                );

        // HTTPS
        if (config.isHttpsEnabled()) {

            server = Https.create(address, 0, Paths.get(config.getKeystorePath()), config.getKeystorePassword());

            plugin.getLogger().info(
                    "HTTPS enabled"
            );

        } else {

            server =
                    com.sun.net.httpserver.HttpServer
                            .create(
                                    address,
                                    0
                            );

            plugin.getLogger().info(
                    "HTTPS disabled, using HTTP"
            );
        }

        // Executor
        server.setExecutor(
                plugin.getExecutorService()
        );

        // Routes
        registerHandlers();

        server.start();

        running = true;
        if (plugin.getDashboardConfig() != null && plugin.getDashboardConfig().isEnabled()
                && !plugin.getConfig().getBoolean("http.public-dashboard", false)) {
            website.start(plugin.getDataFolder().toPath().resolve("website"),
                    plugin.getDashboardConfig().getWebsitePort(), server,
                    config.isAuthEnabled() ? config.getApiKey() : "");
        }

        plugin.getLogger().info(
                "HTTP server started on "
                        + config.getBindAddress()
                        + ":"
                        + config.getPort()
        );

    }

    // -------------------------------------------------------------------------
    // Stop
    // -------------------------------------------------------------------------

    public void stop() {

        if (server == null) {
            return;
        }

        website.stop();
        server.stop(
                STOP_DELAY_SECONDS
        );

        if (counters != null) counters.close();
        running = false;

        plugin.getLogger().info(
                "HTTP server stopped"
        );
    }

    // -------------------------------------------------------------------------
    // Status
    // -------------------------------------------------------------------------

    public boolean isRunning() {

        return running;
    }

    // -------------------------------------------------------------------------
    // Routing
    // -------------------------------------------------------------------------

    private void registerHandlers() throws IOException {

        boolean publicMode = plugin.getConfig().getBoolean("http.public-dashboard", false);
        Router router = new Router(plugin, publicMode);
        PublicDashboard policy = publicMode ? new PublicDashboard(router,
                key -> plugin.getConfig().getString("http." + key)) : null;

        // Health
        router.addHandler(
                "/api/health",
                new HealthHandler(plugin)
        );

        // Players
        router.addHandler(
                "/api/players",
                new PlayersListHandler(plugin)
        );

        // Player
        router.addHandler(
                "/api/player/",
                new PlayerRouteHandler(plugin)
        );

        // Leaderboards
        router.addHandler(
                "/api/leaderboard/",
                new LeaderboardHandler(plugin)
        );

        // Server analytics
        java.io.File directory = plugin.getStatsReader().getStatsDirectory();
        counters = new WorldCounters(directory == null ? null : directory.toPath());
        ServerHandler serverHandler = new ServerHandler(plugin, counters);
        router.addHandler("/api/server", serverHandler);
        router.addHandler("/api/server/", serverHandler);

        // Network aggregation
        router.addHandler(
                "/api/network",
                new NetworkHandler(plugin)
        );

        // Custom metrics registered by other plugins
        CustomMetricHandler custom = new CustomMetricHandler(plugin);
        router.addHandler("/api/custom", custom);
        router.addHandler("/api/custom/", custom);

        // Archived leaderboard results
        router.addHandler(
                "/api/archive/",
                new ArchiveHandler(plugin)
        );

        if (plugin.getConfigManager().isDocsEnabled()) {
            String version = plugin.getDescription().getVersion();
            router.addHandler("/api/docs", exchange -> ResponseUtil.sendOk(exchange, buildApiDocs(version)));
            router.addHandler("/api", exchange -> ResponseUtil.sendOk(exchange, buildApiRoot(version)));
        }
        server.createContext("/api", router);

        // Optional network report ingestion (POST), bypassing the GET-only
        // router so peers can push their summaries to this hub.
        if (plugin.getConfig().getBoolean(
                "network.accept-reports",
                false
        )) {

            server.createContext(
                    "/api/network/report",
                    router.auxiliary("/api/network/report", "POST", new NetworkReportHandler(plugin))
            );
        }

        // Scrapes use the API access controls.
        if (plugin.getConfig().getBoolean(
                "integrations.prometheus.enabled",
                false
        )) {

            router.addHandler("/metrics", new MetricsHandler(plugin));
            server.createContext("/metrics", router);

            plugin.getLogger().info(
                    "Prometheus metrics endpoint enabled at /metrics"
            );
        }

        // Optional API-first web dashboard, configured in dashboard.yml.
        if (plugin.getDashboardConfig() != null
                && plugin.getDashboardConfig().isEnabled()) {

            server.createContext(
                    "/dashboard",
                    router.auxiliary("/dashboard", "GET", new DashboardHandler(
                            () -> plugin.getDashboardConfig().publicSettings(policy),
                            plugin.getDashboardConfig().getWebsiteUrl(), website))
            );

            if (policy != null) server.createContext(PublicDashboard.ROOT, policy);
            plugin.getLogger().info(
                    "Web dashboard enabled at /dashboard"
            );
        }
    }

    // -------------------------------------------------------------------------
    // API metadata
    // -------------------------------------------------------------------------

    private static String buildApiDocs(String version) {

        List<Object> endpoints =
                new ArrayList<>();

        endpoints.add(
                endpoint(
                        "/api/health",
                        "GET",
                        "API health information"
                )
        );

        endpoints.add(
                endpoint(
                        "/api/players",
                        "GET",
                        "List all players"
                )
        );

        endpoints.add(
                endpoint(
                        "/api/player/{player}",
                        "GET",
                        "Full player stats"
                )
        );

        endpoints.add(
                endpoint(
                        "/api/player/{player}/summary",
                        "GET",
                        "Player summary"
                )
        );

        endpoints.add(
                endpoint(
                        "/api/leaderboard/{type}",
                        "GET",
                        "Leaderboard endpoint (supports ?period=daily|weekly|monthly|all_time)"
                )
        );

        endpoints.add(
                endpoint(
                        "/api/player/{player}/history",
                        "GET",
                        "Historical metric snapshots"
                )
        );

        endpoints.add(
                endpoint(
                        "/api/player/{player}/activity",
                        "GET",
                        "Player activity timeline"
                )
        );

        endpoints.add(
                endpoint(
                        "/api/player/{player}/sessions",
                        "GET",
                        "Session statistics"
                )
        );

        endpoints.add(endpoint("/api/server/counters", "GET", "Saved world counters by category, q, page and limit"));
        endpoints.add(
                endpoint(
                        "/api/server/summary",
                        "GET",
                        "Server analytics summary"
                )
        );

        endpoints.add(
                endpoint(
                        "/api/server/history",
                        "GET",
                        "Server concurrency history"
                )
        );

        endpoints.add(
                endpoint(
                        "/api/server/activity",
                        "GET",
                        "Activity heatmap data"
                )
        );

        endpoints.add(
                endpoint(
                        "/api/server/retention",
                        "GET",
                        "Retention cohorts"
                )
        );

        endpoints.add(
                endpoint(
                        "/api/network",
                        "GET",
                        "Network / multi-server aggregation"
                )
        );

        endpoints.add(
                endpoint(
                        "/api/custom/{metric}",
                        "GET",
                        "Custom metrics registered by other plugins"
                )
        );

        endpoints.add(
                endpoint(
                        "/api/archive/{metric}",
                        "GET",
                        "Archived leaderboard results for completed periods"
                )
        );

        endpoints.add(
                endpoint(
                        "/api/server/economy",
                        "GET",
                        "Economy analytics (Vault, when present)"
                )
        );

        return new JsonBuilder()
                .add("name", "Statfyr")
                .add("version", version)
                .add("supported_versions", "1.8.x - 26.x")
                .add("platform", ServerVersion.getPlatformLabel())
                .add("base_url", "/api")
                .add("authentication", "Bearer token optional")
                .add("endpoints", endpoints)
                .build();
    }

    private static String buildApiRoot(String version) {

        return new JsonBuilder()
                .add("name", "Statfyr")
                .add("version", version)
                .add("supported_versions", "1.8.x - 26.x")
                .add("platform", ServerVersion.getPlatformLabel())
                .add("docs", "/api/docs")
                .build();
    }

    private static Map<String, Object> endpoint(
            String path,
            String method,
            String description
    ) {

        Map<String, Object> endpoint =
                new LinkedHashMap<>();

        endpoint.put("path", path);
        endpoint.put("method", method);
        endpoint.put("description", description);

        return endpoint;
    }

    // -------------------------------------------------------------------------
    // Player Router
    // -------------------------------------------------------------------------

    private static final class PlayerRouteHandler
            implements com.sun.net.httpserver.HttpHandler {

        private final Statfyr plugin;

        private final PlayerStatsHandler statsHandler;

        private final PlayerSummaryHandler summaryHandler;

        private final PlayerAnalyticsHandler analyticsHandler;

        PlayerRouteHandler(Statfyr plugin) {

            this.plugin = plugin;

            this.statsHandler =
                    new PlayerStatsHandler(plugin);

            this.summaryHandler =
                    new PlayerSummaryHandler(plugin);

            this.analyticsHandler =
                    new PlayerAnalyticsHandler(plugin);
        }

        @Override
        public void handle(
                HttpExchange exchange
        ) throws IOException {

            String path = PublicDashboard.path(exchange);

            String subPath =
                    PlayerAnalyticsHandler.extractSubPath(path);

            if ("summary".equals(subPath)) {

                summaryHandler.handle(exchange);
                return;
            }

            if (!subPath.isEmpty()) {

                String identifier =
                        PlayerAnalyticsHandler.extractIdentifier(path);

                UUID uuid =
                        plugin.getPlayerResolver()
                                .resolveUuid(identifier);

                if (uuid == null) {

                    ResponseUtil.sendNotFound(
                            exchange,
                            "Player not found: " + identifier
                    );

                    return;
                }

                String name =
                        plugin.getPlayerResolver()
                                .resolvePlayerName(uuid);

                if (analyticsHandler.handle(
                        exchange,
                        uuid,
                        name,
                        subPath
                )) {
                    return;
                }

                ResponseUtil.sendNotFound(
                        exchange,
                        "Unknown player endpoint: " + path
                );

                return;
            }

            statsHandler.handle(exchange);
        }
    }
}
