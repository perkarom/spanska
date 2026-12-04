'use strict';
// Kör före varje push: node tools/test.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const L = require('../app.js');
const test = (name, fn) => {
  try { fn(); console.log('✓', name); } catch (e) { console.log('✗', name, '\n ', e.message); process.exitCode = 1; }
};

test('ordlistan: unika id, giltiga artiklar, nivåer och bilder', () => {
  const ids = new Set(), levels = new Set(L.LEVELS.map((l) => l.id));
  for (const w of L.WORDS) {
    assert.match(w.id, /^[a-z_]+$/);
    assert(!ids.has(w.id), 'dubbelt id ' + w.id); ids.add(w.id);
    assert(['', 'el', 'la', 'los', 'las'].includes(w.art), w.id);
    assert(!/^(el|la|los|las) /.test(w.es), w.id + ': artikeln ska stå i art');
    assert.equal(w.es, w.es.normalize('NFC'));
    assert(w.sv && levels.has(w.level), w.id);
    assert(w.pic === null || typeof w.pic === 'string' || /^#[0-9a-f]{6}$/.test(w.pic.color) || w.pic.num > 0, w.id);
  }
});
test('tusentals fyrval utan krockar, på alla ord och typer', () => {
  for (const w of L.WORDS) for (const type of ['lyssna', 'bild', 'oversatt']) for (let i = 0; i < 200; i++) {
    const q = L.makeQuestion(w, type);
    const o = q.opts.map((id) => L.WORD[id]);
    assert.equal(new Set(q.opts).size, 4, w.id);
    assert(q.opts.includes(w.id));
    for (const a of o) for (const b of o) if (a !== b) {
      assert(!(a.grp && a.grp === b.grp), a.id + '/' + b.id);
      assert.notEqual(a.sv, b.sv); assert.notEqual(L.esFull(a), L.esFull(b));
      if (a.pic) assert.notDeepEqual(a.pic, b.pic);
    }
    if (!w.pic) assert.notEqual(q.type, 'bild');
    if (L.answerKind(q.type, w) === 'pic') assert(o.every((x) => x.pic));
  }
});
test('omgångar: rätt längd, lättare typer först, inget ord två gånger i rad', () => {
  for (const lvl of L.LEVELS) for (const n of L.ROUND_CHOICES) for (const best of [0, 2]) for (let i = 0; i < 100; i++) {
    const p = L.newPlayer(); if (best) p.best[lvl.id] = best;
    const r = L.buildRound(lvl, p, n);
    assert.equal(r.length, n);
    const order = r.map((q) => ['lyssna', 'bild', 'oversatt'].indexOf(q.type));
    assert.deepEqual(order, order.slice().sort());
    if (!best) assert(!r.some((q) => q.type === 'oversatt')); else assert(r.some((q) => q.type === 'oversatt'));
    r.forEach((q, j) => j && assert.notEqual(q.id, r[j - 1].id));
    assert.equal(new Set(r.map((q) => q.id)).size, Math.min(n, L.wordsOf(lvl.id).length));
  }
});
test('ord som övats minst kommer med', () => {
  const p = L.newPlayer();
  const lvl = L.LEVELS.find((l) => l.id === 'djur');
  const one = L.buildRound(lvl, p, 10); one.forEach((q) => L.recordWord(p, q.id, true, 1000));
  const two = new Set(L.buildRound(lvl, p, 10).map((q) => q.id));
  L.wordsOf('djur').filter((w) => !p.words[w.id]).forEach((w) => assert(two.has(w.id)));
});
test('samma ord igen får nya alternativ och markeras', () => {
  const q = L.again(L.makeQuestion(L.WORD.gato, 'bild'));
  assert(q.again && q.id === 'gato' && q.type === 'bild' && q.opts.length === 4);
});
test('ordstatistik', () => {
  const p = L.newPlayer();
  L.recordWord(p, 'gato', true, 2000); L.recordWord(p, 'gato', false, 9000);
  assert.deepEqual(p.words.gato, { right: 1, wrong: 1, avgMs: 2000, recent: [1, 0] });
  for (let i = 0; i < 9; i++) L.recordWord(p, 'gato', true, 99999);
  assert.deepEqual(p.words.gato.recent, [1, 1, 1, 1, 1]); assert(p.words.gato.avgMs <= 20000);
});
test('stjärnor', () => {
  assert.deepEqual([[10, 10], [9, 10], [8, 10], [6, 10], [5, 10], [5, 5], [4, 5], [18, 20], [17, 20]]
    .map(([c, n]) => L.starsFor(c, n)), [3, 3, 2, 2, 1, 3, 2, 3, 2]);
});
test('kronor och svårare nivå', () => {
  const p = L.newPlayer(), [a, b, c] = L.LEVELS;
  p.perfect[a.id] = 2; assert(!L.isCrowned(p, a.id)); assert.equal(L.crownDots(p, a.id), '●●○');
  p.perfect[a.id] = 3; assert(L.isCrowned(p, a.id)); assert.equal(L.crownDots(p, a.id), '');
  p.perfect[b.id] = 3; assert.equal(L.harderLevel(p, a.id), c);
  assert.equal(L.harderLevel(p, L.LEVELS.at(-1).id), null);
});
test('dagens mål och dagar i rad', () => {
  const p = L.newPlayer(); p.goal = { type: 'right', value: 10 };
  for (let i = 0; i < 9; i++) assert.equal(L.recordDaily(p, true, 1000, '2026-12-31'), false);
  L.recordDaily(p, true, 1000, '2026-12-31', false); // 👑-nivå räknas inte
  assert.equal(L.recordDaily(p, false, 1000, '2026-12-31'), false);
  assert.equal(L.recordDaily(p, true, 1000, '2026-12-31'), true);
  for (let i = 0; i < 10; i++) L.recordDaily(p, true, 1000, '2027-01-01');
  assert.equal(L.streakInfo(p, '2027-01-01').count, 2);
  assert.equal(L.streakInfo(p, '2027-01-02').count, 2);
  assert.equal(L.streakInfo(p, '2027-01-03').count, 0);
  assert.equal(p.days['2026-12-31'].r, 11);
});
test('spara och hämta', () => {
  const p = L.newPlayer('Åsa B', '🐼');
  L.recordWord(p, 'leon', true, 1500); p.best.djur = 3; p.perfect.djur = 2; p.stickers['🐶'] = 1;
  L.recordDaily(p, true, 1500); L.addRound(p, { l: 'djur', c: 9, n: 10, s: 3 });
  const b = L.parseBackup(JSON.stringify(L.makeBackup(p)));
  for (const k of Object.keys(b)) assert.deepEqual(b[k], p[k], k);
  assert.match(L.backupName(p, '2026-12-04'), /^hola-asab-2026-12-04\.json$/);
  assert.equal(L.backupName(L.newPlayer(), '2026-12-04'), 'hola-2026-12-04.json');
  assert.throws(() => L.parseBackup('x')); assert.throws(() => L.parseBackup('{"app":"gangerkungen"}'));
  const dirty = L.parseBackup(JSON.stringify({ app: 'hola', words: { constructor: {}, hund: {}, gato: { right: -1, recent: [1, 7] } }, best: { x: 3, djur: 9 } }));
  assert.deepEqual(dirty.words, { gato: { right: 0, wrong: 0, avgMs: 0, recent: [1] } });
  assert.deepEqual(dirty.best, { djur: 3 });
});
test('lagring: tom, trasig och sparad', () => {
  for (const t of [null, '', '{', '[]', '{"players":[null]}']) assert.equal(L.loadStore(t).players.length, 1);
  const r = L.loadStore(null); r.speak = false; r.players[0].best.hej = 2;
  assert.deepEqual(L.loadStore(JSON.stringify(r)), r);
});
test('alla ljudklipp finns, inga överblivna', () => {
  const names = L.allClips().map((c) => c.name);
  assert.equal(new Set(names).size, names.length, 'dubbla klippnamn');
  const missing = names.filter((n) => { try { return fs.statSync(path.join(ROOT, 'audio', n + '.mp3')).size < 2000; } catch (e) { return true; } });
  assert.deepEqual(missing, []);
  assert.deepEqual(fs.readdirSync(path.join(ROOT, 'audio')).filter((f) => !names.includes(f.replace('.mp3', ''))), []);
});
test('inga upplästa ord som rösten uttalar fel', () => {
  for (const c of L.allClips()) assert(!/hurra/i.test(c.text), c.name);
});
test('version, cache, namn och filer stämmer överens', () => {
  const sw = read('sw.js');
  assert.equal(sw.match(/CACHE = 'hola-v(\d+)'/)[1], L.APP_VERSION);
  assert.equal(sw.match(/AUDIO_CACHE = '([^']+)'/)[1], L.AUDIO_CACHE);
  assert.equal(sw.match(/hola-v(\d+)/)[1], L.APP_VERSION, 'versionskollen läser den första träffen');
  assert.equal(JSON.parse(read('manifest.webmanifest')).name, L.APP_NAME);
  assert(read('index.html').includes(`<title>${L.APP_NAME}</title>`));
  for (const [, f] of sw.match(/FILES = \[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)) if (f !== './') assert(fs.existsSync(path.join(ROOT, f)), f);
  assert(L.NEWS.every((n) => n.v <= Number(L.APP_VERSION) && n.say));
});
