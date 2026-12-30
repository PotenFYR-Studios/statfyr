package in.potenfyr.statfyr.mod;

import com.google.gson.JsonParser;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import in.potenfyr.statfyr.analytics.Metrics;
import in.potenfyr.statfyr.http.HttpQuery;
import in.potenfyr.statfyr.http.Https;
import in.potenfyr.statfyr.http.RequestAuth;
import in.potenfyr.statfyr.model.PlayerStats;
import in.potenfyr.statfyr.stats.StatKeys;
import in.potenfyr.statfyr.stats.VanillaStats;
import in.potenfyr.statfyr.util.JsonBuilder;
import in.potenfyr.statfyr.util.ResponseUtil;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.util.*;
import java.util.logging.Level;
import java.util.logging.Logger;

public final class ModServer {
    private static final Logger LOG = Logger.getLogger("Statfyr");
    private static final Set<String> SAVED_METRICS =
            Metrics.extract(new PlayerStats(new UUID(0, 0), "", Map.of())).keySet();
    private final String loader;
    private HttpServer server;
    private Path world;
    private Path userCache;
    private String token;
    private Map<UUID, Map<String, Long>> scores = Map.of();
    private long refreshAt;

    public ModServer(String loader) {
        this.loader = loader;
    }

    public void start() {
        try {
            start(Path.of("."));
        } catch (IOException | GeneralSecurityException | RuntimeException e) {
            LOG.log(Level.SEVERE, "Could not start Statfyr HTTP API", e);
            stop();
        }
    }

    int start(Path root) throws IOException, GeneralSecurityException {
        Path config = root.resolve("config/statfyr.properties");
        if (Files.notExists(config)) {
            Files.createDirectories(config.getParent());
            Files.writeString(config, "port=8080\ntoken=\n# world=world\nhttps.enabled=false\n"
                    + "https.keystore-path=config/statfyr.jks\n", java.nio.file.StandardOpenOption.CREATE_NEW);
        }
        Properties settings = read(config);
        String level = settings.getProperty("world");
        if (level == null) level = read(root.resolve("server.properties")).getProperty("level-name", "world");
        world = root.resolve(level);
        userCache = root.resolve("usercache.json");
        token = System.getenv("STATFYR_API_KEY");
        if (token == null || token.isBlank()) token = settings.getProperty("token", "");
        token = token.trim();
        int port = Integer.parseInt(settings.getProperty("port", "8080"));
        InetSocketAddress address = new InetSocketAddress("127.0.0.1", port);
        String https = settings.getProperty("https.enabled", "false").trim();
        if ("true".equalsIgnoreCase(https)) {
            Path keys = root.resolve(settings.getProperty("https.keystore-path", "config/statfyr.jks"));
            String password = System.getenv().getOrDefault("STATFYR_KEYSTORE_PASSWORD",
                    settings.getProperty("https.keystore-password", ""));
            if (password.isEmpty()) throw new IOException("Missing HTTPS keystore password");
            server = Https.create(address, 32, keys, password);
        } else if ("false".equalsIgnoreCase(https)) {
            server = HttpServer.create(address, 32);
        } else {
            throw new IOException("https.enabled must be true or false");
        }
        server.createContext("/api", this::handle);
        try {
            ModDashboard.register(server, config.getParent(), !token.isEmpty());
        } catch (IOException | IllegalArgumentException e) {
            LOG.log(Level.WARNING, "Dashboard unavailable. Check config/statfyr-dashboard.properties", e);
        }
        refreshAt = 0;
        server.start();
        LOG.info("Statfyr listening on " + (server instanceof com.sun.net.httpserver.HttpsServer ? "https" : "http")
                + "://127.0.0.1:" + server.getAddress().getPort());
        return server.getAddress().getPort();
    }

    public void stop() {
        if (server != null) {
            server.stop(0);
            server = null;
        }
    }

    private static Properties read(Path file) throws IOException {
        Properties properties = new Properties();
        try (var reader = Files.newBufferedReader(file)) {
            properties.load(reader);
        }
        return properties;
    }

