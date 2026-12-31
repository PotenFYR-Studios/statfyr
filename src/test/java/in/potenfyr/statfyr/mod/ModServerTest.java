package in.potenfyr.statfyr.mod;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLContext;
import javax.net.ssl.TrustManagerFactory;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.security.KeyStore;
import java.util.UUID;
import java.util.Scanner;

import static java.nio.charset.StandardCharsets.UTF_8;
import static org.junit.jupiter.api.Assertions.*;

class ModServerTest {
    @TempDir Path root;

    @Test
    void servesSharedDashboardWithPublicSettingsOnlyAndSupportsDisablingIt() throws Exception {
        Path config = Files.createDirectory(root.resolve("config"));
        Files.write(config.resolve("statfyr.properties"),
                "port=0\nworld=world\ntoken=private-test-value\n".getBytes(UTF_8));
        Path dashboard = config.resolve("statfyr-dashboard.properties");
        ModServer api = new ModServer("fabric");
        try {
            String base = "http://127.0.0.1:" + api.start(root);
            assertTrue(Files.isRegularFile(dashboard));
            String html = page(base + "/dashboard");
            assertTrue(html.contains("Hall of fame"));
            assertTrue(html.contains("\"auth_required\":true"));
            assertTrue(html.contains("\"mod\":true"));
            assertFalse(html.contains("private-test-value"));
            assertFalse(html.contains("${STATFYR_CONFIG}"));
            api.stop();

            Files.write(dashboard, "title=Test </script>\nmodules.players=false\n".getBytes(UTF_8));
            base = "http://127.0.0.1:" + api.start(root);
            html = page(base + "/dashboard/");
            assertTrue(html.contains("Test \\u003c/script>"));
            assertTrue(html.contains("\"module_live\":false"));
            api.stop();

            Files.writeString(dashboard, "website-url=https://example.org/site/\n");
            base = "http://127.0.0.1:" + api.start(root);
            HttpURLConnection redirect = (HttpURLConnection) new URL(base + "/dashboard/?key=secret").openConnection();
            redirect.setInstanceFollowRedirects(false);
            assertEquals(302, redirect.getResponseCode());
            assertEquals("https://example.org/site/", redirect.getHeaderField("Location"));
            redirect.disconnect();
            api.stop();

            Files.write(dashboard, "enabled=false\n".getBytes(UTF_8));
            base = "http://127.0.0.1:" + api.start(root);
            HttpURLConnection disabled = (HttpURLConnection) new URL(base + "/dashboard").openConnection();
            assertEquals(404, disabled.getResponseCode());
            disabled.disconnect();
        } finally {
            api.stop();
        }
    }

    private String page(String url) throws Exception {
        try (Scanner scanner = new Scanner(new URL(url).openStream(), "UTF-8")) {
            return scanner.useDelimiter("\\A").next();
        }
    }

    @Test
    void checksApiPathAndReturnsHeadersWithoutWritingAGzipBody() throws Exception {
        Files.createDirectory(root.resolve("config"));
        Files.write(root.resolve("config/statfyr.properties"), "port=0\nworld=world\n".getBytes(UTF_8));
        ModServer api = new ModServer("test");
        try {
            String base = "http://127.0.0.1:" + api.start(root);
            HttpURLConnection head = (HttpURLConnection) new URL(base + "/api/health").openConnection();
            head.setRequestMethod("HEAD");
            head.setRequestProperty("Accept-Encoding", "gzip");
            head.setReadTimeout(5000);
            assertEquals(200, head.getResponseCode());
            assertEquals("gzip", head.getContentEncoding());
            assertEquals(-1, head.getInputStream().read());
            head.disconnect();

            HttpURLConnection unknown = (HttpURLConnection) new URL(base + "/api2/leaderboard/kills").openConnection();
            unknown.setReadTimeout(5000);
            assertEquals(404, unknown.getResponseCode());
            unknown.disconnect();
            assertEquals("ok", get(base + "/api/health").get("status").getAsString());
        } finally {
            api.stop();
        }
    }

