# After Hours Loft, Natural Study Doorway & Packet Slayer Implementation Plan

**Goal:** Replace the freestanding study door and flat unlit hobbies hall with a natural architectural doorway and warm lit personal loft ("After Hours" den) featuring game making, a flagship typing monster-slayer game (`Packet Slayer`), upgraded Poker with chips/stakes, and polished Badminton.

**Architecture:** All 3D improvements stay in pure Three.js procedural geometry and canvas textures (`js/clubhouse-rooms.js`, `js/clubhouse-objects.js`, `js/clubhouse-scene.js`, `js/study-navigation.mjs`) so `assets/desk/` keeps its exact 6-file / <2 MB budget. `Packet Slayer` follows the existing pure-engine + thin-DOM-mount pattern (`js/games/arcade-engine.mjs` + `js/games/arcade.js`) alongside Poker and Badminton.

**Tech Stack:** Vanilla ES modules, Three.js, HTML5 Canvas 2D, CSS custom properties, Node unit tests, Python Playwright acceptance tests.

## Global Constraints
- Zero em-dashes (`—`) or en-dashes (`–`) in any HTML file (`scripts/validate-site.mjs`).
- `assets/desk/` must remain exactly 6 files under 2 MB.
- Preserve existing keyboard/touch accessibility, `prefers-reduced-motion`, CSP (`netlify.toml`), no-JS fallback, and lazy 3D loading (no `/assets/desk/` requests before user intent).
- Keep existing door pick labels (`"Explore my hobbies"` / `"Back to my study"`), Poker controls (`#your-hand button`, `#poker-draw`, `New hand`), and Badminton controls/data attributes intact so acceptance suites remain compatible.

## Tasks
1. **Packet Slayer Engine & UI (`js/games/arcade-engine.mjs`, `js/games/arcade.js`, `scripts/test-arcade.mjs`)**: Pure frame-rate independent typing monster-slayer simulation + expressive Canvas 2D renderer with auto-lock targeting, laser/spark hits, knockback, combos, EMP shockwave, multi-word bosses, WPM/accuracy/high-score, mobile keyboard support, and unit tests.
2. **Poker Stakes Upgrade & Badminton Polish (`js/games/poker.js`, `js/games/badminton.js`, `css/clubhouse.css`, `css/entry.css`)**: Add 500-chip bankroll, stake selector (`25/50/100/All-in`), pot display, win streaks, and payout bonuses to Poker; fix Badminton heading spacing and add shuttle trail + smoother pointer play.
3. **Natural Study Doorway & Warm After Hours Loft (`js/clubhouse-rooms.js`, `js/clubhouse-objects.js`, `js/study-navigation.mjs`, `js/clubhouse-scene.js`)**: Replace freestanding teal door with recessed plaster wall niche + slightly ajar walnut door spilling warm amber floor light; rebuild hobbies room with `MeshStandardMaterial`, oak floor, dusk loft window, warm lamp point lights, grounded cutaway plinth, Game-Making & Indie Arcade corner (`arcade`), Card Lounge (`lounge`), Badminton gear corner (`badminton`), and Compact Gym (`gym`) with zero duplicate wall signs.
4. **Integration & Copy (`index.html`, `js/desktop.js`, `js/clubhouse.js`, `css/entry.css`)**: Register `#arcade` section and desktop app, update `#play` and `#about` (highlighting game making), restyle `.activity-marker` as sleek minimal discovery pins for all 4 corners, and update cache-bust query strings.
5. **Preview Capture & Full Verification**: Re-capture `images/office-door-20261031.webp` from the updated 3D study scene so static preview matches live WebGL seamlessly, update/expand Playwright tests (`scripts/test-room-view.py`, `scripts/test-clubhouse.py`), run all validators/unit/Playwright suites, visually inspect every new screenshot, and push live.
