package in.potenfyr.statfyr.mod;

import com.sun.net.httpserver.HttpServer;
import in.potenfyr.statfyr.http.handlers.DashboardHandler;
import in.potenfyr.statfyr.http.PublicDashboard;
import in.potenfyr.statfyr.http.EmbeddedWebsite;
import in.potenfyr.statfyr.http.RequestLimit;
import in.potenfyr.statfyr.util.ResponseUtil;
import in.potenfyr.statfyr.util.JsonBuilder;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;
import java.util.logging.Logger;

final class ModDashboard {
    private ModDashboard() {}

    static int register(HttpServer server, Path configDir, EmbeddedWebsite website, boolean auth, PublicDashboard policy,
                         RequestLimit limit, int requests) throws IOException {
        Path file = configDir.resolve("statfyr-dashboard.properties");
        if (Files.notExists(file)) {
            try (var input = ModDashboard.class.getResourceAsStream("/statfyr-dashboard.properties")) {
                if (input == null) throw new IOException("Missing dashboard defaults");
                Files.copy(input, file);
            }
        }
        Properties config = new Properties();
        try (var reader = Files.newBufferedReader(file)) {
            config.load(reader);
        }
        if (!Boolean.parseBoolean(config.getProperty("enabled", "true"))) return 0;
        String accent = config.getProperty("accent", "#3ecf8e");
        int refresh = Integer.parseInt(config.getProperty("refresh-seconds", "30").trim());
        String settings = new JsonBuilder()
                .add("mod", true)
                .add("auth_required", auth && policy == null)
                .add("privacy", policy == null ? null : policy.settings())
                .add("title", config.getProperty("title", "StatFYR"))
                .add("subtitle", config.getProperty("subtitle", "Server Stats"))
                .add("theme", config.getProperty("theme", "dark"))
                .add("accent", accent.matches("#[a-fA-F0-9]{6}") ? accent : "#3ecf8e")
                .add("refresh_seconds", Math.max(10, Math.min(refresh, 86400)))
                .add("leaderboard_metric", config.getProperty("leaderboard.metric", "playtime"))
                .add("leaderboard_period", "all_time")
                .add("module_podium", enabled(config, "podium"))
                .add("module_board", enabled(config, "board"))
                .add("module_lookup", enabled(config, "lookup"))
                .add("module_live", enabled(config, "players"))
                .build();
        DashboardHandler page = new DashboardHandler(() -> settings, config.getProperty("website-url", ""), website);
        server.createContext("/dashboard", exchange -> {
            if (limit.allow(exchange.getRemoteAddress().getAddress(), requests, 60)) page.handle(exchange);
            else ResponseUtil.sendTooManyRequests(exchange, "Rate limit exceeded");
        });
        if (policy != null) server.createContext(PublicDashboard.ROOT, policy);
        Logger.getLogger("Statfyr").info("Web dashboard enabled at /dashboard");
        return policy == null ? Integer.parseInt(config.getProperty("website-port",
                config.getProperty("website-url", "").isEmpty() ? "3000" : "0")) : 0;
    }

    private static boolean enabled(Properties config, String name) {
        return Boolean.parseBoolean(config.getProperty("modules." + name, "true"));
    }
}