    @Test
    void httpsRequiresAValidKeystoreAndServesHealth() throws Exception {
        Files.createFile(root.resolve("server.properties"));
        Path config = Files.createDirectory(root.resolve("config"));
        Files.write(config.resolve("statfyr.properties"),
                "port=0\nhttps.enabled=true\nhttps.keystore-password=test-only\n".getBytes(UTF_8));
        ModServer api = new ModServer("test");
        assertThrows(IOException.class, () -> api.start(root));

        Path keys = config.resolve("statfyr.jks");
        String keytool = Paths.get(System.getProperty("java.home"), "bin", "keytool").toString();
        Process generate = new ProcessBuilder(keytool, "-genkeypair", "-alias", "test", "-keyalg", "RSA",
                "-storetype", "JKS", "-keystore", keys.toString(), "-storepass", "test-only", "-keypass", "test-only",
                "-dname", "CN=localhost", "-ext", "SAN=ip:127.0.0.1", "-validity", "1").inheritIO().start();
        assertEquals(0, generate.waitFor());
        KeyStore trusted = KeyStore.getInstance("JKS");
        try (InputStream input = Files.newInputStream(keys)) {
            trusted.load(input, "test-only".toCharArray());
        }
        TrustManagerFactory trust = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
        trust.init(trusted);
        SSLContext tls = SSLContext.getInstance("TLS");
        tls.init(null, trust.getTrustManagers(), null);
        try {
            URL url = new URL("https://127.0.0.1:" + api.start(root) + "/api/health");
            HttpsURLConnection request = (HttpsURLConnection) url.openConnection();
            request.setSSLSocketFactory(tls.getSocketFactory());
            request.setReadTimeout(5000);
            assertEquals(200, request.getResponseCode());
            request.disconnect();
        } finally {
            api.stop();
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"stats", "players/stats"})
    void servesSavedStatistics(String directory) throws Exception {
        UUID id = UUID.randomUUID();
        Files.createDirectory(root.resolve("config"));
        Files.write(root.resolve("config/statfyr.properties"), "port=0\ntoken=test\n".getBytes(UTF_8));
        Files.write(root.resolve("server.properties"), "level-name=custom\n".getBytes(UTF_8));
        Files.write(root.resolve("usercache.json"), ("[{\"uuid\":\"" + id + "\",\"name\":\"Alex\"}]").getBytes(UTF_8));
        Path stats = Files.createDirectories(root.resolve("custom").resolve(directory));
        Files.write(stats.resolve(id + ".json"),
                ("{\"stats\":{\"minecraft:custom\":{\"minecraft:play_one_minute\":120},"
                        + "\"minecraft:mined\":{\"minecraft:stone\":42}}}").getBytes(UTF_8));

        ModServer api = new ModServer("test");
        try {
            String base = "http://127.0.0.1:" + api.start(root) + "/api";
            HttpURLConnection unauthorized = (HttpURLConnection) new URL(base + "/players").openConnection();
            unauthorized.setReadTimeout(5000);
            assertEquals(401, unauthorized.getResponseCode());
            unauthorized.disconnect();
            assertEquals("test", get(base + "/health").get("platform").getAsString());
            assertEquals(0, get(base + "/health").getAsJsonObject("players").get("online").getAsInt());
            assertEquals(0, get(base + "/players?search=Steve").get("total").getAsInt());
            assertEquals(0, get(base + "/players?page=2&limit=1").getAsJsonArray("players").size());
            String counters = base + "/server/counters";
            var result = get(counters);
            for (int i = 0; i < 100 && result.has("pending"); i++) {
                Thread.sleep(20);
                result = get(counters);
            }
            assertTrue(result.get("total").getAsInt() > 1000);
            assertEquals(42, result.getAsJsonObject("values").get("stone").getAsLong());
            assertEquals(1, get(counters + "?category=picked_up&q=diamond&limit=1").getAsJsonObject("values").size());
            assertEquals(0, get(counters + "?page=999").getAsJsonObject("values").size());
            assertEquals(42, get(base + "/player/Alex").getAsJsonObject("mined").get("minecraft:stone").getAsInt());
            assertEquals(1, get(base + "/leaderboard/playtime").getAsJsonArray("entries")
                    .get(0).getAsJsonObject().get("rank").getAsInt());
            assertEquals("0.00", get(base + "/leaderboard/player_kdr").getAsJsonArray("entries")
                    .get(0).getAsJsonObject().get("formatted").getAsString());
            assertEquals(0, get(base + "/leaderboard/playtime?page=2&limit=1").getAsJsonArray("entries").size());
            assertEquals(1, get(base + "/players").get("total").getAsInt());
            JsonObject overview = get(base + "/server/summary");
            assertEquals(6, overview.get("total_playtime_seconds").getAsInt());
            assertEquals(42, overview.get("blocks_mined").getAsInt());
            assertEquals(0, overview.get("diamonds_mined").getAsInt());
            assertTrue(get(base + "/health").getAsJsonObject("system").get("all_time_only").getAsBoolean());
            JsonObject profile = get(base + "/player/alex/summary");
            assertEquals("minecraft:stone", profile.getAsJsonObject("favorites").get("block").getAsString());
            assertEquals(42, profile.getAsJsonObject("metrics").get("blocks_mined").getAsInt());
            assertEquals(120, get(base + "/player/alex").getAsJsonObject("summary").get("playTimeTicks").getAsInt());
            assertFalse(get(base + "/player/" + id + "/summary").has("stats"));
            assertEquals(6, get(base + "/leaderboard/playtime").getAsJsonArray("entries")
                    .get(0).getAsJsonObject().get("value").getAsInt());
            Files.delete(root.resolve("usercache.json"));
            assertEquals("unknown", get(base + "/players").getAsJsonArray("players")
                    .get(0).getAsJsonObject().get("name").getAsString());
        } finally {
            api.stop();
        }
    }

