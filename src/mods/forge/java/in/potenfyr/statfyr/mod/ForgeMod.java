package in.potenfyr.statfyr.mod;

import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.event.entity.player.PlayerEvent.PlayerLoggedInEvent;
import net.minecraftforge.event.entity.player.PlayerEvent.PlayerLoggedOutEvent;
import net.minecraftforge.event.server.ServerStartedEvent;
import net.minecraftforge.event.server.ServerStoppingEvent;

@Mod("statfyr")
public final class ForgeMod {
    public ForgeMod() {
        ModServer api = new ModServer("forge");
        try {
            ServerStartedEvent.class.getField("BUS");
            Forge7Events.register(api);
        } catch (NoSuchFieldException legacy) {
            MinecraftForge.EVENT_BUS.addListener((ServerStartedEvent event) -> api.start(event));
            MinecraftForge.EVENT_BUS.addListener((PlayerLoggedInEvent event) -> api.playerEvent(event, true));
            MinecraftForge.EVENT_BUS.addListener((PlayerLoggedOutEvent event) -> api.playerEvent(event, false));
            MinecraftForge.EVENT_BUS.addListener((ServerStoppingEvent event) -> api.stop());
        }
    }
}
