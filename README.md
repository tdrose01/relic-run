# Relic Run

Follow Pico across eight islands. Each island has a Normal route and an Expert route, with 24 stars to earn in each mode.

[Play the game](https://tdrose01.github.io/relic-run/) or [open the map with Cinematic graphics](https://tdrose01.github.io/relic-run/?quality=cinematic).

## Graphics

Open **Pause → Graphics** on any of the eight islands to choose a preset. The browser remembers your selection separately from your control preferences and saved runs.

| Preset | Rendering |
| --- | --- |
| Auto | Adjusts resolution and the rate of water reflections in response to frame time. |
| Cinematic | Uses a larger rendering budget, higher-resolution shadows and live reflections on every frame where there is water. |
| Performance | Uses smaller buffers and draws reflections from the skyline to save GPU time. |

All three use scanned rock, bark and paving materials, atmospheric light scattering and animated scenery. The game runs in the browser using Three.js and WebGL 2. Each island loads only the terrain maps it uses. Links with `quality=cinematic`, `quality=auto` or `quality=performance` select that preset and carry it through the campaign.

## Expert trials

Select **Expert** on the world map or [open the Expert campaign](https://tdrose01.github.io/relic-run/?mode=expert). Both modes share your controls and keep separate stars, coins and checkpoints.

- Follow the turquoise arrows through the open side of each stone gate. Line up before you roll.
- Jump the missing planks on broken bridges and steer back to the centre before landing.
- Fly through at least two of three rings on Sunspire Ridge and three of four on Coral Reach. Frostspire and Eclipse Crown require every ring. If you miss the target, you lose a heart and return to the flag with your collected rings.
- Each island starts with three hearts. Losing all three restarts that island. Stars you already earned stay on the map.

Earn one star for finishing and another for collecting every coin. In Normal, keeping all three hearts earns the third star. In Expert, finish within the island's par time without taking a hit or retrying a section. The clock starts when you move, stops during a pause and resumes from your saved time at a flag. Going over par still lets you finish. The map shows your fastest clean run on each island.

## Play locally

Serve the game with Python 3 from the root of this repository.

```sh
python3 -m http.server 3000 --bind 127.0.0.1 --directory docs
```

Open [the world map](http://127.0.0.1:3000/) in a browser with WebGL 2. Use **Practice** to rehearse a jump and roll, or select any island on the map.

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys | Drag the left stick |
| Walk | Hold C while moving | Move the stick gently |
| Jump | Space | Jump |
| Roll | E or Shift | Roll |
| Look around | Drag, scroll to zoom and press Q to center | Drag, pinch while still and double-tap to center |
| Glide | Run off a wing mark, then steer with A and D | Run off a wing mark, then steer with the stick |
| Pause | P or Esc | Pause |

The pause menu lets you remap Roll or turn on Auto-roll. On Android, open the game in Chrome and tap the upper-right fullscreen button. Starting fullscreen on the map keeps it active as you open a level.

The game stores progress and control preferences in your browser on the current site. A different browser or site address has its own saves.

## Publish with GitHub Pages

The `docs/` directory contains the complete static game. In **Settings → Pages**, choose **Deploy from a branch**, select the branch containing your release and **/docs**, then save. This repository currently publishes from **release/relic-run**. GitHub publishes the site at the address shown in Pages. The game uses relative paths so it also works below a repository subpath.

## Credits

- [Explorer model and movement references](docs/expedition/credits.txt)
- [Poly Haven terrain scans and CC0 credits](docs/terrain/credits.txt)
- [Three.js license](docs/three-license)
- [Outfit typeface license](docs/ofl)

## Verify a release

Run `python3 tests/check_site.py` to check local files, links and versioned assets. Pass `--url` followed by the published project URL to compare every served file against the checkout.

With the local server running, run the browser tests from another terminal. They check touch fullscreen, rotation, and the return to the world map, then open all eight chapters and practice.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 tests/browser.py
python3 tests/expert.py
```

The Expert test drives the game with simulated touch and keyboard input. It checks clean runs against par, coin placement, missed flights, depleted hearts, chapter transitions and separate saves. Both browser tests accept a published site URL as their first argument.

## Graphics checks

The eight WebGL islands share the lighting passes in `docs/light.js`. They use half-float color when available, with an 8-bit fallback. The browser's reduced-motion preference disables the peripheral running blur. Practice uses the direct renderer.

Run the following command with the local server running to capture the eight running views and four glides. The test checks for JavaScript and shader errors. It uses a fixed timestep and starts each glide just before takeoff, so the images are for visual review and do not measure playing speed.

```sh
python3 tests/graphics.py
python3 tests/lighting.py --quality cinematic --output ../island-views
```
