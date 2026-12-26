/* ScreenPath Skill Drills: shared behavior for the Links Drill, Tables Drill, and Forms Drill.
   It runs the start button, one task at a time, hints after two misses, the quiet time count, saving a round so
   it survives leaving the page, the results, and the site menu button. A drill page keeps only its own practice
   page, tasks, and answers, and passes them to SPDrill.run. See rule 26 in tools/README.md. */
window.SPDrill = (function () {
'use strict';

function $(id) { return document.getElementById(id); }

// ── Saving on this device ──
var memory = {}; // Keeps a drill working for this visit when the browser blocks storage
function recall(key) {
  try { var v = JSON.parse(localStorage.getItem(key)); if (v) return v; } catch (e) {}
  return memory[key] || null;
}
function store(key, value) {
  memory[key] = value;
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
}
function forget(key) {
  delete memory[key];
  try { localStorage.removeItem(key); } catch (e) {}
}

// ── Small helpers ──
var liveTimer = null;
function announce(msg) {
  var el = $('live');
  clearTimeout(liveTimer);
  el.textContent = '';
  liveTimer = setTimeout(function () {
    el.textContent = msg;
    // Clear it once it has been spoken, so nobody finds an old message at the top of the page.
    liveTimer = setTimeout(function () { el.textContent = ''; }, 6000);
  }, 120);
}
function number(min, max) { return min + Math.floor(Math.random() * (max - min + 1)); }
function pick(list) { return list[number(0, list.length - 1)]; }
function shuffle(list) {
  var out = list.slice();
  for (var i = out.length - 1; i > 0; i--) { var j = number(0, i), t = out[i]; out[i] = out[j]; out[j] = t; }
  return out;
}
function add(parent, tag, text, cls) {
  var el = document.createElement(tag);
  if (text) el.textContent = text;
  if (cls) el.className = cls;
  parent.appendChild(el);
  return el;
}
function fmt(sec) {
  var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60, out = [];
  function part(n, name) { if (n) out.push(n + ' ' + name + (n === 1 ? '' : 's')); }
  part(h, 'hour'); part(m, 'minute'); part(s, 'second');
  return out.join(' ') || '0 seconds';
}
function cameBack() {
  try { return performance.getEntriesByType('navigation')[0].type; } catch (e) { return 'navigate'; }
}

// ── Checking typed answers. Capitals, spaces, periods, accents, and extra small words never matter ──
function tokens(text) {
  return String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['\u2018\u2019`.]/g, '')
    .replace(/(\d)([a-z])/g, '$1 $2').replace(/([a-z])(\d)/g, '$1 $2')
    .replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
}
// How many single letter changes, additions, removals, or swaps separate two answers
function slips(a, b) {
  var d = [], i, j;
  for (i = 0; i <= a.length; i++) { d[i] = [i]; }
  for (j = 0; j <= b.length; j++) { d[0][j] = j; }
  for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
var SMALL_WORDS = 'a an the it its is was in on at to of and'.split(' ');
/* Words, such as a street or a book title. others: the wrong answers a slip must never turn into.
   extra: words that may be typed or left out, such as "street". */
function sameWords(typed, answer, others, extra) {
  function core(text) {
    return tokens(text).filter(function (w) { return SMALL_WORDS.indexOf(w) === -1 && (extra || []).indexOf(w) === -1; }).join('');
  }
  var given = core(typed), want = core(answer);
  if (!given) return false;
  if (given === want) return true;
  if ((others || []).some(function (o) { return core(o) === given; })) return false;
  return want.length >= 5 && slips(given, want) <= (want.length > 8 ? 2 : 1);
}
var NUMBER_WORDS = {};
'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ')
  .forEach(function (w, i) { NUMBER_WORDS[w] = i; });
'zeroth first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth'.split(' ')
  .forEach(function (w, i) { NUMBER_WORDS[w] = i; });
'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ').forEach(function (w, i) { NUMBER_WORDS[w] = (i + 2) * 10; });
NUMBER_WORDS.oh = NUMBER_WORDS.o = 0; NUMBER_WORDS.fourty = 40; NUMBER_WORDS.twentieth = 20; NUMBER_WORDS.thirtieth = 30;
// Reads the number in what was typed, in digits or in words: "204", "2 0 4", "two oh four", "two hundred four"
function readNumber(typed) {
  var parts = [];
  tokens(typed).forEach(function (w) {
    var last = parts[parts.length - 1];
    if (/^\d+$/.test(w)) { parts.push({ text: w }); return; }
    if (w === 'hundred' && last && last.value > 0 && last.value < 10) { parts[parts.length - 1] = { value: last.value * 100, text: String(last.value * 100), open: 100 }; return; }
    if (!NUMBER_WORDS.hasOwnProperty(w)) return;
    var n = NUMBER_WORDS[w];
    if (last && last.open && n > 0 && n < last.open) {
      var sum = last.value + n;
      parts[parts.length - 1] = { value: sum, text: String(sum), open: n >= 20 && n % 10 === 0 ? 10 : 0 };
    } else parts.push({ value: n, text: String(n), open: n >= 20 ? 10 : 0 });
  });
  return parts.map(function (p) { return p.text; }).join('');
}
function sameNumber(typed, answer) { return readNumber(typed).replace(/^0+(?=\d)/, '') === String(answer); }
// answer is written like "8:20 AM". AM or PM may be left out, but the wrong one is wrong
function sameTime(typed, answer) {
  var want = /^(\d+):(\d+) (AM|PM)$/.exec(answer), half = /(^|[^a-z])([ap])\.?\s?m\.?([^a-z]|$)/i.exec(typed);
  if (half && half[2].toUpperCase() !== want[3][0]) return false;
  var text = String(typed).replace(/(^|[^a-z])[ap]\.?\s?m\.?(?=[^a-z]|$)/ig, '$1 '), clock = text.match(/\d{1,2}:\d{2}(?!\d)/g);
  var given = clock && clock.length === 1 ? clock[0].replace(':', '') : readNumber(text);
  if (/^\d{1,2}$/.test(given)) given += '00';
  return given.replace(/^0/, '') === want[1] + want[2];
}
var MONTHS = 'january february march april may june july august september october november december'.split(' ');
// answer is written like "January 15"
function sameDate(typed, answer) {
  var want = answer.split(' '), month = MONTHS.indexOf(want[0].toLowerCase()), numeric = /^\s*0?(\d{1,2})\s*[\/.\- ]\s*0?(\d{1,2})\s*$/.exec(typed);
  if (numeric) return +numeric[1] === month + 1 && +numeric[2] === +want[1];
  var named = tokens(typed).filter(function (w) {
    return w.length >= 3 && MONTHS.some(function (m) { return m.indexOf(w) === 0 || (w.length >= 5 && m.length >= 5 && slips(m, w) <= 1) || (m === 'september' && w === 'sept'); });
  });
  if (named.length !== 1 || !(MONTHS[month].indexOf(named[0]) === 0 || slips(MONTHS[month], named[0]) <= 1)) return false;
  return sameNumber(typed, want[1]);
}

// ── Site menu button, the same as every other ScreenPath page ──
$('menu-btn').addEventListener('click', function () {
  var d = $('nav-drawer'), open = d.hidden;
  d.hidden = !open;
  this.setAttribute('aria-expanded', open ? 'true' : 'false');
  this.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
  this.innerHTML = open ? '&#10005;' : '&#9776;';
});

/* RUNNING A DRILL
   name, key, skill   the drill's name, the word in its saved keys, and the skill shown in the results
   where              where the results are, for example "after the tables"
   button             the name of the button that checks a task
   newRound(last)     returns { tasks: [...], last: what to remember for next time, plus anything the drill needs }
   show(round)        builds the practice page
   task(round)        returns { text, label } for the task the student is on
   check(round)       returns true, or the message to show. { ask: message } does not count as a wrong try
   hints(round)       returns two hints. They teach the strategy, never the answer
   Optional: showTask(round), lastStep (a step after the last task), extras(round) for more result lines,
   save(round) for more saved numbers, finished(round) when the last task is done, needsSaving when the drill cannot
   work on a device that blocks saving, back(round) when the student comes back with the browser */
function run(cfg) {
  var LAST = 'sp_' + cfg.key + '_drill_last', SESSIONS = 'sp_' + cfg.key + '_drill_sessions', ROUND = 'sp_' + cfg.key + '_drill_round';
  var KEEP_MS = 2 * 60 * 60 * 1000; // An unfinished round waits two hours
  var round = null, from = null, left = false, report = '';

  buildResults();

  // Time is counted quietly, only while the drill is open in front of the student
  function resume() { left = false; if (round && !round.done && from === null && !document.hidden) from = Date.now(); }
  function pause() { if (from !== null) { round.shownMs += Date.now() - from; from = null; } }
  function keep() { if (round && !round.done) { round.savedAt = Date.now(); store(ROUND, round); } }
  function leave() { if (!round || left) return; pause(); keep(); }
  function comeBack() {
    if (!round || round.done) return;
    var saved = recall(ROUND);
    if (saved && saved.id === round.id && from === null) { round = saved; showHints(); }
    resume();
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) leave(); else comeBack(); });
  window.addEventListener('pagehide', leave);
  window.addEventListener('pageshow', function (e) { if (e.persisted) comeBack(); });

  function onLastStep() { return round.index >= round.tasks.length; }
  function taskCount() { return onLastStep() ? cfg.lastStep.count : 'Task ' + (round.index + 1) + ' of ' + round.tasks.length; }
  function taskText() { return onLastStep() ? cfg.lastStep.text : cfg.task(round).text; }
  function showTask() {
    $('task-count').textContent = taskCount();
    $('task-text').textContent = taskText();
    if ($('answer')) { $('answer-label').textContent = cfg.task(round).label; $('answer').value = ''; }
    if (cfg.showTask) cfg.showTask(round);
    showHints();
  }
  function showHints() {
    var open = !onLastStep() && round.misses >= 2, step = round.hintStep;
    $('hint-area').hidden = $('hint-note').hidden = !open;
    $('hint-text').hidden = !step;
    $('hint-text').textContent = open && step ? cfg.hints(round)[step - 1] : '';
    $('hint-btn').textContent = ['Get a Hint', 'Get Another Hint', 'No More Hints'][step];
    if (step === 2) $('hint-btn').setAttribute('aria-disabled', 'true'); else $('hint-btn').removeAttribute('aria-disabled');
  }
  function say(msg, cls) {
    var el = $('answer-status');
    el.className = 'drill-status' + (cls ? ' ' + cls : '');
    el.textContent = msg;
    el.hidden = !msg;
    if (msg) announce(msg);
  }
  function showRound() {
    cfg.show(round);
    showTask();
    say('');
    if ($('answer')) $('answer').readOnly = false;
    $('submit-btn').removeAttribute('aria-disabled');
    $('results').hidden = true;
    $('drill').hidden = false;
  }
  function beginRound() {
    var made = cfg.newRound(recall(LAST) || {});
    store(LAST, made.last);
    delete made.last;
    made.id = Date.now().toString(36) + number(100, 999);
    made.index = made.wrong = made.hints = made.misses = made.hintStep = made.shownMs = 0;
    made.done = false;
    round = made; from = null;
    showRound();
    resume();
    keep();
  }
  function started() {
    $('start-btn').textContent = 'Drill Started';
    $('start-btn').setAttribute('aria-disabled', 'true');
    $('resume-note').hidden = true;
  }

  $('start-btn').addEventListener('click', function () {
    if (this.getAttribute('aria-disabled') === 'true') return;
    if (cfg.needsSaving && !store(ROUND, {})) {
      $('resume-note').textContent = 'This browser is not letting ScreenPath save your place, and this drill needs it. Try a regular window instead of a private one, or a different browser.';
      $('resume-note').hidden = false;
      announce($('resume-note').textContent);
      return;
    }
    beginRound();
    started();
    announce('Drill started. ' + taskCount() + '. ' + taskText());
  });

  $('answer-form').addEventListener('submit', function (e) {
    e.preventDefault();
    if (round.done) { say('You finished this round. Your results are under the Your Results heading, just below.', 'right'); return; }
    resume();
    if (onLastStep()) { say(taskText(), 'right'); return; }
    var result = $('answer') && !$('answer').value.trim() ? { ask: 'Type your answer first, then submit it.' } : cfg.check(round);
    if (result !== true) {
      if (result.ask) { say(result.ask, 'wrong'); return; }
      miss(result);
      return;
    }
    round.index++; round.misses = 0; round.hintStep = 0;
    if (!onLastStep() || cfg.lastStep) {
      showTask();
      keep();
      say('Correct. ' + taskCount() + '. ' + taskText(), 'right');
    } else finish('Correct. You finished every task.');
  });
  function miss(msg) {
    round.wrong++; round.misses++;
    showHints();
    keep();
    say(msg + (round.misses === 2 && !onLastStep() ? ' A hint is available below the ' + cfg.button + ' button.' : ''), 'wrong');
  }

  // Hints are offered after two misses
  $('hint-btn').addEventListener('click', function () {
    if (round.done || round.hintStep >= 2) return;
    round.hintStep++; round.hints++;
    showHints();
    keep();
    announce($('hint-text').textContent);
  });

  // ── Results ──
  function buildResults() {
    var card = $('results');
    add(card, 'h2', 'Your Results');
    ['praise', 'time', 'last', 'compare', 'wrong', 'extra', 'hints'].forEach(function (id) { add(card, id === 'extra' ? 'div' : 'p').id = 'res-' + id; });
    add(card, 'p', 'Skill practiced: ' + cfg.skill);
    var row = add(card, 'div', '', 'modal-actions');
    [['again', 'Try Again with New Tasks', 'btn primary'], ['email', 'Email Results', 'btn'], ['copy', 'Copy Results', 'btn']].forEach(function (b) {
      var el = add(row, 'button', b[1], b[2]);
      el.type = 'button'; el.id = b[0] + '-btn';
    });
    add(card, 'p').id = 'res-status';
  }
  function finish(msg) {
    pause();
    round.done = true;
    forget(ROUND);
    var time = Math.max(1, Math.round(round.shownMs / 1000)), sessions = recall(SESSIONS);
    if (!Array.isArray(sessions)) sessions = [];
    var before = sessions.length ? sessions[sessions.length - 1].durationSeconds : null;
    var session = { date: new Date().toISOString(), durationSeconds: time, incorrectTries: round.wrong, hintsUsed: round.hints };
    var more = cfg.save ? cfg.save(round) : {};
    Object.keys(more).forEach(function (k) { session[k] = more[k]; });
    store(SESSIONS, sessions.concat([session]));

    var hasLast = typeof before === 'number' && isFinite(before), extras = cfg.extras ? cfg.extras(round) : [];
    $('res-praise').textContent = 'Great work. You finished every task.';
    $('res-time').textContent = 'Time this round: ' + fmt(time);
    $('res-last').textContent = 'Last time: ' + (hasLast ? fmt(before) : 'Not yet, this was your first round');
    $('res-compare').hidden = !hasLast;
    $('res-compare').textContent = !hasLast ? '' : time < before ? 'You were ' + fmt(before - time) + ' faster than last time.'
      : time > before ? 'This round took ' + fmt(time - before) + ' longer than last time. Each round builds the skill, so keep going.'
      : 'You matched your last time.';
    $('res-wrong').textContent = 'Incorrect tries: ' + (round.wrong || 'None');
    $('res-extra').textContent = '';
    extras.forEach(function (line) { add($('res-extra'), 'p', line); });
    $('res-hints').textContent = 'Hints used: ' + (round.hints || 'None');
    $('res-status').hidden = true;
    report = ['Skill Drills: ' + cfg.name, 'Skill practiced: ' + cfg.skill, $('res-time').textContent, $('res-last').textContent, $('res-wrong').textContent]
      .concat(extras, [$('res-hints').textContent]).join('\n');

    $('task-count').textContent = 'All tasks finished';
    $('task-text').textContent = 'Your results are under the Your Results heading, ' + cfg.where + '.';
    $('hint-area').hidden = $('hint-note').hidden = true;
    if ($('answer')) $('answer').readOnly = true;
    $('submit-btn').setAttribute('aria-disabled', 'true');
    $('results').hidden = false;
    if (cfg.finished) cfg.finished(round);
    say(msg + ' Your results are under the Your Results heading, just below.', 'right');
  }
  function note(msg) { $('res-status').textContent = msg; $('res-status').hidden = false; announce(msg); }
  $('email-btn').addEventListener('click', function () {
    window.location.href = 'mailto:?subject=' + encodeURIComponent('ScreenPath Activity Results') + '&body=' + encodeURIComponent(report);
    note('Your email app should open with the results filled in. If it does not, select Copy Results and paste them into a message.');
  });
  $('copy-btn').addEventListener('click', function () {
    function ok() { note('Results copied.'); }
    function no() { note('The results could not be copied. Select Email Results instead.'); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(report).then(ok, no);
    else no();
  });
  // The student chose to move on and the page changed, so focus goes to the new task
  $('again-btn').addEventListener('click', function () {
    $('start-btn').hidden = true;
    beginRound();
    $('task-heading').focus();
  });

  // ── Coming back to a round that is not finished ──
  var saved = recall(ROUND);
  if (saved && saved.id && !saved.done && Date.now() - saved.savedAt < KEEP_MS) {
    round = saved;
    showRound();
    resume();
    keep();
    if (cameBack() === 'navigate') {
      $('resume-note').textContent = 'You have a round in progress. You are on ' + (onLastStep() ? 'the last step.' : taskCount() + '.');
      $('resume-note').hidden = false;
      $('start-btn').textContent = 'Start Over with New Tasks';
    } else {
      started();
      if (cfg.back && cameBack() === 'back_forward') cfg.back(round);
    }
  }

  return {
    get round() { return round; },
    say: say, miss: miss, finish: finish, showTask: showTask, keep: keep,
    // Called when the student opens a link, so the round is saved before the next page reads it
    leaving: function () { pause(); keep(); left = true; }
  };
}

return {
  run: run, recall: recall, store: store, announce: announce, cameBack: cameBack,
  number: number, pick: pick, shuffle: shuffle, add: add,
  sameWords: sameWords, sameNumber: sameNumber, sameTime: sameTime, sameDate: sameDate, tokens: tokens
};
})();
