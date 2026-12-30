package in.potenfyr.statfyr.mod;

import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.common.MinecraftForge;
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
            MinecraftForge.EVENT_BUS.addListener((ServerStartedEvent event) -> api.start());
            MinecraftForge.EVENT_BUS.addListener((ServerStoppingEvent event) -> api.stop());
        }
    }
}
