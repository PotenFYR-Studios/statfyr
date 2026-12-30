package in.potenfyr.statfyr.http;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import in.potenfyr.statfyr.util.ResponseUtil;

import java.io.IOException;
import java.net.URI;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.Function;
import java.util.regex.Pattern;

/** A separate, read-only context. The policy also applies to asynchronous responses. */
public final class PublicDashboard implements HttpHandler {
    public static final String ROOT = "/public/api";
    private static final Pattern PLAYER = Pattern.compile("/api/player/[A-Za-z0-9_]{1,16}/summary");
    private static final Pattern BOARD = Pattern.compile("/api/leaderboard/(playtime|kills|kdr|blocks_mined|items_crafted|sessions|distance_traveled|player_kills|mob_kills)");
    private final HttpHandler next;
    private final Map<String, String> modes = new LinkedHashMap<>();

    public PublicDashboard(HttpHandler next, Function<String, String> config) {
        this.next = next;
        for (String key : "names uuids presence session-times sessions statistics favorites totals".split(" ")) {
            String mode = config.apply("public." + key);
            if (mode == null) mode = key.equals("uuids") || key.equals("session-times") ? "hide" : "show";
            if (!mode.matches("show|hide|mask")) throw new IllegalArgumentException("Invalid public." + key);
            modes.put(key, mode);
        }
    }

    public Map<String, String> settings() { return new LinkedHashMap<>(modes); }

    private boolean show(String key) { return "show".equals(modes.get(key)); }

    public static PublicDashboard policy(HttpExchange exchange) {
        HttpHandler handler = exchange.getHttpContext().getHandler();
        return handler instanceof PublicDashboard ? (PublicDashboard) handler : null;
    }

    public static String path(HttpExchange exchange) {
        String path = exchange.getRequestURI().getPath();
        return policy(exchange) == null ? path : path.substring("/public".length());
    }

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        if (!"GET".equals(exchange.getRequestMethod()) && !"HEAD".equals(exchange.getRequestMethod())) {
            ResponseUtil.sendMethodNotAllowed(exchange);
        } else if (!allowed(exchange.getRequestURI())) {
            ResponseUtil.sendNotFound(exchange, "Unknown dashboard endpoint");
        } else {
            next.handle(exchange);
        }
    }

    boolean allowed(URI uri) {
        String raw = uri.getRawPath();
        if (!raw.startsWith(ROOT + "/")) return false;
        String path = raw.substring("/public".length());
        String query = uri.getRawQuery();
        if (path.equals("/api/players")) return show("presence") && "limit=50&online_only=true".equals(query);
        if (BOARD.matcher(path).matches()) {
            String group = path.endsWith("/sessions") ? "sessions" : "statistics";
            return !"hide".equals(modes.get(group)) && (query == null || query.matches("period=(all_time|daily|weekly|monthly)&limit=50"));
        }
        return query == null && (path.equals("/api/health") || path.equals("/api/server/summary")
                || (show("names") && PLAYER.matcher(path).matches())
                || (show("uuids") && path.matches("/api/player/[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}/summary")));
    }

    // Select fields before compression. New private API fields stay private by default.
    public String project(String path, int status, String body) {
        if (status != 200) return "{\"error\":true,\"message\":\"Dashboard request failed\"}";
        if (path.equals("/api/health")) return "{\"status\":\"ok\"}";
        JsonObject data = new JsonParser().parse(body).getAsJsonObject();
        if (path.equals("/api/server/summary")) {
            JsonObject result = new JsonObject();
            copy(data, result, "totals", "total_players unique_players_today peak_all_time");
            copy(data, result, "presence", "online");
            copy(data, result, "sessions", "sessions_total sessions_per_day average_session_seconds");
            copy(data, result, "statistics", "total_playtime_seconds kills deaths blocks_mined items_crafted");
            return result.toString();
        }
        if (path.equals("/api/players") || path.startsWith("/api/leaderboard/")) {
            boolean players = path.equals("/api/players");
            String key = players ? "players" : "entries";
            JsonObject result = new JsonObject();
            copy(data, result, players ? "presence" : "totals", "total");
            JsonArray rows = new JsonArray();
            for (JsonElement item : data.getAsJsonArray(key)) {
                JsonObject row = identity(item.getAsJsonObject());
                if (!players) copy(item.getAsJsonObject(), row, path.endsWith("/sessions") ? "sessions" : "statistics", "value formatted");
                rows.add(row);
            }
            result.add(key, rows);
            return result.toString();
        }
        if (!path.startsWith("/api/player/")) return "{}";
        JsonObject result = identity(data);
        copy(data, result, "presence", "source");
        section(data, result, "analytics", "sessions", "sessions average_session_seconds longest_session_seconds");
        section(data, result, "analytics", "session-times", "first_seen last_seen");
        if (show("presence")) section(data, result, "analytics", "session-times", "current_session_seconds");
        section(data, result, "analytics", "statistics", "rank_playtime playtime_seconds playtime_formatted kdr active_seconds");
        section(data, result, "summary", "statistics", "playTimeFormatted distanceKm");
        section(data, result, "metrics", "statistics", "playtime kills deaths player_kills mob_kills blocks_mined items_crafted jumps items_used");
        section(data, result, "favorites", "favorites", "block block_count mob mob_count item item_count");
        section(data, result, "activity", "statistics", "blocks_mined items_crafted");
        section(data, result, "movement", "statistics", "total_distance_km");
        section(data, result, "combat", "statistics", "player_kills mob_kills deaths");
        return result.toString();
    }

    private JsonObject identity(JsonObject data) {
        JsonObject result = new JsonObject();
        copy(data, result, "presence", "online");
        copy(data, result, "uuids", "uuid");
        // Offline resolvers may substitute a UUID for a missing name.
        if (data.has("name") && data.get("name").isJsonPrimitive()
                && data.get("name").getAsString().matches("[A-Za-z0-9_]{1,16}")) {
            copy(data, result, "names", "name");
        }
        return result;
    }

    private void section(JsonObject data, JsonObject target, String key, String group, String keys) {
        if (!data.has(key) || !data.get(key).isJsonObject()) return;
        JsonObject result = target.has(key) ? target.getAsJsonObject(key) : new JsonObject();
        copy(data.getAsJsonObject(key), result, group, keys);
        if (!result.entrySet().isEmpty()) target.add(key, result);
    }

    private void copy(JsonObject data, JsonObject target, String group, String keys) {
        if ("hide".equals(modes.get(group))) return;
        for (String key : keys.split(" ")) {
            JsonElement value = data.get(key);
            if (value == null || !value.isJsonPrimitive()) continue;
            if (show(group)) {
                target.add(key, value);
            } else {
                String text = value.getAsString();
                int prefix = key.equals("name") ? 1 : key.equals("uuid") ? 4 : 0;
                target.addProperty(key, (text.length() > prefix ? text.substring(0, prefix) : "") + "***");
            }
        }
    }
}
