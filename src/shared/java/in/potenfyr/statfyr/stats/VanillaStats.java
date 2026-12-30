package in.potenfyr.statfyr.stats;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;

import java.io.File;
import java.io.IOException;
import java.io.Reader;
import java.nio.file.Files;
import java.util.HashMap;
import java.util.Map;

public final class VanillaStats {
    private VanillaStats() {}

    public static void read(File statsFile, Map<String, Map<String, Long>> rawStats) throws IOException {
        try (
                Reader reader =
                        Files.newBufferedReader(statsFile.toPath())
        ) {

            JsonObject root =
                    new JsonParser()
                            .parse(reader)
                            .getAsJsonObject();

            JsonObject statsNode =
                    root.has("stats")
                            ? root.getAsJsonObject("stats")
                            : null;

            if (statsNode != null) {

                for (Map.Entry<String, JsonElement>
                        categoryEntry
                        : statsNode.entrySet()) {

                    String category =
                            categoryEntry.getKey();

                    JsonObject categoryObject =
                            categoryEntry.getValue()
                                    .getAsJsonObject();

                    Map<String, Long> statMap =
                            new HashMap<>();

                    for (Map.Entry<String, JsonElement>
                            statEntry
                            : categoryObject.entrySet()) {

                        try {

                            String normalizedKey =
                                    statEntry.getKey();

                            if (normalizedKey.equals(
                                    "minecraft:play_one_minute"
                            ) || normalizedKey.equals(
                                    "minecraft:play_time"
                            )) {

                                normalizedKey =
                                        StatKeys.PLAY_TIME;
                            }

                            statMap.put(
                                    normalizedKey,
                                    statEntry.getValue()
                                            .getAsLong()
                            );

                        } catch (Exception ignored) {
                        }
                    }

                    rawStats.put(
                            category,
                            statMap
                    );
                }
            }
        }
    }
}
