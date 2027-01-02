# Engineering handover · Sanitas Kart

Helder Ferreira is the author. All visible game labels and messages use European Portuguese (pt-PT). Primary targets are touch-operated iPhones in landscape and iPads, including offline Home Screen launches. Preserve simultaneous steering and acceleration. Keep all assets local. Start from the existing game and keep its save compatibility.

## Source map

These are classic browser scripts loaded in order at the end of index.html. They share globals. Moving a script to an ES module changes name visibility.

| File | Where to work |
| --- | --- |
| index.html, style.css | Screens, settings, podium, safe areas, HUD, sideways layout, steering wheel, pedal and item controls |
| engine.js | WebGL Renderer, GLSL, Geometry, transforms, roster, models, decorations, wheel meshes, track layouts, world generation, weather, spectators, castle and beach actors |
| worlds.js | Scenery and animated characters for Selva, Espaço, Império Romano and Natal, falling stars, rainbow road, crossing places |
| hazards.js | Rules, timing and drawing of things on the road: elephants, snakes, bananas, soldiers, falling columns, Christmas trees |
| physics.js | Wrapped distances, solid and ghost states, steering, speed, collision queues, landing, wheel roll and fork constraints |
| game.js | Persistence, update coordination, menus, audio, input, startRace, tickRace, renderRace, items, pickups, minimap, finishRace, podium and history |
| sw.js, manifest.webmanifest | Offline bundle, update lifecycle, installation scope and icons |

menu.mp3 and race.mp3 are the soundtracks. motor.mp3 supplies engine sound. cheer.wav and oh.wav are result sounds. smash.wav, thunder.wav, plop.wav and wind.wav accompany the four items. Web Audio also generates short cues. The active Apple icon is kart-180.png. The manifest uses kart-192.png and kart-512.png. The two older icon-* files are retained for completeness.

## Rendering

- Each vertex carries a surface material from MAT in engine.js. Set it with geometry.as(MAT.x) before adding shapes. It is stored as blue + 2*id in Geometry and moved to the colour's alpha byte by packMesh. The shader textures each material from one generated noise texture, so there are no image files.
- SUN is the single light direction for the sky, highlights and shadows. LIGHTS holds the light for each weather, the castle and the menus. Setting geom.env (buildTrack does) switches the renderer to that light.
- Shadows from the circuit are rendered once per track into a 2048 map and reused. Karts use a soft projected outline (drawKartShadow) plus a contact blob. The castle has baked torchlight instead (torchlight).
- makeLand returns ground(x,z), the height of the land beside the road. Place scenery with put or add ground() to its height. Hills are banked down to it. The castle floor stays flat.
- Small verge detail belongs in track.detail, which is skipped beyond 58 units. Renderer.tune lowers the resolution when a device cannot hold the frame rate.

## Behaviour and extension points

