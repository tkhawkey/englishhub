// Checks every data file before a publish. Run inside the english-hub folder:  node tools/validate.mjs
// Problems (must fix) make it exit with code 1. Warnings are worth a look but do not stop a publish.
import fs from 'fs';
import path from 'path';
import { ROOT, loadAll, addEd, words, GAP } from './lib.mjs';

const D = loadAll();
const problems = [], warnings = [];
const bad = (where, msg) => problems.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);

const CODES = new Set(D.objectives.map(o => o.code));
const FAM = new Map(D.families.map(f => [f.id, f]));
const VERB = new Map(D.verbs.map(v => [v.id, v]));
const formsOf = (v, tense) => tense === 'past' ? v.past : v.participle;
const allForms = v => [v.base, ...v.past, ...v.participle];

function common(where, o) {
  if (typeof o.reviewed !== 'boolean') bad(where, 'has no reviewed: true or false');
  for (const c of o.objectives || []) if (!CODES.has(c)) bad(where, `objective ${c} is not in data/objectives.json`);
}

// ---------- 1. No en or em dashes anywhere in the data ----------
for (const f of ['data/activities.json', 'data/objectives.json', 'data/irregular-verbs/verbs.json',
  'data/irregular-verbs/gap-items.json', 'data/irregular-verbs/passages.json', 'data/irregular-verbs/feedback.json']) {
  fs.readFileSync(path.join(ROOT, f), 'utf8').split(/\r?\n/).forEach((line, i) => {
    if (/[–—]/.test(line)) bad(`${f} line ${i + 1}`, 'has an en or em dash');
  });
}

// ---------- 2. Families ----------
// What each family's forms must look like, so a typo in a verb is caught.
const ends = (w, ...e) => e.some(x => w.endsWith(x));
const RULES = {
  'no-change': v => v.past.every(p => p === v.base) && v.participle.every(p => p === v.base),
  'ought-aught': v => v.past.every(p => ends(p, 'ought', 'aught')) && v.participle.every(p => ends(p, 'ought', 'aught')),
  'i-a-u': v => v.base.includes('i') && v.past.every(p => p === v.base.replace('i', 'a')) && v.participle.every(p => p === v.base.replace('i', 'u')),
  'ew-own': v => v.past.every(p => p.endsWith('ew')) && v.participle.every(p => ends(p, 'own', 'awn')),
  'en': v => v.participle.every(p => p.endsWith('en')),
  'ore-orn': v => v.past.every(p => p.endsWith('ore')) && v.participle.every(p => p.endsWith('orn')),
  'long-short': v => /ee|ea/.test(v.base) && [...v.past, ...v.participle].every(p => !/ee/.test(p)),
  'd-t': v => v.base.endsWith('d') && [...v.past, ...v.participle].every(p => p === v.base.slice(0, -1) + 't'),
  'run-come': v => v.past.every(p => p !== v.base) && v.participle.every(p => p === v.base),
  'ell-old': v => v.base.endsWith('ell') && [...v.past, ...v.participle].every(p => p === v.base.slice(0, -3) + 'old'),
  'ind-ound': v => v.base.endsWith('ind') && [...v.past, ...v.participle].every(p => p === v.base.slice(0, -3) + 'ound'),
  'and-ood': v => v.base.endsWith('and') && [...v.past, ...v.participle].every(p => p === v.base.slice(0, -3) + 'ood'),
  'i-u': v => [...v.past, ...v.participle].every(p => p === v.base.replace('i', 'u')),
  'ay-aid': v => v.base.endsWith('ay') && [...v.past, ...v.participle].every(p => p === v.base.slice(0, -2) + 'aid'),
  'alone': () => true,
};
for (const f of D.families) {
  if (!RULES[f.id]) warn(`family ${f.id}`, 'has no pattern check in validate.mjs');
  if (/[–—]/.test(f.hint)) bad(`family ${f.id}`, 'hint has a dash');
}
// Hint examples must not be verbs in the hub (they would give away a Meet the Families card).
const hubForms = new Set(D.verbs.flatMap(allForms));
for (const f of D.families) {
  const ex = f.hint.includes(':') ? f.hint.slice(f.hint.lastIndexOf(':') + 1) : '';
  const hit = words(ex).filter(w => hubForms.has(w));
  if (hit.length) bad(`family ${f.id}`, `hint example uses ${[...new Set(hit)].join(', ')}, which is in the hub`);
}

