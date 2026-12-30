package in.potenfyr.statfyr.mod;

import com.google.gson.JsonParser;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import in.potenfyr.statfyr.analytics.Metrics;
import in.potenfyr.statfyr.http.HttpQuery;
import in.potenfyr.statfyr.http.Https;
import in.potenfyr.statfyr.http.RequestAuth;
import in.potenfyr.statfyr.model.PlayerStats;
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
                        .add("platform", loader).add("source", "saved_stats").build());
                return;
            }
            Path modern = world.resolve("players/stats");
            Path dir = Files.isDirectory(modern) ? modern : world.resolve("stats");
            if (path.equals("/api/players")) {
                var names = names();
                var players = ids(dir).stream().map(id -> Map.of("uuid", id.toString(),
                        "name", names.getOrDefault(id, "unknown"))).toList();
                ResponseUtil.sendOk(exchange, new JsonBuilder().add("players", players).add("total", players.size()).build());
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
        Map<UUID, Long> scores = new LinkedHashMap<>();
        for (UUID id : ids(dir)) {
            scores.put(id, Metrics.extract(load(dir, id, names)).get(metric));
        }
        var entries = scores.entrySet().stream().sorted(Map.Entry.comparingByValue(Comparator.reverseOrder()))
                .limit(limit).map(e -> Map.of("uuid", e.getKey().toString(), "name", names.getOrDefault(e.getKey(), "unknown"),
                        "value", e.getValue())).toList();
        ResponseUtil.sendOk(exchange, new JsonBuilder().add("stat", metric).add("period", "all_time")
                .add("total", scores.size()).add("limit", limit).add("entries", entries).build());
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