- The flow is splash → driver → garage → tracks → race → results → tracks. The renderer is custom WebGL. Character, kart and stage meshes are procedural. makeCharacter caches normal, sad and cheering poses separately. drawKart places rolling wheels and pivots the front pair. The podium uses the race canvas to draw the winners into separate portrait canvases.
- Thirteen entrants race from a random staggered grid. Driver IDs are array indices, with Xixi at 10, Nuvem de Peidinho at 11 and UniFeliz at 12. Append new drivers to roster. Update makeCharacter, the tears table, cheering arm geometry and the hammer hand offset. Keep IDs stable for imported saves. Check kart selection, AI appearance, results and every expression.
- Decoration IDs are indices into decor and are stored in saves, so only append. IDs 0–5 are built inside makeKart. From 6 on, add the builder to decorParts in the same order. Give each part its own spot so that every combination fits, and look at the kart with everything fitted. Releases before 2.4.0 reject saves containing IDs above 5, so a rollback build must keep the longer decor list.
- Track IDs in order are 0 Aeroporto, 1 Bolo, 2 Floresta, 3 Cidade, 4 Castelo Assombrado, 5 Praia, 6 Selva, 7 Espaço, 8 Império Romano and 9 Natal. Espaço and Natal set their own weather in tracks, so read it through trackWeather and trackForecast. Releases before 2.7.0 reject saves containing track IDs above 5, so a rollback build must keep the longer track list. Each supports 3, 4 or 5 laps. Extend tracks, layouts, hills and buildTrack together. Review index-based decorations, theme colours, map framing and actor generation. The preview stays still until dragged. Its near plane prevents flicker between road and terrain. Weather stops at the castle roof.
- Hazards live in race.hazards, which is null on tracks without them. They are stored as race progress and lane, run on race time and are placed with track.at. Only elephants are solid; the rest slow a kart once (dragUntil, dragCap). Columns always show a shadow before they land. Flying and shrunken karts pass freely. Opponents steer around hazards in hazardDodge. Characters in worlds.js are short cycles of ready-made meshes, one draw call each; keep it that way for iPhone frame rate.
- Distances are measured along a closed route. Negative progress is normal on the starting grid. Positive lane projects to the left from the chase camera. Use gap for wrapped separation. Use track.at(progress,lane) for world coordinates and roadPose for pitch. Keep pickup positions, shadows, effects and camera heights consistent with the hills. Hills change geometry without an automatic speed penalty.
- The castle race starts outdoors, crosses the moat into the castle, and comes out again before the finish. castleRoute derives the gates (castle.enter and castle.leave, in route distance) and the roof (castle.box) from the two places where the route crosses GATE_Z, so the route may cross that line only twice, on level road. track.geom holds everything outdoors and track.hall everything indoors, each with its own light, fog and weather. drawWorld draws only what the camera can see, and sceneLight moves karts between the two lights. Keep a new indoor object in castleWorld and a new outdoor one in castleGrounds.
- The castle fork spans progress 272–384 in each lap. Lane sign selects the gallery, positive for left and negative for right. Both sides advance along the same progress scale. The divider geometry depends on the straight at the far end of this particular layout. Review castleFork, forkWalls, traffic, separatePaths, item targeting, boxes, drops, minimap and camera together if the route changes.
- tickRace splits long frames into small steps. Time-limited effects use race time. Keep movement and rewards out of the rendering loop. The speed cap is 32 units/s and the HUD multiplies by 3.6. Contact, a slower kart ahead, sustained steering into the edge, lightning and projectile effects can reduce speed.
- Each racer can hold one random item. Another pickup replaces it. Boxes have a 1.25 s shared respawn delay and a per-driver lap check. The hammer shrinks and ghosts the target for 3 s. Lightning stuns for 1.4 s. The thrown giant poop caps speed for 2 s. The balloon flies for 4 s with one extra second of automatic acceleration. Opponents use items too.
- Weather is chosen at random from forecasts whenever the track page opens. In the poop weather, drawWeather draws distant falling poops as sprites and updatePoopRain keeps a few real ones that land near the player. A kart flattens them. They never change points or speed, and none fall under the castle roof.
- updateDrops awards 10 points once for each rival exhaust drop collected. Own drops, drops on the other route and pickups during flight do not score. Drops expire after 5 s. Points reset per race and are saved with the result. Finish order determines rank. Cancelling leaves no result.
- Other than the baseline tests, physical Safari timing, sound mix and thermal performance need device confirmation. In particular, retest contact near the split and merge, and switching between a cached Home Screen install and a new release. Previous Safari problems included redirected cached HTML and losing pedal input on toolbar resize.

## Data and releases

localStorage uses sanitas-kart-save. IndexedDB uses SanitasKart version 1, store game, key save. validSave, mergeSave and save manage the schema. History retains up to 500 records. Older entries can lack laps or points. Never clear browser storage as a routine update step.

1. Work locally on a copy or create a branch. Run node tools/test.cjs before and after the change. These tests evaluate the local game scripts with mocks, so review their setup when renaming functions.
2. Before releasing changed runtime files, choose a new numeric major.minor.patch version. Keep VERSION in game.js and sw.js aligned with the visible VERSÃO text and every versioned script and stylesheet URL in index.html. The offline worker checks these values. Add any new required files to its assets list and match the actual request URLs. Retest the offline suite if asset counts change.
3. For standalone hosting, serve the top-level game files together over HTTPS. GitHub Pages can serve main from / (root); .nojekyll makes it publish the files as they are. Keep paths relative and serve the canonical directory root directly with query strings supported. Serve JavaScript with a valid script MIME type and serve the manifest as application/manifest+json. Avoid long-lived caching of sw.js and HTML. Retain the current access restrictions if replacing the original deployment.
4. The worker downloads and checks the bundle, stores the page last, activates and removes older game caches. The client checks for a newer worker at startup, on reconnect and on resume. A pending reload waits until the race ends. An online URL with ?atualizar=2.7.0 bypasses the cached root for this release. The bare root is the offline entry point. Keep login pages and redirected responses out of the game cache.
5. Verify the release on a separate test origin, including an upgrade from a previous installation. The existing Sites project requires separate authenticated access. Deploy only on the owner's instruction. Keep the previous runtime for rollback and use a higher version when shipping a rollback so existing clients recognise it.
