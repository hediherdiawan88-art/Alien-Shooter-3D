# Model and decoder provenance
The original project contains Soldier.glb and Xbot.glb. Those files are retained from the user's existing public fork; this change does not assert new redistribution rights for them.

## New alien creature models
All six artists' meshes/rigs are by **Quaternius**, imported from the pinned showcase mirror commit `e47a86cdc6a7c57ea8c8e515602953da2e24c50e`. The creator's source pack pages explicitly designate their assets CC0:
- [Easy Enemy Pack](https://quaternius.com/packs/easyenemy.html) – Spider, Snake_angry, Wasp, Rat.
- [Ultimate Space Kit](https://quaternius.com/packs/ultimatespacekit.html) – Enemy_Large, Enemy_Flying.

Mirror: https://github.com/trebeljahr/quaternius-showcase/tree/e47a86cdc6a7c57ea8c8e515602953da2e24c50e/public/glb

| Local file | Original model |
|---|---|
| crawler.glb | easy_enemies_pack/Spider.glb |
| stalker.glb | easy_enemies_pack/Snake_angry.glb |
| spitter.glb | easy_enemies_pack/Wasp.glb |
| brute.glb | ultimate_space_pack/Enemy_Large-transformed.glb |
| elite.glb | easy_enemies_pack/Rat.glb |
| overlord.glb | ultimate_space_pack/Enemy_Flying-transformed.glb |

These are stylized, original artist-authored 3D meshes with embedded skeletal animation, not generated primitive enemies. Visual scaling/material tints are applied at runtime. No copied commercial game assets or recordings are added.

The bundled Draco files come from the pinned Three.js npm dependency (0.188.0), `examples/jsm/libs/draco/gltf`, for offline decoding of the artist GLBs. Draco is distributed under Apache-2.0; Three.js is MIT. See https://github.com/google/draco/blob/main/LICENSE and https://github.com/mrdoob/three.js/blob/dev/LICENSE.

## SHA-256
5133749a632d48758e61a8a5218f572215b0723c0ce1fc2b3909340df30b109a  public/models/alien/brute.glb
d759e35f6cf5adc7eb7e3f70135cd2a808787fc36337a523015592ba840ccd6d  public/models/alien/crawler.glb
68f67077981102e957059fd00aaf3799e6867c269de900bd52c9f12cec1d5f56  public/models/alien/elite.glb
d3ebd094f1c571eec7da8d7c67f47c8c24b30abc9a0801ba20cdbaf2e3a371d1  public/models/alien/overlord.glb
050fe9f39c61f62c00691303fa44f85cbd6548d385f27d95011fa9936d2b48a3  public/models/alien/spitter.glb
41aab79b037ac1e3ee7935e73b264c3961c08cd74225ef1a60e2f1ac907e79e5  public/models/alien/stalker.glb