    private void handle(HttpExchange exchange) throws IOException {
        try {
            if (!token.isEmpty() && !RequestAuth.bearer(exchange.getRequestHeaders(), token)) {
                ResponseUtil.sendUnauthorized(exchange);
                return;
            }
            if (!"GET".equals(exchange.getRequestMethod()) && !"HEAD".equals(exchange.getRequestMethod())) {
                ResponseUtil.sendMethodNotAllowed(exchange);
                return;
            }
            String path = exchange.getRequestURI().getPath();
            if (!path.equals("/api") && !path.startsWith("/api/")) {
                ResponseUtil.sendNotFound(exchange, "Unknown endpoint");
                return;
            }
            if (path.equals("/api") || path.equals("/api/health")) {
                ResponseUtil.sendOk(exchange, new JsonBuilder().add("status", "ok")
                        .add("platform", loader).add("source", "saved_stats")
                        .add("system", Map.of("platform", loader, "plugin_version",
                                Objects.toString(ModServer.class.getPackage().getImplementationVersion(), "dev"))).build());
                return;
            }
            if (path.equals("/api/docs")) {
                ResponseUtil.sendOk(exchange, new JsonBuilder().add("source", "saved_stats")
                        .add("endpoints", List.of("/api/health", "/api/server/summary", "/api/players",
                                "/api/player/{name-or-uuid}", "/api/player/{name-or-uuid}/summary",
                                "/api/leaderboard/{metric}")).add("metrics", SAVED_METRICS.stream().sorted().toList()).build());
                return;
            }
            Path modern = world.resolve("players/stats");
            Path dir = Files.isDirectory(modern) ? modern : world.resolve("stats");
            if (path.equals("/api/server/summary")) {
                var rows = scores(dir);
                JsonBuilder json = new JsonBuilder().add("total_players", rows.size());
                for (String metric : List.of(Metrics.PLAYTIME, Metrics.KILLS, Metrics.DEATHS,
                        Metrics.BLOCKS_MINED, Metrics.ITEMS_CRAFTED, Metrics.JUMPS)) {
                    long total = rows.values().stream().mapToLong(row -> row.get(metric)).sum();
                    json.add(metric.equals(Metrics.PLAYTIME) ? "total_playtime_seconds" : metric, total);
                }
                ResponseUtil.sendOk(exchange, json.build());
                return;
            }
            if (path.equals("/api/players")) {
                var names = names();
                var ids = ids(dir);
                int limit = HttpQuery.parseInt(HttpQuery.parse(exchange.getRequestURI()), "limit", ids.size(), 1, 100);
                var players = ids.stream().limit(limit).map(id -> Map.of("uuid", id.toString(),
                        "name", names.getOrDefault(id, "unknown"))).toList();
                ResponseUtil.sendOk(exchange, new JsonBuilder().add("players", players).add("total", ids.size()).build());
                return;
            }
            String[] parts = path.split("/", -1);
            if (parts.length == 4 && parts[2].equals("leaderboard")) {
                leaderboard(exchange, dir, Metrics.canonical(parts[3]));
                return;
            }
            if ((parts.length == 4 || (parts.length == 5 && parts[4].equals("summary"))) && parts[2].equals("player")) {
                var names = names();
                UUID id = uuid(parts[3]);
                if (id == null) {
                    id = names.entrySet().stream().filter(e -> e.getValue().equalsIgnoreCase(parts[3]))
                            .map(Map.Entry::getKey).findFirst().orElse(null);
                }
                if (id != null && Files.isRegularFile(dir.resolve(id + ".json"))) {
                    PlayerStats stats = load(dir, id, names);
                    JsonBuilder json = new JsonBuilder().add("uuid", id.toString()).add("name", stats.getPlayerName())
                            .add("readTimestamp", stats.getReadTimestamp()).add("summary", stats.summary());
                    if (parts.length == 4) json.add("stats", stats.getRawStats());
                    else {
                        var favorites = new HashMap<String, Object>();
                        favorite(favorites, "block", stats, StatKeys.CATEGORY_MINED);
                        favorite(favorites, "mob", stats, StatKeys.CATEGORY_KILLED);
                        favorite(favorites, "item", stats, StatKeys.CATEGORY_USED);
                        json.add("favorites", favorites).add("metrics", Metrics.extract(stats));
                    }
                    ResponseUtil.sendOk(exchange, json.build());
                    return;
                }
            }
            ResponseUtil.sendNotFound(exchange, "Unknown player or endpoint");
        } catch (IOException | RuntimeException e) {
            LOG.log(Level.WARNING, "Statfyr request failed", e);
            if (exchange.getResponseCode() == -1) {
                ResponseUtil.sendInternalError(exchange, "Could not read saved statistics");
            }
        } finally {
            exchange.close();
        }
    }