    static class Profile {
        final UUID uuid = new UUID(0, 1);
        public UUID id() { return uuid; }
        public String name() { return "Alex"; }
        public UUID getId() { return uuid; }
        public String getName() { return "Alex"; }
    }

    static class FabricConnection {
        public Player field_14140 = new Player();
    }

    static class Player {
        final Profile profile = new Profile();
        int ticks = 240;
        public Profile method_7334() { return profile; }
        public Player method_14248() { return this; }
        protected String method_14911() { return "{\"stats\":{\"minecraft:custom\":{\"minecraft:play_time\":" + ticks + "}}}"; }
    }

    static class ForgePlayer extends Player {
        public Profile m_36316_() { return profile; }
        public Player m_8951_() { return this; }
        protected JsonObject m_12845_() { return JsonParser.parseString(method_14911()).getAsJsonObject(); }
    }

    static class NeoPlayer extends Player {
        public Profile getGameProfile() { return profile; }
        public Player getStats() { return this; }
        protected JsonObject toJson() { return JsonParser.parseString(method_14911()).getAsJsonObject(); }
    }

    @ParameterizedTest
    @ValueSource(strings = {"fabric", "forge", "neoforge"})
    void tracksUnsavedPlayersAndRestoresOnlyClosedSessions(String loader) throws Exception {
        Files.createDirectory(root.resolve("config"));
        Files.createDirectory(root.resolve("world"));
        Files.write(root.resolve("config/statfyr.properties"), "port=0\nworld=world\n".getBytes(UTF_8));
        Object event = loader.equals("fabric") ? new FabricConnection() : loader.equals("forge")
                ? new Object() { final ForgePlayer player = new ForgePlayer(); public Player getPlayer() { return player; } }
                : new Object() { final NeoPlayer player = new NeoPlayer(); public Player getEntity() { return player; } };
        ModServer api = new ModServer(loader);
        try {
            String base = "http://127.0.0.1:" + api.start(root) + "/api";
            assertEquals(0, get(base + "/server/summary").get("online").getAsInt());
            api.playerEvent(event, true);
            api.playerEvent(event, true);
            assertEquals(1, get(base + "/players?online_only=true").get("total").getAsInt());
            assertEquals(12, get(base + "/server/summary").get("total_playtime_seconds").getAsInt());
            assertEquals("live", get(base + "/player/Alex/summary").get("source").getAsString());
            assertEquals(1, get(base + "/player/Alex/sessions").get("sessions").getAsInt());
            api.playerEvent(event, false);
            assertEquals(0, get(base + "/players?online_only=true").get("total").getAsInt());
            api.playerEvent(event, true);
            assertEquals(2, get(base + "/leaderboard/sessions").getAsJsonArray("entries")
                    .get(0).getAsJsonObject().get("value").getAsInt());
            api.stop();
            base = "http://127.0.0.1:" + api.start(root) + "/api";
            JsonObject history = get(base + "/player/Alex/sessions");
            assertFalse(history.get("online").getAsBoolean());
            assertEquals(2, history.get("sessions").getAsInt());
            assertEquals(0, history.get("current_session").getAsInt());
        } finally {
            api.stop();
        }
    }

