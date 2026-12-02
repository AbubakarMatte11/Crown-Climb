# Genre reference: charge-jump physics

Research notes on how the classic charge-jump climber (Jump King, Nexile 2019) behaves, used to tune
Crown Climb's **Classic** preset. We match mechanics and feel only; levels and art are original.

Main source: [jumpking-rl](https://github.com/TranBaDat2607/jumpking-rl), a tick-exact port of the
decompiled game, which reproduces three recorded speedruns frame for frame. Its constants match
[jump-king-parabole](https://github.com/qequ/jump-king-parabole) and [JumpKing3DS](https://github.com/karllimjuco/JumpKing3DS).
Block behaviour is from the [workshop docs](https://teamnexile.github.io/jk-workshop-docs/level-making/blocks)
and [JumpKingPlus](https://jumpkingplus.github.io/workshop/docs/modding/hitboxes).

## Frame and units
- Screen 480×360 px; collision grid of 8 px cells (60×45). Fixed 60 Hz step, velocities in px/tick.
- Hitbox 18×26 px. Camera cuts instantly to the screen containing the hitbox centre.
- Tick order: wind → move X + resolve → move Y + resolve → gravity → ice/sand → input (jump impulse
  applied after the body step, so the first airborne tick moves by the full jump speed).

## Numbers (game units → Crown Climb units at 60 Hz)
| Quantity | Game | Ours |
|---|---|---|
| Gravity | 0.2571429 px/tick² | 925.7 px/s² |
| Full jump vy | 8.742858 px/tick (= 34·g) | 524.6 px/s |
| Jump vx | 3.5 px/tick, not scaled by charge | 210 px/s |
| Walk | 1.5 px/tick, instant | 90 px/s |
| Terminal fall | 10 px/tick | 600 px/s |
| Charge | 36 ticks (0.6 s), power = n/36, auto-release | 0.6 s |
| Wall bounce | vx ×= −0.5, vy kept | 0.5 |
| Ceiling | vy = 0, vx ×= 0.5 | same |
| Splat | landing tick started at terminal speed (≈191 px of fall) | same rule |
| Splat recovery | 0.5 s grounded stun, then wait for any input | same (+ auto-recover after 3 s) |
| Ice | friction 0.1, accel 0.2 px/tick²; landing keeps jump vx | 360 / 720 px/s², keep 100% |
| Snow | no walking; power ≤ 0.2 does nothing; power < 0.3 raised to 0.3 | same |
| Wind | vx += 0.1·w(t) px/tick², trapezoid, period 12.8 s | 300 px/s² peak (phase cycle) |

Derived arcs: full jump apex ≈ 153 px, 70 ticks of air, 245 px sideways at the same height.

## Rules implemented in Crown Climb
1. Move first, then apply gravity (correct apex height).
2. Splat when the landing tick began at terminal speed (not by distance).
3. Ceiling bonk stops upward speed and halves sideways speed.
4. Charging and landing on normal ground zero horizontal speed; walking has no acceleration.
5. Direction is read at release, with a 4-tick buffer for a direction just let go.
6. Jump needs a fresh press; a press held from mid-air starts charging on the landing tick.
7. Snow minimum-power rule; ice keeps momentum and the jump adds to it.
8. Power is quantised per tick (60 Hz fixed step).

## Not adopted (yet)
- 18×26 hitbox (we keep 16×24 on a 16 px grid).
- Water, sand, low-gravity zones; side teleports; camera "rise gate" in the air.
