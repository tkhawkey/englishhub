/* English Hub: marking typed answers. Pure functions, used by the pages and by tools/test-marking.mjs.
   Rules (from the brief):
   - trim whitespace, ignore case, otherwise exact match;
   - variants count only when the verb lists them in "accept" ({ past: [...], participle: [...] });
   - a known form (American, non-standard, the other tense, the base, base + ed) gets a specific note instead of just "wrong". */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.EHMarking = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  // Lower case, trim, squash inner spaces, straighten curly apostrophes
  const norm = s => String(s == null ? '' : s).replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();

  // Fills {base} {Base} {answer} {typed} {Typed}
  function fill(t, v) {
    return t.replace(/\{(\w+)\}/g, (m, k) => {
      const key = k.toLowerCase(), val = v[key];
      if (val == null) return m;
      return k[0] === k[0].toUpperCase() ? val[0].toUpperCase() + val.slice(1) : val;
    });
  }

  /* item: { tense: 'past'|'participle', answer, notes? }  verb: { base, past, participle, accept, notes, wrongForms }
     fb: the feedback.json messages. Returns { status: 'empty'|'right'|'wrong', kind, message } */
  function mark(typed, item, verb, fb) {
    const t = norm(typed);
    const v = { base: verb.base, answer: item.answer, typed: t };
    if (!t) return { status: 'empty', kind: 'empty', message: '' };
    const accepted = [item.answer, ...((verb.accept || {})[item.tense] || [])].map(norm);
    if (accepted.includes(t)) return { status: 'right', kind: 'right', message: fb.right };

    const note = (item.notes || {})[t] || (verb.notes || {})[t];
    if (note) return { status: 'wrong', kind: 'note', message: fill(note, v) };

    const wf = verb.wrongForms || {};
    const sameAsBase = verb.past.includes(verb.base) && verb.participle.includes(verb.base);
    if (t === norm(wf.overgeneralised)) return { status: 'wrong', kind: 'overgeneralised', message: fill(sameAsBase ? fb.noChange : fb.overgeneralised, v) };
    if (t === norm(wf.pastPlusEd)) return { status: 'wrong', kind: 'pastPlusEd', message: fill(fb.pastPlusEd, v) };
    const past = verb.past.map(norm), part = verb.participle.map(norm);
    if (item.tense === 'past' && part.includes(t) && !past.includes(t)) return { status: 'wrong', kind: 'participleForPast', message: fill(fb.participleForPast, v) };
    if (item.tense === 'participle' && past.includes(t) && !part.includes(t)) return { status: 'wrong', kind: 'pastForParticiple', message: fill(fb.pastForParticiple, v) };
    if (t === norm(verb.base)) return { status: 'wrong', kind: 'base', message: fill(item.tense === 'past' ? fb.baseForPast : fb.baseForParticiple, v) };
    return { status: 'wrong', kind: 'wrong', message: fill(fb.wrong, v) };
  }

  return { norm, fill, mark };
});
