// news-image-20261127: "The World in a Day" — newspaper front page summing up
// Friday 27 November 2026. The image is baked into the repo as entry.png
// (a 1024x1024 JPEG of the day's front page); this program copies it,
// byte for byte, to $MAKEFUN_OUTPUT_DIR/entry.png after checking that it
// really is the JPEG we shipped: JPEG SOI magic, sane size, 1024x1024.
// No network, no randomness, no writes anywhere else — two runs produce
// identical bytes.

import { copyFileSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const SOURCE = new URL("./entry.png", import.meta.url);
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const target = join(outDir, "entry.png");

const bytes = readFileSync(SOURCE);
if (bytes.length < 2 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
  throw new Error("entry.png is not a JPEG (missing SOI magic)");
}
if (bytes.length > 1048576) {
  throw new Error(`entry.png is ${bytes.length} bytes, over the 1 MiB cap`);
}
// The file must end with the JPEG end-of-image marker.
if (bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) {
  throw new Error("entry.png is not a whole JPEG (missing EOI marker)");
}
// Walk the JPEG segments to the frame header (SOF0/SOF2) and read the
// stored width and height, so a wrongly sized image fails loudly here
// instead of at grading time.
let offset = 2;
let width = 0;
let height = 0;
while (offset + 9 < bytes.length) {
  if (bytes[offset] !== 0xff) {
    throw new Error(`bad JPEG segment marker at offset ${offset}`);
  }
  const marker = bytes[offset + 1];
  const length = (bytes[offset + 2] << 8) | bytes[offset + 3];
  if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
    height = (bytes[offset + 5] << 8) | bytes[offset + 6];
    width = (bytes[offset + 7] << 8) | bytes[offset + 8];
    break;
  }
  offset += 2 + length;
}
if (width !== 1024 || height !== 1024) {
  throw new Error(`entry.png is ${width}x${height}, expected 1024x1024`);
}

mkdirSync(outDir, { recursive: true });
copyFileSync(SOURCE, target);

const written = statSync(target).size;
if (written !== bytes.length) {
  throw new Error(`copied ${written} bytes, expected ${bytes.length}`);
}
console.log(`wrote ${target} (${written} bytes)`);