    private void leaderboard(HttpExchange exchange, Path dir, String metric) throws IOException {
        var query = HttpQuery.parse(exchange.getRequestURI());
        if (!"all_time".equals(query.getOrDefault("period", "all_time")) || !SAVED_METRICS.contains(metric)) {
            ResponseUtil.sendBadRequest(exchange, "Expected a saved metric and all_time period");
            return;
        }
        int limit = HttpQuery.parseInt(query, "limit", 10, 1, 100);
        var names = names();
        var scores = scores(dir);
        var entries = scores.entrySet().stream().sorted(Comparator.comparingLong(
                        (Map.Entry<UUID, Map<String, Long>> e) -> e.getValue().get(metric)).reversed())
                .limit(limit).map(e -> Map.of("uuid", e.getKey().toString(), "name", names.getOrDefault(e.getKey(), "unknown"),
                        "value", e.getValue().get(metric))).toList();
        ResponseUtil.sendOk(exchange, new JsonBuilder().add("stat", metric).add("period", "all_time")
                .add("total", scores.size()).add("limit", limit).add("entries", entries).build());
    }

    private static void favorite(Map<String, Object> result, String key, PlayerStats stats, String category) {
        stats.getCategory(category).entrySet().stream().max(Map.Entry.comparingByValue()).ifPresent(entry -> {
            result.put(key, entry.getKey());
            result.put(key + "_count", entry.getValue());
        });
    }

    // The overview and leaderboard share a scan. Keep numeric metrics only, never raw player files.
    private Map<UUID, Map<String, Long>> scores(Path dir) throws IOException {
        if (System.currentTimeMillis() < refreshAt) return scores;
        Map<UUID, Map<String, Long>> next = new LinkedHashMap<>();
        for (UUID id : ids(dir)) {
            try {
                next.put(id, Metrics.extract(load(dir, id, Map.of())));
            } catch (IOException | RuntimeException e) {
                LOG.log(Level.WARNING, "Skipping unreadable saved statistics for " + id, e);
                if (scores.containsKey(id)) next.put(id, scores.get(id));
            }
        }
        scores = next;
        refreshAt = System.currentTimeMillis() + 10_000;
        return scores;
    }

    private static PlayerStats load(Path dir, UUID id, Map<UUID, String> names) throws IOException {
        Map<String, Map<String, Long>> raw = new HashMap<>();
        VanillaStats.read(dir.resolve(id + ".json").toFile(), raw);
        return new PlayerStats(id, names.getOrDefault(id, "unknown"), raw);
    }

    private static UUID uuid(String value) {
        if (value.length() != 36) return null;
        try {
            return UUID.fromString(value);
        } catch (IllegalArgumentException ignored) {
            return null;
        }
    }

    private static List<UUID> ids(Path dir) throws IOException {
        if (Files.notExists(dir)) return List.of();
        try (var files = Files.list(dir)) {
            return files.filter(Files::isRegularFile).map(p -> p.getFileName().toString())
                    .filter(name -> name.endsWith(".json")).map(name -> uuid(name.substring(0, name.length() - 5)))
                    .filter(Objects::nonNull).sorted().toList();
        }
    }

    private Map<UUID, String> names() {
        Map<UUID, String> names = new HashMap<>();
        if (Files.isRegularFile(userCache)) {
            try (var reader = Files.newBufferedReader(userCache)) {
                for (var item : JsonParser.parseReader(reader).getAsJsonArray()) {
                    var profile = item.getAsJsonObject();
                    UUID id = uuid(profile.get("uuid").getAsString());
                    if (id != null) names.put(id, profile.get("name").getAsString());
                }
            } catch (IOException | RuntimeException e) {
                LOG.log(Level.WARNING, "Could not read usercache.json, using UUIDs", e);
            }
        }
        return names;
    }
}