    @Test
    void refreshesCountersOnServerExecutorAndDropsDisconnectedPlayers() throws Exception {
        var tasks = new java.util.concurrent.LinkedBlockingQueue<Runnable>();
        var connection = new FabricConnection();
        var player = connection.field_14140;
        var sessions = new ModSessions(root);
        var live = new LiveStats();
        try {
            live.start((java.util.concurrent.Executor) tasks::add, sessions);
            live.playerEvent(connection, true, sessions);
            player.ticks = 400;
            Runnable sample = tasks.poll(5, java.util.concurrent.TimeUnit.SECONDS);
            assertNotNull(sample);
            sample.run();
            assertEquals(400L, live.snapshots.get(player.profile.uuid).summary().get("playTimeTicks"));
            live.playerEvent(connection, false, sessions);
            assertTrue(live.snapshots.isEmpty());
        } finally {
            live.stop();
        }
    }

    @Test
    void measuresDurationsWithoutIncludingOfflineGaps() {
        ModSessions sessions = new ModSessions(root);
        UUID id = UUID.randomUUID();
        sessions.update(id, "Alex", true, 1000);
        sessions.update(id, "Alex", false, 6000);
        sessions.update(id, "Alex", false, 8000);
        sessions.update(id, "Alex", true, 16000);
        assertEquals(3L, sessions.get(id).analytics(19000).get("current_session_seconds"));
        sessions.update(id, "Alex", false, 19000);
        sessions.save();
        ModSessions restored = new ModSessions(root);
        assertEquals(8L, restored.get(id).analytics(25000).get("total_session_seconds"));
        assertEquals(5L, restored.get(id).analytics(25000).get("longest_session_seconds"));
    }

    @Test
    void preservesDamagedSessionHistory() throws IOException {
        Path file = root.resolve("statfyr-sessions.json");
        Files.write(file, "{".getBytes(UTF_8));
        ModSessions sessions = new ModSessions(root);
        sessions.update(UUID.randomUUID(), "Alex", true, 1000);
        sessions.save();
        assertArrayEquals("{".getBytes(UTF_8), Files.readAllBytes(file));
    }

    private String dashboardApi(String settings) throws IOException {
        Files.createDirectories(root.resolve("config"));
        Files.writeString(root.resolve("config/statfyr.properties"),
                "port=0\nbind-address=127.0.0.1\nworld=world\npublic-dashboard=true\n" + settings);
        Files.createDirectories(root.resolve("world"));
        return "http://127.0.0.1:";
    }

    private int status(String url, String method) throws Exception {
        var request = (HttpURLConnection) new URL(url).openConnection();
        request.setReadTimeout(5000);
        request.setRequestMethod(method);
        try {
            return request.getResponseCode();
        } finally {
            request.disconnect();
        }
    }

