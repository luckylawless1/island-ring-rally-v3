# Island Ring Rally v3

The third Island Ring Rally for the make.fun **best flight game** bounty: fly a piston prop plane over a tropical archipelago, thread glowing sky rings in order, keep a combo streak alive, share the sky with traffic and the sea with boats, and grease the landing on the island strip. Four sorties this time — a calm home circuit, a breezy two-island hop, a storm run past a smoking volcano, and a dusk night run on lit rings and a lit runway — each scored on rings, combos, landing quality, time and fuel saved, with bronze, silver and gold medals and a persistent best-scores table.

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/luckylawless1/island-ring-rally-v3/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/luckylawless1/island-ring-rally-v3/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

## Play it

The game is static files under `game/` — no build step, no network. Serve the folder with anything static, for example:

```
node serve.ts          # then open http://localhost:8080
```

or hand the entry in (copies `game/` + `screenshots/` to the output and writes `dossier.json`):

```
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

- **W / S** — throttle up / down
- **↑ / ↓** or **mouse drag** — pitch (pull back to climb)
- **← / →** or **mouse drag** — bank and turn
- **B** or **Space** — wheel brakes on the ground
- **P** — pause · **M** — mute · **R** — fly the sortie again

## What's in the game

- A hand-rolled software 3D renderer (no engine, no libraries): nine projected islands with beaches, palms, harbour huts and a striped lighthouse, a smoking volcano with a drifting plume, cloud layers you can fly through, boats on sea lanes, and a second aircraft flying its own circuit of the home island.
- A flight model with the disciplines that make flying interesting: a real stall that drops the nose, banked coordinated turns that bleed lift, gusting wind that carries the plane, fuel that burns with throttle, and landings judged on sink rate, speed, alignment and centreline.
- A combo system: thread rings cleanly and quickly to build a streak multiplier, with on-screen feedback for dead-centre passes and lost combos when a wingtip clips a ring.
- Four sorties with their own weather and light — day, breeze, a rain squall storm, and a night run where the rings glow, the runway edge lights burn and the lighthouse sweeps the dark.
- A results screen per sortie with a score breakdown and bronze/silver/gold medals, plus a best-scores table on the title screen that persists between visits.
- Full instruments: airspeed, altitude and vertical speed, a heading tape, an artificial horizon, fuel and throttle gauges, a wind readout and a live minimap with the traffic on it.
- Synthesised WebAudio sound — engine, wind, ring chimes that rise with your combo, touchdown thuds — with no audio files.
- Deterministic world generation from a seed, and staged `?shot=` scenes used to take the screenshots in `screenshots/` (real renders of the game's own code).

## Layout

- `main.ts` — the handover program (Node 22, standard library only)
- `serve.ts` — a tiny static server for local play
- `game/index.html` + `game/src/*.js` — the game: `world` (the archipelago, courses, traffic, boats, volcano), `physics` (flight model and weather), `render` + `render2` (the 3D renderer and its built objects), `hud` (instruments and screens), `input`, `audio`, `shots`, `config`, `random`
- `screenshots/` — four real renders of the game, one per sortie
- `vendor/makefun-game.ts` — the make.fun dossier library, copied from the competition kit unchanged

## License

MIT — see `LICENSE`.
