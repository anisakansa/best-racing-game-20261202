// Sunset Coast GP — a make.fun "best racing game" entry (Node 22, standard library
// only). The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library, no network
// request). This program hands it in: it copies game/ and screenshots/ from beside
// this file into the output directory and writes dossier.json there, the summary the
// judge reads, using the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The output directory comes from MAKEFUN_OUTPUT_DIR and never from a path relative
// to the working directory: the grader runs with a read-only working directory, so
// writing anywhere relative to it fails.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the dossier bytes; the rest
// refuse an entry the scorer would refuse — more than 4 screenshots or one over
// 256 KiB, more than 993 entries or 48 MiB under game/, a game/ path over 1000
// bytes, or an index.html over 1 MiB.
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
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal, so on failure we re-walk the output
  // ourselves and print every refusal, each with the cap it breaks. The grader
  // keeps a run's output from you, so a local run is where you read this first.
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals ----

/** One thing wrong with the output tree, as a single printable line. */
type Refusal = string;

function walkGame(outDir: string, caps: DossierCaps): Refusal[] {
  const found: Refusal[] = [];
  const gameDir = join(outDir, 'game');
  let entries = 0;
  let bytes = 0;
  let indexBytes = -1;
  const queue: string[] = [''];
  const topCounts = new Map<string, number>();
  while (queue.length > 0) {
    const rel = queue.pop()!;
    let listing;
    try {
      listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
    } catch {
      found.push(`dossier: game/${rel === '' ? '' : rel + '/'} cannot be read`);
      continue;
    }
    for (const entry of listing) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      entries += 1;
      if (Buffer.byteLength(path) > (caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES)) {
        found.push(`dossier cap: game/${path} is a path over ${caps.game_path_max_bytes ?? GAME_PATH_MAX_BYTES} bytes`);
      }
      if (rel !== '') topCounts.set(path.split('/')[0]!, (topCounts.get(path.split('/')[0]!) ?? 0) + 1);
      const full = join(gameDir, path);
      const st = lstatSync(full);
      if (st.isDirectory()) queue.push(path);
      else if (st.isFile()) {
        bytes += st.size;
        if (path === 'index.html') indexBytes = st.size;
      } else {
        found.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    }
  }
  if (indexBytes === -1) {
    found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  } else if (indexBytes > INDEX_HTML_MAX_BYTES) {
    found.push(`dossier cap: game/index.html is ${indexBytes.toLocaleString('en-US')} bytes (max ${INDEX_HTML_MAX_BYTES.toLocaleString('en-US')})`);
  }
  if (entries > (caps.game_max_files ?? Infinity)) {
    const most = [...topCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    found.push(
      `dossier cap: game/ has ${entries.toLocaleString('en-US')} files and directories (max ${(caps.game_max_files ?? 0).toLocaleString('en-US')})` +
        (most.length > 0 ? `; the most in ${most.map(([top, n]) => `game/${top}/ (${n.toLocaleString('en-US')})`).join(', ')}` : ''),
    );
  }
  if (bytes > (caps.game_max_bytes ?? Infinity)) {
    found.push(`dossier cap: game/'s files come to ${bytes.toLocaleString('en-US')} bytes (max ${(caps.game_max_bytes ?? 0).toLocaleString('en-US')})`);
  }
  return found;
}

function walkScreenshots(outDir: string, caps: DossierCaps): Refusal[] {
  const found: Refusal[] = [];
  const shotsDir = join(outDir, 'screenshots');
  let names: string[];
  try {
    names = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    return ['dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)'];
  }
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (names.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (names.length > maxShots) {
    found.push(`dossier cap: screenshots/ has ${names.length} files (max ${maxShots}): ${names.join(', ')}`);
  }
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of names) {
    const full = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const size = lstatSync(full).size;
    if (size > maxShotBytes) {
      found.push(`dossier cap: screenshots/${name} is ${size.toLocaleString('en-US')} bytes (max ${maxShotBytes.toLocaleString('en-US')})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(full, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
    }
  }
  return found;
}

/** What main.ts prints on stderr when buildDossier refuses: every refusal found, then buildDossier's own words. */
function refusalReport(outDir: string, caps: DossierCaps, err: Error): string {
  let found: Refusal[] = [];
  try {
    found = [...walkGame(outDir, caps), ...walkScreenshots(outDir, caps)];
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
