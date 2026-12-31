package in.potenfyr.statfyr.mod;

import com.google.gson.JsonParser;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import in.potenfyr.statfyr.analytics.Metrics;
import in.potenfyr.statfyr.http.HttpQuery;
import in.potenfyr.statfyr.http.WorldCounters;
import in.potenfyr.statfyr.http.Https;
import in.potenfyr.statfyr.http.RequestAuth;
import in.potenfyr.statfyr.http.PublicDashboard;
import in.potenfyr.statfyr.http.EmbeddedWebsite;
import in.potenfyr.statfyr.http.RequestLimit;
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
    private static final Set<String> METRICS = new HashSet<>(
            Metrics.extract(new PlayerStats(new UUID(0, 0), "", Map.of())).keySet());
    static { METRICS.add(Metrics.SESSIONS); METRICS.add(Metrics.PLAYER_KDR); }
    private ModSessions sessions;
    private LiveStats live;
    private final String loader;
    private final EmbeddedWebsite website = new EmbeddedWebsite();
    private HttpServer server;
    private Path world;
    private Path userCache;
    private String token;
    private boolean privateLocked;
    private boolean remoteHttp;
    private Map<UUID, Map<String, Long>> scores = Map.of();
    private long refreshAt;
    private long nextDirectoryScan;
    private List<UUID> savedIds = List.of();
    private Map<UUID, String> savedNames = Map.of();
    private java.nio.file.attribute.FileTime namesModified;
    private WorldCounters counters;
    private final Map<UUID, java.nio.file.attribute.FileTime> savedTimes = new HashMap<>();

    public ModServer(String loader) {
        this.loader = loader;
    }

    public void start(Object event) {
        try {
            start(Path.of("."));
            live.start(event, sessions);
        } catch (IOException | GeneralSecurityException | ReflectiveOperationException | RuntimeException e) {
            LOG.log(Level.SEVERE, "Could not start Statfyr HTTP API", e);
            stop();
        }
    }

    int start(Path root) throws IOException, GeneralSecurityException {
        Path config = root.resolve("config/statfyr.properties");
        if (Files.notExists(config)) {
            Files.createDirectories(config.getParent());
            Files.writeString(config, "bind-address=127.0.0.1\nport=8080\nrate-limit-requests=120\n"
                    + "public-dashboard=false\n# Public fields accept show, hide or mask\n"
                    + "public.names=show\npublic.uuids=hide\npublic.presence=show\npublic.session-times=hide\n"
                    + "public.sessions=show\npublic.statistics=show\npublic.favorites=show\npublic.totals=show\n"
                    + "token=\n# world=world\nhttps.enabled=false\n"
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
        String bind = settings.getProperty("bind-address", "127.0.0.1").trim();
        if (bind.isEmpty()) throw new IOException("Missing bind-address");
        InetSocketAddress address = new InetSocketAddress(bind, port);
        if (address.isUnresolved()) throw new IOException("Unknown bind-address");
        int requests = Integer.parseInt(settings.getProperty("rate-limit-requests", "120"));
        if (requests < 1) throw new IOException("rate-limit-requests must be positive");
        RequestLimit limit = new RequestLimit();
        com.sun.net.httpserver.HttpHandler api = exchange -> {
            if (limit.allow(exchange.getRemoteAddress().getAddress(), requests, 60)) handle(exchange);
            else ResponseUtil.sendTooManyRequests(exchange, "Rate limit exceeded");
        };
        String mode = settings.getProperty("public-dashboard", "false").trim();
        if (!mode.matches("(?i)true|false")) throw new IOException("Invalid public-dashboard");
        PublicDashboard policy = Boolean.parseBoolean(mode) ? new PublicDashboard(api, settings::getProperty) : null;
        boolean remote = !address.getAddress().isLoopbackAddress();
        privateLocked = policy != null || remote || !token.isEmpty();
        String https = settings.getProperty("https.enabled", "false").trim();
        remoteHttp = remote && !"true".equalsIgnoreCase(https);
        if (remote && policy == null && (token.isEmpty() || remoteHttp)) {
            throw new IOException("Remote private API requires HTTPS and a token, or enable public-dashboard");
        }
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
        server.createContext("/api", api);
        int websitePort = 0;
        try {
            websitePort = ModDashboard.register(server, config.getParent(), website, privateLocked, policy, limit, requests);
        } catch (IOException | IllegalArgumentException e) {
            LOG.log(Level.WARNING, "Dashboard unavailable. Check config/statfyr-dashboard.properties", e);
        }
        sessions = new ModSessions(world);
        live = new LiveStats();
        scores = Map.of();
        refreshAt = 0;
        counters = new WorldCounters(statsDirectory());
        server.start();
        website.start(root.resolve("config/statfyr/website"), websitePort, server, token);
        LOG.info("Statfyr listening on " + (server instanceof com.sun.net.httpserver.HttpsServer ? "https" : "http")
                + "://" + bind + ":" + server.getAddress().getPort());
        return server.getAddress().getPort();
    }

    public void playerEvent(Object event, boolean join) {
        if (live != null) live.playerEvent(event, join, sessions);
    }

    public void stop() {
        website.stop();
        if (server != null) {
            server.stop(0);
            server = null;
        }
        if (counters != null) counters.close();
        scores = Map.of();
        savedTimes.clear();
        savedIds = List.of();
        nextDirectoryScan = 0;
        savedNames = Map.of();
        namesModified = null;
        if (live != null) {
            live.stop();
            live = null;
            sessions.save();
        }
    }

    private static Properties read(Path file) throws IOException {
        Properties properties = new Properties();
        try (var reader = Files.newBufferedReader(file)) {
            properties.load(reader);
        }
        return properties;
    }

    private Path statsDirectory() {
        Path modern = world.resolve("players/stats");
        return Files.isDirectory(modern) ? modern : world.resolve("stats");
    }

    private void handle(HttpExchange exchange) throws IOException {
        try {
            if (PublicDashboard.policy(exchange) == null && privateLocked
                    && (remoteHttp || !RequestAuth.bearer(exchange.getRequestHeaders(), token))) {
                ResponseUtil.sendUnauthorized(exchange);
                return;
            }
            if (!"GET".equals(exchange.getRequestMethod()) && !"HEAD".equals(exchange.getRequestMethod())) {
                ResponseUtil.sendMethodNotAllowed(exchange);
                return;
            }
            String path = PublicDashboard.path(exchange);
            if (!path.equals("/api") && !path.startsWith("/api/")) {
                ResponseUtil.sendNotFound(exchange, "Unknown endpoint");
                return;
            }
            if (path.equals("/api") || path.equals("/api/health")) {
                ResponseUtil.sendOk(exchange, new JsonBuilder().add("status", "ok")
                        .add("platform", loader).add("source", "live_and_saved")
                        .add("players", Map.of("online", sessions.players.values().stream().filter(ModSessions.Session::online).count()))
                        .add("system", Map.of("status", "ok", "platform", loader, "all_time_only", true, "plugin_version",
                                Objects.toString(ModServer.class.getPackage().getImplementationVersion(), "dev"))).build());
                return;
            }
            if (path.equals("/api/docs")) {
                ResponseUtil.sendOk(exchange, new JsonBuilder().add("source", "live_and_saved")
                        .add("endpoints", List.of("/api/health", "/api/server/summary", "/api/server/counters", "/api/players",
                                "/api/player/{name-or-uuid}", "/api/player/{name-or-uuid}/summary",
                                "/api/player/{name-or-uuid}/sessions", "/api/leaderboard/{metric}")).add("metrics", METRICS.stream().sorted().toList()).build());
                return;
            }
            if (path.equals("/api/server/counters")) {
                counters.handle(exchange);
                return;
            }
            Path dir = statsDirectory();
            if (path.equals("/api/server/summary")) {
                var rows = scores(dir);
                JsonBuilder json = new JsonBuilder().add("total_players", rows.size())
                        .add("online", sessions.players.values().stream().filter(ModSessions.Session::online).count())
                        .add("sessions_total", sessions.players.values().stream().mapToLong(ModSessions.Session::count).sum());
                json.add("total_playtime_seconds", rows.values().stream().mapToLong(row -> row.get(Metrics.PLAYTIME)).sum());
                for (String metric : Metrics.SUMMARY) {
                    json.add(metric, rows.values().stream().mapToLong(row -> row.get(metric)).sum());
                }
                ResponseUtil.sendOk(exchange, json.build());
                return;
            }
            if (path.equals("/api/players")) {
                var names = names();
                var query = HttpQuery.parse(exchange.getRequestURI());
                var ids = Boolean.parseBoolean(query.get("online_only"))
                        ? sessions.players.keySet().stream().filter(id -> sessions.get(id).online()).sorted().toList()
                        : ids(dir);
                String search = query.getOrDefault("search", "").toLowerCase(Locale.ROOT);
                if (!search.isEmpty()) ids = ids.stream().filter(id -> names.getOrDefault(id, "unknown")
                        .toLowerCase(Locale.ROOT).contains(search)).toList();
                if (query.containsKey("order")) {
                    Comparator<UUID> order = Comparator.comparing(id -> names.getOrDefault(id, "unknown"), String.CASE_INSENSITIVE_ORDER);
                    ids = ids.stream().sorted("desc".equalsIgnoreCase(query.get("order")) ? order.reversed() : order).toList();
                }
                int limit = HttpQuery.parseInt(query, "limit", Math.max(1, ids.size()), 1, 100);
                int page = HttpQuery.parseInt(query, "page", 1, 1, Integer.MAX_VALUE);
                var players = ids.stream().skip((page - 1L) * limit).limit(limit).map(id -> Map.of("uuid", id.toString(),
                        "name", names.getOrDefault(id, "unknown"), "online", sessions.get(id).online())).toList();
                ResponseUtil.sendOk(exchange, new JsonBuilder().add("players", players).add("total", ids.size())
                        .add("page", page).add("limit", limit).build());
                return;
            }
            String[] parts = path.split("/", -1);
            if (parts.length == 4 && parts[2].equals("leaderboard")) {
                leaderboard(exchange, dir, Metrics.canonical(parts[3]));
                return;
            }
            if ((parts.length == 4 || (parts.length == 5 && Set.of("summary", "sessions").contains(parts[4]))) && parts[2].equals("player")) {
                var names = names();
                UUID id = uuid(parts[3]);
                if (id == null) {
                    id = names.entrySet().stream().filter(e -> e.getValue().equalsIgnoreCase(parts[3]))
                            .map(Map.Entry::getKey).findFirst().orElse(null);
                }
                if (id != null && (sessions.players.containsKey(id) || Files.isRegularFile(dir.resolve(id + ".json")))) {
                    var session = sessions.get(id);
                    var analytics = session.analytics(System.currentTimeMillis());
                    if (parts.length == 5 && parts[4].equals("sessions")) {
                        ResponseUtil.sendOk(exchange, new JsonBuilder().add("uuid", id.toString())
                                .add("player", names.getOrDefault(id, "unknown")).add("online", session.online())
                                .add("sessions", session.count()).add("first_seen", session.first())
                                .add("last_seen", analytics.get("last_seen"))
                                .add("total_playtime", analytics.get("total_session_seconds"))
                                .add("average_session", analytics.get("average_session_seconds"))
                                .add("longest_session", analytics.get("longest_session_seconds"))
                                .add("current_session", analytics.get("current_session_seconds")).build());
                        return;
                    }
                    PlayerStats stats = load(dir, id, names);
                    JsonBuilder json = new JsonBuilder().add("uuid", id.toString()).add("name", stats.getPlayerName())
                            .add("online", session.online()).add("analytics", analytics)
                            .add("source", live.snapshots.containsKey(id) ? "live" : "saved_stats")
                            .add("readTimestamp", stats.getReadTimestamp()).add("summary", stats.summary());
                    if (parts.length == 4) {
                        var raw = stats.getRawStats();
                        json.add("stats", raw).add("mined", raw.get(StatKeys.CATEGORY_MINED))
                                .add("used", raw.get(StatKeys.CATEGORY_USED)).add("crafted", raw.get(StatKeys.CATEGORY_CRAFTED))
                                .add("killed", raw.get(StatKeys.CATEGORY_KILLED)).add("killedBy", raw.get(StatKeys.CATEGORY_KILLED_BY));
                    }
                    else {
                        var favorites = new HashMap<String, Object>();
                        favorite(favorites, "block", stats, StatKeys.CATEGORY_MINED);
                        favorite(favorites, "mob", stats, StatKeys.CATEGORY_KILLED);
                        favorite(favorites, "item", stats, StatKeys.CATEGORY_USED);
                        var metrics = Metrics.extract(stats);
                        metrics.put(Metrics.SESSIONS, session.count());
                        json.add("favorites", favorites).add("metrics", metrics);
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
        if (!"all_time".equals(query.getOrDefault("period", "all_time")) || !METRICS.contains(metric)) {
            ResponseUtil.sendBadRequest(exchange, "Expected a supported metric and all_time period");
            return;
        }
        int limit = HttpQuery.parseInt(query, "limit", 10, 1, 100);
        int page = HttpQuery.parseInt(query, "page", 1, 1, Integer.MAX_VALUE);
        long offset = (page - 1L) * limit;
        var names = names();
        var scores = scores(dir);
        boolean ratio = Metrics.PLAYER_KDR.equals(metric);
        var ranked = scores.entrySet().stream().sorted(Comparator.comparingDouble(
                        (Map.Entry<UUID, Map<String, Long>> e) -> ratio ? playerKdr(e.getValue()) : e.getValue().get(metric))
                        .reversed().thenComparing(Map.Entry::getKey))
                .skip(offset).limit(limit).toList();
        var entries = new ArrayList<Map<String, Object>>();
        for (var e : ranked) {
            long value = ratio ? Math.round(playerKdr(e.getValue()) * 1000) : e.getValue().get(metric);
            entries.add(Map.of("rank", offset + entries.size() + 1, "uuid", e.getKey().toString(),
                    "name", names.getOrDefault(e.getKey(), "unknown"), "online", sessions.get(e.getKey()).online(),
                    "value", value, "formatted", formatScore(metric, value)));
        }
        ResponseUtil.sendOk(exchange, new JsonBuilder().add("stat", metric).add("period", "all_time")
                .add("total", scores.size()).add("limit", limit).add("page", page).add("entries", entries).build());
    }

    private static double playerKdr(Map<String, Long> scores) {
        return (double) scores.get(Metrics.PLAYER_KILLS) / Math.max(1L, scores.get(Metrics.DEATHS));
    }

    private static String formatScore(String metric, long value) {
        if (Metrics.PLAYER_KDR.equals(metric)) return String.format(Locale.ROOT, "%.2f", value / 1000.0);
        if (Metrics.PLAYTIME.equals(metric)) return value / 3600 + "h " + value / 60 % 60 + "m " + value % 60 + "s";
        if (metric.startsWith("distance_")) return value / 100 + "m";
        return Long.toString(value);
    }

    private static void favorite(Map<String, Object> result, String key, PlayerStats stats, String category) {
        stats.getCategory(category).entrySet().stream().max(Map.Entry.comparingByValue()).ifPresent(entry -> {
            result.put(key, entry.getKey());
            result.put(key + "_count", entry.getValue());
        });
    }

    // The overview and leaderboard share a scan. Keep numeric metrics only, never raw player files.
    private Map<UUID, Map<String, Long>> scores(Path dir) throws IOException {
        if (System.currentTimeMillis() >= refreshAt) refreshSaved(dir);
        for (var entry : sessions.players.entrySet()) {
            UUID id = entry.getKey();
            PlayerStats snapshot = live.snapshots.get(id);
            if (snapshot != null) {
                savedTimes.remove(id);
                scores.put(id, Metrics.extract(snapshot));
            }
            scores.computeIfAbsent(id, key -> Metrics.extract(new PlayerStats(key, "", Map.of())))
                    .put(Metrics.SESSIONS, entry.getValue().count());
        }
        return scores;
    }

    private void refreshSaved(Path dir) throws IOException {
        Map<UUID, Map<String, Long>> next = new LinkedHashMap<>();
        for (UUID id : ids(dir)) {
            try {
                Path file = dir.resolve(id + ".json");
                var modified = !live.snapshots.containsKey(id) && Files.isRegularFile(file)
                        ? Files.getLastModifiedTime(file) : null;
                if (modified != null && modified.equals(savedTimes.get(id)) && scores.containsKey(id)) {
                    next.put(id, scores.get(id));
                    continue;
                }
                var metrics = Metrics.extract(load(dir, id, Map.of()));
                if (modified != null && !live.snapshots.containsKey(id)) savedTimes.put(id, modified);
                else savedTimes.remove(id);
                metrics.put(Metrics.SESSIONS, sessions.get(id).count());
                next.put(id, metrics);
            } catch (IOException | RuntimeException e) {
                LOG.log(Level.WARNING, "Skipping unreadable saved statistics for " + id, e);
                if (scores.containsKey(id)) next.put(id, scores.get(id));
            }
        }
        savedTimes.keySet().retainAll(next.keySet());
        scores = next;
        refreshAt = System.currentTimeMillis() + 10_000;
    }

    private PlayerStats load(Path dir, UUID id, Map<UUID, String> names) throws IOException {
        PlayerStats snapshot = live.snapshots.get(id);
        if (snapshot != null) return snapshot;
        Map<String, Map<String, Long>> raw = new HashMap<>();
        Path file = dir.resolve(id + ".json");
        if (Files.isRegularFile(file)) VanillaStats.read(file.toFile(), raw);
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

    private List<UUID> ids(Path dir) throws IOException {
        if (System.currentTimeMillis() >= nextDirectoryScan) {
            if (Files.notExists(dir)) savedIds = List.of();
            else try (var files = Files.list(dir)) {
                savedIds = files.filter(p -> p.getFileName().toString().endsWith(".json"))
                        .filter(Files::isRegularFile).map(p -> p.getFileName().toString())
                        .map(name -> uuid(name.substring(0, name.length() - 5)))
                        .filter(Objects::nonNull).distinct().sorted().toList();
            }
            nextDirectoryScan = System.currentTimeMillis() + 5000;
        }
        if (sessions.players.isEmpty()) return savedIds;
        Set<UUID> ids = new TreeSet<>(savedIds);
        ids.addAll(sessions.players.keySet());
        return List.copyOf(ids);
    }

    private Map<UUID, String> names() {
        try {
            var modified = Files.isRegularFile(userCache) ? Files.getLastModifiedTime(userCache) : null;
            if (!Objects.equals(modified, namesModified)) {
                savedNames = modified == null ? Map.of() : readNames();
                namesModified = modified;
            }
        } catch (IOException | RuntimeException e) {
            LOG.log(Level.WARNING, "Could not read usercache.json, using previous names", e);
        }
        if (sessions.players.isEmpty()) return savedNames;
        Map<UUID, String> names = new HashMap<>(savedNames);
        sessions.players.forEach((id, s) -> names.put(id, s.name()));
        return names;
    }

    private Map<UUID, String> readNames() throws IOException {
        Map<UUID, String> names = new HashMap<>();
        try (var reader = Files.newBufferedReader(userCache)) {
            for (var item : JsonParser.parseReader(reader).getAsJsonArray()) {
                var profile = item.getAsJsonObject();
                UUID id = uuid(profile.get("uuid").getAsString());
                if (id != null) names.put(id, profile.get("name").getAsString());
            }
        }
        return names;
    }
}
