package in.potenfyr.statfyr.mod;

import com.google.gson.JsonParser;
import in.potenfyr.statfyr.util.JsonBuilder;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.logging.Level;
import java.util.logging.Logger;

final class ModSessions {
    record Session(String name, long first, long last, long count, long total, long longest, long start) {
        boolean online() { return start != 0; }
        long current(long now) { return online() ? Math.max(0, now - start) : 0; }

        Session finish(long now) {
            return new Session(name, first, now, count, total + current(now), Math.max(longest, current(now)), 0);
        }

        Map<String, Object> analytics(long now) {
            Session s = online() ? finish(now) : this;
            return new JsonBuilder().add("first_seen", first).add("last_seen", s.last)
                    .add("sessions", count).add("current_session_seconds", current(now) / 1000)
                    .add("longest_session_seconds", s.longest / 1000).add("total_session_seconds", s.total / 1000)
                    .add("average_session_seconds", count == 0 ? 0 : s.total / count / 1000).buildMap();
        }
    }

    final Map<UUID, Session> players = new ConcurrentHashMap<>();
    private final Path file;
    private volatile boolean dirty;
    private boolean writable = true;

    ModSessions(Path world) {
        file = world.resolve("statfyr-sessions.json");
        if (Files.notExists(file)) return;
        try (var reader = Files.newBufferedReader(file)) {
            for (var entry : JsonParser.parseReader(reader).getAsJsonObject().entrySet()) {
                var p = entry.getValue().getAsJsonObject();
                players.put(UUID.fromString(entry.getKey()), new Session(p.get("name").getAsString(),
                        p.get("first").getAsLong(), p.get("last").getAsLong(), p.get("count").getAsLong(),
                        p.get("total").getAsLong(), p.get("longest").getAsLong(), 0));
            }
        } catch (IOException | RuntimeException e) {
            writable = false;
            players.clear();
            Logger.getLogger("Statfyr").log(Level.WARNING, "Leaving unreadable session file untouched " + file, e);
        }
    }

    private static final Session UNKNOWN = new Session("unknown", 0, 0, 0, 0, 0, 0);

    Session get(UUID id) {
        return players.getOrDefault(id, UNKNOWN);
    }

    void update(UUID id, String name, boolean join, long now) {
        Session s = get(id);
        if (join == s.online()) return;
        players.put(id, join ? new Session(name, s.first == 0 ? now : s.first, now, s.count + 1,
                s.total, s.longest, now) : s.finish(now));
        dirty = true;
    }

    // Checkpoints close open sessions at the snapshot time so downtime never counts.
    synchronized void save() {
        if (!writable || (!dirty && players.values().stream().noneMatch(Session::online))) return;
        dirty = false;
        long now = System.currentTimeMillis();
        var data = new JsonBuilder();
        players.forEach((id, session) -> {
            var s = session.online() ? session.finish(now) : session;
            data.add(id.toString(), Map.of("name", s.name, "first", s.first, "last", s.last,
                    "count", s.count, "total", s.total, "longest", s.longest));
        });
        try {
            Path temp = Files.createTempFile(file.getParent(), "statfyr-", ".tmp");
            try {
                Files.writeString(temp, data.build());
                Files.move(temp, file, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
            } finally {
                Files.deleteIfExists(temp);
            }
        } catch (IOException e) {
            dirty = true;
            Logger.getLogger("Statfyr").log(Level.WARNING, "Could not save " + file, e);
        }
    }
}
