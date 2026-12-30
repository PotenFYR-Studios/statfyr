package in.potenfyr.statfyr.mod;

import com.google.gson.JsonElement;
import com.google.gson.JsonParser;
import in.potenfyr.statfyr.model.PlayerStats;
import in.potenfyr.statfyr.stats.VanillaStats;

import java.lang.reflect.Method;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.logging.Level;
import java.util.logging.Logger;

final class LiveStats {
    private static final Logger LOG = Logger.getLogger("Statfyr");
    private final Map<UUID, Object> counters = new HashMap<>();
    final Map<UUID, PlayerStats> snapshots = new ConcurrentHashMap<>();
    private final ScheduledExecutorService worker = Executors.newSingleThreadScheduledExecutor();
    private final AtomicBoolean pending = new AtomicBoolean();
    private int bucket;
    private boolean stopped;
    private boolean warned;

    void start(Object event, ModSessions sessions) throws ReflectiveOperationException {
        Executor server = event instanceof Executor executor ? executor : (Executor) call(event, "getServer");
        worker.scheduleWithFixedDelay(sessions::save, 30, 30, TimeUnit.SECONDS);
        worker.scheduleWithFixedDelay(() -> {
            if (!pending.compareAndSet(false, true)) return;
            server.execute(() -> {
                try {
                    if (stopped) return;
                    // Spread full counter serialization across ticks on busy servers.
                    bucket = (bucket + 1) % 20;
                    counters.forEach((id, counter) -> {
                        if (Math.floorMod(id.hashCode(), 20) == bucket) capture(id, sessions.get(id).name(), counter);
                    });
                } finally {
                    pending.set(false);
                }
            });
        }, 250, 250, TimeUnit.MILLISECONDS);
    }

    void stop() {
        stopped = true;
        worker.shutdown();
        counters.clear();
        snapshots.clear();
    }

    // Minecraft objects are touched exclusively on the game thread.
    void playerEvent(Object event, boolean join, ModSessions sessions) {
        try {
            Object player = player(event);
            Object profile = call(player, "getGameProfile", "method_7334", "m_36316_");
            UUID id = (UUID) call(profile, "id", "getId");
            String name = (String) call(profile, "name", "getName");
            sessions.update(id, name, join, System.currentTimeMillis());
            if (join) {
                Object counter = call(player, "getStats", "method_14248", "m_8951_");
                counters.put(id, counter);
                capture(id, name, counter);
            } else {
                counters.remove(id);
                snapshots.remove(id);
            }
        } catch (ReflectiveOperationException | RuntimeException e) {
            LOG.log(Level.WARNING, "Failed to read player event", e);
        }
    }

    private void capture(UUID id, String name, Object counter) {
        try {
            Object value = call(counter, "toJson", "method_14911", "m_12845_");
            JsonElement json = value instanceof JsonElement element ? element : JsonParser.parseString((String) value);
            Map<String, Map<String, Long>> raw = new HashMap<>();
            VanillaStats.read(json.getAsJsonObject(), raw);
            snapshots.put(id, new PlayerStats(id, name, raw));
        } catch (ReflectiveOperationException | RuntimeException e) {
            snapshots.remove(id);
            if (!warned) LOG.log(Level.WARNING, "Live counters unavailable, using saved statistics", e);
            warned = true;
        }
    }

    private static Object player(Object event) throws ReflectiveOperationException {
        for (String field : List.of("player", "field_14140")) {
            try {
                return event.getClass().getField(field).get(event);
            } catch (NoSuchFieldException ignored) {}
        }
        return call(event, "getPlayer", "getEntity");
    }

    // Mojang, Fabric intermediary and Forge SRG names. The counter serializer is protected.
    private static Object call(Object target, String... names) throws ReflectiveOperationException {
        for (Class<?> type = target.getClass(); type != null; type = type.getSuperclass()) {
            for (String name : names) {
                try {
                    Method method = type.getDeclaredMethod(name);
                    if (method.trySetAccessible()) return method.invoke(target);
                } catch (NoSuchMethodException ignored) {}
            }
        }
        throw new NoSuchMethodException(target.getClass().getName() + "." + names[0]);
    }
}
