package in.potenfyr.statfyr.http.handlers;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import in.potenfyr.statfyr.util.ResponseUtil;
import in.potenfyr.statfyr.http.EmbeddedWebsite;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.function.Supplier;

/** Both distributions serve the same page. Only public settings belong in its configuration. */
public final class DashboardHandler implements HttpHandler {
    private final Supplier<String> config;
    private final String template;
    private final String website;
    private final EmbeddedWebsite embedded;

    public DashboardHandler(Supplier<String> config, String websiteUrl, EmbeddedWebsite embedded) throws IOException {
        this.embedded = embedded;
        this.config = config;
        website = websiteUrl.trim();
        if (!website.isEmpty()) {
            try {
                URI url = URI.create(website);
                if (url.getHost() == null || url.getUserInfo() != null ||
                        !("http".equalsIgnoreCase(url.getScheme()) || "https".equalsIgnoreCase(url.getScheme()))) {
                    throw new IllegalArgumentException();
                }
            } catch (IllegalArgumentException invalid) {
                throw new IOException("Expected an HTTP or HTTPS website-url without credentials");
            }
            template = null;
            return;
        }
        try (InputStream input = DashboardHandler.class.getResourceAsStream("/dashboard/index.html")) {
            if (input == null) throw new IOException("Missing dashboard/index.html");
            ByteArrayOutputStream page = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) page.write(buffer, 0, count);
            template = page.toString("UTF-8");
        }
    }

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        String path = exchange.getRequestURI().getPath();
        if (!path.equals("/dashboard") && !path.equals("/dashboard/")) {
            ResponseUtil.sendNotFound(exchange, "Unknown page");
            return;
        }
        boolean head = "HEAD".equals(exchange.getRequestMethod());
        if (!head && !"GET".equals(exchange.getRequestMethod())) {
            ResponseUtil.sendMethodNotAllowed(exchange);
            return;
        }
        exchange.getResponseHeaders().set("Cache-Control", "no-store");
        exchange.getResponseHeaders().set("Referrer-Policy", "no-referrer");
        String destination = website.isEmpty() ? embedded.url() : website;
        if (!destination.isEmpty()) {
            exchange.getResponseHeaders().set("Location", destination);
            exchange.sendResponseHeaders(302, -1);
            exchange.close();
            return;
        }
        String html = template.replace("${STATFYR_CONFIG}", config.get().replace("<", "\\u003c"));
        byte[] body = html.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "text/html; charset=UTF-8");
        exchange.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
        exchange.getResponseHeaders().set("Content-Security-Policy", "frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
        exchange.sendResponseHeaders(200, head ? -1 : body.length);
        try (OutputStream output = exchange.getResponseBody()) {
            if (!head) output.write(body);
        }
    }
}
