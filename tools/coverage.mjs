// Writes COVERAGE.md: how much content there is per family and level, and where it is thin.
// Run inside the english-hub folder:  node tools/coverage.mjs
import fs from 'fs';
import path from 'path';
import { ROOT, loadAll } from './lib.mjs';

const D = loadAll();
const today = new Date().toISOString().slice(0, 10);
const verbs = D.verbs.filter(v => v.itemsAllowed !== false);
const items = (v, tense) => D.gapItems.filter(i => i.verbId === v.id && i.tense === tense);
const LV = [1, 2, 3];
const L = [];

L.push('# English Hub: coverage', '', `Made by \`node tools/coverage.mjs\` on ${today}. Do not edit by hand: run the command again instead.`, '');

// Summary
const unrev = { verbs: D.verbs, 'gap sentences': D.gapItems, passages: D.passages, activities: D.activities };
L.push('## Summary', '',
  `- **${verbs.length} verbs** with sentences, plus ${D.verbs.length - verbs.length} note card (${D.verbs.filter(v => v.itemsAllowed === false).map(v => v.base).join(', ')}).`,
  `- **${D.gapItems.length} gap sentences**: ${D.gapItems.filter(i => i.tense === 'past').length} past simple, ${D.gapItems.filter(i => i.tense === 'participle').length} after has, have or had.`,
  `- **${D.passages.length} Spot the Wrong Verb passages**, ${D.passages.reduce((n, p) => n + p.errors.length, 0)} mistakes to find.`,
  `- **Not reviewed:** ${Object.entries(unrev).map(([k, a]) => `${a.filter(o => o.reviewed === false).length} ${k}`).join(', ')}.`,
  `- **Left out on purpose:** ${D.excluded.map(e => e.id).join(', ')} (two accepted past forms each).`, '');

// Per level (cumulative, as pupils see it)
L.push('## What pupils get at each level', '', 'Levels are cumulative: Level 2 includes Level 1 verbs. Sentences after has, have or had are used at Level 3 only.', '',
  '| Level | Verbs | Fill the Gap sentences | Families in Meet the Families | Passages |', '|---|---|---|---|---|');
for (const l of LV) {
  const vs = verbs.filter(v => v.level <= l);
  const gaps = D.gapItems.filter(i => vs.some(v => v.id === i.verbId) && (l === 3 || i.tense === 'past')).length;
  const fams = D.families.filter(f => f.sortable && vs.filter(v => v.family === f.id).length >= 2).length;
  const ps = D.passages.filter(p => p.level <= l).length;
  L.push(`| ${l} | ${vs.length} | ${gaps} | ${fams} of ${D.families.filter(f => f.sortable).length} | ${ps} |`);
}
L.push('');

// Per family
L.push('## Verbs per family and level', '', 'A family needs at least 2 verbs at a level to appear in Meet the Families. "Learn on their own" is never sorted.', '',
  '| Family | Level 1 | Level 2 | Level 3 | Total | In Meet the Families from |', '|---|---|---|---|---|---|');
for (const f of D.families) {
  const vs = verbs.filter(v => v.family === f.id);
  const n = l => vs.filter(v => v.level === l).length;
  const from = !f.sortable ? 'never' : (LV.find(l => vs.filter(v => v.level <= l).length >= 2) ? `Level ${LV.find(l => vs.filter(v => v.level <= l).length >= 2)}` : 'never (fewer than 2 verbs)');
  L.push(`| ${f.title} | ${n(1)} | ${n(2)} | ${n(3)} | ${vs.length} | ${from} |`);
}
L.push('');

// Thin spots
const thin = verbs.filter(v => items(v, 'past').length < 3 || items(v, 'participle').length < 2);
L.push('## Verbs short of sentences', '', 'Each verb should have at least 3 past simple and 2 has/have/had sentences.', '');
L.push(thin.length ? thin.map(v => `- ${v.base}: ${items(v, 'past').length} past, ${items(v, 'participle').length} has/have/had`).join('\n') : 'None. Every verb has at least 3 past simple and 2 has/have/had sentences.', '');

// Passages
L.push('## Spot the Wrong Verb passages', '', '| Passage | Level | Sentences | Mistakes | Kinds of mistake |', '|---|---|---|---|---|');
for (const p of [...D.passages].sort((a, b) => a.level - b.level)) {
  const kinds = {}; p.errors.forEach(e => kinds[e.type] = (kinds[e.type] || 0) + 1);
  L.push(`| ${p.title} | ${p.level} | ${p.sentences.length} | ${p.errors.length} | ${Object.entries(kinds).map(([k, n]) => `${k} ${n}`).join(', ')} |`);
}
const pv = new Set(D.passages.flatMap(p => p.errors.map(e => e.verbId)));
L.push('', `${pv.size} of ${verbs.length} verbs appear as a mistake in a passage.`, '');

// Objectives
L.push('## Objectives used', '', '| Code | Verbs | Gap sentences | Passages |', '|---|---|---|---|');
for (const o of D.objectives) {
  const c = a => a.filter(x => (x.objectives || []).includes(o.code)).length;
  L.push(`| ${o.code} | ${c(D.verbs)} | ${c(D.gapItems)} | ${c(D.passages)} |`);
}
L.push('');

fs.writeFileSync(path.join(ROOT, 'COVERAGE.md'), L.join('\n'));
console.log(`Wrote COVERAGE.md (${thin.length} verbs short of sentences).`);
