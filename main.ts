// Island Ring Rally v3 — handover program (Node 22, standard library only).
//
// The game itself is the static folder game/ next to this file: plain HTML and
// ES modules, no build step, no network. This program hands it in the way the
// make.fun flight-game bounty asks: it copies game/ and screenshots/ into the
// output directory and writes dossier.json there using the kit's vendored
// dossier library.
//
//   node serve.ts                                  play locally on :8080
//   MAKEFUN_OUTPUT_DIR=out node main.ts            hand the entry in locally

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Caps mirror the scorer's gate: dossier text budget, at most 4 screenshots of
// at most 256 KiB each, and the game tree limits.
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
