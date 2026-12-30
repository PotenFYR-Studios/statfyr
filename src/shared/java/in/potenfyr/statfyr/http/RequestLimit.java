package in.potenfyr.statfyr.http;

import java.net.InetAddress;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/** Bound memory even when many distinct clients connect in one window. */
public final class RequestLimit {
    private final Map<InetAddress, Integer> counts = new HashMap<>();
    private long start = System.nanoTime();

    public synchronized boolean allow(InetAddress address, int limit, int seconds) {
        long now = System.nanoTime();
        if (now - start >= TimeUnit.SECONDS.toNanos(seconds)) {
            counts.clear();
            start = now;
        }
        int count = counts.getOrDefault(address, 0);
        if (count >= limit || (count == 0 && counts.size() >= 16384)) return false;
        counts.put(address, count + 1);
        return true;
    }
}
