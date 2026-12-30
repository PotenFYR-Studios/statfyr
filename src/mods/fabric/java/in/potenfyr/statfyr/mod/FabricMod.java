package in.potenfyr.statfyr.mod;

import net.fabricmc.api.DedicatedServerModInitializer;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerLifecycleEvents;

import java.lang.invoke.MethodHandleProxies;
import java.lang.invoke.MethodHandles;
import java.lang.invoke.MethodType;

public final class FabricMod implements DedicatedServerModInitializer {
    @Override
    public void onInitializeServer() {
        ModServer api = new ModServer("fabric");
        ServerLifecycleEvents.SERVER_STARTED.register(callback(ServerLifecycleEvents.ServerStarted.class, api::start));
        ServerLifecycleEvents.SERVER_STOPPING.register(callback(ServerLifecycleEvents.ServerStopping.class, api::stop));
    }

    // Discard the server argument without linking a version-specific Minecraft class.
    private static <T> T callback(Class<T> type, Runnable action) {
        try {
            var run = MethodHandles.publicLookup().findVirtual(Runnable.class, "run", MethodType.methodType(void.class));
            return MethodHandleProxies.asInterfaceInstance(type, MethodHandles.dropArguments(run.bindTo(action), 0, Object.class));
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }
}
