# Gaple Barudak — Anti-Slop Design Direction

## Visual Direction
Inspired by **Higgs Games Island** & **Domino Gaple ZingPlay**:
- **Palette**: Sunlit tropical lagoon (`#2f9b8c` -> `#0f4438`), warm carved teak & mahogany wood (`#c88d55` -> `#4f2810`), crisp cream cards (`#fff3cf` / `#f8e5b5`), vivid amber-gold 3D bevel CTAs (`#ffea66` -> `#e87a00`), emerald 3D CTAs (`#5ef07e` -> `#14913c`), and bright jade felt (`#51c28e` -> `#207958`).
- **Typography**: `Fredoka` for chunky 3D-friendly titles, `Nunito` (700-900) for clear mobile game UI copy, `JetBrains Mono` for codes, timers, and counters.
- **Asset Purity**: Strictly zero Unicode emoticons in HTML, CSS, or JS. Every avatar uses stylized 3D character artwork (`assets/avatar-*.jpg` / `.svg`) and every UI icon uses unified filled-duotone 3D-shaded custom SVG icons.

## Anti-Slop Rules
- **Unclipped Glow**: Hand containers (`.my-hand`, `.hand-zone`, `.player-dock`) must keep `overflow: visible` with generous padding so playable card halos fade smoothly without clipping.
- **Hold-to-Peek Card Counter**: Pip counters `0..6` show remaining tile breakdown only while pressed and held (`pointerdown` -> `pointerup`).
- **Drag-Only Dual-End Placement**: When a tile matches both ends, no manual button bar is shown; players drag directly to Left or Right drop zones.
- **Frameless Circular In-Game HUD**: Player avatars sit directly over the felt in ornate circular gold medallions with clean shadowed names and coin pills (zero dark rectangular card wrappers).
- **Minimal Copy**: Eliminate redundant hints, subtitles, and avatar captions. Keep copy casual Indonesian (`Gaple Barudak`, `Main Gaple bareng waluh, di mana saja!`).

## Delivery Gate Checklist
- [ ] Zero Unicode emoticons in `index.html`, `css/style.css`, and `js/*.js`.
- [ ] Zero `localStorage` or `sessionStorage` in `js/*.js`.
- [ ] `.my-hand` uses `overflow: visible`.
- [ ] `Gaple Barudak` & `waluh` branding present; `#side-choice-bar` & `#drag-hint-pill` removed.
- [ ] `node --check` passes on every JS module and all assets return HTTP `200`.
