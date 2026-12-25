# World War: The Ultimate Political Showdown

A satirical 2.5D fighting game that runs in the browser. TypeScript, Three.js, WebGL 2. 26 fighters, six arenas, five modes.

## Run it

Needs Node 20 or newer.

```bash
cd world-war
npm install
npm run dev
```

Open the address it prints (normally http://localhost:5173). For a production copy:

```bash
npm run build
npm run preview
```

Some hosts refuse `.glb` files. For those, `npm run build:embedded` writes `dist-embedded/`, the same game with the
models stored as text glTF (`.json`).

`dist/` is static. Put it on any web host; it works from a subfolder. It has to be served over HTTP, so opening `index.html` from disk will not work.

A current Chrome, Edge, Firefox or Safari with hardware acceleration is required.

## Controls

| Action | Player 1 | Player 2 | No numpad | Controller |
| --- | --- | --- | --- | --- |
| Move, jump, crouch | W A S D | Arrows | Arrows | Stick or D-pad |
| Light punch | F | Num 1 | M | X |
| Heavy punch | G | Num 2 | , | Y |
| Light kick | H | Num 3 | . | A |
| Heavy kick | J | Num 4 | / | B |
| Block (hold) | R | Num 5 | L | LB |
| Special | T | Num 6 | ; | RB |
| Ultimate | Y | Num 0 | ' | RT |
| Enhanced special | E | Num . | P | LT |

Everything can be remapped in Settings, Controls. Esc pauses. Touch controls appear on phones and tablets.

- Special with no direction, forward, down or back gives different moves. The Move List shows each fighter's set.
- Enhanced special: direction + E. Costs one energy segment.
- Ultimate: needs all three segments.
- Down + heavy punch launches. Down + heavy kick sweeps.
- Light punch + light kick throws. Hold back for the other side. Press the same pair to escape a throw.
- Hold block, then heavy punch: counter.
- Double tap a direction to dash.

## Modes

- **Arcade**: seven rivals, then a legend.
- **Versus**: against the CPU (four difficulties) or a second player on the same machine.
- **Training**: endless health and energy, input history, frame data, five dummy behaviours.
- **Survival**: one health bar, 18% back after each win.
- **Collection**: every fighter in 3D, with records and unlock targets.

Wins against the CPU unlock ten more fighters, at 3, 5, 8, 12, 16, 20, 25, 30, 40 and 50 wins. Progress, controls and settings live in `localStorage`.

## The cast

The modern politicians are invented caricatures with parody names. Names, bios and quotes are plain data in `src/data/fighters.ts`. The historical fighters use their real names. The dictator is written as a buffoon and carries no insignia, slogans or symbols.

## How it is put together

| Folder | Job |
| --- | --- |
| `src/combat` | Fixed 60 Hz simulation. No rendering, no DOM, runs in Node |
| `src/anim` | Authored poses, move clips and per-fighter signatures, IK solver shared by the simulation and the renderer |
| `src/ai` | CPU opponents. They see the screen through a delay and never read input |
| `src/data` | Fighters, normals and special move templates |
| `src/render`, `src/fx`, `src/scene` | Engine, materials, reflections, particles, camera |
| `src/arenas` | One file per arena, loaded on demand |
| `src/ui`, `src/modes` | HUD, screens, match and mode flow |
| `src/input`, `src/audio`, `src/progression` | Devices, sound, saves |
| `tools` | Offline asset builders (Python): fighters, crowd, audio, portraits |

Hits come from the solved positions of the striking limb and the opponent's body, so what you see touching is what connects.

`npm test` runs the simulation, progression, AI and balance checks. The finished assets are already in `public/assets`; the tools are only needed to change them.

## Performance

Four presets, plus dynamic resolution that lowers internal resolution before anything else when frames run long. Turn on "Show frame rate" in Settings to see frames, draw calls and triangles.

## Credits

Base human meshes and motion capture: Microsoft Rocketbox (MIT). Fonts: Cinzel and Oswald (SIL OFL). Announcer: CMU Flite. Full notices in `public/THIRD_PARTY.txt`. Music, effects, textures and shaders are original.
