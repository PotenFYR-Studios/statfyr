package in.potenfyr.statfyr.http;

import com.sun.net.httpserver.Headers;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class RequestAuthTest {
    @Test
    void requiresOneCredentialAndANonBlankConfiguredKey() {
        Headers headers = new Headers();
        assertFalse(RequestAuth.bearer(headers, "test"));
        headers.add("Authorization", "Bearer test");
        assertTrue(RequestAuth.bearer(headers, "test"));
        assertFalse(RequestAuth.bearer(headers, "other"));
        assertFalse(RequestAuth.bearer(headers, null));
        headers.add("authorization", "Bearer test");
        assertFalse(RequestAuth.bearer(headers, "test"));

        headers.add("X-StatFYR-Key", "");
        assertFalse(RequestAuth.matches(headers, "X-StatFYR-Key", ""));
        headers.set("X-StatFYR-Key", "peer");
        assertTrue(RequestAuth.matches(headers, "X-StatFYR-Key", "peer"));
        assertFalse(RequestAuth.matches(headers, "X-StatFYR-Key", "other"));
    }
}
