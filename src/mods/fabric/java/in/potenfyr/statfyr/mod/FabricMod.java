package in.potenfyr.statfyr.mod;

import net.fabricmc.api.DedicatedServerModInitializer;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerLifecycleEvents;

import net.fabricmc.fabric.api.networking.v1.ServerPlayConnectionEvents;
import java.util.function.Consumer;
import java.lang.invoke.MethodHandleProxies;
import java.lang.invoke.MethodHandles;
import java.lang.invoke.MethodType;

public final class FabricMod implements DedicatedServerModInitializer {
    @Override
    public void onInitializeServer() {
        ModServer api = new ModServer("fabric");
        ServerLifecycleEvents.SERVER_STARTED.register(callback(ServerLifecycleEvents.ServerStarted.class, api::start, 0));
        ServerLifecycleEvents.SERVER_STOPPING.register(callback(ServerLifecycleEvents.ServerStopping.class, server -> api.stop(), 0));
        ServerPlayConnectionEvents.JOIN.register(callback(ServerPlayConnectionEvents.Join.class,
                handler -> api.playerEvent(handler, true), 2));
        ServerPlayConnectionEvents.DISCONNECT.register(callback(ServerPlayConnectionEvents.Disconnect.class,
                handler -> api.playerEvent(handler, false), 1));
    }

    // Forward the first argument without linking a version-specific Minecraft class.
    private static <T> T callback(Class<T> type, Consumer<Object> action, int ignored) {
        try {
            var run = MethodHandles.publicLookup().findVirtual(Consumer.class, "accept", MethodType.methodType(void.class, Object.class));
            return MethodHandleProxies.asInterfaceInstance(type, MethodHandles.dropArguments(run.bindTo(action), 1, java.util.Collections.nCopies(ignored, Object.class)));
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }
}