// ---------- 3. Verbs ----------
const seenBase = new Map();
for (const v of D.verbs) {
  const W = `verb ${v.id}`;
  common(W, v);
  if (seenBase.has(v.base)) bad(W, `duplicate base "${v.base}" (also ${seenBase.get(v.base)})`);
  seenBase.set(v.base, v.id);
  if (D.verbs.filter(x => x.id === v.id).length > 1) bad(W, 'duplicate id');
  if (!FAM.has(v.family)) bad(W, `family ${v.family} does not exist`);
  else if (RULES[v.family] && !RULES[v.family](v)) bad(W, `forms ${v.base}, ${v.past.join('/')}, ${v.participle.join('/')} do not fit the family "${FAM.get(v.family).title}"`);
  if (![1, 2, 3].includes(v.level)) bad(W, `level ${v.level} is not 1, 2 or 3`);
  for (const w of allForms(v)) if (!/^[a-z]+$/.test(w)) bad(W, `form "${w}" is not plain lower-case letters`);
  if (!v.past.length || !v.participle.length) bad(W, 'is missing a past or participle form');
  const right = new Set(allForms(v));
  for (const [k, w] of Object.entries(v.wrongForms || {})) if (right.has(w)) bad(W, `wrong form ${k} "${w}" is actually correct`);
  for (const w of Object.keys(v.notes || {})) if (right.has(w)) bad(W, `note for "${w}" but that form is correct`);
  if (v.wrongForms?.overgeneralised && v.wrongForms.overgeneralised !== addEd(v.base)) warn(W, `overgeneralised "${v.wrongForms.overgeneralised}" is not ${v.base} + ed (${addEd(v.base)})`);
  const same = v.past.every(p => p === v.base) && v.participle.every(p => p === v.base);
  if (same !== !!v.choiceOnly) bad(W, same ? 'does not change, so it must be choiceOnly' : 'changes, so it should not be choiceOnly');
}
for (const e of D.excluded) if (VERB.has(e.id) || seenBase.has(e.id)) bad(`excluded ${e.id}`, 'is excluded but also in the verbs list');

// ---------- 4. Gap sentences ----------
const CUE = /\b(yesterday|last|ago|this morning|long ago)\b/i;
const FRAME = /\b(have|has|had|was|were|been)\b(\s+\S+){0,2}\s+____/i;
const seenId = new Set(), seenSentence = new Map();
for (const it of D.gapItems) {
  const W = `gap ${it.id}`;
  common(W, it);
  if (seenId.has(it.id)) bad(W, 'duplicate id'); seenId.add(it.id);
  if (seenSentence.has(it.sentence)) bad(W, `same sentence as ${seenSentence.get(it.sentence)}`); seenSentence.set(it.sentence, it.id);
  const v = VERB.get(it.verbId);
  if (!v) { bad(W, `verb ${it.verbId} does not exist`); continue; }
  if (v.itemsAllowed === false) bad(W, `${v.id} is not allowed gap sentences`);
  if (!['past', 'participle'].includes(it.tense)) { bad(W, `tense ${it.tense} is not past or participle`); continue; }
  if (it.level !== v.level) bad(W, `level ${it.level} but ${v.id} is level ${v.level}`);
  const s = it.sentence;
  if ((s.split(GAP).length - 1) !== 1) bad(W, 'needs exactly one gap (____)');
  const br = s.match(/____ \(([a-z]+)\)/);
  if (!br) bad(W, 'has no (verb) in brackets straight after the gap');
  else if (br[1] !== v.base) bad(W, `bracket says (${br[1]}) but the verb is ${v.base}`);
  // Answer matches the tense
  if (!formsOf(v, it.tense).includes(it.answer)) bad(W, `answer "${it.answer}" is not a ${it.tense} form of ${v.base}`);
  if (it.tense === 'past' && !CUE.test(s)) bad(W, 'past sentence has no past time word (yesterday, last, ago...)');
  if (it.tense === 'participle' && !FRAME.test(s)) bad(W, 'participle sentence has no has/have/had/was/were before the gap');
  // Answer not given away elsewhere in the sentence
  const rest = s.replace(/____ \([a-z]+\)/, ' ');
  if (words(rest).includes(it.answer)) bad(W, `answer "${it.answer}" also appears elsewhere in the sentence`);
  // Choices
  const o = it.options || [];
  if (o.length !== 3 || new Set(o).size !== 3) bad(W, `needs three different choices (has ${o.join(', ')})`);
  if (o[0] !== it.answer) bad(W, 'the first choice must be the answer');
  if (v.id !== 'be') for (const x of o.slice(1)) if (formsOf(v, it.tense).includes(x)) bad(W, `wrong choice "${x}" is also a right answer`);
  if ((it.answer === v.base) !== !!it.choiceOnly) bad(W, it.answer === v.base ? 'answer is the same as the bracket, so it must be choiceOnly' : 'should not be choiceOnly');
}

