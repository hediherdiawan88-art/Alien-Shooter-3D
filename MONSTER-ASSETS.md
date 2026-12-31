# Clear Vision 0.3.0 monster art
Source: [Ultimate Monsters](https://quaternius.com/packs/ultimatemonsters.html) by **Quaternius**, CC0 1.0 (free for commercial and personal use). The same pack is listed [in GDevelop's 3D Colorful Monsters collection](https://gdevelop.io/asset-store/free/3d-colorful-monsters-3d-colorful-monsters).

Original self-contained glTF files from [pinned public mirror](https://github.com/series-ai/jam-ready-assets/tree/2b291441f7fe5f931c92db57ff4bfd0285986c93/quaternius-ultimate-monsters/3D/monster), verified against Git LFS SHA-256 pointers. Repackaged into GLB without altering geometry, texture/animation data or clip names. Runtime fit/tint applied in-game.

| In-game file | Source glTF | Role |
|---|---|---|
| crawler.glb | Blob/GreenSpikyBlob.gltf | Small ground alien |
| stalker.glb | Big/Alien.gltf | Mobile alien |
| spitter.glb | Flying/Squidle.gltf | Hovering alien |
| brute.glb | Big/BlueDemon.gltf | Heavy alien |
| elite.glb | Big/Demon.gltf | Raja Venom |
| overlord.glb | Flying/Goleling_Evolved.gltf | Ratu Vesper |
| boss.glb | Flying/Dragon_Evolved.gltf | Matriarch Leviathan |

Visibility bug: earlier rig normalization directly changed the animated node; several original clips overwrite its scale to ~0.01. Exact skinned pose bounds revealed tiny enemies or invalid bounds. Now the animation mixer samples the idle pose before measuring its actual mesh vertices, and a separate non-animated pivot normalizes height/ground offset. Invalid/missing meshes retain the visible legacy fallback, not only the contact shadow. Material fill and body size remain readable while preserving the existing cinematic lighting. The seven new models have local skinning and clips; no network/DRACO decoding is required for the new pack.

Original source glTF SHA-256 (validated against LFS):
    e6fec42f9d4db3c3177da9027c5cdb2c4abd71cb934ea4f4788aea155f267124  Alien.gltf
    9eb899fc619dff9a973669e0962452990c8ec44d4501dd41fe4f4fe5afd631f4  BlueDemon.gltf
    9ce361b41a0e80d42a70f6325169b9c70a6e3304b8d856b8344a2b7f185067af  Demon.gltf
    39ba6ea24b5f27acf68bbf4c19fe80ba070dbec167ff14bbe933453303426f5c  Dragon_Evolved.gltf
    a36f8c1636b692d44fd74fbca07e1164ad14acc5db71300a92d5e51bc1a476ca  Goleling_Evolved.gltf
    ff55e6424f20576cac02578d012b3527af642ef15e7bab4abd2fd8d1f51b3e7e  GreenSpikyBlob.gltf
    ed41b8a3e4a49d0eb9522e52d3055a85e7c051607c6f1092aeb4242e0c87c77b  Squidle.gltf

Runtime GLB SHA-256:

    bb936113f2e359c13487e1e40fc83349505b801bb958ad17935c1d5abe83f188  public/models/monsters/boss.glb
    9e1fc084e5b1c5c99e38a877391b43fbed8fe6e134846e44cd4ce8e993175870  public/models/monsters/brute.glb
    69f96a588d3a4139cc55382fbaebebe2bf23008f49c288b6487b06a4a2316faa  public/models/monsters/crawler.glb
    4c33cdf67540cabe01817a9020c4f6b5df07af05a3a676c37e44944071038c53  public/models/monsters/elite.glb
    53de4c6df83b71b5433ee16148fe62cea336b99e92dd9b18238e5e920f1dcf7b  public/models/monsters/overlord.glb
    d1105b5b07695d08fa9fa3879c5c9a6a95236b60fcf161bb8a504d067f8db8bc  public/models/monsters/spitter.glb
    372ef3195b0cf39973be249140e22ca8fcf3d9e226e06d5d896740b3191b4840  public/models/monsters/stalker.glb
