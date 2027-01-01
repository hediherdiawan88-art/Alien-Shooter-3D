# AFTERMATH: SECTOR ZERO
### Pertahanan Terakhir Kemanusiaan · 0.12.4 Rusuh FPS

Game action-survival 3D offline untuk Android dan browser. Jelajahi dunia pascakehancuran, bertahan dari alien, zombie dan mutan, tingkatkan hero, serta temukan ruang bawah tanah dan menara pengawas yang bisa dinaiki.

**Satu dunia, dua cara bermain:** third-person panoramic untuk eksplorasi, dan FPS arcade manual saat berada di menara. Dunia ekspedisi Openland memiliki 4 wilayah terhubung dan 20 subzona tanpa loading antarwilayah. Selesaikan 11 misi kampanye dan bos untuk membukanya.

## Screenshot gameplay

| Free Roam — Openland | Menara — FPS manual |
| --- | --- |
| ![Openland: jalan dan gedung, radar serta kontrol sentuh](docs/screenshots/openland.png) | ![Tower FPS: reticle, zoom, joystick bidik dan tombol FIRE](docs/screenshots/tower-fps.png) |

*Cuplikan aktual dari pengujian browser WebGL dengan tata letak layar ponsel; bukan gambar promosi buatan.*

## Fitur utama

- 11 misi berhingga, Free Roam, ekspedisi dunia terbuka, 16 sarang serta Raja Terminus.
- Alien, zombie dan mutan; event acak, bos bertahap, penyintas, dokter, kendaraan dan objek yang dapat rusak.
- Kabut, siang/malam, hujan, efek ledakan dan asap, kamera panorama 3D; B1 dan laboratorium B2 bisa dijelajahi.
- Upgrade hero hingga level 120, senjata dan armor hingga rank 12, skill hingga rank 15.
- Menara pengawas: dekati segitiga biru di radar, pilih **Naik Menara**, matikan AI untuk memakai mode FPS. Usap layar/reticle atau joystick membidik, pinch atau tombol +/− mengatur zoom 1–3×, dan **FIRE** dapat diketuk atau ditahan. Saat turun, kontrol normal kembali.
- Android offline, penyimpanan progres lokal, layar landscape, tanpa login atau izin jaringan. Gunakan APK signed dengan paket dan kunci yang sama untuk pembaruan di tempat.

**Status versi uji:** 123 tes otomatis lulus; mode FPS, perpindahan dunia, serta pergantian kamera diuji di browser. Uji performa perangkat Android fisik tetap diperlukan.