// ---------- 5. Spot the Wrong Verb passages ----------
const TYPES = {
  'base-ed': (e, v) => e.wrong === v.wrongForms?.overgeneralised && v.past.includes(e.correct),
  'past-ed': (e, v) => e.wrong === v.wrongForms?.pastPlusEd && v.past.includes(e.correct),
  'part-for-past': (e, v) => v.participle.includes(e.wrong) && !v.past.includes(e.wrong) && v.past.includes(e.correct),
  'past-for-part': (e, v) => v.past.includes(e.wrong) && !v.participle.includes(e.wrong) && v.participle.includes(e.correct),
  'was-were': (e, v) => v.id === 'be' && e.wrong === 'was' && e.correct === 'were',
};
// Every known wrong form, so an error that is not flagged is caught.
const knownWrong = new Set(D.verbs.flatMap(v => [...Object.values(v.wrongForms || {}), ...Object.keys(v.notes || {})]));
const seenP = new Set();
for (const p of D.passages) {
  const W = `passage ${p.id}`;
  common(W, p);
  if (seenP.has(p.id)) bad(W, 'duplicate id'); seenP.add(p.id);
  if (![1, 2, 3].includes(p.level)) bad(W, `level ${p.level} is not 1, 2 or 3`);
  if (p.sentences.length < 4 || p.sentences.length > 6) warn(W, `has ${p.sentences.length} sentences (plan: 4 to 6)`);
  if (p.errors.length < 2 || p.errors.length > 4) warn(W, `has ${p.errors.length} mistakes (plan: 2 to 4)`);
  for (const e of p.errors) {
    const E = `${W}, "${e.wrong}"`;
    const s = p.sentences[e.sentence];
    if (s === undefined) { bad(E, `sentence ${e.sentence} does not exist`); continue; }
    const n = words(s).filter(w => w === e.wrong).length;
    if (n !== 1) bad(E, `appears ${n} times in sentence ${e.sentence + 1} (must be once, so pupils can tap it)`);
    const v = VERB.get(e.verbId);
    if (!v) { bad(E, `verb ${e.verbId} does not exist`); continue; }
    if (!TYPES[e.type]) bad(E, `kind of mistake "${e.type}" is not in the allowed list`);
    else if (!TYPES[e.type](e, v)) bad(E, `is not a ${e.type} mistake for ${v.base} (correct: ${e.correct})`);
    if (v.level > p.level) bad(E, `${v.base} is level ${v.level}, above the passage level ${p.level}`);
    if (!e.feedback) bad(E, 'has no feedback');
    if (/[–—]/.test(e.feedback || '')) bad(E, 'feedback has a dash');
  }
  p.sentences.forEach((s, i) => {
    for (const w of words(s)) if (knownWrong.has(w) && !p.errors.some(e => e.sentence === i && e.wrong === w)) bad(W, `"${w}" in sentence ${i + 1} is a wrong form but is not marked as a mistake`);
  });
}

// ---------- 6. Activities ----------
for (const a of D.activities) common(`activity ${a.id}`, a);

// ---------- Report ----------
const unreviewed = [...D.verbs, ...D.gapItems, ...D.passages, ...D.activities].filter(o => o.reviewed === false).length;
console.log(`Checked ${D.verbs.length} verbs, ${D.gapItems.length} gap sentences, ${D.passages.length} passages, ${D.activities.length} activities.`);
console.log(`Not reviewed yet: ${unreviewed}.`);
if (warnings.length) console.log(`\nWarnings (${warnings.length}):\n  ` + warnings.join('\n  '));
if (problems.length) {
  console.log(`\nProblems to fix (${problems.length}):\n  ` + problems.join('\n  '));
  process.exit(1);
}
console.log('\nNo problems found.');
