# Relic Run

Follow Pico across eight islands and earn up to 24 stars. Swing across Coral Reach, glide through the northern lights at Frostspire and dodge fire vents at Eclipse Crown. Earn up to three stars per level by finishing the route, collecting every coin and keeping all three hearts.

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

The `docs/` directory contains the complete static game. In **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/docs**, then save. GitHub publishes the site at the address shown in Pages. The game uses relative paths so it also works below a repository subpath.

## Credits

- [Explorer model and movement references](docs/expedition/credits.txt)
- [Three.js license](docs/three-license)
- [Outfit typeface license](docs/ofl)

## Verify a release

Run `python3 tests/check_site.py` to check local files, links and versioned assets. Pass `--url` followed by the published project URL to compare every served file against the checkout.

With the local server running, run the browser tests from another terminal. They check touch fullscreen, rotation, and the return to the world map, then open all eight chapters and practice.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 tests/browser.py
```

The browser tests also accept a published site URL as their first argument.
