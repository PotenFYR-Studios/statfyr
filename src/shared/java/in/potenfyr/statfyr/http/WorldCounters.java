package in.potenfyr.statfyr.http;

import com.sun.net.httpserver.HttpExchange;
import in.potenfyr.statfyr.stats.VanillaStats;
import in.potenfyr.statfyr.util.JsonBuilder;
import in.potenfyr.statfyr.util.ResponseUtil;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.logging.Level;
import java.util.logging.Logger;

/** On-demand world totals. Only the sorted aggregate survives a scan. */
public final class WorldCounters {
    private static final Logger LOG = Logger.getLogger(WorldCounters.class.getName());
    private static final List<String> CATEGORIES = Arrays.asList("mined", "picked_up", "dropped");
    private final Path directory;
    private Thread worker;
    private Snapshot snapshot;
    private long retryAt;
    private boolean closed;

    public WorldCounters(Path directory) {
        this.directory = directory;
    }

    public synchronized void close() {
        closed = true;
        if (worker != null) worker.interrupt();
        snapshot = null;
    }

    private synchronized Snapshot current() {
        if (!closed && worker == null && System.currentTimeMillis() >= retryAt) {
            worker = new Thread(() -> {
                Snapshot next = null;
                try {
                    next = scan();
                } catch (IOException | RuntimeException e) {
                    if (!Thread.currentThread().isInterrupted()) LOG.log(Level.WARNING, "World counters unavailable", e);
                } finally {
                    synchronized (WorldCounters.this) {
                        if (!closed && next != null) snapshot = next;
                        retryAt = System.currentTimeMillis() + (next == null ? 30000 : 300000);
                        worker = null;
                    }
                }
            }, "Statfyr-world-counters");
            worker.setDaemon(true);
            worker.start();
        }
        return snapshot;
    }

    public void handle(HttpExchange exchange) throws IOException {
        Map<String, String> params = HttpQuery.parse(exchange.getRequestURI());
        String category = params.getOrDefault("category", "mined");
        String query = params.getOrDefault("q", "").trim().toLowerCase(Locale.ROOT).replace(' ', '_');
        if (!CATEGORIES.contains(category) || !query.matches("[a-z0-9_]{0,64}")) {
            ResponseUtil.sendBadRequest(exchange, "Expected mined, picked_up or dropped and a valid search term");
            return;
        }
        if (directory == null) {
            ResponseUtil.sendJson(exchange, 503, "{\"error\":true}");
            return;
        }
        Snapshot data = current();
        if (data == null) {
            boolean pending;
            synchronized (this) { pending = worker != null || snapshot != null; }
            if (pending) ResponseUtil.sendJson(exchange, 202, "{\"pending\":true}");
            else ResponseUtil.sendJson(exchange, 503, "{\"error\":true}");
            return;
        }
        int page = HttpQuery.parseInt(params, "page", 1, 1, 10000);
        int limit = HttpQuery.parseInt(params, "limit", 24, 1, 100);
        int total = 0;
        Map<String, Long> values = new LinkedHashMap<>();
        for (Map.Entry<String, Long> entry : data.rows.get(category)) {
            if (!entry.getKey().contains(query)) continue;
            if (total >= (page - 1) * limit && values.size() < limit) values.put(entry.getKey(), entry.getValue());
            total++;
        }
        ResponseUtil.sendOk(exchange, new JsonBuilder().add("category", category).add("values", values)
                .add("total", total).add("page", page).add("limit", limit).add("skipped", data.skipped)
                .add("updated_at", data.updated).build());
    }

    private Snapshot scan() throws IOException {
        Map<String, Map<String, Long>> totals = new HashMap<>();
        for (String category : CATEGORIES) {
            Map<String, Long> counts = new HashMap<>();
            String kind = category.equals("mined") ? "blocks" : "items";
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                    WorldCounters.class.getResourceAsStream("/statfyr-" + kind + ".txt"), StandardCharsets.UTF_8))) {
                for (String id; (id = reader.readLine()) != null;) counts.put(id, 0L);
            }
            totals.put(category, counts);
        }
        int skipped = 0;
        try (DirectoryStream<Path> files = Files.newDirectoryStream(directory, "*.json")) {
            for (Path file : files) {
                if (Thread.currentThread().isInterrupted()) throw new InterruptedIOException();
                String name = file.getFileName().toString();
                if (name.length() != 41 || !Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS)) continue;
                try {
                    UUID.fromString(name.substring(0, 36));
                } catch (IllegalArgumentException ignored) { continue; }
                Map<String, Map<String, Long>> raw = new HashMap<>();
                try {
                    VanillaStats.read(file.toFile(), raw);
                } catch (IOException | RuntimeException e) {
                    skipped++;
                    continue;
                }
                totals.forEach((category, counts) -> raw.getOrDefault("minecraft:" + category, Collections.emptyMap())
                        .forEach((key, value) -> {
                            if (value > 0 && key.startsWith("minecraft:")) {
                                String id = key.substring(10);
                                if (counts.containsKey(id) || id.matches("[a-z0-9_]{1,64}")) counts.merge(id, value, Long::sum);
                            }
                        }));
            }
        }
        return new Snapshot(totals, skipped);
    }

    private static final class Snapshot {
        final long updated = System.currentTimeMillis();
        final int skipped;
        final Map<String, List<Map.Entry<String, Long>>> rows = new HashMap<>();

        Snapshot(Map<String, Map<String, Long>> totals, int skipped) {
            this.skipped = skipped;
            totals.forEach((category, counts) -> {
                List<Map.Entry<String, Long>> sorted = new ArrayList<>(counts.entrySet());
                sorted.sort(Map.Entry.<String, Long>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()));
                rows.put(category, sorted);
            });
        }
    }
}
