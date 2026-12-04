'use strict';

/* ---------- Konstanter & ren logik (testbar i node) ---------- */
const APP_NAME = '¡Hola!'; // samma namn i manifest.webmanifest och <title>
const APP_VERSION = '4'; // höj tillsammans med CACHE i sw.js
const AUDIO_CACHE = 'hola-audio-v2'; // samma som i sw.js
const { levels: LEVELS, words: WORDS } = typeof module !== 'undefined' ? require('./words.js') : HOLA;

// Nyheter som visas (och läses upp) en gång efter en uppdatering: { v: 2, items: ['…'], say: '…' }
// say = text för ljudklippet audio/nyhet_<v>.mp3
const NEWS = [
  { v: 4, items: ['👂 <b>Lyssna</b> och tryck på bilder', '📖 <b>Läs</b> orden på spanska'],
    say: 'Nu finns det två knappar på varje nivå. Örat betyder att du lyssnar och trycker på bilder. Boken är för dig som vill läsa orden.' },
];
function newsFor(seen) { return NEWS.filter((n) => n.v > seen); }
const ROUND_LEN = 10;
const ROUND_CHOICES = [5, 10, 15, 20]; // väljs under För vuxna
function roundLenOf(p) { return ROUND_CHOICES.includes(p && p.roundLen) ? p.roundLen : ROUND_LEN; }

const STICKERS = ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮',
  '🐷', '🐸', '🐵', '🐔', '🐧', '🦄', '🐝', '🦋', '🐞', '🐢', '🐙', '🐬',
  '🐳', '🦒', '🐘', '🦔', '🌈', '🌻', '🍓', '🍦', '🧁', '🎈', '⭐', '👑',
  '🦖', '🚀', '🎠', '💎', '🦩'];

/* ---------- Ord ---------- */
const WORD = Object.fromEntries(WORDS.map((w) => [w.id, w]));
const wordsOf = (levelId) => WORDS.filter((w) => w.level === levelId);
// Så som ordet visas och läses upp: "el gato", "rojo"
const esFull = (w) => (w.art ? w.art + ' ' : '') + w.es;