    @Test
    void publicRoutesOnlyExposeDashboardFieldsEvenWithCredentials() throws Exception {
        ModServer api = new ModServer("fabric");
        try {
            String base = dashboardApi("token=test\n") + api.start(root);
            api.playerEvent(new FabricConnection(), true);
            String id = new UUID(0, 1).toString();
            String publicApi = base + "/public/api";
            String html = page(base + "/dashboard");
            assertTrue(html.contains("\"auth_required\":false"));
            assertTrue(html.contains("\"uuids\":\"hide\""));
            assertEquals(401, status(base + "/api/health", "GET"));
            assertTrue(get(base + "/api/player/Alex/summary").has("uuid"));
            assertEquals(405, status(publicApi + "/health", "POST"));
            for (String path : new String[]{"/docs", "/player/Alex", "/player/Alex/sessions", "/players",
                    "/player/" + id + "/summary", "/player/Alex/summary?extra=true", "/server/history",
                    "/leaderboard/balance", "/player/a%2Fb/summary", "/network/report"}) {
                assertEquals(404, status(publicApi + path, "GET"), path);
            }
            for (String path : new String[]{"/player/Alex/summary", "/players?limit=50&online_only=true",
                    "/leaderboard/playtime?period=all_time&limit=50"}) {
                String body = page(publicApi + path);
                assertTrue(body.contains("Alex"));
                assertFalse(body.contains(id));
                assertFalse(body.contains("first_seen"));
                assertFalse(body.contains("last_seen"));
                assertFalse(body.contains("current_session"));
                assertFalse(body.contains("readTimestamp"));
            }
            assertFalse(get(publicApi + "/player/Alex/summary").has("uuid"));
            assertEquals(1, get(publicApi + "/server/summary").get("online").getAsInt());
        } finally {
            api.stop();
        }
    }

    @Test
    void masksIdentitiesAndBlocksLookupAndPresenceWhenHidden() throws Exception {
        ModServer api = new ModServer("fabric");
        try {
            String base = dashboardApi("public.names=mask\npublic.uuids=mask\npublic.presence=hide\n"
                    + "public.sessions=hide\npublic.statistics=mask\n") + api.start(root);
            api.playerEvent(new FabricConnection(), true);
            assertEquals(401, status(base + "/api/players", "GET"));
            String url = base + "/public/api";
            assertEquals(404, status(url + "/player/Alex/summary", "GET"));
            assertEquals(404, status(url + "/players?limit=50&online_only=true", "GET"));
            assertEquals(404, status(url + "/server/counters", "GET"));
            assertEquals(404, status(url + "/leaderboard/sessions", "GET"));
            var entry = get(url + "/leaderboard/playtime").getAsJsonArray("entries").get(0).getAsJsonObject();
            assertEquals("A***", entry.get("name").getAsString());
            assertEquals("0000***", entry.get("uuid").getAsString());
            assertEquals("***", entry.get("value").getAsString());
            assertFalse(entry.has("online"));
            assertFalse(get(url + "/server/summary").has("sessions_total"));
        } finally {
            api.stop();
        }
    }

    @Test
    void publicSettingsAllowOptInAndShareOneRequestBudget() throws Exception {
        ModServer api = new ModServer("fabric");
        try {
            String base = dashboardApi("public.uuids=show\npublic.session-times=show\npublic.favorites=hide\n"
                    + "rate-limit-requests=3\n") + api.start(root);
            api.playerEvent(new FabricConnection(), true);
            var player = get(base + "/public/api/player/" + new UUID(0, 1) + "/summary");
            assertTrue(player.has("uuid"));
            assertTrue(player.getAsJsonObject("analytics").has("first_seen"));
            assertFalse(player.has("favorites"));
            assertEquals(200, status(base + "/dashboard", "GET"));
            assertEquals(401, status(base + "/api/players", "GET"));
            assertEquals(429, status(base + "/public/api/health", "GET"));
        } finally {
            api.stop();
        }
    }

    @Test
    void rejectsInvalidPrivacyAndUnprotectedRemoteBindingsBeforeListening() throws Exception {
        ModServer api = new ModServer("fabric");
        dashboardApi("public.uuids=typo\n");
        assertThrows(IllegalArgumentException.class, () -> api.start(root));
        Files.writeString(root.resolve("config/statfyr.properties"), "port=0\nworld=world\nbind-address=0.0.0.0\n");
        assertThrows(IOException.class, () -> api.start(root));
    }

    private JsonObject get(String url) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
        connection.setRequestProperty("Authorization", "Bearer test");
        connection.setReadTimeout(5000);
        try (InputStreamReader reader = new InputStreamReader(connection.getInputStream(), UTF_8)) {
            return JsonParser.parseReader(reader).getAsJsonObject();
        }
    }
}
