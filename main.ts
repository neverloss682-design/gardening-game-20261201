// Sunnybrook Garden — make.fun entrypoint (Node 22, standard library only).
//
// The game is the static files under game/ (index.html + game.js, plain canvas,
// no network). This program copies game/ and screenshots/ beside this file into
// the output directory and writes output/dossier.json with the vendored make.fun
// library, the summary the judge reads. It never runs the game and never writes
// anywhere except the output directory.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// (no arguments, no env: the output is /output, the grader's directory.)

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: text budget for the dossier, at most 4 screenshots of at
// most 256 KiB each, and the game tree's own limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: no dossier.json written: ' + err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// ---- run summary: what this run handed in (stdout, for the local log) ----
if (process.exitCode !== 1) {
  const shots = existsSync(join(out, 'screenshots'))
    ? readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).sort()
    : [];
  const shotBytes = shots.reduce((sum, n) => sum + statSync(join(out, 'screenshots', n)).size, 0);
  console.log(
    'Sunnybrook Garden handed in: game/ + ' + shots.length + ' screenshot(s) (' +
    shotBytes.toLocaleString('en-US') + ' bytes) + dossier.json (' +
    statSync(join(out, 'dossier.json')).size.toLocaleString('en-US') + ' bytes) -> ' + out,
  );
  for (const n of shots) console.log('  screenshot: ' + n);
}
