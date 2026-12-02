# Crown Climb

A pixel-art vertical charge-jump platformer in the spirit of *Jump King*, built from scratch in TypeScript, HTML5 Canvas 2D and the Web Audio API. No game engine.

**Play:** https://danish-crown-climb.netlify.app/
**Source:** https://github.com/AbubakarMatte11/Crown-Climb

Hold jump to charge, release to leap, and climb 10 floors to claim the crown. There is no air control, so every fall is yours to keep.

---

## Features

- **Deterministic physics.** The game runs on a fixed 60 Hz timestep, so jump arcs are the same on 60, 120, 144 and 240 Hz displays. The same simulation code also runs on the server to check leaderboard runs.
- **Charge jump.** Hold to squat and charge (it releases on its own at full charge). You cannot steer in the air. Walls bounce you back, 45° slopes slide you down, and long falls splat-stun you.
- **10 hand-built floors**, each a themed scene where the platforms are part of the scenery: Wrecked Galleon, Frozen Bastion, Sunken Temple, Clockwork Tower, Cliffside Village, Storm Bridge, Snowcap Pass, Bell Cathedral, Crystal Caverns and Sky Gardens (the crown). Difficulty rises steadily and each floor introduces one idea. Design notes: [docs/research](docs/research).
- **Two physics presets:**
  - **Crown**: the original Crown Climb feel, with snappy, shorter arcs.
  - **Classic**: the genre's classic charge jump, with floatier, longer sideways leaps.
- **Mirror Tower (NG+).** Unlocks after you reach the summit once.
- **Settings menu.** Audio sliders, reduced motion, high contrast, HUD size, pixel-perfect scaling, key remapping, touch layout, ghosts, assist options and player name.
- **Assist options.** Game speed down to 50%, no splat stun, and toggle-to-charge. Assisted runs are marked and kept off leaderboards.
- **Personal bests.** Split deltas for each floor, best time, jumps and falls for each preset and mode, plus lifetime totals.
- **Victory card.** A shareable 1200×630 image of your summit run.

### Tiles and blocks

| Char | Block | Behaviour |
| :--- | :--- | :--- |
| `#` | Stone | Ordinary wall and floor |
| `I` | Ice | Slippery: you keep your momentum and slide after landing |
| `S` | Snow | Cushions falls, but you cannot walk in it |
| `/` `\` | Slopes | 45° ramps that slide you down |
| `B` | Slime | Bouncy green slime: landing on it bounces you, and charge-jumping off it launches you much higher |
| `<` / `>` | Moving belts | Conveyors that carry you left or right while you stand or charge on them |
| | Wind | Some floors have wind that curves your jumps |

The game is deliberately simple. Earlier experiments (decoy and hidden blocks, portals, relics, one-way ledges, crumble blocks, gear blocks and updrafts) have been removed, along with the level editor, the developer mode/panel and Floor Select.

### Saving

- Your progress (position, floor, timer, jumps and falls) saves to `localStorage` **every time you land, every 2 seconds and when the tab closes**. Refreshing the page will not undo a fall.
- Each run stays locked to the physics preset and mirror mode it started with. Changing these in Settings starts a **new run**.
- Settings (`crown_climb_settings_v1`) and personal records (`crown_climb_records_v1`) are stored apart from the run save.

---

## Controls

| Input | Action |
| :--- | :--- |
| `A` / `D` or `←` / `→` | Walk, or aim while charging |
| `Space` / `W` / `↑` | Hold to charge, release to jump |
| `Esc` | Pause menu (resume, settings, save, reset run, title) |
| **Gamepad** | Left stick or D-pad to move. Bottom face button (A / Cross) to charge and jump. Start to pause |
| **Touch: buttons** | On-screen left, right and jump buttons. Size, opacity and left-handed layout are adjustable |
| **Touch: drag** | Press and drag to aim and charge, then let go to jump |

You can rebind the keyboard keys under **Settings → Controls**. Haptics and auto-fullscreen are optional on touch devices.

---

## Multiplayer

- **Rooms.** Host a room and share its code, or join a friend's room. Connections are peer-to-peer over WebRTC (PeerJS).
- **Races.** Everyone starts together on the same tower and preset. The first player to the crown wins.
- **Emotes.** Send quick emotes that appear above your knight.

## Global leaderboard and ghosts

- Finished, unassisted runs can go on a global leaderboard served by **Netlify Functions** and stored in **Netlify Blobs**. The server replays each submitted run with the shared simulation code to check it.
- **Ghosts:** race a translucent replay of your personal best or of the global #1 run (Settings → Ghost).

## Teleport (the only cheat)

Type `goto` while playing to open a coordinate teleport. Any run that uses it is marked **unranked** and cannot be submitted to the leaderboard.

---

## Run locally

```bash
git clone https://github.com/AbubakarMatte11/Crown-Climb.git
cd Crown-Climb
npm install

npm run dev      # Vite dev server at http://localhost:5173
npm run build    # Type-check and build the production bundle into dist/
npm test         # Run the test suite
npm run verify   # Run the full check (types, tests, build)
```

To test the leaderboard functions locally, use the Netlify CLI (`npx netlify dev`).

## CI and deploy

- **GitHub Actions** (`.github/workflows/deploy.yml`) runs `npm ci`, `npm run build` and `npm test` on Node 22 for every push and pull request.
- **Netlify** hosts the live site and the serverless functions.
- A GitHub Pages deploy is also available, but it only runs when triggered by hand (`workflow_dispatch`).

## Tech stack

- TypeScript in strict mode
- HTML5 `<canvas>` 2D rendering (480×352 virtual resolution, with optional pixel-perfect integer scaling)
- Web Audio API for synthesized sound
- PeerJS for multiplayer
- Vite for the dev server and builds
- Netlify for hosting, Functions and Blobs
