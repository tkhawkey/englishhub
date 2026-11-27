/* English Hub: the shared activity types. Each one draws into an element and knows nothing about verbs:
   a page passes in the content and the checking functions. New word banks reuse these.
     EH.types.sort(el, opts)       place items into labelled groups (tap to pick, tap to place; drag also works)
     EH.types.gapFill(el, opts)    complete a sentence with one gap, typed or chosen from options
     EH.types.spotError(el, opts)  find the wrong words in a passage and correct them
   Right and wrong are always shown with a symbol and words, never colour alone. */
(() => {
  const { esc } = EH;
  const T = EH.types = {};

  // Feedback box: kind = 'right' | 'wrong' | 'info'
  T.feedback = (kind, msg) => {
    const sym = kind === 'right' ? '✓' : kind === 'wrong' ? '✗' : 'ℹ';
    const word = kind === 'right' ? 'Right answer' : kind === 'wrong' ? 'Not right yet' : 'Note';
    return `<div class="fb ${kind}"><span class="sym" aria-hidden="true">${sym}</span><span><span class="sr-only">${word}: </span>${msg}</span></div>`;
  };

  /* ================= sort =================
     opts: { prompt, groups: [{ id, title, hint }], items: [{ id, label, group }],
             wrongMessage(item, group) -> text, reveal(item) -> html shown on each card when all are sorted, onComplete() } */
  T.sort = (el, o) => {
    let selected = null, done = 0;
    el.innerHTML = `<p class="prompt">${esc(o.prompt)}</p>
      <div class="pool" role="group" aria-label="Verbs to sort">${EH.shuffle(o.items).map(it =>
        `<button type="button" class="word-card" data-id="${esc(it.id)}" aria-pressed="false">${esc(it.label)}</button>`).join('')}</div>
      <div class="groups">${o.groups.map(g => `
        <div class="group" role="button" tabindex="0" data-group="${esc(g.id)}" aria-label="Put it in: ${esc(g.title)}">
          <h3>${esc(g.title)}</h3><p class="hint">${esc(g.hint)}</p><div class="placed-list"></div></div>`).join('')}</div>
      <div class="sort-fb" aria-live="polite"></div>`;
    const fb = el.querySelector('.sort-fb');
    const item = id => o.items.find(i => i.id === id);
    const select = card => {
      el.querySelectorAll('.pool .word-card').forEach(c => c.setAttribute('aria-pressed', String(c === card)));
      selected = card;
      el.querySelectorAll('.group').forEach(g => g.classList.toggle('armed', !!card));
    };
    function place(card, groupEl) {
      const it = item(card.dataset.id), gid = groupEl.dataset.group;
      if (it.group === gid) {
        card.classList.add('placed'); card.setAttribute('aria-pressed', 'false'); card.disabled = true;
        groupEl.querySelector('.placed-list').appendChild(card);
        fb.innerHTML = T.feedback('right', `Yes! ${esc(it.label)} belongs here.`);
        done++;
        if (done === o.items.length) {
          if (o.reveal) o.items.forEach(i => { el.querySelector(`.word-card[data-id="${CSS.escape(i.id)}"]`).innerHTML = o.reveal(i); });
          fb.innerHTML = T.feedback('right', 'All sorted! Now look at the three forms of each verb.');
          if (o.onComplete) o.onComplete();
        }
      } else {
        fb.innerHTML = T.feedback('wrong', esc(o.wrongMessage(it, o.groups.find(g => g.id === gid))));
        card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake');
      }
      select(null);
    }
    // Tap to pick, tap a group to place
    let dragged = false;
    el.addEventListener('click', e => {
      if (dragged) { dragged = false; return; }
      const card = e.target.closest('.pool .word-card');
      if (card) { select(selected === card ? null : card); return; }
      const g = e.target.closest('.group');
      if (g && selected) place(selected, g);
      else if (g) fb.innerHTML = T.feedback('info', 'First tap a verb, then tap its family.');
    });
    el.addEventListener('keydown', e => {
      const g = e.target.closest('.group');
      if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (selected) place(selected, g); }
    });
    // Drag as an extra (mouse, pen or finger)
    let drag = null;
    el.addEventListener('pointerdown', e => {
      const card = e.target.closest('.pool .word-card');
      if (!card || e.button > 0) return;
      drag = { card, x: e.clientX, y: e.clientY, ghost: null, over: null };
    });
    addEventListener('pointermove', e => {
      if (!drag) return;
      if (!drag.ghost) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 10) return;
        drag.ghost = drag.card.cloneNode(true); drag.ghost.classList.add('ghost'); document.body.appendChild(drag.ghost);
        select(drag.card);
      }
      drag.ghost.style.left = `${e.clientX - drag.ghost.offsetWidth / 2}px`;
      drag.ghost.style.top = `${e.clientY - drag.ghost.offsetHeight / 2}px`;
      const g = document.elementFromPoint(e.clientX, e.clientY);
      const over = g && g.closest && g.closest('.group');
      if (over !== drag.over) { if (drag.over) drag.over.classList.remove('over'); if (over) over.classList.add('over'); drag.over = over; }
    });
    const end = () => {
      if (!drag) return;
      if (drag.ghost) {
        drag.ghost.remove(); dragged = true;
        if (drag.over) { drag.over.classList.remove('over'); place(drag.card, drag.over); } else select(null);
        setTimeout(() => { dragged = false; }, 0);
      }
      drag = null;
    };
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  };

  /* ================= gap-fill =================
     opts: { prompt, sentence ('... ____ (take) ...'), mode: 'type'|'choice', options, answer,
             check(typed) -> { status: 'empty'|'right'|'wrong', message }, onAnswered(right) } */
  T.gapFill = (el, o) => {
    const [before, after] = o.sentence.split('____');
    const cue = after.match(/^\s*\(([^)]+)\)/);
    const rest = cue ? after.slice(cue[0].length) : after;
    const cueHtml = cue ? ` <span class="cue">(${esc(cue[1])})</span>` : '';
    const draw = gap => `<p class="sentence">${esc(before)}${gap}${cueHtml}${esc(rest)}</p>`;
    let answered = false;
    const finish = (res, typed) => {
      answered = true;
      el.querySelector('.sentence').outerHTML = draw(`<span class="gap-filled">${esc(o.answer)}</span>`);
      const you = res.status === 'wrong' && typed ? ` <span>You wrote <b>${esc(typed)}</b>.</span>` : '';
      const extra = res.status === 'wrong' && !res.message.includes(o.answer) ? ` The answer is <b>${esc(o.answer)}</b>.` : '';
      el.querySelector('.gap-fb').innerHTML = T.feedback(res.status, esc(res.message) + extra + you);
      o.onAnswered(res.status === 'right');
    };
    if (o.mode === 'choice') {
      el.innerHTML = `<p class="prompt">${esc(o.prompt)}</p>${draw('<span class="gap-blank" aria-label="gap"></span>')}
        <div class="choices">${EH.shuffle(o.options).map(w => `<button type="button" class="btn choice" data-w="${esc(w)}">${esc(w)}</button>`).join('')}</div>
        <div class="gap-fb" aria-live="polite"></div>`;
      el.querySelector('.choices').addEventListener('click', e => {
        const b = e.target.closest('.choice');
        if (!b || answered) return;
        const res = o.check(b.dataset.w);
        el.querySelectorAll('.choice').forEach(c => {
          c.disabled = true;
          if (c.dataset.w === o.answer) { c.classList.add('is-right'); c.textContent = `✓ ${c.dataset.w}`; }
          else if (c === b) { c.classList.add('is-wrong'); c.textContent = `✗ ${c.dataset.w}`; }
        });
        finish(res, null);
      });
      el.querySelector('.choice').focus();
    } else {
      el.innerHTML = `<p class="prompt">${esc(o.prompt)}</p>
        <form class="gap-form" autocomplete="off">${draw('<input class="gap-input" type="text" aria-label="Your answer" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done">')}
        <div class="actions"><button class="btn primary" type="submit">Check ✓</button></div></form>
        <div class="gap-fb" aria-live="polite"></div>`;
      const input = el.querySelector('.gap-input');
      el.querySelector('.gap-form').addEventListener('submit', e => {
        e.preventDefault();
        if (answered) return;
        const typed = input.value;
        const res = o.check(typed);
        if (res.status === 'empty') { el.querySelector('.gap-fb').innerHTML = T.feedback('info', 'Type your answer in the gap first.'); input.focus(); return; }
        el.querySelector('.gap-form .actions').remove();
        finish(res, typed.trim());
      });
      input.focus();
    }
  };

  /* ================= spot-error =================
     opts: { prompt, sentences: [text], errors: [{ sentence, wrong, correct, feedback }], mode: 'type'|'choice',
             optionsFor(err) -> [words], checkFix(err, typed) -> 'empty'|'right'|'wrong', onComplete(results) }
     results: [{ err, right }] where right is true only for a correct fix at the first try. */
  T.spotError = (el, o) => {
    const results = new Map();
    let active = null;
    const words = s => s.split(/([A-Za-zÀ-ſ']+)/);
    el.innerHTML = `<p class="prompt">${esc(o.prompt)}</p>
      <p class="counter" aria-live="polite"></p>
      <div class="panel" style="box-shadow:none;background:var(--soft)"><p class="passage">${o.sentences.map((s, si) =>
        `<span class="s">${words(s).map((w, wi) => wi % 2 ? `<button type="button" class="tok" data-s="${si}" data-w="${wi}">${esc(w)}</button>` : esc(w)).join('')}</span>`).join(' ')}</p></div>
      <div class="fix" hidden></div>
      <div class="spot-fb" aria-live="polite"></div>
      <div class="actions"><button type="button" class="btn small" data-act="show">Show me the answers</button></div>`;
    const fb = el.querySelector('.spot-fb'), fix = el.querySelector('.fix'), counter = el.querySelector('.counter');
    const count = () => { counter.textContent = `Wrong verbs found: ${results.size} of ${o.errors.length}`; };
    count();
    const errAt = (si, w) => o.errors.find(e => e.sentence === si && e.wrong.toLowerCase() === w.toLowerCase());
    const tokFor = err => [...el.querySelectorAll(`.tok[data-s="${err.sentence}"]`)].find(t => t.textContent.toLowerCase() === err.wrong.toLowerCase());
    function settle(err, right) {
      results.set(err, right);
      const t = tokFor(err);
      t.classList.remove('active'); t.classList.add('found'); t.disabled = true;
      t.innerHTML = `<del>${esc(err.wrong)}</del>${esc(err.correct)} <span aria-hidden="true">✓</span>`;
      t.setAttribute('aria-label', `${err.wrong}, corrected to ${err.correct}`);
      fix.hidden = true; active = null; count();
      if (results.size === o.errors.length) {
        el.querySelector('[data-act="show"]').remove();
        o.onComplete([...results].map(([e, r]) => ({ err: e, right: r })));
      }
    }
    function tryFix(typed) {
      const err = active, r = o.checkFix(err, typed);
      if (r === 'empty') { fb.innerHTML = T.feedback('info', 'Type the Standard English word first.'); return; }
      fb.innerHTML = r === 'right' ? T.feedback('right', `Yes! In Standard English we say <b>${esc(err.correct)}</b>.`) : T.feedback('wrong', esc(err.feedback));
      settle(err, r === 'right');
    }
    function openFix(err, tok) {
      el.querySelectorAll('.tok.active').forEach(t => t.classList.remove('active'));
      tok.classList.add('active'); active = err; fix.hidden = false;
      fix.innerHTML = o.mode === 'choice'
        ? `<label>You found one! <b>${esc(err.wrong)}</b> is not Standard English. Which word should it be?</label>
           <div class="fix-row">${EH.shuffle(o.optionsFor(err)).map(w => `<button type="button" class="btn choice" data-fix="${esc(w)}">${esc(w)}</button>`).join('')}</div>`
        : `<form class="fix-row" autocomplete="off"><label style="width:100%">You found one! <b>${esc(err.wrong)}</b> is not Standard English. What should it be?</label>
           <input class="gap-input" type="text" aria-label="The Standard English word" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done">
           <button class="btn primary" type="submit">Check ✓</button></form>`;
      fb.innerHTML = '';
      const inp = fix.querySelector('input');
      if (inp) { inp.focus(); fix.querySelector('form').addEventListener('submit', e => { e.preventDefault(); tryFix(inp.value); }); }
      else fix.querySelector('.choice').focus();
    }
    el.addEventListener('click', e => {
      const f = e.target.closest('[data-fix]');
      if (f && active) { tryFix(f.dataset.fix); return; }
      if (e.target.closest('[data-act="show"]')) {
        o.errors.filter(err => !results.has(err)).forEach(err => settle(err, false));
        fb.innerHTML = T.feedback('info', 'Here are all the wrong verbs, with the Standard English word next to each one.');
        return;
      }
      const tok = e.target.closest('.tok');
      if (!tok || tok.classList.contains('found')) return;
      const err = errAt(+tok.dataset.s, tok.textContent);
      if (err) openFix(err, tok);
      else {
        tok.classList.add('ok-tap'); setTimeout(() => tok.classList.remove('ok-tap'), 900);
        fb.innerHTML = T.feedback('info', `<b>${esc(tok.textContent)}</b> is fine. Keep looking.`);
      }
    });
  };
})();
