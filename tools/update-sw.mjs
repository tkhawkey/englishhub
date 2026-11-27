// Rebuilds the file list in sw.js and gives the cache a new name, so devices download the new version.
// Run before each publish: node tools/update-sw.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP_DIRS = new Set(['tools', 'review', '.git', '.claude', 'node_modules']);
const SKIP_FILES = new Set(['sw.js', 'OFL-LICENSE.txt']);
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name), rel = path.relative(root, p).split(path.sep).join('/');
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(p); }
    else if (!SKIP_FILES.has(e.name) && !e.name.endsWith('.md') && !e.name.startsWith('.')) files.push(rel);
  }
})(root);
files.sort();
const swPath = path.join(root, 'sw.js');
let sw = fs.readFileSync(swPath, 'utf8');
const list = ['"./"', ...files.map(f => JSON.stringify(f))].map(s => `  ${s},`).join('\n');
sw = sw.replace(/\/\* FILES:START \*\/[\s\S]*?\/\* FILES:END \*\//, `/* FILES:START */\n${list}\n  /* FILES:END */`);
const today = new Date().toISOString().slice(0, 10);
const m = sw.match(/cis-english-(\d{4}-\d{2}-\d{2})([a-z])/);
const next = m && m[1] === today ? String.fromCharCode(m[2].charCodeAt(0) + 1) : 'a';
sw = sw.replace(/var CACHE = "cis-english-[^"]*"/, `var CACHE = "cis-english-${today}${next}"`);
fs.writeFileSync(swPath, sw);
console.log(`sw.js: ${files.length + 1} files, cache cis-english-${today}${next}`);
