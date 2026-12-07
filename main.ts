// Sunset Strikers: the hand-in program (Node 22, standard library only). It
// copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The program writes only to the output directory: the repository is
// read-only when it is graded, and this program never writes into it.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// ---- automated screenshot dimension check ----
// The gate refuses a screenshot whose long side is over 1280 px or whose
// short side is under 480 px, so check every screenshot before the dossier
// is built and fail loudly here instead of at grading time. PNG dimensions
// come from the IHDR chunk; JPEG dimensions from the first SOF marker.
const SHOT_MAX_LONG_SIDE = 1280;
const SHOT_MIN_SHORT_SIDE = 480;

function imageDimensions(path: string): { width: number; height: number } {
  const bytes = readFileSync(path);
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (bytes.subarray(0, 8).equals(pngMagic)) {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < bytes.length) {
      if (bytes[offset] !== 0xff) throw new Error(`${path}: not a JPEG (bad marker at ${offset})`);
      const marker = bytes[offset + 1];
      const length = bytes.readUInt16BE(offset + 2);
      // SOF0, SOF1, SOF2: 0xC0, 0xC1, 0xC2 (not 0xC4, 0xC8, 0xCC).
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: bytes.readUInt16BE(offset + 7), height: bytes.readUInt16BE(offset + 5) };
      }
      offset += 2 + length;
    }
    throw new Error(`${path}: no SOF marker found`);
  }
  throw new Error(`${path}: neither a PNG nor a JPEG`);
}

function checkScreenshotDimensions(dir: string): void {
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) throw new Error('screenshots/ is missing');
  const names = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
  if (names.length < 3 || names.length > 4) {
    throw new Error(`screenshots/ holds ${names.length} images (need 3 or 4)`);
  }
  for (const name of names) {
    const { width, height } = imageDimensions(join(shotsDir, name));
    const longSide = Math.max(width, height);
    const shortSide = Math.min(width, height);
    if (longSide > SHOT_MAX_LONG_SIDE || shortSide < SHOT_MIN_SHORT_SIDE) {
      throw new Error(
        `screenshots/${name} is ${width}x${height}: long side over ${SHOT_MAX_LONG_SIDE} or short side under ${SHOT_MIN_SHORT_SIDE}`,
      );
    }
    console.log(`screenshot ${name}: ${width}x${height} ok`);
  }
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// Check the copied screenshots in the output directory, so the check reads
// exactly what the grader will receive.
checkScreenshotDimensions(out);

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all,
// or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier.json written');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
