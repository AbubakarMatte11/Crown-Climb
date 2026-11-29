# 👑 Crown Climb

> **A punishing, pixel-art vertical precision platformer inspired by *Jump King* — built 100% from scratch in TypeScript, HTML5 Canvas 2D, and Web Audio API with zero game engines.**

### 🎮 [Play Live in Your Browser → https://danish-crown-climb.netlify.app/](https://danish-crown-climb.netlify.app/)

No downloads, no plugins — just open the link, hold `Space` to charge your leap, and climb five unforgiving floors to claim the crown.

---

## ✨ Features

- **Zero-Engine Custom Physics:** Locked **60Hz fixed-timestep accumulator loop** so jump arcs behave identically on 60Hz, 120Hz, 144Hz, and 240Hz monitors.
- **Authentic Charge-Jump Mechanics:** Hold Jump to squat and charge (auto-releases at max charge), with **zero mid-air steering**, crisp **wall bounces**, **45° slope sliding**, and **fall splat stun**.
- **5 Distinct Vertical Floors & Biomes:**
  1. **Floor 1 — Stone Dungeon:** Flickering torches, stone arches, and deep **Snow** pads that cushion falls (you cannot walk in snow — only aim and leap out).
  2. **Floor 2 — Mossy Cavern:** Hanging vines, wall-bounce shafts, and 45° slope pyramids.
  3. **Floor 3 — Frost Ridge:** Slippery **Ice** ledges that preserve landing momentum and keep you sliding while charging.
  4. **Floor 4 — Stormwall Pass:** A 4-phase alternating **Wind** cycle (`Left → Right → Calm → Right → Left → Calm`) that curves your jump mid-air.
  5. **Floor 5 — Starlit Summit:** Twinkling night sky, moonlit slopes, and the Golden Crown.
- **Procedural Pixel Sprites & Web Audio Synth:** Custom 8-frame `24×24` knight spritesheet and retro 8-bit sound effects synthesized natively via `AudioContext`.
- **Unforgiving Autosave:** Progress (`x, y`, screen index, timer, jumps, and falls) auto-saves to `localStorage` on every landing — refreshing the tab won't undo a fall.
- **Full Pause Menu:** Press `Esc` anytime to pause the timer, toggle SFX, save manually, reset your run, or return to the title screen.

---

## 🕹️ Controls

| Key | Action |
| :--- | :--- |
| `A` / `D` or `←` / `→` | Walk left / right (or aim while charging / standing in snow) |
| `Space` / `W` / `↑` | Hold to charge jump, release to leap (auto-releases at 100%) |
| `Esc` | Open Pause Menu (Resume, Sound Toggle, Save, Reset Run, Title) |

<details>
<summary><strong>🧪 Secret Testing / Cheat Codes</strong></summary>

While playing, type either code directly on your keyboard:
- `goto` — Opens the in-game Teleport modal (enter exact `x, y` coordinates or a floor shortcut like `f1`–`f5`).
- `coords` — Toggles live `(X, Y)` player coordinates in the HUD.

</details>

---

## 🏗️ Architecture

```text
src/
├── main.ts                       # Game screens (Title, Playing, Paused, Teleport, Victory)
├── config/
│   └── constants.ts              # Single source of truth for resolution, physics & biome tuning
├── engine/
│   ├── GameLoop.ts               # 60Hz fixed-timestep accumulator loop
│   ├── InputManager.ts           # Action-mapped keyboard state + blur/scroll protection
│   ├── SoundManager.ts           # Procedural Web Audio API synthesizer
│   ├── SpriteSheet.ts            # Frame slicing & horizontal flipping
│   ├── Animator.ts               # Clip-based animation state timer
│   └── SaveManager.ts            # Versioned, validated localStorage persistence
└── game/
    ├── Player.ts                 # 6-state FSM + axis-separated AABB & 45° slope physics
    ├── TileMap.ts                # Grid queries, surface types & viewport-culled rendering
    ├── WindSystem.ts             # 4-phase alternating wind forces & animated wind streaks
    ├── SceneryRenderer.ts        # Per-floor procedural pixel backgrounds
    ├── Camera.ts                 # Instant screen-by-screen vertical snapping
    ├── PauseMenu.ts              # Keyboard-navigable pause overlay
    ├── CheatManager.ts           # Secret key buffer & coordinate parser
    ├── createKnightSpriteSheet.ts# Procedural 8-frame 24×24 knight strip
    └── testTower.ts              # 5-screen (110×30) vertical tower layout

🛠️ Tech Stack
Language: TypeScript (strict mode)

Rendering: Native HTML5 <canvas> 2D API (480×352 virtual resolution, pixel-perfect scaling)

Audio: Native Web Audio API

Build & Dev Server: Vite

Hosting: Netlify

💻 Run Locally
Bash
# 1. Clone the repository
git clone [https://github.com/YOUR_USERNAME/YOUR_REPO.git](https://github.com/YOUR_USERNAME/YOUR_REPO.git)
cd YOUR_REPO

# 2. Install dependencies
npm install

# 3. Start the local dev server (http://localhost:5173)
npm run dev

# 4. Build and preview the production bundle
npm run build
npm run preview
