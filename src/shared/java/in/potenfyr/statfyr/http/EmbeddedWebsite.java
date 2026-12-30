package in.potenfyr.statfyr.http;

import com.sun.net.httpserver.HttpServer;
import com.sun.net.httpserver.HttpsServer;

import java.io.IOException;
import java.io.InputStream;
import java.net.InetSocketAddress;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.Map;
import java.util.concurrent.TimeUnit;
import java.util.logging.Logger;
import java.util.stream.Stream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/** Keep editable data outside the disposable application files shipped in each JAR. */
public final class EmbeddedWebsite {
    private static final Logger LOG = Logger.getLogger("Statfyr");
    private Process child;
    private Path runtime;
    private String url;

    public void start(Path data, int port, HttpServer api, String key) {
        if (port == 0) return;
        try (InputStream resource = EmbeddedWebsite.class.getResourceAsStream("/statfyr/website.zip")) {
            if (resource == null) throw new IOException("Missing embedded website");
            InetSocketAddress address = api.getAddress();
            if (port < 1 || port > 65535 || port == address.getPort()) {
                throw new IOException("Invalid or conflicting website-port");
            }
            Files.createDirectories(data);
            runtime = Files.createTempDirectory(data, "runtime-").toAbsolutePath().normalize();
            try (ZipInputStream zip = new ZipInputStream(resource)) {
                ZipEntry entry;
                while ((entry = zip.getNextEntry()) != null) {
                    Path target = runtime.resolve(entry.getName()).normalize();
                    if (!target.startsWith(runtime)) throw new IOException("Invalid website path");
                    if (!entry.isDirectory()) {
                        Files.createDirectories(target.getParent());
                        Files.copy(zip, target);
                    }
                }
            }
            String host = address.getAddress().isAnyLocalAddress() ? "127.0.0.1" : address.getAddress().getHostAddress();
            if (host.contains(":")) host = "[" + host + "]";
            String protocol = api instanceof HttpsServer ? "https" : "http";
            url = "http://127.0.0.1:" + port;
            ProcessBuilder builder = new ProcessBuilder("node", runtime.resolve("start.mjs").toString(), "--embedded");
            builder.directory(data.toFile());
            builder.redirectOutput(ProcessBuilder.Redirect.INHERIT).redirectError(ProcessBuilder.Redirect.INHERIT);
            Map<String, String> env = builder.environment();
            env.put("HOST", "127.0.0.1");
            env.put("PORT", String.valueOf(port));
            env.put("NITRO_HOST", "127.0.0.1");
            env.put("NITRO_PORT", String.valueOf(port));
            env.put("STATFYR_API_URL", protocol + "://" + host + ":" + address.getPort());
            env.put("STATFYR_API_KEY", key == null ? "" : key);
            child = builder.start();
            LOG.info("Starting embedded website at " + url + " (admin token in " + data.resolve(".env") + ")");
        } catch (IOException | SecurityException error) {
            LOG.warning("Cannot start embedded website. Check Node.js 22.9+ and website directory: " + error.getMessage());
            stop();
        }
    }

    public String url() {
        return child != null && child.isAlive() ? url : "";
    }

    public void stop() {
        if (child != null) {
            child.destroy();
            try {
                if (!child.waitFor(3, TimeUnit.SECONDS)) child.destroyForcibly();
            } catch (InterruptedException interrupted) {
                child.destroyForcibly();
                Thread.currentThread().interrupt();
            }
            child = null;
        }
        if (runtime == null) return;
        try (Stream<Path> files = Files.walk(runtime)) {
            for (Path file : (Iterable<Path>) files.sorted(Comparator.reverseOrder())::iterator) {
                Files.deleteIfExists(file);
            }
        } catch (IOException error) {
            LOG.warning("Could not clean website runtime: " + error.getMessage());
        }
        runtime = null;
    }
}
