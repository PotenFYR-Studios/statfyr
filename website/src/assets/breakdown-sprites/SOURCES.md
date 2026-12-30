# Breakdown artwork

Item and block textures: Minecraft Java 1.21.4 assets distributed by Mojang, sourced from https://github.com/InventivetalentDev/minecraft-assets/tree/1.21.4/assets/minecraft/textures.

Vanilla block names are resolved through the matching blockstate/model texture references. Animated textures use their first square frame. Crop aliases use their matching harvested item. Mob portraits are MHF_ heads downloaded from https://mc-heads.net/avatar/MHF_{name}/32; bat and zombie villager portraits use face crops from the corresponding entity textures.

Images are deduplicated and embedded as PNG data URLs in the shared artwork catalog so deployments do not depend on Lovable asset proxy paths, GitHub availability, or third-party avatar requests. Unsupported or custom IDs retain a labelled fallback rather than an unrelated picture.