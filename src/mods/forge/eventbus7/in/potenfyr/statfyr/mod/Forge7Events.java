package in.potenfyr.statfyr.mod;

import net.minecraftforge.event.server.ServerStartedEvent;
import net.minecraftforge.event.server.ServerStoppingEvent;

final class Forge7Events {
    static void register(ModServer api) {
        ServerStartedEvent.BUS.addListener(event -> api.start());
        ServerStoppingEvent.BUS.addListener(event -> api.stop());
    }
}
