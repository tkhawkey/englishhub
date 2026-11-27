/* English Hub: three-box spaced practice (Leitner). Pure functions, used by the pages and the tests.
   Box 1 is practised every session, box 2 every second session, box 3 every fourth.
   A right answer moves a verb up one box (3 is the top). A wrong answer sends it back to box 1.
   A verb that has never been practised has no box yet and counts as new.
   Saved state (and nothing else): { level, session, boxes: { verbId: box } }. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.EHLeitner = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const EVERY = { 1: 1, 2: 2, 3: 4 };
  const SESSION = 10, MAX_NEW = 4;

  const fresh = level => ({ level, session: 0, boxes: {} });

  // Checks saved state and repairs anything odd (old or hand-edited data)
  function clean(s, defaultLevel) {
    const out = fresh([1, 2, 3].includes(s && s.level) ? s.level : defaultLevel);
    if (s && Number.isInteger(s.session) && s.session >= 0) out.session = s.session;
    if (s && s.boxes && typeof s.boxes === 'object') {
      for (const [k, b] of Object.entries(s.boxes)) if ([1, 2, 3].includes(b)) out.boxes[k] = b;
    }
    return out;
  }

  const isDue = (box, session) => !box || session % EVERY[box] === 0;

  /* Picks up to SESSION verb ids for this session number.
     Order: box 1 (the tricky ones), then a few new verbs, then box 2 and box 3 if due.
     If that makes fewer than SESSION, tops up with the verbs due soonest. rand: optional shuffle function. */
  function pick(verbIds, state, rand) {
    const shuffle = rand || (a => a.slice());
    const box = id => state.boxes[id];
    const s = state.session;
    const b1 = shuffle(verbIds.filter(id => box(id) === 1));
    const fresh = shuffle(verbIds.filter(id => !box(id)));
    const b2 = shuffle(verbIds.filter(id => box(id) === 2 && isDue(2, s)));
    const b3 = shuffle(verbIds.filter(id => box(id) === 3 && isDue(3, s)));
    const chosen = [...b1, ...fresh.slice(0, MAX_NEW), ...b2, ...b3].slice(0, SESSION);
    if (chosen.length < SESSION) {
      const rest = [...fresh.slice(MAX_NEW), ...shuffle(verbIds.filter(id => box(id) === 2 && !chosen.includes(id))),
        ...shuffle(verbIds.filter(id => box(id) === 3 && !chosen.includes(id)))];
      for (const id of rest) { if (chosen.length >= SESSION) break; if (!chosen.includes(id)) chosen.push(id); }
    }
    return chosen;
  }

  function answer(state, verbId, right) {
    const b = state.boxes[verbId] || 1;
    state.boxes[verbId] = right ? Math.min(3, (state.boxes[verbId] ? b + 1 : 2)) : 1;
    return state.boxes[verbId];
  }

  return { EVERY, SESSION, MAX_NEW, fresh, clean, isDue, pick, answer };
});
