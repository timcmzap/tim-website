/**
 * Guards the lazy-loading contract of the built page.
 *
 * The whole point of the "Start exploring" poster is that three.js — by far
 * the largest thing here — is not downloaded until someone asks for it. That
 * property is easy to break silently: a stray static import, or a change to
 * chunking, and the browser quietly pulls ~690 kB on first paint while the
 * page still *looks* fine.
 *
 * So this asserts it directly against the build output:
 *   1. the HTML preloads nothing that contains three.js
 *   2. the entry chunk does not statically import three.js, directly or
 *      through any chunk it statically imports
 *
 * Run via `npm run check:lazy` (included in `npm run build`).
 */

import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve, basename } from 'node:path';

const OUT = resolve(import.meta.dirname, '../../../projects/uk-electricity-map');
const ASSETS = join(OUT, 'assets');

const fail = (msg) => {
  console.error(`\n  ✗ lazy-loading check failed:\n    ${msg}\n`);
  process.exit(1);
};

const html = readFileSync(join(OUT, 'index.html'), 'utf8');
const files = readdirSync(ASSETS).filter((f) => f.endsWith('.js'));

/** Which built chunk actually contains three.js? Detect by content, not name. */
const threeChunks = files.filter((f) => {
  const src = readFileSync(join(ASSETS, f), 'utf8');
  // A few strings that only appear inside three's source.
  return (
    src.includes('WebGLRenderer') &&
    src.includes('BufferGeometry') &&
    src.includes('PerspectiveCamera')
  );
});

if (threeChunks.length === 0) {
  fail('could not find three.js in any built chunk — has the build changed?');
}

// 1. Nothing in the HTML may preload or load a three-bearing chunk.
for (const chunk of threeChunks) {
  if (html.includes(chunk)) {
    fail(
      `index.html references ${chunk}, which contains three.js.\n` +
        `    That downloads it on first paint and defeats the poster gate.`,
    );
  }
}

// 2. Walk the entry's *static* import graph and make sure three is not in it.
const entryMatch = html.match(/src="[^"]*\/assets\/(index-[\w-]+\.js)"/);
if (!entryMatch) fail('could not find the entry script in index.html');
const entry = entryMatch[1];

const staticImportsOf = (file) => {
  const src = readFileSync(join(ASSETS, file), 'utf8');
  const out = new Set();
  // Static forms only: `import x from "./y"`, `import"./y"`, `export ... from "./y"`.
  // Dynamic `import("./y")` is deliberately not matched — that is the good kind.
  for (const re of [
    /(?:^|[;\s}])import\s*(?:[\w*{][^;]*?from\s*)?["'](\.\/[^"']+)["']/g,
    /(?:^|[;\s}])export\s*(?:\*|\{[^}]*\})\s*from\s*["'](\.\/[^"']+)["']/g,
  ]) {
    for (const m of src.matchAll(re)) out.add(basename(m[1]));
  }
  return [...out];
};

const seen = new Set();
const queue = [entry];
while (queue.length) {
  const file = queue.shift();
  if (seen.has(file)) continue;
  seen.add(file);
  for (const dep of staticImportsOf(file)) {
    if (threeChunks.includes(dep)) {
      fail(
        `${file} statically imports ${dep}, which contains three.js.\n` +
          `    Static import chain from the entry means it loads on first paint.`,
      );
    }
    if (files.includes(dep)) queue.push(dep);
  }
}

const kb = (f) => Math.round(readFileSync(join(ASSETS, f)).length / 1024);
const eager = [...seen].reduce((n, f) => n + kb(f), 0);
console.log(
  `  ✓ three.js (${threeChunks.map(kb).join('+')} kB) stays behind the poster. ` +
    `Eager JS: ${eager} kB across ${seen.size} chunk(s).`,
);