function shuffle(arr, rnd = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ---------- Frågor ----------
   type: 'lyssna'  = spanska ordet läses upp, välj bild (utan bild: välj svenskt ord)
         'bild'    = en bild visas, välj spanskt ord
         'oversatt'= svenska ordet visas och läses upp, välj spanskt ord */
// Vad svarsknapparna visar: 'pic', 'sv' eller 'es'
function answerKind(type, w) {
  if (type !== 'lyssna') return 'es';
  return w.pic ? 'pic' : 'sv';
}
// Får två ord stå i samma fyrval?
function clash(a, b) {
  return a.id === b.id || (!!a.grp && a.grp === b.grp) || a.sv === b.sv || esFull(a) === esFull(b) ||
    (!!a.pic && JSON.stringify(a.pic) === JSON.stringify(b.pic));
}
// Rätt ord + andra från samma nivå, blandade (lista med id). Fyra val, men tre när svenska ord läses upp.
function makeOptions(w, type, rnd = Math.random) {
  const out = [w];
  const size = answerKind(type, w) === 'sv' ? 3 : 4;
  for (const x of shuffle(wordsOf(w.level), rnd)) {
    if (out.length === size) break;
    if (answerKind(type, w) === 'pic' && !x.pic) continue;
    if (!out.some((y) => clash(x, y))) out.push(x);
  }
  return shuffle(out, rnd).map((x) => x.id);
}
function makeQuestion(w, type, rnd = Math.random) {
  const t = type === 'bild' && !w.pic ? 'lyssna' : type; // ord utan bild får aldrig en bildfråga
  return { id: w.id, type: t, opts: makeOptions(w, t, rnd) };
}

/* Varje nivå har två delar med egna stjärnor och egen krona:
   👂 Lyssna = bara ljud och bilder (kräver ingen läsning), 📖 Läs = de spanska orden i text.
   key används i best, perfect och days: 'djur' = Lyssna, 'djur_las' = Läs */
const PARTS = [{ id: 'lyssna', icon: '👂', title: 'Lyssna', suffix: '' }, { id: 'las', icon: '📖', title: 'Läs', suffix: '_las' }];
const COURSES = PARTS.flatMap((part) => LEVELS.map((level) => ({ key: level.id + part.suffix, level, part })));
const courseOf = (key) => COURSES.find((c) => c.key === key);
const courseText = (c) => `${c.level.icon} ${c.level.title} ${c.part.icon}`;

// Övningstyper för en omgång, de lättare först. first = barnet har inte spelat delen förut.
function typesFor(n, hasPics, part, first) {
  if (part === 'lyssna') return Array(n).fill('lyssna');
  const b = !hasPics ? 0 : first ? n : Math.ceil(n / 2);
  return [...Array(b).fill('bild'), ...Array(n - b).fill('oversatt')];
}

// Ord till en omgång: de som övats minst kommer med först, alla används innan något upprepas,
// och samma ord kommer aldrig två gånger i rad.
function pickWords(pool, stats, n, rnd = Math.random) {
  const seen = (w) => { const s = stats && stats[w.id]; return s ? s.right + s.wrong : 0; };
  const order = shuffle(pool, rnd).sort((a, b) => seen(a) - seen(b));
  const out = [];
  while (out.length < n) {
    const batch = shuffle(order.slice(0, Math.min(order.length, n - out.length)), rnd);
    const last = out[out.length - 1];
    if (last && batch[0] === last) {
      if (batch.length > 1) batch.push(batch.shift());
      else batch[0] = order.find((w) => w !== last);
    }
    out.push(...batch);
  }
  return out;
}

function buildRound(course, player, n = ROUND_LEN, rnd = Math.random) {
  const pool = wordsOf(course.level.id);
  const first = !((player && player.best) || {})[course.key];
  const types = typesFor(n, pool.some((w) => w.pic), course.part.id, first);
  return pickWords(pool, player && player.words, n, rnd).map((w, i) => makeQuestion(w, types[i], rnd));
}
// Samma ord igen senare i omgången, med nya svarsalternativ
function again(q, rnd = Math.random) { return { ...makeQuestion(WORD[q.id], q.type, rnd), again: true }; }

/* ---------- Statistik per ord (samma form som i Gångerkungen) ---------- */
const RECENT = 5; // bara de senaste svaren räknas
// Bara första försöket räknas. ms = tid från att ordet lästs klart.
function recordWord(p, id, ok, ms) {
  const s = p.words[id] || (p.words[id] = { right: 0, wrong: 0, avgMs: 0, recent: [] });
  if (ok) {
    const t = Math.round(Math.min(Math.max(0, ms), 20000));
    s.avgMs = s.right ? Math.round(s.avgMs * 0.7 + t * 0.3) : t;
    s.right++;
  } else s.wrong++;
  s.recent = s.recent.concat(ok ? 1 : 0).slice(-RECENT);
  return s;
}

function starsFor(firstTry, total = ROUND_LEN) {
  if (firstTry >= total - Math.floor(total / 10)) return 3; // 1 fel per 10 tal (5 tal: alla rätt)
  if (firstTry >= total * 0.6) return 2;
  return 1; // en stjärna för att man spelade klart
}

function nextSticker(owned, rnd = Math.random) {
  const missing = STICKERS.filter((s) => !owned[s]);
  const from = missing.length ? missing : STICKERS;
  return from[Math.floor(rnd() * from.length)];
}

/* ---------- Ljudklipp ---------- */
const PRAISE = ['Rätt! 🎉', 'Snyggt! 🌟', 'Jättebra! 💪', 'Toppen! 🥳', 'Superbra! ⭐'];
const RESULT_TITLES = ['', 'Bra kämpat!', 'Jättebra!', 'Fantastiskt!'];
const PHRASES = {
  ratt_0: 'Rätt!', ratt_1: 'Snyggt!', ratt_2: 'Jättebra!', ratt_3: 'Toppen!', ratt_4: 'Superbra!',
  nastan: 'Nästan! Försök igen.',
  svar: 'Rätt svar är:',
  res_1: 'Bra kämpat!', res_2: 'Jättebra!', res_3: 'Fantastiskt!',
  upplasning: 'Nu läser jag upp orden.',
  mal_klart: 'Jättebra! Dagens mål är klart!',
  krona: 'Du kan redan det här! Vill du prova något svårare?',
  svarare: 'Jättebra! Vill du prova något svårare?',
  nyhet: 'Det finns något nytt i appen!',
  i_lyssna: 'Lyssna, och tryck på rätt bild.',
  i_betyder: 'Lyssna. Vad betyder ordet på svenska?',
  i_bild: 'Vad heter det här på spanska? Tryck på orden och lyssna.',
  i_oversatt: 'Vad heter det här ordet på spanska?',
};
// Vilken instruktion som hör till en fråga
function instrOf(q) {
  return q.type === 'lyssna' ? (WORD[q.id].pic ? 'i_lyssna' : 'i_betyder') : 'i_' + q.type;
}
// Ett klipp = { name, text, lang }. Texten används av tools/make_audio.py och av telefonens röst som reserv.
const clipEs = (w) => ({ name: 'es_' + w.id, text: esFull(w), lang: 'es-ES' });
const clipSv = (w) => ({ name: 'sv_' + w.id, text: w.sv, lang: 'sv-SE' });
const clipPhrase = (k) => ({ name: k, text: PHRASES[k], lang: 'sv-SE' });
const clipNews = (n) => ({ name: 'nyhet_' + n.v, text: n.say, lang: 'sv-SE' });
function allClips() {
  return [...WORDS.map(clipEs), ...WORDS.map(clipSv), ...Object.keys(PHRASES).map(clipPhrase), ...NEWS.map(clipNews)];
}

/* ---------- Kronor: en nivå man kan (låses aldrig) ---------- */
const CROWN_AT = 3; // antal omgångar med 3 stjärnor
function isCrowned(d, id) { return ((d.perfect && d.perfect[id]) || 0) >= CROWN_AT; }
// Prickar mot kronan, t.ex. "●●○" (tom sträng när nivån redan har krona)
function crownDots(d, id) {
  if (isCrowned(d, id)) return '';
  const n = (d.perfect && d.perfect[id]) || 0;
  return '●'.repeat(n) + '○'.repeat(CROWN_AT - n);
}
// Nästa nivå utan krona i samma del. Är alla nivåer i Lyssna klara föreslås Läs.
function harderLevel(d, key) {
  const c = courseOf(key);
  const rest = COURSES.slice(COURSES.indexOf(c) + 1).filter((x) => !isCrowned(d, x.key));
  return rest.find((x) => x.part === c.part) || rest[0] || null;
}

/* ---------- Dagens mål och dagar i rad (samma logik som Gångerkungen, bara "rätt svar") ---------- */
const GOAL_VALUES = [10, 20, 30, 50];
const DEFAULT_GOAL = { type: 'right', value: 20 };
const MAX_Q_MS = 30000; // max tid som räknas per fråga
const DAYS_KEEP = 365;

function todayStr(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function prevDay(date) {
  const [y, m, d] = date.split('-').map(Number);
  return todayStr(new Date(y, m - 1, d - 1)); // Date hanterar månads-/årsskiften och sommartid
}
function fixGoal(g) {
  if (g && g.type === 'off') return { type: 'off', value: 0 };
  if (g && g.type === 'right' && GOAL_VALUES.includes(g.value)) return { type: 'right', value: g.value };
  return { ...DEFAULT_GOAL };
}
function dailyOf(p, date = todayStr()) {
  if (!p.daily || p.daily.date !== date) p.daily = { date, right: 0, done: false };
  return p.daily;
}
function goalProgress(p, date = todayStr()) {
  const g = fixGoal(p.goal);
  if (g.type === 'off') return { type: 'off', done: false, frac: 0, short: '' };
  const d = dailyOf(p, date);
  const done = d.done || d.right >= g.value;
  return { type: 'right', done, frac: Math.min(1, d.right / g.value), right: d.right, goal: g.value,
    short: done ? '🎯 ✅' : `🎯 ${d.right}/${g.value}` };
}
function markStreakDay(p, date) {
  p.streakDays = p.streakDays || [];
  if (!p.streakDays.includes(date)) p.streakDays = p.streakDays.concat(date).slice(-400);
  p.bestStreak = Math.max(p.bestStreak || 0, streakInfo(p, date).count);
}
// Sviten lever hela dagen: räknas från idag om dagen är klar, annars från igår.
function streakInfo(p, date = todayStr()) {
  const set = new Set(p.streakDays || []);
  const todayDone = set.has(date);
  let d = todayDone ? date : prevDay(date);
  let count = 0;
  while (set.has(d)) { count++; d = prevDay(d); }
  return { count, todayDone, best: Math.max(p.bestStreak || 0, count) };
}
// Avslutade omgångar per dag (för vuxna): nivå, rätt på första försöket, antal frågor, stjärnor
const ROUNDS_PER_DAY = 40;
function cleanRounds(g) {
  if (!Array.isArray(g)) return null;
  const ids = new Set(COURSES.map((c) => c.key));
  const num = (x) => (Number.isFinite(+x) && +x > 0 ? Math.floor(+x) : 0);
  const out = g.filter((x) => x && ids.has(x.l)).slice(-ROUNDS_PER_DAY)
    .map((x) => ({ l: x.l, c: num(x.c), n: num(x.n), s: Math.min(3, num(x.s)) }));
  return out.length ? out : null;
}
function addRound(p, round, date = todayStr()) {
  p.days = p.days || {};
  const day = p.days[date] || (p.days[date] = { r: 0, w: 0, ms: 0 });
  day.g = (day.g || []).concat(round).slice(-ROUNDS_PER_DAY);
  return day;
}
function roundText(x) {
  const c = courseOf(x.l);
  return { what: c ? courseText(c) : '?', res: `${x.c}/${x.n}` + (x.s ? ' ' + '⭐'.repeat(x.s) : '') };
}
function trimDays(days) {
  const keys = Object.keys(days).sort();
  keys.slice(0, Math.max(0, keys.length - DAYS_KEEP)).forEach((k) => delete days[k]);
  return days;
}
// Registrera ett svar. Returnerar true om dagens mål nåddes precis nu.
// counts = false: nivå med krona, syns i dag-för-dag men räknas inte till målet/sviten
function recordDaily(p, ok, ms, date = todayStr(), counts = true) {
  p.days = p.days || {};
  const day = p.days[date] || (p.days[date] = { r: 0, w: 0, ms: 0 });
  if (ok) day.r++; else day.w++;
  day.ms += Math.min(Math.max(0, ms), MAX_Q_MS);
  if (Object.keys(p.days).length > DAYS_KEEP) trimDays(p.days);
  if (!counts || !ok) return false;
  const d = dailyOf(p, date);
  d.right++;
  if (fixGoal(p.goal).type === 'off') { markStreakDay(p, date); return false; }
  if (d.done) return false;
  if (goalProgress(p, date).done) {
    d.done = true;
    p.goalDays = (p.goalDays || []).concat(date).slice(-400);
    markStreakDay(p, date);
    return true;
  }
  return false;
}
// De senaste n dagarna (äldst först), även dagar utan övning
function daySummary(p, n, date = todayStr()) {
  const goals = new Set(p.goalDays || []);
  const out = [];
  let d = date;
  for (let i = 0; i < n; i++) {
    const v = (p.days && p.days[d]) || { r: 0, w: 0, ms: 0 };
    out.unshift({ date: d, r: v.r, w: v.w, ms: v.ms, goal: goals.has(d) });
    d = prevDay(d);
  }
  return out;
}

/* ---------- Spelare, lagring, spara / hämta som fil ---------- */
const num = (x) => (Number.isFinite(x) && x >= 0 ? Math.round(x) : 0);
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const PLAYER_KEYS = ['words', 'best', 'perfect', 'stickers', 'days', 'goalDays', 'streakDays', 'bestStreak'];
// Rensar data från fil eller lagring: okända ord, nivåer och felaktiga värden tas bort
function cleanProgress(b) {
  const ids = new Set(COURSES.map((c) => c.key));
  const byLevel = (o, max) => {
    const out = {};
    if (isObj(o)) for (const [k, v] of Object.entries(o)) if (ids.has(k) && num(v)) out[k] = Math.min(max, num(v));
    return out;
  };
  const words = {};
  if (isObj(b.words)) for (const [k, v] of Object.entries(b.words)) {
    if (!Object.hasOwn(WORD, k) || !isObj(v)) continue;
    words[k] = { right: num(v.right), wrong: num(v.wrong), avgMs: num(v.avgMs),
      recent: (Array.isArray(v.recent) ? v.recent : []).filter((x) => x === 0 || x === 1).slice(-RECENT) };
  }
  const stickers = {};
  if (isObj(b.stickers)) for (const [k, v] of Object.entries(b.stickers)) {
    if (STICKERS.includes(k) && num(v)) stickers[k] = num(v);
  }
  const days = {};
  if (isObj(b.days)) for (const [k, v] of Object.entries(b.days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !isObj(v)) continue;
    days[k] = { r: num(v.r), w: num(v.w), ms: num(v.ms) };
    const g = cleanRounds(v.g);
    if (g) days[k].g = g;
  }
  const dates = (a) => (Array.isArray(a) ? a.filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)).slice(-400) : []);
  return { words, best: byLevel(b.best, 3), perfect: byLevel(b.perfect, 999), stickers, days: trimDays(days),
    goalDays: dates(b.goalDays), streakDays: dates(b.streakDays), bestStreak: num(b.bestStreak) };
}
function newPlayer(name = '', avatar = '🦊') {
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, avatar,
    ...cleanProgress({}), goal: { ...DEFAULT_GOAL }, daily: null, roundLen: ROUND_LEN,
    seenNews: Number(APP_VERSION), // ny spelare: inga gamla nyheter
  };
}
// Alltid minst en spelare. Spelarvyn kommer senare, men formatet är klart för flera.
function loadStore(text) {
  let r;
  try { r = JSON.parse(text); } catch (e) { r = null; }
  if (!isObj(r)) r = {};
  const players = (Array.isArray(r.players) ? r.players : []).filter(isObj).map((p) => ({
    ...newPlayer(), ...p, ...cleanProgress(p), goal: fixGoal(p.goal), roundLen: roundLenOf(p),
    seenNews: Number.isFinite(p.seenNews) ? p.seenNews : Number(APP_VERSION),
  }));
  if (!players.length) players.push(newPlayer());
  return {
    players, current: players.some((p) => p.id === r.current) ? r.current : players[0].id,
    sound: r.sound !== false, speak: r.speak !== false,
  };
}
function makeBackup(p) {
  const b = { app: 'hola', version: 1, saved: new Date().toISOString(), name: p.name, avatar: p.avatar };
  PLAYER_KEYS.forEach((k) => { b[k] = p[k]; });
  return b;
}
function parseBackup(text) {
  let b;
  try { b = JSON.parse(text); } catch (e) { throw new Error('Filen går inte att läsa.'); }
  if (!isObj(b) || b.app !== 'hola') throw new Error('Det här är ingen fil från ' + APP_NAME);
  return cleanProgress(b);
}
function backupName(p, date = todayStr()) {
  const safe = p.name.normalize('NFD').replace(/[^A-Za-z0-9]+/g, '').toLowerCase();
  return 'hola-' + (safe ? safe + '-' : '') + date + '.json';
}

