package in.potenfyr.statfyr.http.handlers;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import in.potenfyr.statfyr.Statfyr;
import in.potenfyr.statfyr.analytics.PeerReport;
import in.potenfyr.statfyr.http.RequestAuth;
import in.potenfyr.statfyr.storage.JsonIO;
import in.potenfyr.statfyr.util.JsonBuilder;
import in.potenfyr.statfyr.util.ResponseUtil;
import in.potenfyr.statfyr.util.Text;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/**
 * {@code POST /api/network/report} — accepts a {@link PeerReport} from another
 * StatFYR instance so a hub can aggregate the whole network.
 *
 * Requires a configured report key and the matching X-StatFYR-Key header.
 */
public final class NetworkReportHandler implements HttpHandler {

    /**
     * Hard cap on accepted report bodies (512 KB). Reports are tiny JSON
     * documents; anything larger is hostile.
     */
    private static final int MAX_BODY_BYTES = 512 * 1024;

    private final Statfyr plugin;

    public NetworkReportHandler(Statfyr plugin) {

        this.plugin = plugin;
    }

    @Override
    public void handle(HttpExchange exchange)
            throws IOException {

        String key = plugin.getConfig().getString("network.report-key", "");
        if (!RequestAuth.matches(exchange.getRequestHeaders(), "X-StatFYR-Key", key == null ? null : key.trim())) {
            ResponseUtil.sendUnauthorized(exchange);
            return;
        }

        try {

            String body =
                    readBody(exchange);

            PeerReport report =
                    JsonIO.fromJson(body, PeerReport.class);

            if (report == null
                    || Text.isBlank(report.serverId)) {

                ResponseUtil.sendBadRequest(
                        exchange,
                        "serverId is required"
                );

                return;
            }

            plugin.getNetworkRegistry().report(report);

            ResponseUtil.sendJson(
                    exchange,
                    200,
                    new JsonBuilder()
                            .add("ok", true)
                            .add("server_id", report.serverId)
                            .add(
                                    "peers",
                                    plugin.getNetworkRegistry().size()
                            )
                            .build()
            );

        } catch (Exception exception) {

            ResponseUtil.sendBadRequest(
                    exchange,
                    "Invalid report body"
            );
        }
    }

    private static String readBody(HttpExchange exchange)
            throws IOException {

        try (InputStream input = exchange.getRequestBody()) {

            ByteArrayOutputStream buffer =
                    new ByteArrayOutputStream();

            byte[] chunk =
                    new byte[4096];

            int read;

            while ((read = input.read(chunk)) != -1) {

                buffer.write(chunk, 0, read);

                if (buffer.size() > MAX_BODY_BYTES) {

                    throw new IOException(
                            "Report body exceeds limit"
                    );
                }
            }

            return new String(
                    buffer.toByteArray(),
                    StandardCharsets.UTF_8
            );
        }
    }
}
