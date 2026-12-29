// Aurora Sheet Curling — handoff program (Node 22, standard library only).
//
// The entry itself is the static browser game in game/ (open game/index.html
// in a desktop browser; it needs no build step and makes no network calls).
// This program hands the entry in: it mirrors game/ and screenshots/ into the
// output directory and writes dossier.json there with buildDossier from the
// vendored make.fun library, so the judge reads exactly what ships.
//
// Outside the grader, point MAKEFUN_OUTPUT_DIR at a scratch folder:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The grader's caps, mirrored so a local run refuses anything the grader
// would refuse: at most 4 screenshots of 256 KiB each, a bounded game tree.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log('dossier written to', join(outDir, 'dossier.json'));
  // A short manifest of what was handed in, so a local run shows at a glance
  // that the game, its screenshots and the dossier all landed in the output.
  let files = 0;
  let bytes = 0;
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else {
        files++;
        bytes += statSync(path).size;
        console.log('  ', relative(outDir, path));
      }
    }
  };
  walk(outDir);
  console.log(`handed in ${files} files, ${bytes} bytes`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error('dossier refused:', err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
