// Sluicewardens hand-in program. The game lives beside this file as plain static
// files (game/index.html plus ES modules, no build step, no network). This program
// copies game/ and screenshots/ into the output directory and writes dossier.json
// with the vendored make.fun library, under the scorer's caps. Paths resolve from
// this script's own location, never from the caller's working directory, because
// the grader runs it from somewhere else. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(name: string): void {
  const source = join(repoRoot, name);
  if (!existsSync(source)) {
    throw new Error(`missing ${name}/ beside main.ts — the entry is incomplete`);
  }
  cpSync(source, join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyEntry('game');
copyEntry('screenshots');

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`sluicewardens: game/ + screenshots/ copied, dossier.json written (${dossier.length} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`sluicewardens: dossier refused — ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
