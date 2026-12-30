package in.potenfyr.statfyr.mod;

import net.minecraftforge.event.entity.player.PlayerEvent.PlayerLoggedInEvent;
import net.minecraftforge.event.entity.player.PlayerEvent.PlayerLoggedOutEvent;
import net.minecraftforge.event.server.ServerStartedEvent;
import net.minecraftforge.event.server.ServerStoppingEvent;

final class Forge7Events {
    static void register(ModServer api) {
        ServerStartedEvent.BUS.addListener(event -> api.start(event));
        PlayerLoggedInEvent.BUS.addListener(event -> api.playerEvent(event, true));
        PlayerLoggedOutEvent.BUS.addListener(event -> api.playerEvent(event, false));
        ServerStoppingEvent.BUS.addListener(event -> api.stop());
    }
}
