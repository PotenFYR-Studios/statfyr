package in.potenfyr.statfyr.http;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Comparator;

/** Run against each assembled JAR in isolation, without a Minecraft installation. */
public final class WebsiteCheck {
    public static void main(String[] args) throws Exception {
        Path data = Files.createTempDirectory("statfyr-website");
        HttpServer api = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        api.createContext("/api/health", exchange -> {
            byte[] body = "{\"status\":\"ok\",\"online_players\":42}".getBytes();
            boolean valid = "Bearer check-only".equals(exchange.getRequestHeaders().getFirst("Authorization"));
            exchange.getResponseHeaders().set("Content-Type", "application/json");
            exchange.sendResponseHeaders(valid ? 200 : 401, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        api.start();
        EmbeddedWebsite site = new EmbeddedWebsite();
        try {
            int port;
            try (ServerSocket socket = new ServerSocket(0)) { port = socket.getLocalPort(); }
            site.start(data, port, api, "check-only");
            String url = site.url();
            if (url.isEmpty()) throw new AssertionError("Embedded site did not start");
            HttpClient client = HttpClient.newHttpClient();
            var get = HttpRequest.newBuilder(URI.create(url + "/admin")).timeout(Duration.ofSeconds(5)).build();
            for (int attempt = 0; ; attempt++) {
                try {
                    var page = client.send(get, HttpResponse.BodyHandlers.ofString());
                    if (page.statusCode() != 200 || !page.body().contains("Admin token"))
                        throw new AssertionError("Admin page unavailable");
                    break;
                } catch (IOException error) {
                    if (attempt >= 100 || site.url().isEmpty()) throw error;
                    Thread.sleep(100);
                }
            }
            var asset = HttpRequest.newBuilder(URI.create(url + "/server.svg")).timeout(Duration.ofSeconds(5)).build();
            if (!client.send(asset, HttpResponse.BodyHandlers.ofString()).body().contains("<svg"))
                throw new AssertionError("Missing static assets");
            String token = Files.readString(data.resolve(".env")).trim().split("=", 2)[1];
            if (!token.matches("[a-f0-9]{64}")) throw new AssertionError("Missing first boot token");
            var request = HttpRequest.newBuilder(URI.create(url + "/api/admin")).timeout(Duration.ofSeconds(10))
                    .header("Origin", url).header("Content-Type", "application/json");
            var login = client.send(request.POST(HttpRequest.BodyPublishers.ofString(
                    "{\"action\":\"login\",\"token\":\"" + token + "\"}")).build(), HttpResponse.BodyHandlers.ofString());
            if (login.statusCode() != 200) throw new AssertionError("Login failed");
            var probe = client.send(request.header("Cookie", login.headers().firstValue("Set-Cookie").orElseThrow().split(";")[0])
                    .POST(HttpRequest.BodyPublishers.ofString("{\"action\":\"probe\"}")).build(), HttpResponse.BodyHandlers.ofString());
            if (!probe.body().contains("42 online")) throw new AssertionError(probe.body());
        } finally {
            site.stop();
            api.stop(0);
            try (var files = Files.list(data)) {
                if (files.anyMatch(p -> p.getFileName().toString().startsWith("runtime-")))
                    throw new AssertionError("Embedded runtime left behind after shutdown");
            }
            try (var paths = Files.walk(data)) {
                for (Path path : paths.sorted(Comparator.reverseOrder()).toList()) Files.delete(path);
            }
        }
    }
}
