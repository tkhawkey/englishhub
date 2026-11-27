// Unit tests for engine/marking.js and engine/leitner.js. Run: node tools/test-marking.mjs
import { createRequire } from 'module';
import assert from 'assert/strict';
import fs from 'fs';
const require = createRequire(import.meta.url);
const { mark, norm } = require('../engine/marking.js');
const L = require('../engine/leitner.js');
const root = new URL('..', import.meta.url);
const read = p => JSON.parse(fs.readFileSync(new URL(p, root), 'utf8'));
const FB = read('data/irregular-verbs/feedback.json');
const { verbs } = read('data/irregular-verbs/verbs.json');
const { gapItems } = read('data/irregular-verbs/gap-items.json');
const V = id => verbs.find(v => v.id === id);
const I = id => gapItems.find(i => i.id === id);

let n = 0, failed = 0;
function test(name, fn) { n++; try { fn(); } catch (e) { failed++; console.log(`✗ ${name}\n  ${e.message}`); } }

// ---------- marking ----------
test('exact answer is right', () => assert.equal(mark('bought', I('buy-p1'), V('buy'), FB).status, 'right'));
test('case is ignored', () => assert.equal(mark('BoUgHt', I('buy-p1'), V('buy'), FB).status, 'right'));
test('spaces around and inside are ignored', () => assert.equal(mark('  bought \t', I('buy-p1'), V('buy'), FB).status, 'right'));
test('empty answer is not marked', () => assert.equal(mark('   ', I('buy-p1'), V('buy'), FB).status, 'empty'));
test('a near miss spelling is wrong', () => assert.equal(mark('brought', I('buy-p1'), V('buy'), FB).status, 'wrong'));
test('base + ed gets the irregular note', () => {
  const r = mark('buyed', I('buy-p1'), V('buy'), FB);
  assert.equal(r.kind, 'overgeneralised');
  assert.equal(r.message, 'Nearly. Buy is irregular: it changes to bought, not buyed.');
});
test('no-change verb + ed gets the "does not change" note', () => {
  const r = mark('cutted', I('cut-p1'), V('cut'), FB);
  assert.equal(r.message, 'Nearly. Cut does not change. It stays cut, not cutted.');
});
test('past + ed gets its own note', () => assert.equal(mark('boughted', I('buy-p1'), V('buy'), FB).kind, 'pastPlusEd'));
test('participle for past simple', () => assert.equal(mark('seen', I('see-p1'), V('see'), FB).kind, 'participleForPast'));
test('past simple for participle', () => assert.equal(mark('went', I('go-pp1'), V('go'), FB).kind, 'pastForParticiple'));
test('base form for past', () => assert.equal(mark('take', I('take-p1'), V('take'), FB).kind, 'base'));
test('got is right for the participle of get (British)', () => assert.equal(mark('got', I('get-pp1'), V('get'), FB).status, 'right'));
test('gotten gets the American English note', () => {
  const r = mark('Gotten', I('get-pp1'), V('get'), FB);
  assert.equal(r.status, 'wrong');
  assert.equal(r.message, 'Gotten is used in American English. In British English we say got.');
});
test('brung gets the Standard English note', () => assert.match(mark('brung', I('bring-p1'), V('bring'), FB).message, /Standard English/));
test('was / were swap has a specific note', () => {
  const it = gapItems.find(i => i.verbId === 'be' && i.answer === 'were');
  assert.match(mark('was', it, V('be'), FB).message, /more than one/);
});
test('accepted variant counts only when listed', () => {
  const verb = { base: 'learn', past: ['learnt'], participle: ['learnt'], accept: { past: ['learned'] }, notes: {}, wrongForms: {} };
  const item = { tense: 'past', answer: 'learnt' };
  assert.equal(mark('learned', item, verb, FB).status, 'right');
  assert.equal(mark('learned', { tense: 'participle', answer: 'learnt' }, verb, FB).status, 'wrong');
});
test('curly apostrophes are straightened', () => assert.equal(norm('don’t'), "don't"));
test('every gap answer marks as right', () => {
  for (const it of gapItems) assert.equal(mark(it.answer, it, V(it.verbId), FB).status, 'right', it.id);
});
test('no wrong choice marks as right', () => {
  for (const it of gapItems) it.options.slice(1).forEach(o => assert.equal(mark(o, it, V(it.verbId), FB).status, 'wrong', `${it.id} ${o}`));
});

// ---------- Leitner ----------
test('right moves up one box, top is 3', () => {
  const s = L.fresh(2);
  assert.equal(L.answer(s, 'buy', true), 2);
  assert.equal(L.answer(s, 'buy', true), 3);
  assert.equal(L.answer(s, 'buy', true), 3);
});
test('wrong goes back to box 1', () => { const s = L.fresh(2); s.boxes.buy = 3; assert.equal(L.answer(s, 'buy', false), 1); });
test('box 2 due every second session, box 3 every fourth', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(s => L.isDue(2, s)), [false, true, false, true, false, true, false, true]);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map(s => L.isDue(3, s)), [false, false, false, true, false, false, false, true]);
  assert.ok(L.isDue(1, 7));
});
test('session has 10 verbs, box 1 first, at most 4 new', () => {
  const ids = Array.from({ length: 30 }, (_, i) => `v${i}`);
  const s = L.fresh(2); s.session = 1;
  ids.slice(0, 3).forEach(id => { s.boxes[id] = 1; });
  ids.slice(3, 20).forEach(id => { s.boxes[id] = 3; });
  const p = L.pick(ids, s);
  assert.equal(p.length, 10);
  assert.deepEqual(p.slice(0, 3), ['v0', 'v1', 'v2']);
  assert.equal(new Set(p).size, 10);
});
test('fewer verbs than 10 gives them all once', () => assert.equal(L.pick(['a', 'b', 'c'], L.fresh(1)).length, 3));
test('clean repairs bad saved data', () => {
  const s = L.clean({ level: 9, session: -3, boxes: { buy: 2, x: 7, y: 'a' } }, 2);
  assert.deepEqual(s, { level: 2, session: 0, boxes: { buy: 2 } });
  assert.deepEqual(L.clean(null, 2), { level: 2, session: 0, boxes: {} });
});

console.log(failed ? `\n${failed} of ${n} tests failed` : `All ${n} tests passed`);
process.exit(failed ? 1 : 0);
