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
            assertTrue(html.contains("\"saved_stats\":true"));
            assertFalse(html.contains("private-test-value"));
            assertFalse(html.contains("${STATFYR_CONFIG}"));
            api.stop();

            Files.write(dashboard, "title=Test </script>\nmodules.players=false\n".getBytes(UTF_8));
            base = "http://127.0.0.1:" + api.start(root);
            html = page(base + "/dashboard/");
            assertTrue(html.contains("Test \\u003c/script>"));
            assertTrue(html.contains("\"module_live\":false"));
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
            assertEquals(1, get(base + "/players").get("total").getAsInt());
            JsonObject overview = get(base + "/server/summary");
            assertEquals(6, overview.get("total_playtime_seconds").getAsInt());
            assertEquals(42, overview.get("blocks_mined").getAsInt());
            JsonObject profile = get(base + "/player/alex/summary");
            assertEquals("minecraft:stone", profile.getAsJsonObject("favorites").get("block").getAsString());
            assertEquals(42, profile.getAsJsonObject("metrics").get("blocks_mined").getAsInt());
            assertEquals(120, get(base + "/player/alex").getAsJsonObject("summary").get("playTimeTicks").getAsInt());
            assertFalse(get(base + "/player/" + id + "/summary").has("stats"));
            assertEquals(6, get(base + "/leaderboard/playtime").getAsJsonArray("entries")
                    .get(0).getAsJsonObject().get("value").getAsInt());
        } finally {
            api.stop();
        }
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
