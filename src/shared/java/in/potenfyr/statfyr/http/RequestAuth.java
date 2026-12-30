package in.potenfyr.statfyr.http;

import com.sun.net.httpserver.Headers;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;

public final class RequestAuth {
    private RequestAuth() {}

    public static boolean bearer(Headers headers, String key) {
        return key != null && !key.trim().isEmpty()
                && matches(headers, "Authorization", "Bearer " + key);
    }

    public static boolean matches(Headers headers, String name, String expected) {
        List<String> values = headers.get(name);
        return expected != null && !expected.trim().isEmpty()
                && values != null && values.size() == 1
                && MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8),
                                         values.get(0).getBytes(StandardCharsets.UTF_8));
    }
}
