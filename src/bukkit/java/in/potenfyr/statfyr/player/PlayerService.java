package in.potenfyr.statfyr.player;

import in.potenfyr.statfyr.Statfyr;
import in.potenfyr.statfyr.compat.SchedulerCompat;
import in.potenfyr.statfyr.model.PlayerStats;
import in.potenfyr.statfyr.util.Text;
import org.bukkit.Bukkit;
import org.bukkit.OfflinePlayer;
import org.bukkit.entity.Player;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.logging.Level;

/**
 * Player resolution service.
 *
 * Responsibilities:
 * - UUID resolution
 * - name resolution
 * - online state checks
 * - player enumeration
 */
public final class PlayerService {

    private final Statfyr plugin;

    private static final int NAME_CACHE_LIMIT = 5_000;
    private volatile long retryMissingNames;
    private final Map<UUID, String> cachedNames = Collections.synchronizedMap(
            new LinkedHashMap<UUID, String>() {
                @Override
                protected boolean removeEldestEntry(Map.Entry<UUID, String> eldest) {
                    return size() > NAME_CACHE_LIMIT;
                }
            });

    public PlayerService(Statfyr plugin) {

        this.plugin = plugin;
    }

    // -------------------------------------------------------------------------
    // UUID Resolution
    // -------------------------------------------------------------------------

    /**
     * Resolves:
     * - UUID string
     * - online player name
     * - offline player name
     */
    @SuppressWarnings("deprecation")
    public UUID resolveUuid(
            String identifier
    ) {

        if (identifier == null
                || Text.isBlank(identifier)) {

            return null;
        }

        // UUID
        try {

            return UUID.fromString(identifier);

        } catch (IllegalArgumentException ignored) {
        }

        // Online lookup
        Player onlinePlayer =
                Bukkit.getPlayerExact(identifier);

        if (onlinePlayer != null) {

            cachePlayer(onlinePlayer);

            return onlinePlayer.getUniqueId();
        }

        // Offline lookup
        try {

            return SchedulerCompat.callSync(
                    plugin,
                    () -> {

                        OfflinePlayer offlinePlayer =
                                Bukkit.getOfflinePlayer(
                                        identifier
                                );

                        if (!offlinePlayer.hasPlayedBefore()) {
                            return null;
                        }

                        cachePlayer(offlinePlayer);

                        return offlinePlayer.getUniqueId();
                    }
            );

        } catch (Exception exception) {

            plugin.getLogger().log(
                    Level.WARNING,
                    "Failed to resolve player: "
                            + identifier,
                    exception
            );

            return null;
        }
    }

    // -------------------------------------------------------------------------
    // Stats
    // -------------------------------------------------------------------------

    public PlayerStats getStats(
            UUID playerUuid
    ) {

        return plugin.getStatsManager()
                .getPlayerStats(playerUuid);
    }

    // -------------------------------------------------------------------------
    // Online State
    // -------------------------------------------------------------------------

    public boolean isOnline(
            UUID uuid
    ) {

        return Bukkit.getPlayer(uuid) != null;
    }

    // -------------------------------------------------------------------------
    // Name Resolution
    // -------------------------------------------------------------------------

    public String resolvePlayerName(
            UUID uuid
    ) {

        if (uuid == null) {
            return "unknown";
        }

        String cached = cachedNames.get(uuid);
        if (cached != null && !cached.isEmpty()) return cached;

        Player onlinePlayer = Bukkit.getPlayer(uuid);
        if (onlinePlayer != null) {
            cachePlayer(onlinePlayer);
            return onlinePlayer.getName();
        }

        // Unnamed stats files otherwise cause a disk lookup per UUID on every directory request.
        if (cached != null) {
            if (System.currentTimeMillis() < retryMissingNames) return "unknown";
            cachedNames.values().removeIf(String::isEmpty);
            retryMissingNames = System.currentTimeMillis() + 5000;
        }
        try {
            String name = Bukkit.getOfflinePlayer(uuid).getName();
            if (!Text.isBlank(name)) {
                cachedNames.put(uuid, name);
                return name;
            }
            cachedNames.putIfAbsent(uuid, "");
        } catch (Exception ignored) {
        }

        return "unknown";
    }

    // -------------------------------------------------------------------------
    // Player Lists
    // -------------------------------------------------------------------------

    public List<ResolvedPlayer> getAllPlayers() {

        List<UUID> allUuids =
                plugin.getStatsReader()
                        .getAllKnownUuids();

        List<ResolvedPlayer> players =
                new ArrayList<>(
                        allUuids.size()
                );

        for (UUID uuid : allUuids) {

            String name =
                    resolvePlayerName(uuid);

            boolean online =
                    isOnline(uuid);

            players.add(
                    new ResolvedPlayer(
                            uuid,
                            name,
                            online
                    )
            );
        }

        return players;
    }

    // -------------------------------------------------------------------------
    // Cache
    // -------------------------------------------------------------------------

    private void cachePlayer(
            OfflinePlayer player
    ) {

        if (player == null
                || player.getUniqueId() == null
                || player.getName() == null) {

            return;
        }

        cachedNames.put(player.getUniqueId(), player.getName());
    }

    // -------------------------------------------------------------------------
    // Inner Data Class
    // -------------------------------------------------------------------------

    public static final class ResolvedPlayer {

        private final UUID uuid;

        private final String name;

        private final boolean online;

        public ResolvedPlayer(
                UUID uuid,
                String name,
                boolean online
        ) {

            this.uuid = uuid;
            this.name = name;
            this.online = online;
        }

        public UUID getUuid() {
            return uuid;
        }

        public String getName() {
            return name;
        }

        public boolean isOnline() {
            return online;
        }
    }
}