if (typeof module !== 'undefined') {
  module.exports = { PARTS, COURSES, courseOf, APP_NAME, APP_VERSION, AUDIO_CACHE, LEVELS, WORDS, WORD, STICKERS, PHRASES, PRAISE, NEWS, newsFor,
    ROUND_CHOICES, roundLenOf, wordsOf, esFull, answerKind, clash, makeOptions, makeQuestion, typesFor, pickWords,
    buildRound, again, recordWord, starsFor, nextSticker, instrOf, allClips, CROWN_AT, isCrowned, crownDots, harderLevel,
    todayStr, prevDay, fixGoal, goalProgress, streakInfo, recordDaily, addRound, roundText, daySummary,
    newPlayer, loadStore, makeBackup, parseBackup, backupName };
}

/* ---------- UI ---------- */
if (typeof document !== 'undefined') {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);

  let pendingReload = false; // ny version kom under en omgång eller medan en ruta var öppen
  const STORE = 'hola-v1';
  let stored = null;
  try { stored = localStorage.getItem(STORE); } catch (e) { /* ingen lagring */ }
  const root = loadStore(stored); // alla spelare + inställningar
  const data = root.players.find((p) => p.id === root.current); // aktiv spelare
  function save() { try { localStorage.setItem(STORE, JSON.stringify(root)); } catch (e) { /* ignorera */ } }

  /* Ljud */
  let audio;
  function unlockAudio() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state !== 'running') audio.resume();
    } catch (e) { /* inget ljud */ }
  }
  ['pointerup', 'touchend', 'click', 'keydown'].forEach((ev) =>
    document.addEventListener(ev, unlockAudio, { capture: true, passive: true }));

  function tones(notes, type, vol) {
    if (!root.sound) return;
    try {
      unlockAudio();
      if (!audio) return;
      notes.forEach((f, i) => {
        const o = audio.createOscillator();
        const g = audio.createGain();
        o.type = type;
        o.frequency.value = f;
        const t = audio.currentTime + i * 0.11;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        o.connect(g).connect(audio.destination);
        o.start(t);
        o.stop(t + 0.22);
      });
    } catch (e) { /* inget ljud */ }
  }
  const sndRight = () => tones([660, 880, 1100], 'triangle', 0.25);
  const sndWrong = () => tones([330, 260], 'sine', 0.18);
  const sndWin = () => tones([523, 659, 784, 1047], 'triangle', 0.25);

  /* Uppläsning: telefonens röst är bara reserv när ett klipp saknas */
  function sayTTS(clip) {
    if (!window.speechSynthesis) return;
    try {
      const u = new SpeechSynthesisUtterance(clip.text);
      u.lang = clip.lang;
      const v = speechSynthesis.getVoices().filter((x) => x.lang.replace('_', '-').startsWith(clip.lang.slice(0, 2)));
      const best = v.find((x) => x.lang.replace('_', '-') === clip.lang) || v[0];
      if (best) u.voice = best;
      u.rate = 0.9;
      speechSynthesis.speak(u); // köas av webbläsaren
    } catch (e) { /* ingen uppläsning */ }
  }

  // Inspelade klipp (audio/<namn>.mp3) spelas via Web Audio, som redan är upplåst efter första trycket.
  // Klippen köas: ett nytt klipp börjar först när det förra har talat klart, så inget klipps av.
  const clips = new Map();
  const playing = new Set();
  let voiceEnd = 0;          // när (i audio-tid) det senast köade klippet har talat klart
  let chain = Promise.resolve();
  let sayToken = 0;

  // Var talet slutar i klippet (efter det kommer bara tystnad)
  function speechEnd(buf) {
    const x = buf.getChannelData(0);
    let i = x.length - 1;
    while (i > 0 && Math.abs(x[i]) < 0.01) i--;
    return Math.min(buf.duration, i / buf.sampleRate + 0.15);
  }
  function loadClip(name) {
    if (!clips.has(name)) {
      const p = fetch(`audio/${name}.mp3`)
        .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then((buf) => new Promise((ok, bad) => audio.decodeAudioData(buf, ok, bad)))
        .then((buf) => ({ buf, end: speechEnd(buf) }));
      p.catch(() => clips.delete(name));
      clips.set(name, p);
    }
    return clips.get(name);
  }
  function stopVoice() {
    $$('#options .speaking').forEach((b) => b.classList.remove('speaking'));
    sayToken++;
    chain = Promise.resolve();
    playing.forEach((src) => { try { src.stop(); } catch (e) { /* redan slut */ } });
    playing.clear();
    voiceEnd = 0;
    if (window.speechSynthesis) speechSynthesis.cancel();
  }
  // Läs upp en lista klipp i följd. interrupt = avbryt det som låter (t.ex. när man trycker på ett ord).
  // Ger tillbaka ett löfte med hur många ms det är kvar tills allt har lästs klart.
  function say(list, { delay = 0, interrupt = false } = {}) {
    if (interrupt) stopVoice();
    unlockAudio();
    const token = sayToken;
    const asked = audio ? audio.currentTime : 0;
    for (const clip of list) {
      chain = chain.then(async () => {
        if (token !== sayToken) return;
        try {
          if (!audio) throw new Error('inget ljud');
          const c = await loadClip(clip.name);
          if (token !== sayToken) return;
          const src = audio.createBufferSource();
          src.buffer = c.buf;
          src.connect(audio.destination);
          const at = Math.max(audio.currentTime, asked + delay, voiceEnd + (clip.gap || 0.1));
          src.start(at);
          voiceEnd = at + c.end;
          playing.add(src);
          if (clip.mark) markWhile(clip.mark, token, at - audio.currentTime, c.end);
          src.onended = () => playing.delete(src);
        } catch (e) {
          if (token === sayToken) sayTTS(clip);
        }
      });
    }
    return chain.then(() => (token === sayToken && audio ? Math.max(0, (voiceEnd - audio.currentTime) * 1000) : 0));
  }
  // Lyft fram svarsknappen medan dess ord läses upp
  function markWhile(id, token, start, len) {
    const set = (on) => {
      const b = document.querySelector(`#options [data-id="${id}"]`);
      if (b) b.classList.toggle('speaking', on && token === sayToken);
    };
    setTimeout(() => set(true), start * 1000);
    setTimeout(() => set(false), (start + len) * 1000);
  }
  const phrase = (k, opt) => say([clipPhrase(k)], opt);

  /* Vyer */
  function show(name) {
    // Ny version kom under en omgång: ladda om när den är klar
    if (pendingReload && name !== 'play' && name !== 'result') { location.reload(); return; }
    $$('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + name));
    if (name === 'home') renderHome();
    else if (!history.state || history.state.v !== 'app') history.pushState({ v: 'app' }, '');
    if (name === 'album') renderAlbum();
    if (name === 'adult') renderAdult();
    window.scrollTo(0, 0);
  }
  $$('[data-go]').forEach((b) => b.addEventListener('click', () => {
    stopGame();
    show(b.dataset.go);
  }));
  // Androids tillbaka-knapp: stäng rutan eller gå till start istället för att stänga appen
  window.addEventListener('popstate', () => {
    if (!$('#modal').hidden) { $('#modal').hidden = true; modalCb = {}; stopVoice(); }
    if (!$('#view-home').classList.contains('active')) { stopGame(); show('home'); }
  });

  function starStr(n) { return '⭐'.repeat(n) + '☆'.repeat(3 - n); }
  function totalStars() { return Object.values(data.best).reduce((s, n) => s + n, 0); }
  function stickerCount() { return Object.keys(data.stickers).length; }

  function renderHome() {
    setTimeout(showNews, 400);
    $('#chip-stars').textContent = totalStars();
    $('#chip-stickers').textContent = stickerCount();
    $('#album-btn-n').textContent = `${stickerCount()}/${STICKERS.length}`;
    const sk = streakInfo(data);
    $('#chip-streak').hidden = sk.count === 0;
    $('#chip-streak').classList.toggle('pending', !sk.todayDone);
    $('#chip-streak-n').textContent = sk.count;
    const gp = goalProgress(data);
    $('#goal-bar').hidden = gp.type === 'off';
    $('#goal-bar').classList.toggle('done', gp.done);
    $('#goal-text').textContent = gp.short;
    $('#goal-fill').style.width = gp.frac * 100 + '%';
    const partBtn = (c) => `
        <button class="part" data-key="${c.key}" aria-label="${c.level.title}: ${c.part.title}">
          <span class="part-icon">${c.part.icon}</span>
          <span class="part-title">${c.part.title}</span>
          <span class="part-stars">${starStr(data.best[c.key] || 0)}</span>
          <span class="part-prog">${isCrowned(data, c.key) ? '👑' : crownDots(data, c.key)}</span>
        </button>`;
    $('#levels').innerHTML = LEVELS.map((l) => `
      <div class="level ${l.c}">
        <button class="l-head" data-key="${l.id}" tabindex="-1" aria-hidden="true">
          <span class="l-icon">${l.icon}</span>
          <span class="l-title">${l.title}</span>
          <span class="l-sub">${l.sub}</span>
        </button>
        <div class="parts">${COURSES.filter((c) => c.level === l).map(partBtn).join('')}</div>
      </div>`).join('');
    $('#sound-toggle').textContent = root.sound ? '🔊 Ljud på' : '🔇 Ljud av';
    $('#speak-toggle').textContent = root.speak ? '🗣️ Läs upp: på' : '🤫 Läs upp: av';
  }
  $('#levels').addEventListener('click', (e) => {
    const b = e.target.closest('[data-key]');
    if (b) playOrSuggest(courseOf(b.dataset.key), false);
  });
  // Nivå med krona (eller tre stjärnor när man trycker Spela igen): föreslå en svårare nivå
  function playOrSuggest(course, perfect) {
    const crowned = isCrowned(data, course.key);
    const harder = (crowned || perfect) && harderLevel(data, course.key);
    if (!harder) return startGame(course);
    const left = CROWN_AT - (data.perfect[course.key] || 0);
    openModal({
      icon: crowned ? '👑' : '🌟', title: crowned ? 'Du kan redan det här!' : 'Jättebra! ⭐⭐⭐',
      html: `Vill du prova <b>${courseText(harder)}</b>?` +
        (crowned ? '' : `<br><small>Får du tre stjärnor ${left} ${left === 1 ? 'gång' : 'gånger'} till här får nivån en 👑.</small>`),
      yes: `Ja! ${harder.level.icon}`, no: crowned ? 'Spela ändå' : 'Kör igen 🔁',
      onYes: () => startGame(harder), onNo: () => startGame(course),
    });
    if (root.speak) phrase(crowned ? 'krona' : 'svarare', { delay: 0.2, interrupt: true });
  }

  // 🔊/🔇 = pipljud, 🗣️/🤫 = uppläsning (samma två val på startsidan och i spelet)
  function renderMute() {
    $('#mute').textContent = root.sound ? '🔊' : '🔇';
    $('#mute').classList.toggle('off', !root.sound);
    $('#say').textContent = root.speak ? '🗣️' : '🤫';
    $('#say').classList.toggle('off', !root.speak);
  }
  function toggleSound() {
    root.sound = !root.sound; save();
    if (root.sound) tones([660, 880], 'triangle', 0.2);
  }
  function toggleSpeak() {
    root.speak = !root.speak; save();
    if (!root.speak) stopVoice();
  }
  $('#mute').addEventListener('click', () => { toggleSound(); renderMute(); });
  $('#say').addEventListener('click', () => {
    toggleSpeak(); renderMute();
    if (root.speak && game) say(promptClips(cur(), true), { interrupt: true });
  });
  $('#sound-toggle').addEventListener('click', () => { toggleSound(); renderHome(); });
  $('#speak-toggle').addEventListener('click', () => {
    toggleSpeak(); renderHome();
    if (root.speak) phrase('upplasning', { interrupt: true });
  });

  /* Spelet */
  let game = null;
  let timer = null;

  function startGame(course) {
    stopGame();
    const total = roundLenOf(data);
    game = {
      course, total, queue: buildRound(course, data, total), idx: 0, firstTry: 0, results: [],
      crowned: isCrowned(data, course.key), // räknas inte till dagens mål
    };
    show('play');
    nextQuestion();
  }
  function stopGame() {
    clearTimeout(timer);
    game = null;
    stopVoice();
  }
  const cur = () => game.queue[game.idx];

  // Det som läses upp för en fråga. Instruktionen läses när övningstypen är ny i omgången.
  function promptClips(q, withInstr) {
    const w = WORD[q.id];
    const instr = withInstr ? [clipPhrase(instrOf(q))] : [];
    if (q.type === 'lyssna') {
      // Svenska svarsord läses upp ett i taget och markeras, så att man inte behöver kunna läsa
      const opts = w.pic ? [] : q.opts.filter((id) => !game.wrong.has(id)).map((id) => ({ ...clipSv(WORD[id]), mark: id, gap: 0.45 }));
      return [...instr, clipEs(w), ...opts];
    }
    if (q.type === 'oversatt') return [...instr, clipSv(w)];
    return instr; // bild: ordet är svaret, så bara instruktionen
  }

  function nextQuestion() {
    const q = cur();
    Object.assign(game, { tries: 0, reveal: false, locked: false, sel: null, wrong: new Set(), selAt: 0, qStart: Date.now() });
    $('#card').className = 'card';
    $('#feedback').innerHTML = '&nbsp;';
    renderMute();
    renderQuestion();
    renderDots();
    updateGoalLine();
    if (!root.speak) return;
    const prev = game.queue[game.idx - 1];
    const list = promptClips(q, !prev || instrOf(prev) !== instrOf(q));
    // Tiden räknas från att ordet har lästs klart
    const g = game;
    say(list).then((ms) => { if (game === g && cur() === q && !game.tries) game.qStart = Date.now() + ms; });
    q.opts.forEach((id) => { if (answerKind(q.type, WORD[q.id]) === 'es' && audio) loadClip('es_' + id).catch(() => {}); });
  }

  function renderDots() {
    $('#play-dots').innerHTML = game.queue.map((q, i) => {
      const r = game.results[i];
      const cls = r === 'first' ? 'd-good' : r === 'later' ? 'd-ok' : r === 'miss' ? 'd-miss' : i === game.idx ? 'd-now' : '';
      return `<i class="${cls}${q.again ? ' again' : ''}"></i>`;
    }).join('');
  }

  // Bild: emoji, färgad ruta eller siffra med prickar i grupper om fem
  function picHtml(w) {
    const p = w.pic;
    if (typeof p === 'string') return `<span class="pic">${p}</span>`;
    if (p.color) return `<span class="pic swatch" style="background:${p.color}"></span>`;
    let dots = '';
    for (let i = 0; i < p.num; i += 5) dots += `<span>${'<i></i>'.repeat(Math.min(5, p.num - i))}</span>`;
    return `<span class="pic number"><b>${p.num}</b><span class="five-dots">${dots}</span></span>`;
  }

  function renderQuestion() {
    const q = cur();
    const w = WORD[q.id];
    const kind = answerKind(q.type, w);
    $('#instr').textContent = { i_lyssna: 'Lyssna och tryck på rätt bild', i_betyder: 'Vad betyder ordet?',
      i_bild: 'Vad heter det på spanska?', i_oversatt: 'Vad heter det på spanska?' }[instrOf(q)];
    const open = game.reveal || game.results[game.idx];
    $('#prompt').innerHTML = q.type === 'lyssna' ? `<span class="ear">🔈</span><span class="p-word" lang="es">${esFull(w)}</span>`
      : q.type === 'bild' ? picHtml(w) + (open ? `<span class="p-word" lang="es">${esFull(w)}</span>` : '')
        : `<span class="ear">🇸🇪</span><span class="p-word">${w.sv}</span>`;
    $('#options').className = 'options ' + kind;
    $('#options').innerHTML = q.opts.map((id) => {
      const x = WORD[id];
      const cls = [game.wrong.has(id) ? 'bad' : '', open && id === q.id ? 'good' : '', game.sel === id ? 'on' : ''].join(' ');
      const inner = kind === 'pic' ? picHtml(x) : `<span class="hear">🔈</span><span${kind === 'es' ? ' lang="es"' : ''}>${kind === 'sv' ? x.sv : esFull(x)}</span>`;
      const label = kind === 'pic' ? ` aria-label="${x.sv}"` : '';
      return `<button data-id="${id}" class="${cls}"${label}${game.wrong.has(id) || (open && id !== q.id) ? ' disabled' : ''}>${inner}</button>`;
    }).join('');
    // OK behövs bara när svaren är ord (bilder svarar direkt), och ➜ efter att rätt svar visats
    $('#ok').classList.toggle('gone', kind === 'pic' && !game.reveal);
    $('#ok').textContent = game.reveal ? '➜' : 'OK';
    $('#ok').disabled = !game.reveal && (!game.sel || game.locked);
  }

  // Tryck på ordet eller bilden i frågan för att höra igen (även när uppläsningen är av)
  $('#prompt').addEventListener('click', () => {
    if (!game) return;
    const q = cur();
    const w = WORD[q.id];
    const open = game.reveal || game.results[game.idx];
    say([q.type === 'lyssna' || (open && q.type === 'bild') ? clipEs(w) : clipSv(w)], { interrupt: true });
  });

  const DOUBLE_MS = 500; // snabbt dubbeltryck räknas inte som svar
  $('#options').addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]');
    if (!b || b.disabled || !game || game.locked) return;
    const q = cur();
    const id = b.dataset.id;
    const kind = answerKind(q.type, WORD[q.id]);
    if (game.reveal) { say([kind === 'sv' ? clipSv(WORD[id]) : clipEs(WORD[id])], { interrupt: true }); return; }
    if (kind === 'pic') return answer(id);
    // Ord: första trycket läser upp och markerar, nästa tryck på samma ord svarar
    if (game.sel === id) {
      if (Date.now() - game.selAt > DOUBLE_MS) answer(id);
      return;
    }
    game.sel = id;
    game.selAt = Date.now();
    if (root.speak) say([kind === 'sv' ? clipSv(WORD[id]) : clipEs(WORD[id])], { interrupt: true });
    renderQuestion();
  });
  $('#ok').addEventListener('click', () => {
    if (!game || game.locked) return;
    if (game.reveal) return advance();
    if (game.sel) answer(game.sel);
  });

  function answer(id) {
    const q = cur();
    const w = WORD[q.id];
    const card = $('#card');
    const ms = Math.max(0, Date.now() - game.qStart);
    if (game.tries === 0) recordWord(data, q.id, id === q.id, ms);
    if (id === q.id) {
      game.results[game.idx] = game.tries === 0 ? 'first' : 'later';
      if (game.tries === 0 && !q.again) game.firstTry++;
      const goalNow = recordDaily(data, true, ms, todayStr(), !game.crowned);
      save();
      updateGoalLine();
      card.className = 'card right bump';
      const pi = Math.floor(Math.random() * PRAISE.length);
      $('#feedback').textContent = PRAISE[pi];
      game.locked = true;
      game.sel = null;
      renderQuestion();
      renderDots();
      sndRight();
      const g = game;
      const next = (wait) => { timer = setTimeout(() => { if (game === g) advance(); }, wait); };
      if (!root.speak) { if (goalNow) celebrateGoal(); next(1100); return; }
      say([clipPhrase('ratt_' + pi)], { delay: 0.3, interrupt: true });
      if (goalNow) celebrateGoal();
      next(1500);
      return;
    }
    game.tries++;
    game.wrong.add(id);
    game.sel = null;
    recordDaily(data, false, game.tries >= 2 ? ms : 0, todayStr(), !game.crowned);
    save();
    sndWrong();
    if (game.tries === 1) {
      card.className = 'card wrong';
      $('#feedback').textContent = 'Nästan! Försök igen 💪';
      if (root.speak) say([clipPhrase('nastan'), ...promptClips(q, false)], { delay: 0.3, interrupt: true });
    } else {
      game.results[game.idx] = 'miss';
      // Samma ord kommer tillbaka lite senare i omgången (en gång)
      if (!q.again) game.queue.splice(Math.min(game.idx + 3, game.queue.length), 0, again(q));
      game.reveal = true;
      card.className = 'card reveal';
      $('#feedback').textContent = 'Det här är rätt 👇';
      if (root.speak) {
        const right = answerKind(q.type, w) === 'sv' ? clipSv(w) : clipEs(w);
        say([clipPhrase('svar'), right], { delay: 0.3, interrupt: true });
      }
      renderDots();
    }
    renderQuestion();
  }

  function advance() {
    if (!game) return;
    game.idx++;
    if (game.idx >= game.queue.length) return finish();
    nextQuestion();
  }

  function finish() {
    const { course, total, firstTry, crowned } = game;
    const id = course.key;
    const stars = starsFor(firstTry, total);
    const newBest = stars > (data.best[id] || 0);
    data.best[id] = Math.max(stars, data.best[id] || 0);
    if (stars === 3) data.perfect[id] = (data.perfect[id] || 0) + 1;
    const newCrown = !crowned && isCrowned(data, id);
    const st = nextSticker(data.stickers);
    const isNew = !data.stickers[st];
    data.stickers[st] = (data.stickers[st] || 0) + 1;
    addRound(data, { l: id, c: firstTry, n: total, s: stars });
    save();

    $('#result-stars').innerHTML = [0, 1, 2].map((i) =>
      `<span class="${i < stars ? '' : 'dim'}" style="animation-delay:${i * 0.25}s">⭐</span>`).join('');
    $('#result-title').textContent = newCrown ? '👑 Du kan den här nivån!' : RESULT_TITLES[stars];
    $('#result-text').textContent = `${firstTry} av ${total} rätt på första försöket`
      + (newBest && stars > 1 ? ' – nytt rekord!' : '');
    const gp = goalProgress(data);
    $('#result-goal').hidden = gp.type === 'off' && !crowned;
    $('#result-goal').textContent = crowned ? '👑 Du kunde redan den här – prova en svårare!'
      : gp.done ? '🎯 Dagens mål är klart! ✅' : `🎯 ${gp.right} av ${gp.goal} rätt idag`;
    $('#result-sticker').textContent = st;
    $('#result-sticker').dataset.new = isNew ? 'Ny!' : '';
    $('#result-again').onclick = () => playOrSuggest(course, stars === 3);
    game = null;
    show('result');
    sndWin();
    if (stars >= 2 || newCrown) confetti();
    if (root.speak) phrase('res_' + stars, { delay: 0.5 });
  }

  $('#play-quit').addEventListener('click', () => { stopGame(); show('home'); });

  /* Dagens mål under spelet */
  function updateGoalLine() {
    if (!game) return;
    const gp = goalProgress(data);
    const el = $('#goal-line');
    el.hidden = gp.type === 'off' && !game.crowned;
    el.textContent = game.crowned ? '👑 räknas inte till målet' : gp.short;
    el.classList.toggle('done', gp.done && !game.crowned);
  }
  function celebrateGoal() {
    const s = streakInfo(data);
    toast('🎉 Dagens mål klart' + (data.name ? ', ' + data.name : '') + '!' + (s.count > 1 ? `\n🔥 ${s.count} dagar i rad!` : ''));
    confetti();
    if (root.speak) phrase('mal_klart');
  }
  let toastTimer = null;
  function toast(text) {
    const t = $('#toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
  }

  /* Nytt i appen: visas och läses upp en gång efter en uppdatering */
  function showNews() {
    if (!$('#view-home').classList.contains('active') || !$('#modal').hidden) return;
    const news = newsFor(data.seenNews);
    if (!news.length) return;
    openModal({
      icon: '🎉', title: 'Nytt i appen!',
      html: '<ul class="news">' + news.flatMap((n) => n.items).map((t) => `<li>${t}</li>`).join('') + '</ul>',
      yes: 'Coolt! 👍',
      // Räknas som sedd först när man stänger rutan (försvinner den ändå kommer den igen)
      onYes: () => { stopVoice(); data.seenNews = Number(APP_VERSION); save(); },
    });
    if (root.speak) say([clipPhrase('nyhet'), ...news.map(clipNews)], { delay: 0.2, interrupt: true });
  }

  /* Pop-up */
  let modalCb = {};
  function openModal({ icon, title, html, yes, no, onYes, onNo }) {
    $('#modal-icon').textContent = icon || '';
    $('#modal-title').textContent = title;
    $('#modal-text').innerHTML = html;
    $('#modal-yes').textContent = yes;
    $('#modal-no').textContent = no || '';
    $('#modal-no').hidden = !no;
    modalCb = { onYes, onNo };
    $('#modal').hidden = false;
  }
  function closeModal(yes) {
    $('#modal').hidden = true;
    const cb = yes ? modalCb.onYes : modalCb.onNo;
    modalCb = {};
    if (cb) cb();
    // En ny version väntade på att rutan skulle stängas
    if (pendingReload && $('#view-home').classList.contains('active')) location.reload();
  }
  $('#modal-yes').addEventListener('click', () => closeModal(true));
  $('#modal-no').addEventListener('click', () => closeModal(false));

  /* För vuxna */
  const WD = ['S', 'M', 'T', 'O', 'T', 'F', 'L'];
  const WDLONG = ['sön', 'mån', 'tis', 'ons', 'tor', 'fre', 'lör'];
  const MON = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
  const dateOf = (x) => { const [y, m, d] = x.split('-').map(Number); return new Date(y, m - 1, d); };
  const mins = (ms) => { const m = Math.round(ms / 60000); return ms > 0 && m < 1 ? '<1 min' : m + ' min'; };
  function dayLabel(x, today) {
    if (x === today) return 'Idag';
    if (x === prevDay(today)) return 'Igår';
    const d = dateOf(x);
    return WDLONG[d.getDay()] + ' ' + d.getDate() + ' ' + MON[d.getMonth()];
  }
  function renderAdult() {
    const g = fixGoal(data.goal);
    $('#goal-seg').innerHTML = [['off', 'Av'], ...GOAL_VALUES.map((v) => [v, String(v)])].map(([v, t]) =>
      `<button data-goal="${v}" class="${(g.type === 'off' ? 'off' : g.value) === v ? 'on' : ''}">${t}</button>`).join('');
    $('#len-seg').innerHTML = ROUND_CHOICES.map((n) =>
      `<button data-len="${n}" class="${roundLenOf(data) === n ? 'on' : ''}">${n}</button>`).join('');

    const today = todayStr();
    const sk = streakInfo(data);
    const totR = Object.values(data.days).reduce((t, d) => t + d.r, 0);
    $('#days-summary').innerHTML =
      `<div class="stat-box"><b>🔥 ${sk.count}</b><small>dagar i rad</small></div>` +
      `<div class="stat-box"><b>${sk.best}</b><small>bästa svit</small></div>` +
      `<div class="stat-box"><b>${totR}</b><small>rätt totalt</small></div>`;
    const days = daySummary(data, 14, today);
    const week = days.slice(-7);
    const wr = week.reduce((t, d) => t + d.r, 0);
    const wms = week.reduce((t, d) => t + d.ms, 0);
    const wn = week.filter((d) => d.r + d.w > 0).length;
    const any = days.some((d) => d.r + d.w > 0);
    $('#days-week').innerHTML = any
      ? `Senaste 7 dagarna: <b>${wr} rätt</b> · ${mins(wms)} · ${wn} ${wn === 1 ? 'dag' : 'dagar'} övade`
      : 'Här syns hur mycket barnet övar varje dag.';
    const max = Math.max(10, ...days.map((d) => d.r + d.w));
    $('#days-chart').innerHTML = days.map((d) => {
      const tot = d.r + d.w;
      return `<div class="day${d.date === today ? ' today' : ''}"><span class="day-goal">${d.goal ? '✅' : ''}</span>` +
        `<span class="day-n">${tot ? d.r : ''}</span>` +
        `<div class="day-bar" style="height:${(tot / max * 100).toFixed(1)}%">` +
        (d.w ? `<i class="w" style="flex:${d.w}"></i>` : '') + (d.r ? `<i class="r" style="flex:${d.r}"></i>` : '') + '</div>' +
        `<span class="day-wd">${WD[dateOf(d.date).getDay()]}</span></div>`;
    }).join('');
    $('#days-chart').hidden = !any;
    $('#days-list').innerHTML = days.filter((d) => d.r + d.w > 0).reverse().map((d) => {
      const pct = Math.round(d.r / (d.r + d.w) * 100);
      const rounds = ((data.days[d.date] || {}).g || []).map((x) => {
        const t = roundText(x);
        return `<li><span class="r-what">${t.what}</span><span class="r-res">${t.res}</span></li>`;
      }).join('');
      return `<li><div class="day-row"><b>${dayLabel(d.date, today)}</b><span>${d.r} rätt · ${d.w} fel · ${pct} % · ${mins(d.ms)}${d.goal ? ' ✅' : ''}</span></div>` +
        (rounds ? `<ul class="day-rounds">${rounds}</ul>` : '') + '</li>';
    }).join('');
    $('#level-list').innerHTML = COURSES.map((c) => {
      const n = data.perfect[c.key] || 0;
      const crown = isCrowned(data, c.key);
      return `<li><b>${courseText(c)}</b><span>${starStr(data.best[c.key] || 0)}` +
        (crown ? ' 👑' : n ? ` · ${n}/${CROWN_AT} mot 👑` : '') + '</span></li>';
    }).join('');
  }
  $('#goal-seg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-goal]');
    if (!b) return;
    data.goal = b.dataset.goal === 'off' ? { type: 'off', value: 0 } : fixGoal({ type: 'right', value: Number(b.dataset.goal) });
    save(); renderAdult();
  });

  $('#len-seg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-len]');
    if (!b) return;
    data.roundLen = Number(b.dataset.len);
    save(); renderAdult();
  });

  /* Spara / hämta som fil */
  $('#backup-save').addEventListener('click', async () => {
    const text = JSON.stringify(makeBackup(data), null, 1);
    const name = backupName(data);
    // Mobilen: dela-menyn (spara i Filer/Drive, skicka till sig själv). Annars: vanlig nedladdning.
    try {
      const file = new File([text], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: APP_NAME + ' – sparad data' });
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  });
  $('#backup-load').addEventListener('click', () => $('#backup-file').click());
  $('#backup-file').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const b = parseBackup(await f.text());
      const stars = Object.values(b.best).reduce((t, n) => t + n, 0);
      if (!confirm(`Hämta från filen?\n\n${stars} stjärnor, ${Object.keys(b.stickers).length} klistermärken, ` +
        `${Object.keys(b.days).length} dagar.\n\nDet ersätter det som finns i appen nu.`)) return;
      Object.assign(data, b);
      data.daily = null;
      save(); renderAdult();
      alert('Klart! ⭐');
    } catch (err) {
      alert(err.message || 'Filen gick inte att läsa.');
    }
  });

  /* Album */
  function renderAlbum() {
    $('#album-count').textContent = `Du har ${stickerCount()} av ${STICKERS.length} klistermärken`;
    $('#album-grid').innerHTML = STICKERS.map((s) => {
      const n = data.stickers[s];
      return n ? `<div class="got">${s}${n > 1 ? `<small>×${n}</small>` : ''}</div>` : '<div class="no">?</div>';
    }).join('');
  }
  $('#reset').addEventListener('click', () => {
    if (!confirm('Är du säker? Alla stjärnor, klistermärken, kronor och dag-för-dag tas bort. Det går inte att ångra.')) return;
    Object.assign(data, cleanProgress({}), { daily: null });
    save(); renderAdult();
  });

  /* Konfetti */
  function confetti() {
    const box = $('#confetti');
    const colors = ['#ff5d8f', '#3bb4f2', '#f5b700', '#a66cff', '#4caf7a', '#ff9f43'];
    for (let i = 0; i < 80; i++) {
      const p = document.createElement('i');
      p.style.left = Math.random() * 100 + 'vw';
      p.style.background = colors[i % colors.length];
      p.style.animationDuration = 1.8 + Math.random() * 1.8 + 's';
      p.style.animationDelay = Math.random() * 0.6 + 's';
      box.appendChild(p);
      setTimeout(() => p.remove(), 4500);
    }
  }

  /* Installera */
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  let installEvt = null;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!standalone) $('#install-btn').hidden = false;
  if (isIOS) {
    const ua = navigator.userAgent;
    $('#install-help-ios').innerHTML = /CriOS/.test(ua)
      ? 'Tryck på <b>Dela</b> <span class="ios-share">⬆︎</span> uppe till höger i adressfältet ' +
        '(eller <b>⋯</b> → <b>Dela</b>) och välj <b>Lägg till på hemskärmen</b>.'
      : /FxiOS|EdgiOS/.test(ua)
        ? 'Tryck på menyn <b>☰</b> eller <b>⋯</b> → <b>Dela</b> <span class="ios-share">⬆︎</span> ' +
          'och välj <b>Lägg till på hemskärmen</b>.'
        : 'Tryck på <b>Dela</b> <span class="ios-share">⬆︎</span> och välj <b>Lägg till på hemskärmen</b>.' +
          '<br><small>Se till att <b>Öppna som webbapp</b> är påslaget.</small>';
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    installEvt = e;
    $('#install-btn').hidden = false;
  });
  $('#install-btn').addEventListener('click', async () => {
    if (installEvt && !isIOS) {
      installEvt.prompt();
      const r = await installEvt.userChoice;
      installEvt = null;
      if (r.outcome === 'accepted') $('#install-btn').hidden = true;
    } else {
      const help = $(isIOS ? '#install-help-ios' : '#install-help');
      help.hidden = !help.hidden;
    }
  });
  window.addEventListener('appinstalled', () => {
    $('#install-btn').hidden = true;
    $('#install-help').hidden = true;
    $('#install-help-ios').hidden = true;
  });

  /* Statusrad längst ner: är appen uppdaterad? */
  const stEl = $('#app-status');
  function setUpdateStatus(state) {
    stEl.textContent = {
      checking: 'Söker efter uppdatering…',
      ok: '✓ Appen är uppdaterad (v' + APP_VERSION + ')',
      offline: 'Utan internet · v' + APP_VERSION + ' (appen fungerar ändå)',
      updating: '🔄 Hämtar ny version…',
      ready: '🔄 Ny version finns – tryck här',
    }[state];
    stEl.classList.toggle('ready', state === 'ready');
    stEl.disabled = state !== 'ready';
  }
  stEl.addEventListener('click', () => location.reload());
  setUpdateStatus(navigator.onLine === false ? 'offline' : 'checking');

  /* Ladda ner alla ljudklipp i bakgrunden så att övningarna fungerar utan internet.
     Körs vid varje start: andra appar på samma adress kan ha rensat cachen. */
  async function fillAudioCache() {
    if (!window.caches || navigator.onLine === false) return;
    try {
      // Ta bort äldre klipp först, annars kan den förra versionens service worker svara med dem
      for (const k of await caches.keys()) if (k.startsWith('hola-audio-') && k !== AUDIO_CACHE) await caches.delete(k);
      const c = await caches.open(AUDIO_CACHE);
      const have = new Set((await c.keys()).map((r) => new URL(r.url).pathname.split('/').pop()));
      const todo = allClips().map((x) => x.name + '.mp3').filter((f) => !have.has(f));
      const worker = async () => {
        while (todo.length) {
          const f = todo.shift();
          const res = await fetch('audio/' + f, { cache: 'reload' }); // förbi webbläsarens HTTP-cache
          if (res.status === 200) await c.put('audio/' + f, res);
        }
      };
      await Promise.all([worker(), worker(), worker()]);
    } catch (e) { /* försöker igen nästa gång */ }
  }

  if ('serviceWorker' in navigator) {
    // Ny version installerad: ladda om en gång (inte vid allra första installationen)
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    // Inte mitt i en omgång eller medan en ruta (t.ex. nyheterna) är öppen
    const isBusy = () => !!document.querySelector('#view-play.active, #view-result.active') || !$('#modal').hidden;
    function reloadWhenFree() {
      if (reloaded) return;
      if (isBusy()) { pendingReload = true; setUpdateStatus('ready'); return; }
      reloaded = true;
      location.reload();
    }
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) reloadWhenFree(); });
    // Jämför versionen på nätet med den som körs: vid start, när appen kommer fram igen och var 15:e minut
    let lastCheck = 0, checking = false;
    async function checkUpdate(reg) {
      if (pendingReload || reloaded || checking) return;
      if (navigator.onLine === false) { setUpdateStatus('offline'); return; }
      if (!lastCheck) setUpdateStatus('checking');
      lastCheck = Date.now(); checking = true;
      try {
        const res = await fetch('sw.js?x=' + Date.now(), { cache: 'no-store' });
        const m = (await res.text()).match(/hola-v(\d+)/);
        if (!m || m[1] === APP_VERSION) { setUpdateStatus('ok'); return; }
        setUpdateStatus('updating');
        if (reg) reg.update().catch(() => {});
        // Normalt laddar controllerchange om; annars gör vi det själva
        // (högst en gång per version, om servern fortfarande skickar gamla filer)
        let tried = null;
        try { tried = sessionStorage.getItem('hola-reload'); sessionStorage.setItem('hola-reload', m[1]); } catch (e) { /* ignorera */ }
        if (tried !== m[1]) setTimeout(reloadWhenFree, reg ? 8000 : 0);
      } catch (e) { setUpdateStatus('offline'); } finally { checking = false; }
    }
    let swReg = null;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js')
        .then((reg) => { swReg = reg; checkUpdate(reg); return navigator.serviceWorker.ready; })
        .then(fillAudioCache)
        .catch(() => checkUpdate(null));
    });
    window.addEventListener('online', () => { checkUpdate(swReg); fillAudioCache(); });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Date.now() - lastCheck > 60000) checkUpdate(swReg);
    });
    setInterval(() => { if (!document.hidden) checkUpdate(swReg); }, 15 * 60000);
    window.addEventListener('offline', () => { if (!pendingReload) setUpdateStatus('offline'); });
  } else {
    setUpdateStatus('ok');
  }

  renderHome();
}
