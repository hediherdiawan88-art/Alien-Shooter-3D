# Fictional sci-fi weapon appearance assets

Five fully authored artist-designed cosmetic meshes by **Quaternius**, licensed
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). They are
fictional game-art props, not technical or functional real-world weapon models.
Existing game balance and effect markers were not adjusted. Runtime changes:
scale/orientation, tactical material colors, and decorative emissive accents only.

## Provenance

Quaternius [Sci-Fi Modular Gun Pack](https://quaternius.com/packs/scifimodularguns.html)
(CC0; [pinned public mirror](https://github.com/trebeljahr/quaternius-showcase/tree/e47a86cdc6a7c57ea8c8e515602953da2e24c50e/public/glb/modular_sci_fi_guns_pack)):

- `rifle.glb`: AR_4.glb; verified Git blob SHA 3a635f3f58918ddf23179f735f6820ceb9b10c84.
- `shotgun.glb`: AR_1.glb; verified Git blob SHA 664d53d72fbc71e5c1b0c260748cb4632aad11ba.
- `smg.glb`: SMG_1.glb; verified Git blob SHA 34e408cb25edfa7442c4995d71c9911dcac3abf7.

Quaternius [Sci-Fi Gun Pack](https://poly.pizza/bundle/Scifi-Gun-Pack-rBroUbKkqM)
(CC0 licensed on the creator's individual Poly Pizza listings):

- `plasma.glb`: [Ray Gun](https://poly.pizza/m/DIcib0mihf), [published GLB](https://static.poly.pizza/bbff65c0-4ae8-41d5-8666-f88500a82c13.glb).
- `minigun.glb`: [Lightning Gun](https://poly.pizza/m/Nl8qWErOw2), [published GLB](https://static.poly.pizza/8a1950c4-4bda-46ae-a9e3-baacddca5d59.glb).

All assets are intact local GLBs, renamed only (no external texture dependencies,
no downloads needed at game runtime, 690,436 bytes total). No real hardware
simulation or mechanical CAD assets are included; the heavy profile uses a
fictional sci-fi appearance.

## File digests
f3af270c80f38f782fae2689a4ba7ebb2bbccee23dbb11fd8d341d2cfd06ed94  public/models/weapons/minigun.glb
2d2e5ddcb2e82a27deb62ea89811f2d896cc670d18c490de01af2facd8093085  public/models/weapons/plasma.glb
d249dddf433609cccf01d1abe4f8f13d9eee4e1ba33a4bd9617598e6e6a0af60  public/models/weapons/rifle.glb
0370edb381d2f298efbc9ac7dd4ec11d22d3b0137bb135df1b89a2a284af9125  public/models/weapons/shotgun.glb
4a92c6765ce2e7688afd962ec1b741c95ace183a90d448d7e094a342d62114f2  public/models/weapons/smg.glb

## Deep Sector (0.8) visual refresh

Three new fictional sci-fi meshes are artist-authored by Quaternius, from
[Sci-Fi Essentials Kit](https://quaternius.com/packs/scifiessentialskit.html)
(CC0 1.0). Their original embedded PBR color, normal and metallic/roughness
maps are preserved in local GLBs obtained from the
[pinned redistributable mirror](https://github.com/Touhid-HZ/shooter-asset-library/tree/1009454e3be1490de7e25a14191a3f3248b06a6d/assets/sci-fi).
The rifle, compact and long sci-fi visual skins come from the following
source paths, respectively:

- `rifle-deep-pbr.glb`: `q-scifi-ess-gun-rifle.glb`
- `compact-deep-pbr.glb`: `q-scifi-ess-gun-pistol.glb` (compact dual visual).
- `plasma-deep-pbr.glb`: `q-scifi-ess-gun-sniper.glb` (reimagined as a
  long-profile fictional energy prop; a restrained blue material emission at runtime).

The new `scatter-deep.glb` is artist **burunduk**'s
[Sci-Fi Shotgun](https://poly.pizza/m/e1AuzGo7dL), licensed under
[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The
[original published GLB](https://static.poly.pizza/74ec40fe-8c6f-4946-8053-38899c85af88.glb)
is unmodified; runtime rendering changes its surface colors, roughness,
metalness, scale and orientation. Attribution does not imply endorsement.
The older fictional heavy prop is retained, with toned-down colors and
smaller status lights. Older meshes remain in this repository for
compatibility/history, but the four updated local files are the active skins.
No weapon behavior, game effect marker, balance or collisions were changed.

Sketchfab candidate downloads required authentication (HTTP 401); no assets
were fetched from that service. Only the directly accessible licensed models
above are included.

### SHA-256
1533ccc31a35d39f3e6392f556c4096b93723bc5728b3fca556cca66ff0f81bc  public/models/weapons/compact-deep-pbr.glb
dd63ef1a92989d7c5414ebc63bc0cdee5490636f3ca0cfb1ae0de5c9f411ee88  public/models/weapons/plasma-deep-pbr.glb
8e18f5fc2f3864ed0cf4ae5613afa30ac630cad44608e34039be91893535e583  public/models/weapons/rifle-deep-pbr.glb
c88b4e2c5b2b73ddbc79d9c89c8eec1d7ff6c2e37f5cb212ea505760bae29784  public/models/weapons/scatter-deep.glb

## Aftermath Ember compact appearance
The compact slot gains an optional second full PBR appearance from Quaternius'
[Sci-Fi Essentials Kit](https://quaternius.com/packs/scifiessentialskit.html)
(CC0 1.0). Ember selects the alternate artwork without altering the existing
gameplay item; the original compact artwork remains available.
[Source](https://github.com/Touhid-HZ/shooter-asset-library/blob/1009454e3be1490de7e25a14191a3f3248b06a6d/assets/sci-fi/q-scifi-ess-gun-revolver.glb)
Git blob c32ba35ea86f3d4af191ec68c1ed0803d50ae44c, local
`compact-ember-pbr.glb` SHA-256
e062b838c83d81bd336395b7f541bd590dfb11ac77cfed170aea9f475e6e798f.
