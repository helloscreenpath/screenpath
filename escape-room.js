/* ScreenPath escape rooms: shared behavior for every room in every escape room.
   Load this file before the room's own script. Each room calls SPRoom.init({...}) with its settings.

   Room settings:
     sessionKey  localStorage key of the escape room's run in progress, such as 'sp_school_current_session'
     hints       the room's two hints, in screen reader terms with no key names
     hintWhere   where the Get a Hint button is, such as 'below the Submit button'

   Every room has one version, with a clock. There are no modes, and there is no setup page before Room 1.

   House rules this file follows: focus never jumps on its own, no computer voice,
   Try Again with the same time when the clock runs out, results once at the end of an escape room. */
(function () {
  'use strict';
  var SP = window.SPRoom = { cfg: {} };

  // ── Site navigation menu button, the same as every other ScreenPath page ──
  (function () {
    var b = document.getElementById('menu-btn'), d = document.getElementById('nav-drawer');
    if (!b || !d) return;
    b.addEventListener('click', function () {
      var open = d.hasAttribute('hidden');
      if (open) d.removeAttribute('hidden'); else d.setAttribute('hidden', '');
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
      b.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
      b.innerHTML = open ? '&#10005;' : '&#9776;';
    });
  })();

  // ── Small helpers ──
  // Move focus to an element that is not normally focusable
  window.focusEl = function (el) { if (!el) return; if (!el.matches('a,button,input,select,textarea')) el.setAttribute('tabindex', '-1'); el.focus(); };
  // Today's date in the student's own time zone (toISOString gives UTC, which can be a day ahead)
  SP.localDate = function () { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  function say(msg) { if (typeof window.announce === 'function') window.announce(msg); }

  // Pick one item at random, never the same one twice in a row, so Try Again brings something new
  SP.pick = function (list, name) {
    var key = 'sp_last_' + name, last = null, i;
    try { last = sessionStorage.getItem(key); } catch (e) {}
    do { i = Math.floor(Math.random() * list.length); } while (list.length > 1 && String(i) === last);
    try { sessionStorage.setItem(key, String(i)); } catch (e) {}
    return list[i];
  };
  // Make sure this escape room has a run in progress. A run begun when the rooms still had modes loses its mode here,
  // because from now on its clock is the same as everyone's. Finished runs keep theirs in My Progress.
  function recordStart() {
    var key = SP.cfg.sessionKey; if (!key) return;
    var today = SP.localDate();
    try {
      var sess = JSON.parse(localStorage.getItem(key) || 'null') || { startDate: today, workDates: [today], screenReader: '', rooms: [] };
      delete sess.mode;
      localStorage.setItem(key, JSON.stringify(sess));
    } catch (e) {}
  }

  // ── Start: the button stays where it is, so focus stays on it ──
  SP.markStarted = function (btn) {
    if (typeof btn === 'string') btn = document.getElementById(btn);
    if (!btn) return;
    btn.setAttribute('aria-disabled', 'true');
    btn.textContent = 'Started: Clock Running';
    recordStart();
  };

  // ── Hints: offered after two misses; they teach the strategy, not the answer ──
  window.hintsUsed = 0;
  var misses = 0;
  // Counts a miss. Returns the sentence to add to the room's message once a hint is available.
  window.noteMiss = function () {
    var hints = SP.cfg.hints || [];
    misses++;
    if (misses < 2 || window.hintsUsed >= hints.length) return '';
    var area = document.getElementById('hint-area'); if (area) area.hidden = false;
    return ' A hint is available ' + (SP.cfg.hintWhere || 'below the answer button') + '.';
  };
  function setupHints() {
    var btn = document.getElementById('hint-btn'); if (!btn) return;
    btn.addEventListener('click', function () {
      var hints = SP.cfg.hints || [];
      if (window.hintsUsed >= hints.length) return;
      var p = document.createElement('p');
      p.textContent = 'Hint ' + (window.hintsUsed + 1) + ': ' + hints[window.hintsUsed];
      document.getElementById('hint-text').appendChild(p);
      window.hintsUsed++;
      if (window.hintsUsed < hints.length) btn.textContent = 'Get Another Hint';
      else { btn.textContent = 'No More Hints'; btn.setAttribute('aria-disabled', 'true'); }
    });
  }

  // ── Time up: Try Again with the same time, or go to Skill Drills ──
  function timeUpOverlay() {
    var ov = document.getElementById('fail-overlay');
    if (ov) return ov;
    ov = document.createElement('div');
    ov.id = 'fail-overlay'; ov.className = 'sp-timeup';
    ov.setAttribute('role', 'alertdialog'); ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-labelledby', 'fail-heading'); ov.setAttribute('aria-describedby', 'fail-desc');
    ov.innerHTML = '<p class="fail-glitch" aria-hidden="true">Time Is Up</p>' +
      '<h2 id="fail-heading" class="fail-title"></h2><p id="fail-desc" class="fail-message"></p>' +
      '<div class="fail-buttons"><button type="button" class="btn btn-primary" id="try-again-btn">Try Again</button>' +
      '<a class="btn btn-secondary" id="skill-drills-link" href="skill-drills.html">Go to Skill Drills</a></div>';
    document.body.appendChild(ov);
    document.getElementById('try-again-btn').addEventListener('click', SP.retry);
    ov.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); SP.retry(); return; }
      if (e.key !== 'Tab') return;
      var els = Array.prototype.slice.call(ov.querySelectorAll('button,a[href]')), first = els[0], last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    return ov;
  }
  // opts: title, message
  SP.timeUp = function (opts) {
    opts = opts || {};
    // Close any open pop-up so the choices can be reached
    Array.prototype.forEach.call(document.querySelectorAll('dialog[open]'), function (d) { d.close(); });
    var ov = timeUpOverlay();
    document.getElementById('fail-heading').textContent = opts.title || 'Good Effort. The Clock Ran Out';
    document.getElementById('fail-desc').textContent = (opts.message || '') +
      ' Try Again starts this room over with the same amount of time. If you want to practice your skills without a clock first, go to Skill Drills.';
    ov.classList.add('active');
    // Nothing behind the pop-up can be reached. Try Again loads the room fresh, so this never needs undoing.
    Array.prototype.forEach.call(document.querySelectorAll('body > nav, body > main, body > footer'), function (el) { el.setAttribute('inert', ''); });
    setTimeout(function () { document.getElementById('try-again-btn').focus(); }, 150);
  };
  SP.timeUpOpen = function () { var ov = document.getElementById('fail-overlay'); return !!(ov && ov.classList.contains('active')); };
  SP.retry = function () {
    try { sessionStorage.setItem('sp_retry_room', '1'); } catch (e) {}
    window.location.reload();
  };
  // After Try Again, land on the room heading so the student can review the new task
  function afterRetry() {
    var retry = false;
    try { retry = !!sessionStorage.getItem('sp_retry_room'); sessionStorage.removeItem('sp_retry_room'); } catch (e) {}
    if (!retry) return;
    window.scrollTo(0, 0);
    setTimeout(function () {
      var h = document.querySelector('main h1');
      window.focusEl(h);
      say('New attempt. Review your task, then choose Start when you are ready.');
    }, 400);
  }

  // ── Results for the whole escape room, shown once at the end ──
  // opts: heading, lines (one result per line), emailTitle, onClose
  SP.results = function (opts) {
    var d = document.getElementById('results-dialog');
    if (!d) {
      d = document.createElement('dialog');
      d.id = 'results-dialog'; d.className = 'sp-dialog'; d.setAttribute('aria-labelledby', 'results-heading');
      d.innerHTML = '<p class="results-label" id="results-label" aria-hidden="true">Escape Room Complete</p>' +
        '<h2 id="results-heading" tabindex="-1"></h2><p class="results-sub" id="results-sub"></p>' +
        '<div class="results-rows" id="results-rows"></div>' +
        '<div class="results-btns"><button type="button" class="btn btn-primary" id="res-email-btn">Email Results</button>' +
        '<button type="button" class="btn btn-secondary" id="res-copy-btn">Copy Results</button>' +
        '<button type="button" class="btn btn-secondary" id="res-skip-btn">Skip</button></div>';
      document.body.appendChild(d);
      d.addEventListener('close', function () { if (typeof d._onClose === 'function') d._onClose(); });
      document.getElementById('res-skip-btn').addEventListener('click', function () { d.close(); });
    }
    d._onClose = opts.onClose;
    // The small label above the heading; games pass their own (default: Escape Room Complete)
    document.getElementById('results-label').textContent = opts.label || 'Escape Room Complete';
    document.getElementById('results-heading').textContent = opts.heading;
    document.getElementById('results-sub').textContent = opts.sub || 'Your results for every room';
    var rows = document.getElementById('results-rows'); rows.innerHTML = '';
    opts.lines.forEach(function (t) { var p = document.createElement('p'); p.textContent = t; rows.appendChild(p); });
    var ds = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    var body = ['ScreenPath: ' + opts.emailTitle, ds, ''].concat(opts.lines).join('\n');
    document.getElementById('res-email-btn').onclick = function () {
      window.location.href = 'mailto:?subject=' + encodeURIComponent('ScreenPath Results: ' + opts.emailTitle) + '&body=' + encodeURIComponent(body);
    };
    document.getElementById('res-copy-btn').onclick = function () {
      var btn = this;
      function done() { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = 'Copy Results'; }, 2500); say('Results copied to clipboard.'); }
      if (navigator.clipboard) navigator.clipboard.writeText(body).then(done);
      else { var ta = document.createElement('textarea'); ta.value = body; ta.style.cssText = 'position:fixed;left:-9999px'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta); done(); }
    };
    d.showModal();
    document.getElementById('results-heading').focus();
  };
  // One line per room: "Room 1, The School Office: 2 minutes, 1 attempt, 0 hints"
  SP.resultLines = function (session, rooms, fmt) {
    var lines = [], total = 0;
    rooms.forEach(function (m) {
      var r = session && session.rooms ? session.rooms.find(function (x) { return x.roomKey === m[0]; }) : null;
      if (r) {
        total += r.timeUsed || 0;
        lines.push('Room ' + m[0] + ', ' + m[1] + ': ' + fmt(r.timeUsed || 0) + ', ' + r.attempts + ' attempt' + (r.attempts !== 1 ? 's' : '') +
          (r.hints != null ? ', ' + r.hints + ' hint' + (r.hints !== 1 ? 's' : '') : ''));
      } else lines.push('Room ' + m[0] + ', ' + m[1] + ': Not recorded');
    });
    lines.push('Total time: ' + fmt(total));
    return lines;
  };

  // ── End of the escape room: the story and Moises's message ──
  SP.finale = function () {
    var m = document.getElementById('series-complete'); if (!m) return;
    m.classList.add('open'); m.setAttribute('aria-hidden', 'false');
    var c = document.getElementById('sc-particles');
    if (c && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      c.innerHTML = '';
      var colors = ['#39d98a', '#a8ffd4', '#ffffff', '#f5a623', '#4da6ff'];
      for (var i = 0; i < 70; i++) {
        var p = document.createElement('div'); p.className = 'sc-particle';
        var a = Math.random() * Math.PI * 2, dist = 80 + Math.random() * 300;
        p.style.setProperty('--dx', Math.cos(a) * dist + 'px'); p.style.setProperty('--dy', Math.sin(a) * dist + 'px');
        p.style.background = colors[Math.floor(Math.random() * colors.length)];
        p.style.animationDelay = (Math.random() * .3) + 's';
        c.appendChild(p);
      }
    }
    setTimeout(function () { var h = document.getElementById('sc-heading'); if (h) h.focus({ preventScroll: true }); }, 400);
    m.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var els = m.querySelectorAll('a[href]'); if (!els.length) return;
      var first = els[0], last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  };

  SP.init = function (cfg) {
    SP.cfg = cfg || {};
    setupHints();
    afterRetry();
  };
})();
