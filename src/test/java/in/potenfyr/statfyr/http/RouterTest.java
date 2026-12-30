package in.potenfyr.statfyr.http;

import com.sun.net.httpserver.HttpHandler;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class RouterTest {
    @Test
    void onlyExplicitSubtreesAcceptChildPaths() {
        Router router = new Router(null);
        HttpHandler root = exchange -> {};
        HttpHandler server = exchange -> {};
        router.addHandler("/api", root);
        router.addHandler("/api/server", server);
        router.addHandler("/api/server/", server);
        assertSame(root, router.findHandler("/api"));
        assertSame(server, router.findHandler("/api/server"));
        assertSame(server, router.findHandler("/api/server/summary"));
        assertNull(router.findHandler("/api/unknown"));
        assertNull(router.findHandler("/api/servers"));
    }
}
