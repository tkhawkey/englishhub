// Shared helpers for the English Hub tools (validate.mjs, coverage.mjs). Not used by pupils.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// EH_ROOT lets the tools check a copy of the site (used to test the checks themselves).
export const ROOT = process.env.EH_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const readJSON = rel => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

export function loadAll() {
  const v = readJSON('data/irregular-verbs/verbs.json');
  return {
    families: v.families,
    verbs: v.verbs,
    excluded: v.excluded || [],
    gapItems: readJSON('data/irregular-verbs/gap-items.json').gapItems,
    passages: readJSON('data/irregular-verbs/passages.json').passages,
    activities: readJSON('data/activities.json').activities,
    objectives: readJSON('data/objectives.json').objectives,
  };
}

// The same -ed spelling rule the drafts script used to make the wrong forms.
const syll = w => (w.match(/[aeiouy]+/g) || []).length;
export function addEd(w) {
  if (/e$/.test(w)) return w + 'd';
  if (/[^aeiou]y$/.test(w)) return w.slice(0, -1) + 'ied';
  if (/[^aeiou][aeiou][^aeiouwxy]$/.test(w) && (syll(w) === 1 || ['begin', 'forget'].includes(w))) return w + w.slice(-1) + 'ed';
  return w + 'ed';
}

export const words = s => s.toLowerCase().match(/[a-zà-ž']+/g) || [];
export const GAP = '____';
export const FORMS = { past: 'past', participle: 'participle' };
