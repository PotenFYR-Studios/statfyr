package in.potenfyr.statfyr.mod;

import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.entity.player.PlayerEvent.PlayerLoggedInEvent;
import net.neoforged.neoforge.event.entity.player.PlayerEvent.PlayerLoggedOutEvent;
import net.neoforged.neoforge.event.server.ServerStartedEvent;
import net.neoforged.neoforge.event.server.ServerStoppingEvent;

@Mod("statfyr")
public final class NeoForgeMod {
    public NeoForgeMod() {
        ModServer api = new ModServer("neoforge");
        NeoForge.EVENT_BUS.addListener((ServerStartedEvent event) -> api.start(event));
        NeoForge.EVENT_BUS.addListener((PlayerLoggedInEvent event) -> api.playerEvent(event, true));
        NeoForge.EVENT_BUS.addListener((PlayerLoggedOutEvent event) -> api.playerEvent(event, false));
        NeoForge.EVENT_BUS.addListener((ServerStoppingEvent event) -> api.stop());
    }
}
