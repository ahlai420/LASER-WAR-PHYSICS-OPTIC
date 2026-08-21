# Laser War: Tactical Optics

Turn-based laser strategy. Move prisms, bend the beam, destroy the enemy generator
before it destroys yours.

## Run locally

```bash
npm install
npm run dev
```

The Gemini API key is **optional** — it only powers AI taunt lines and the
"Tactical Intel" tip. Without a key the game runs fully offline on built-in
strings and never touches the network. To enable it, set `GEMINI_API_KEY` in
`.env.local`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on :3000 |
| `npm run build` | Production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Game rules: firing, lethality modes, movement, scoring, AI, reducer (37) |
| `npm run test:optics` | Physics: critical angle, Snell, Fresnel, TIR, retroreflection (41) |
| `npm run test:ui` | Headless jsdom playthrough and audio settings (25) |
| `npm run balance` | Self-play simulation reporting win rates per difficulty |

## Layout

```
types.ts                 Shared types + LASER_RULES tuning switches
services/gameLogic.ts    Pure rules: board setup, laser tracing, movement, scoring
services/aiEngine.ts     Strategic opponent (pure; returns a plan, applies nothing)
services/audio.ts        Single shared AudioContext
services/geminiService.ts Optional flavour text, SDK loaded on demand
state/gameReducer.ts     All game state in one reducer
data/flashcards.tsx      Story / briefing / physics card content (EN + BM)
components/              Presentational pieces, board, sidebar, modals
App.tsx                  Turn orchestration only
```

## Optics — real, continuous, and asymmetric on purpose

The beam is a genuine ray traced against the actual faces of each prism, obeying
Snell's law and the Fresnel equations. Total internal reflection is not
hard-coded anywhere; it falls out of the maths when the transmitted angle has no
solution. Pieces stay on the 8×8 grid; only the light is continuous.

```
n_air = 1.00   n_glass = 1.50   θc = arcsin(1/1.50) = 41.81°
```

Three behaviours a student can discover, all verified by `npm run test:optics`:

| Where the beam enters | What happens inside | Result |
| --- | --- | --- |
| Perpendicular into a **leg** | Meets the hypotenuse at 45°, past θc → **TIR** | Exact **90°** turn, **92.2%** power, chainable |
| Perpendicular into the **hypotenuse** | Both legs at 45° → **TIR twice** | **Retroreflected 180°** — it comes back at you |
| 45° into the **hypotenuse** | Refracts in to 28.13°, hits a leg at 16.87° (below θc) → refracts out | Deviated **25.81°**, **91.1%** power, off-axis |

**Refraction is not weak — it is unaimable.** Measured transmission is 92.2% for
the TIR path and 91.1% for the refraction path. Effectively identical, so
"refraction destroys the beam" would be teaching something false. What makes TIR
the useful mechanism is that it reflects 100% at the interface and turns the beam
by exactly a right angle, so bounces can be aimed and chained. Refraction throws
the beam onto an angle that fits no row or column.

The game shows this rather than asserting it: on-axis beam segments are drawn
solid in 633nm red, deviated segments dashed in cyan, and every shot reports its
reflection count, refraction count and surviving power.

### Lethality modes

Set on the title screen.

- **Physical** (default) — any beam arriving with power can breach a core,
  including a lucky refracted one. This is what real optics does.
- **Classroom** — only a beam still running along a row or column is lethal.
  Refraction disqualifies the shot. Use this when the lesson has to be enforced
  for marking.

## Difficulty

| Setting | In game | Behaviour |
| --- | --- | --- |
| EASY | RECRUIT | Random moves, random aim |
| NORMAL | VETERAN | Traces the beam; misjudges its aim ~40% of turns |
| HARD | ACE | Traces every shot, defends its own core, never fumbles the aim |

Measured over 300 simulated games per pairing (`npm run balance`): HARD beats
NORMAL about 66% of the time, NORMAL beats EASY about 92%, and same-level
matches sit near 50%, so neither side has a first-mover runaway.

## Sound and music

Everything is drop-in — no code changes needed. Put files here and they are used
automatically; anything missing falls back to a built-in synthesised sound, so
the game always has audio.

| File | Used for | Supplied |
| --- | --- | --- |
| `public/bgm.mp3` | Background music, loops during a match | yes |
| `public/sfx/laser.mp3` | Firing the laser | yes |
| `public/sfx/hit.mp3` | Beam striking a beam dump | yes |
| `public/sfx/explosion.mp3` | Generator breached | yes |

Open the **Audio** panel in game to set effects and music levels separately and
to preview each sound. Sounds coming from a file are marked with a file icon.

`.wav` and `.ogg` also work for the effects. The dice roll is synthesised only.
Keep effects short — under ~1s for laser and hit, under ~2s for the explosion.

**Effects and music have separate volume sliders**, in the audio panel on the
sidebar (speaker icon). Each sound has its own preview button so you can set the
level without firing a shot, and the panel shows which sounds are coming from
your files rather than the built-in fallbacks. Levels are remembered between
sessions.

Custom files are usually mastered near full scale while the synthesised
fallbacks peak around 0.2, so every file you supply is **peak-normalised on
load** to sit at a matched loudness. That is why dropping in an MP3 no longer
makes the effects deafening. If one file is still off, nudge it with `SFX_TRIM`
at the top of `services/audio.ts`. Browsers block audio until the user
interacts with the page, so the first click anywhere unlocks it.

## Design

Direction: **instrumented optical bench**. The board is an anodised aluminium
breadboard with mounting holes and engraved coordinates; pieces are lab hardware
(a prism, a beam dump, a 633nm laser head on a kinematic mount, a power core).
Saturation is reserved for light, so the beam is always the brightest thing on
screen.

Type is Saira Condensed for engraved panel labels, IBM Plex Sans for prose, and
IBM Plex Mono with tabular figures for every readout. All three are bundled from
`node_modules`, and Tailwind is compiled at build time, so **the game runs with
no internet connection.**

The signature element is the **goniometer**: selecting a prism opens a rotation
stage marked with the 41.81° critical angle, so the threshold the game turns on
is visible while the angle is being set.

## Credit

Edit `data/credits.ts` to change the attribution shown on the title screen, the
briefing footer and the engagement report.