Original user project: [Alien-Shooter-3D](https://github.com/hediherdiawan88-art/Alien-Shooter-3D). The Survivor AI branch preserves the existing campaign, boss, armory, Free Roam and local saves. See the version history below and the credited asset/license files.

- One **AI** toggle. Automatic game-only alien combat, exploration, evade, supply search, two finite emergency medkits per mission and ordinary shield recovery. Joystick movement (even when held at center) or keyboard overrides autonomous movement; manual aim overrides auto fire. No mission/final boss is selected as an AI destination. Campaign completion is explicitly confirmed if AI is active.
- Dual touch sticks (left movement, right aim/fire), circular reload/dash controls, pinch zoom and normal desktop keyboard/mouse. Manual tower FPS uses an independent aiming joystick, zoom controls and FIRE.
- Three randomly timed optional elite encounters: Raja Venom, Ratu Vesper, Raja Obsidian; capped at one active. Elite loot includes healing and shield pickups. Six source-credited artist GLBs, skeletal animation, with original primitive visual only as temporary loading fallback. See LICENSES-ASSETS.md.
- Android offline test wrapper: WebView, hardware accelerated, landscape, no INTERNET permission, no login, DOMStorage. WebGL2 required in the installed Android System WebView; hardware performance needs physical testing. Separate test package `id.my.hediherdiawan.sectorzero.survivor`. Signing key is not in the repository; test builds should reuse the same user-owned test key, not for production release.

## Build
```bash
bun install --frozen-lockfile
bun run lint
node --import tsx --test tests/*.test.ts
bun run build
bun run dev
```
The locked Bun install is used because npm peer resolution may conflict with Vite's optional esbuild peer. Production build is `dist/`.

For Android build, install Android SDK platform 36 and build-tools 36.0.0 and Java JDK, then set ANDROID_JAR, ANDROID_BUILD_TOOLS, SECTOR_KEYSTORE (alias sectorzero). Run `bash android-offline/build.sh` after building dist. Password may be entered by apksigner or provided locally via SECTOR_KS_PASS. Never commit signing keys or passwords. Output in android-out (gitignored).

### Cinematic audio update (0.2.0)
- Recorded CC0 shot sounds (four profiles), sci-fi plasma and explosion effects, metallic/wood/creature impacts and reload.
- Audio bank loads locally and decodes once; gain limiting, voice cap, variation, and impact distance/panning keep overlapping auto-fire sounds controlled. See [audio attribution](AUDIO-ASSETS.md).
- Same package and stable test signing key, version code 2; update without deleting the existing app. Android physical device verification is still required.
- Authored vehicle props replace the old primitive models while preserving existing world generation and collision layout. See [vehicle asset credits](VEHICLE-ASSETS.md).

### Clear Vision update (0.3.0)
- Seven genuinely authored animated monster meshes from Quaternius' CC0 Ultimate Monsters pack. Fixed animation tracks overwriting visual scale and causing nearly invisible models; see [monster asset credits and technical notes](MONSTER-ASSETS.md).
- Compact HUD, symbolic health/shield meters, one tap-to-cycle weapon card, visual magazine counter and plasma meter; pinch zoom without +/- buttons.
- New authored tree and building models; existing lighting/mission layout preserved. See [environment asset credits](ENVIRONMENT-ASSETS.md).
- Same offline APK application ID and test signing key, version code 3. Update in place.

### Boss Fury update (0.4.0)
- AI engages the Matriarch only after the player explicitly chooses the boss mission. Manual movement/aim remain priority; AI victory waits for player confirmation. No new autonomous mission routing.
- Decorative amber glowing casings and cyan plasma motes use a bounded instanced-mesh pool and fade out naturally. They are cosmetic game VFX only; existing gameplay, sound and lighting preserved.
- Authored fictional sci-fi equipment meshes with offline asset provenance in [equipment asset credits](WEAPON-ART-ASSETS.md).
- Same offline package ID and test signing key, version code 4; update without uninstalling.

### Living Invasion (0.5.0)
- Optional Free Roam encounters: supply capsule descent, survivor signal (using the existing animated Specter asset), alien swarm, rare Obsidian elite. A colored beacon and radar marker show the encounter and distance; only one event at once, 65-second window, enemy cap and random cooldown. No forced story progress.
- Relics are violet glowing collectibles from elites and encounters. They grant full shield, credits, and a 24-second overdrive with a violet aura; effects are temporary and do not overwrite permanent upgrades. AI can pick up a nearby relic when no threat is selected.
- Boss phases have distinct aura colors and a visible 1.65-second warning ring before the special area effect; the effect uses the displayed location. Manual control and existing boss completion behavior stay unchanged.
- Existing models, sounds, offline saves, and controls are preserved.

### Urban Ruins (0.6.0)
- Walk directly into the freely explorable roofless ruined station near the city zone in Free Roam (green outlined square on radar). Three connected rooms, high masonry, real photo-textured CC0 Poly Haven brick/normal/trim from the previously bundled factory-wall.glb, industrial lighting and rubble; camera-facing walls become translucent to retain visibility. No map teleport or save reset.
- Eight existing animated alien characters appear once on first entry, supplies are destructible; clear the resident encounter for a relic. Green animated floor chevrons lead through the actual door openings back to the entrance, then across the existing radial roads to the landing pad.
- Temporary visual-only charcoal surface marks, dust and smoke fade; crates are breakable and use existing loot. Limited to a fixed reusable effect pool; no permanent changes to environment assets. 
- Redesigned compact circular reload/dash icons alongside fire stick. Existing 0.5.0 baseline commit d2b9b2364bc4904b3b58106a5f38da9e62a04e37 remains in history.
- Reused photo textures are exact embedded bytes from Poly Haven Modular Factory Facade by James Ray Cock, CC0 (see ENVIRONMENT-ASSETS.md).

### Blackout Bunker (0.7.0)
- Approach the cyan stairs near the back of the existing ruined station by joystick/keyboard. B1 is an underground 40×52 level with five interconnected rooms, fourteen artist-model aliens, six destructible supply crates, and a final relic. Walk through the marked exit to return; both areas retain enemies, pickups, cleared crates, and objective state during that Free Roam session.
- A blackout occurs 6–11 seconds after descending. The flashlight comes on; green emergency arrows remain visible for the exit and smaller amber arrows lead to the cyan generator. Approach the generator to restore power permanently for that run.
- The menu displays a stylized cosmetic arm pose on loaded hero models. In gameplay this is applied only while standing still and firing; locomotion stays the original artist animation. No gameplay/equipment statistics or effects changed by the pose.
- Existing temporary surface effects now also cover nests, barrels, blast locations and other hit objects in all missions. Crates keep their previous destruction and loot.
- Original 0.6.0 Urban Ruins remains stored as commit 685f85d580c5513b81a6247f08d1833076db0839.

### Corridor Sense (0.7.1)
- Indoor exploration respects the actual wall geometry, independently of camera transparency. Outdoor creatures and occluded creatures do not distract the avatar inside the ruined station; basement rooms are explored through their existing openings.
- Room navigation follows a graph of corridor openings and keeps manual joystick/keyboard priority. Existing blackout, return arrows and all gameplay content remain.
- The menu now uses the selected character's original idle animation, with held equipment and physical flashlight prop hidden. Stage illumination remains; gameplay appearance is unchanged.
- Same signed test application ID, version code 8; update in place. 

### Deep Sector (0.8.0)
- Free Roam: reach B1 through the ruined station, restore its generator, then approach the purple-lit steps in the final B1 chamber (purple radar marker) to descend into B2 Deep Sector. B2 has five separate research rooms, mirrored corridor openings, proximity-operated illuminated sliding doors, animated monitoring screens, specimen chambers, and a reactor encounter. The green exit markers still lead back to B1 and then the outdoor world. Manual transitions; HP, items, enemies and room progress survive transitions within one run.
- B1/B2 radar reveals visited rooms and shades cleared rooms green. Corridor Sense paths use the same solid-wall geometry, including the mirrored B2 corridors, keeping manual joystick priority.
- Four new artist-authored fictional sci-fi visual props (three PBR) replace earlier models; geometry/appearance only, equipment statistics unchanged. Heavy visual retained and subdued; details in WEAPON-ART-ASSETS.md.
- Seven CC0 Poly Haven artist-made vehicles and industrial/lab props, with embedded compressed maps and local loading; provenance: public/models/deep-sector/CREDITS.txt.
- Ten CC0 Zombie Apocalypse Kit GLBs (four survivors, two dogs, four infected variants) retain authored skin animations. Passive randomized lab visitors and selected lab enemies use these models; [credits](DEEP-ACTORS-CREDITS.md).
- Three.Quarks 0.18.0, MIT, adds bounded cosmetic dust, steam, glow and electric sparks, with a reduced emitter budget on software rendering. [Credits](DEEP-VFX-LICENSES.md).
- Outdoor Free Roam cycles through day, rain, dusk, night, mist with smooth lighting/fog; rain is hidden indoors. Campaign and underground power levels retain their original lighting behaviour.
- Android version code 9, same offline package ID and test key. No Internet permission or remote asset loading.

### Aftermath (0.9.0)
- Seven playable heroes: the original three plus four artist-authored survivors from the CC0 Zombie Apocalypse Kit. Persistent per-hero levels, XP, skill points, vitality, shield/armor, mobility, recovery, stamina and focus. Existing local saves migrate without resetting credits, unlocks or completed missions. XP is awarded through the actual fictional game event and saved immediately.
- Six additional missions unlock sequentially after the Matriarch: industrial, infected forest, abandoned station, Apex Warden, and two optional legendary boss challenges. Existing Biome scenes have distinct zone and prop layouts. Deterministic offline daily contracts, four relics with passive bonuses, and New Game+ cycles retain earlier progression.
- Fictional enemy strength and reward grow with hero level; legendary Raja Abyssal and late-game bosses offer tougher challenges. Bounded growth preserves early-game balance.
- Free Roam home base has three saved upgrade tiers, two harmless animated survivors, a dog companion with visual supply hints, and slow recovery when the hero rests near home while safe.
- Vehicles visibly scorch, roadside monitors darken/crack, and metal wire fence panels collapse. Fences and monitors stop blocking passage on destruction; wrecked cars remain scenery. Temporary impact dust, existing cinematic effects, weather, B1/B2 and the Corridor Sense navigation remain intact.
- Android version code 10, same offline package ID and signing key; install over prior versions.

### Real Heroes (0.9.1)
- Lis and Matt now use custom, more natural adult human models generated with Ara 3D Gen 0.34.0 from CC0 MakeHuman data, with credited CC BY Ara wardrobe. Three actual CC0 Quaternius Universal Animation Library clips are retargeted to each new rig, plus Ara's stationary cosmetic pose. Meshopt-compressed local GLBs and textures, no new network access; [asset credits](public/models/real-heroes/CREDITS.md).
- Existing hero IDs, unlocks, XP, skills and combat behavior are unchanged. Ordinary locomotion remains upright, menu remains unarmed; previous artist avatars stay as fallback.
- Android version code 11; same package/signing key.

## 0.10.0 — Aftermath: Pertahanan Terakhir Kemanusiaan

- Loading sinematik mengikuti kesiapan model/renderer; Exit dashboard mengonfirmasi dan menyimpan progres. Android menyembunyikan petunjuk keyboard dan fullscreen desktop.
- Lis dan Matt tetap memakai wajah dan rig Ara/MakeHuman; pelapis warna pakaian diperbarui. Animasi kosmetik aksesori tersandang saat tidak menyerang, pose lengan ketika berjalan/berlari sambil menyerang. Pilihan finishing original/ash/ocean/ember untuk senjata serta perlengkapan Lis/Matt di bengkel dan aset compact Ember CC0 tambahan; atribut permainan tidak berubah.
- Free Roam diperluas (radius 92 → 102) dan menambahkan pos barter penyintas (suplai gratis pertama, barter eksplisit dengan 25 KR yang dihasilkan pada ekspedisi), gudang rahasia, dan lokasi helikopter jatuh jika plot tersedia. Penjaga alien fiktif dan relik langka. Event sirene/blackout malam dan mutasi terbatas alien biasa.
- Crate tertentu berpeluang menghadiahkan pendamping drone fiktif 24 detik; efek area bonus permainan dengan indikator waktu. Kendaraan tambahan memakai empat aset GLB seniman CC0 (tank, helikopter, pickup lapis baja, robot terbang); prop kendaraan memiliki efek hancur visual, asap/serpihan dan bangkai tetap terlihat. Tidak ada simulasi perangkat nyata.
- Aset berlisensi: lihat `public/models/aftermath-vehicles/CREDITS.md`, `public/models/weapons/CREDITS.txt`, `public/models/real-heroes/CREDITS.md`. Model kendaraan baru artist-authored, stylized (bukan fotorealistik). Build Android tetap offline dan kompatibel dengan simpanan sebelumnya.

## 0.11.0 — Survivor City
- Free Roam gains a bounded, roaming civilian population based on eight selected artist-authored Characters PSX assets. Walking, running and idle skin animations are new approximations added to the original static assets.
- Residents retreat from nearby enemies and combat sound, avoid map obstacles, settle back toward their home positions after danger passes. Non-hostile actors are not targets or combat hitboxes.
- Green medical station indicators identify doctors who provide slow recovery at close range only when safe. Orange indicators identify rescuers. Surface population persists while visiting B1/B2, and all models are local/offline.
- Four new PSX mutant mesh variations appear among ordinary outdoor enemies; boss/elite identity and combat stats are unchanged. See model CREDITS.md for Elbolillo / CC BY 4.0 and modifications.
- Existing heroes, weapons, progression, missions, app identifier and signing key remain unchanged.

## 0.11.1 — City of Survivors
- PSX personnel also populate campaign missions, the perimeter of boss arenas, the surface station ruin, B1 and B2. Refugees and rescue staff are ambient, noncombat actors; bosses remain unchanged.
- Citizens commit to a safe escape waypoint, pause at shelter, then return to their post; gait changes are blended. Interior staff stay in the entrance-side room and cannot react through walls. Each floor retains its own NPC state between visits. Existing healing is available near calm doctors outside boss arenas.
- Ordinary enemies may display one of the four PSX mutant models on other maps. The existing enemy hitboxes, progression and boss identity remain unchanged.

## 0.11.2 — Cinematic Blast
- Game-only layered explosion VFX: glowing fire, drifting smoke, spreading ground dust and sparks, with the existing lighting and scorch decals. Four bounded instanced shader batches, lower counts on software WebGL. No change to damage or chain-reaction mechanics.
- Effects disappear naturally over a few seconds and clear during scene changes. The day/night, rain and mist cycle is unchanged.
- Offline explosion audio is enriched with a spatialized cinematic layer, respecting the existing sound setting.

## 0.11.3 — Vista 3D
- Default outdoor panoramic camera with a lower, slanted perspective, a wider field of view and a forward focus point to reveal distant buildings and terrain. The world-space sky gradient blends into existing fog rather than exposing a hard horizon. Select the cube icon next to the flashlight (or V on desktop) to restore the tactical overhead camera. Preference is stored locally.
- Existing pinch zoom and movement/aim controls are unchanged. Camera transitions are blended and the view automatically lifts near a blocking building/tree or in interiors, then restores the outdoor preference. Showcase framing is unchanged.
- All Cinematic Blast VFX/audio, Survivor City populations, progression and weather preserved.

## 0.12.0 — After the Fall
- New endgame expedition **Dunia Setelah Kehancuran** opens after completing Apex Warden. Four connected outdoor sectors: Kota Abu, Hutan Hangus, Kuburan Industri and Horizon Nol. Approach the cyan/green gate and tap the travel button; return travel is supported. The existing Free Roam and campaign remain available.
- HP, shield, ammunition, active equipment, credits, elapsed survival time and cleared nests carry over when crossing sectors. Four nests per sector; clearing all sixteen summons Raja Terminus in Horizon Nol. Destroyed scenery remains destroyed on revisiting a sector in the same expedition.
- Pressure increases over time, sector depth and completed expeditions; stronger/frequent enemies and elite variants, with bounded mobile population and scaling. Successful extraction awards an additional 3,000 KR and records expedition statistics.
- Veteran progression: hero level 120, weapon and armor rank 12, passive skill rank 15. The first five equipment ranks keep their original costs and stats. Previous saves and Android package identity remain compatible.
- Android version code 17, version name 0.12.0-ashworld. The offline APK can be rebuilt using the documented Android build workflow; the optional repack helper preserves the existing Android wrapper and requires a fresh signature with the same authorized key.

## 0.12.1 — Openland
- Endgame unlock now requires every finite campaign and boss encounter (11 missions, including both legendary bosses). Free Roam remains available and does not require an impossible completion flag.
- A single physical open world, 440 world units across: four districts, 20 subzones, 16 nests and continuous connecting roads. No gate, teleport, interaction or loading screen between outdoor districts. Walk back and forth freely; world objects, enemies, HP, ammo, rewards and elapsed time remain the same. Spawn near Kota Abu, with a smooth regional terrain and fog/lighting blend; distant scenery is culled visually, not removed from world state.
- Existing authored alien and PSX mutant variants plus four licensed, animated Quaternius infected/zombie models populate the open world. Local spawns and existing bounded enemy pressure remain active. Some ruined structures emit persistent drifting smoke; repeated impacts cause other buildings to smoke temporarily. All visual smoke is bounded by the existing pooled effect renderer.
- Grenade, flashlight and camera buttons moved to the right-thumb cluster immediately above the dash/reload icons on touch screens; movement area stays clear. All existing progression, save data and previous missions remain intact. Android version code 18.

## 0.12.2 — Watchtower
- Ruined observation towers in outdoor Free Roam and all four Openland districts, with cyan map triangles and entry rings. Approach a ladder and tap **Naik Menara** (desktop E). A short animated ascent reaches the platform, then the **SNIPER · Turun** button returns to ground level. No scene change or reset.
- The existing equipped weapon temporarily uses fictional arcade precision mode while perched: one shot, slower cadence, extended in-game reach, ordinary ammunition and reload preserved. Camera opens farther. Available with manual aim or the existing optional AI; the AI never climbs or descends on its own.
- Enemies use ground elevation and cannot climb the player-only tower. Ground melee cannot hit the elevated player. Ground pickup collection, dash and grenades wait until descent. New towers are local original game artwork, with no external dependencies.
- Version code 19, 0.12.2-watchtwr; previous saves and the Openland baseline remain compatible.

## 0.12.3 — Tower FPS
- When a hero reaches the observation platform with AI off, the same world is viewed from a first-person arcade camera, with a large centered illuminated reticle. A joystick steers the view, not the hero; pinch zoom or +/− buttons provide 1×–3× camera zoom. On desktop, mouse/arrows aim and a click or Space fires.
- The separate FIRE button fires one explicit virtual shot and consumes ordinary ammunition. Moving the view never fires; the reticle must intersect a fictional game enemy or nest, and rendered scenery may block the shot. AI on restores the prior third-person automatic tower mode; descending restores standard ground controls and camera.
- Existing watchtowers, connected world, save/progression and Android package/signature remain intact. Version code 20, 0.12.3-fpsscope.


## 0.12.4 — Rusuh FPS
- Direct screen drag steers the virtual first-person camera; a larger aiming joystick remains optional. Two-finger pinch adjusts zoom without rotating the camera, and dragging resumes without an input jump when the second finger lifts.
- Tap FIRE for one arcade shot or hold it to repeat at the equipped game's weapon cadence. The input remains captured during cooldown or reload and releases correctly on pointer cancellation, pause, AI toggle, or exit from the tower. Joystick and drag never fire on their own.
- The manual FPS reticle now interacts with the existing game destructibles: crates, barrels, fences, screens, vehicles and other props. Repeated building hits produce temporary bounded roof flame and smoke VFX (no gameplay fire propagation). Existing monster/nest combat and world collision remain.
- Android version code 21, 0.12.4-rusuhfps. Existing Openland and Watchtower save data remain compatible.
