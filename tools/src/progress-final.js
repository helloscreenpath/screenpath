    // ── STORAGE HELPERS ───────────────────────────────────────────
    function store(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch(e){} }
    function recall(key, def) { try { var v=localStorage.getItem(key); return v ? JSON.parse(v) : def; } catch(e){ return def; } }

    // ── SESSION DATA STRUCTURE ────────────────────────────────────
    // sp_school_sessions = [ { id, startDate, endDate, workDates[], screenReader, rooms:[ {room,skill,dateCompleted,attempts,timeUsed,timeAllowed,pct} ] } ]

    var ROOM_META = [
      { key:'1', name:'The School Office',      skill:'Headings',         timeAllowed:120, oldTime:240 },
      { key:'2', name:'The Library',             skill:'Links and Tables', timeAllowed:150, oldTime:300 },
      { key:'3', name:'The Computer Lab',        skill:'Forms',            timeAllowed:120, oldTime:240 },
    ];

    // The time a room gave. timeAllowed in the room lists is the room's time now, for rooms not finished yet.
    // oldTime is what the room gave before December 2026, for finished rooms saved without their own time.
    function allowed(roomData, rm) { return roomData ? (roomData.timeAllowed || rm.oldTime) : rm.timeAllowed; }

    // Escape rooms had modes until December 2026. Sessions saved then still show theirs.
    function modeLabel(m) { return m === 'moy' ? 'Mr. Moy Mode (half the Challenge time)' : m === 'practice' ? 'Practice' : 'Challenge'; }

    function loadSchoolSessions() {
      // Finished sessions, plus the session in progress so finished rooms show right away
      var list = recall('sp_school_sessions', []);
      var cur = recall('sp_school_current_session', null);
      if (cur && cur.rooms && cur.rooms.length) list = list.concat([cur]);
      return list;
    }

    function fmtTime(s) {
      if (!s && s !== 0) return 'n/a';
      var m = Math.floor(s/60), sec = s%60;
      if (m===0) return sec+'s';
      if (sec===0) return m+'m';
      return m+'m '+sec+'s';
    }

    function fmtDate(iso) {
      if (!iso) return 'n/a';
      try {
        // A date with no time (2026-11-04) is read as UTC by browsers, which shows the day before in the Americas; read it as local
        var d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(iso + 'T00:00:00') : new Date(iso);
        return d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
      } catch(e){ return iso; }
    }

    // ── RENDER SCHOOL HISTORY ─────────────────────────────────────
    function renderSchoolHistory() {
      var sessions = loadSchoolSessions();
      var container = document.getElementById('school-history');
      var badge     = document.getElementById('school-status-badge');
      var globalBtns= document.getElementById('school-global-btns');

      // Also check legacy simple completion keys
      var r1done = recall('sp_room1_complete',null)==='1' || recall('sp_room1_complete',null)===true;
      var r2done = recall('sp_room2_complete',null)==='1' || recall('sp_room2_complete',null)===true;
      var r3done = recall('sp_room3_complete',null)==='1' || recall('sp_room3_complete',null)===true;

      if (sessions.length === 0) {
        // Check for legacy data
        if (!r1done && !r2done && !r3done) {
          badge.textContent = 'Not Started';
          badge.className = 'series-status status-notstarted';
          container.innerHTML = '<div class="no-data"><p>You have not started The School yet. <a href="the-school.html">Go to The School</a></p></div>';
          return;
        }
        // Has legacy data show simple status
        if (r3done) {
          badge.textContent = 'Complete';
          badge.className = 'series-status status-complete';
        } else {
          badge.textContent = 'In Progress';
          badge.className = 'series-status status-progress';
        }
        container.innerHTML = '<div class="no-data"><p>Complete the series using the current version of ScreenPath to see your full session history here.</p></div>';
        return;
      }

      // Determine overall status
      var lastSession = sessions[sessions.length - 1];
      var allComplete = lastSession.rooms && lastSession.rooms.length === 3;
      if (allComplete) {
        badge.textContent = 'Complete';
        badge.className = 'series-status status-complete';
      } else if (sessions.length > 0) {
        badge.textContent = 'In Progress';
        badge.className = 'series-status status-progress';
      }

      container.innerHTML = '';

      sessions.forEach(function(session, sIdx) {
        var sNum = sIdx + 1;
        var startFmt = fmtDate(session.startDate);
        var endFmt   = session.endDate ? fmtDate(session.endDate) : 'In Progress';
        var dateRange = session.endDate ? startFmt + ' to ' + endFmt : 'Started ' + startFmt;

        // H3 heading
        var heading = document.createElement('h4');
        heading.id  = 'session-school-' + sNum;
        heading.textContent = 'Session ' + sNum + ': ' + dateRange;

        var block = document.createElement('div');
        block.className = 'session-block';

        // Screen reader used
        if (session.screenReader) {
          var srLine = document.createElement('p');
          srLine.className = 'session-sr';
          srLine.textContent = 'Screen reader: ' + session.screenReader;
          block.appendChild(srLine);
        }
        if (session.mode) {
          var modeLine = document.createElement('p');
          modeLine.className = 'session-sr';
          modeLine.textContent = 'Mode: ' + modeLabel(session.mode);
          block.appendChild(modeLine);
        }

        // Working dates
        if (session.workDates && session.workDates.length > 1) {
          var wdLine = document.createElement('p');
          wdLine.className = 'session-meta';
          wdLine.textContent = 'Working dates: ' + session.workDates.map(fmtDate).join(', ');
          block.appendChild(wdLine);
        }

        // Table
        var tableWrap = document.createElement('div');
        tableWrap.className = 'data-table-wrap';

        var rooms = session.rooms || [];
        var table = document.createElement('table');
        table.setAttribute('aria-label', 'Session ' + sNum + ' results for The School');

        table.innerHTML = '<thead><tr>' +
          '<th scope="col">Room</th>' +
          '<th scope="col">Skill</th>' +
          '<th scope="col">Date Completed</th>' +
          '<th scope="col">Attempts</th>' +
          '<th scope="col">Hints</th>' +
          '<th scope="col">Time Used</th>' +
          '<th scope="col">Time Allowed</th>' +
          '<th scope="col">Used</th>' +
          '</tr></thead>';

        var tbody = document.createElement('tbody');

        ROOM_META.forEach(function(rm) {
          var roomData = rooms.find(function(r){ return r.roomKey===rm.key; });
          var tr = document.createElement('tr');
          tr.innerHTML =
            '<td>' + rm.name + '</td>' +
            '<td class="td-skill">' + rm.skill + '</td>' +
            '<td>' + (roomData ? fmtDate(roomData.dateCompleted) : 'Not yet') + '</td>' +
            '<td class="td-attempts">' + (roomData ? roomData.attempts : 'Not yet') + '</td>' +
            '<td class="td-attempts">' + (roomData ? (roomData.hints != null ? roomData.hints : 'Not recorded') : 'Not yet') + '</td>' +
            '<td class="td-time">' + (roomData ? fmtTime(roomData.timeUsed) : 'Not yet') + '</td>' +
            '<td class="td-time">' + fmtTime(allowed(roomData, rm)) + '</td>' +
            '<td class="td-pct">' + (roomData ? roomData.pct + '%' : 'Not yet') + '</td>';
          tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        tableWrap.appendChild(table);
        block.appendChild(tableWrap);

        // Session total
        if (rooms.length > 0) {
          var totalTime = rooms.reduce(function(sum, r){ return sum + (r.timeUsed||0); }, 0);
          var totalAttempts = rooms.reduce(function(sum, r){ return sum + (r.attempts||0); }, 0);
          var totalLine = document.createElement('p');
          totalLine.className = 'session-total';
          totalLine.innerHTML = '<strong>Session total:</strong> ' + fmtTime(totalTime) + ' across ' + totalAttempts + ' attempts';
          block.appendChild(totalLine);
        }

        // Session buttons
        var btns = document.createElement('div');
        btns.className = 'session-btns';

        var shareBtn = document.createElement('button');
        shareBtn.type = 'button';
        shareBtn.className = 'btn-share btn-share-email';
        shareBtn.setAttribute('aria-label', 'Share Session ' + sNum + ' via email');
        shareBtn.textContent = 'Share Session ' + sNum;
        shareBtn.addEventListener('click', function(){ shareSession(session, sNum); });

        var copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'btn-share btn-share-copy';
        copyBtn.setAttribute('aria-label', 'Copy Session ' + sNum + ' to clipboard');
        copyBtn.textContent = 'Copy Session ' + sNum;
        copyBtn.addEventListener('click', function(){ copySession(session, sNum, copyBtn); });

        btns.appendChild(shareBtn);
        btns.appendChild(copyBtn);
        block.appendChild(btns);

        container.appendChild(heading);
        container.appendChild(block);
      });

      // Show global buttons if there is data
      if (sessions.length > 0) {
        globalBtns.style.display = 'flex';
        document.getElementById('school-share-all').onclick = function(){ shareAllSessions(); };
        document.getElementById('school-copy-all').onclick  = function(){ copyAllSessions(); };
        document.getElementById('school-reset').onclick     = function(){ resetSchool(); };
      }
    }

    // ── SESSION TEXT BUILDER ──────────────────────────────────────
    function sessionText(session, sNum) {
      var lines = [];
      var startFmt = fmtDate(session.startDate);
      var endFmt   = session.endDate ? fmtDate(session.endDate) : 'In Progress';
      lines.push('Escape Rooms: The School');
      lines.push('Session ' + sNum + ': ' + startFmt + ' to ' + endFmt);
      if (session.screenReader) lines.push('Screen reader: ' + session.screenReader);
      if (session.mode) lines.push('Mode: ' + modeLabel(session.mode));
      lines.push('');

      var rooms = session.rooms || [];
      ROOM_META.forEach(function(rm) {
        var r = rooms.find(function(x){ return x.roomKey===rm.key; });
        if (r) {
          lines.push('Room ' + rm.key + ', ' + rm.name + ', ' + rm.skill);
          lines.push('Completed: ' + fmtDate(r.dateCompleted) + ', Attempts: ' + r.attempts + (r.hints != null ? ', Hints: ' + r.hints : '') + ', Time: ' + fmtTime(r.timeUsed) + ' of ' + fmtTime(allowed(r, rm)) + ', ' + r.pct + '%');
          lines.push('');
        }
      });

      if (rooms.length > 0) {
        var totalTime = rooms.reduce(function(s,r){ return s+(r.timeUsed||0); },0);
        var totalAttempts = rooms.reduce(function(s,r){ return s+(r.attempts||0); },0);
        lines.push('Total: ' + fmtTime(totalTime) + ' across ' + totalAttempts + ' attempts');
      }

      return lines.join('\n');
    }

    function shareSession(session, sNum) {
      var text = sessionText(session, sNum);
      var subj = 'ScreenPath Activity Results';
      window.location.href = 'mailto:?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(text);
    }

    function copySession(session, sNum, btn) {
      var text = sessionText(session, sNum);
      copyText(text, btn, 'Copy Session ' + sNum);
    }

    function shareAllSessions() {
      var sessions = loadSchoolSessions();
      var all = sessions.map(function(s,i){ return sessionText(s, i+1); }).join('\n\n---\n\n');
      var subj = 'ScreenPath Activity Results';
      window.location.href = 'mailto:?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(all);
    }

    function copyAllSessions() {
      var sessions = loadSchoolSessions();
      var all = sessions.map(function(s,i){ return sessionText(s, i+1); }).join('\n\n---\n\n');
      var btn = document.getElementById('school-copy-all');
      copyText(all, btn, 'Copy All Sessions');
    }

    function copyText(text, btn, originalLabel) {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(function() {
          btn.textContent = 'Copied';
          setTimeout(function(){ btn.textContent = originalLabel; }, 2500);
        });
      } else {
        var ta = document.createElement('textarea');
        ta.value = text; ta.style.cssText = 'position:fixed;left:-9999px';
        document.body.appendChild(ta); ta.select();
        document.execCommand('copy'); document.body.removeChild(ta);
        btn.textContent = 'Copied';
        setTimeout(function(){ btn.textContent = originalLabel; }, 2500);
      }
    }

    function resetSchool() {
      if (!confirm('This will delete all progress and session history for The School. This cannot be undone. Are you sure?')) return;
      ['sp_room1_complete','sp_room2_complete','sp_room3_complete',
       'sp_room1_time','sp_room2_time','sp_room3_time',
       'sp_room1_attempts','sp_room2_attempts','sp_room3_attempts',
       'sp_school_sessions','sp_school_current_session','sp_sr_choice','sp_school_mode','sp_school_screenreader'].forEach(function(k){
        try { localStorage.removeItem(k); } catch(e){}
      });
      renderSchoolHistory();
      announce('Progress for The School has been reset.');
    }

    // ── ESCAPE ROOMS: THE DOCTOR'S VISIT ─────────────────────────────
    // sp_doctor_sessions = [ { startDate, workDates[], screenReader, assignedDoctor,
    //   patientName, rooms:[{roomKey,dateCompleted,attempts,timeUsed,timeAllowed,pct}],
    //   endDate, seriesComplete, seriesCompleteDate } ]

    var DOCTOR_ROOM_META = [
      { key:'1', name:"The Check-In Desk", skill:'Edit Fields & Combo Boxes',      timeAllowed:150, oldTime:300 },
      { key:'2', name:'The Exam Room',      skill:'Auditory Attention',            timeAllowed:90, oldTime:180 },
      { key:'3', name:'Growth and Vitals History', skill:'Table Navigation',       timeAllowed:150, oldTime:300 },
      { key:'4', name:'The Front Desk',     skill:'Interactive Tables & Booking',  timeAllowed:150, oldTime:300 },
    ];

    function loadDoctorSessions() {
      // Finished sessions, plus the session in progress so finished rooms show right away
      var list = recall('sp_doctor_sessions', []);
      var cur = recall('sp_doctor_current_session', null);
      if (cur && cur.rooms && cur.rooms.length) list = list.concat([cur]);
      return list;
    }

    function renderDoctorHistory() {
      var sessions = loadDoctorSessions();
      var container = document.getElementById('doctor-history');
      var badge     = document.getElementById('doctor-status-badge');
      var globalBtns= document.getElementById('doctor-global-btns');

      // Also check legacy simple completion keys
      var r1done = recall('sp_doctor_room1_complete',null)==='1' || recall('sp_doctor_room1_complete',null)===true;
      var r2done = recall('sp_doctor_room2_complete',null)==='1' || recall('sp_doctor_room2_complete',null)===true;
      var r3done = recall('sp_doctor_room3_complete',null)==='1' || recall('sp_doctor_room3_complete',null)===true;
      var r4done = recall('sp_doctor_room4_complete',null)==='1' || recall('sp_doctor_room4_complete',null)===true;

      if (sessions.length === 0) {
        if (!r1done && !r2done && !r3done && !r4done) {
          badge.textContent = 'Not Started';
          badge.className = 'series-status status-notstarted';
          container.innerHTML = '<div class="no-data"><p>You have not started The Doctor\'s Visit yet. <a href="doctors-visit.html">Go to The Doctor\'s Visit</a></p></div>';
          return;
        }
        if (r4done) {
          badge.textContent = 'Complete';
          badge.className = 'series-status status-complete';
        } else {
          badge.textContent = 'In Progress';
          badge.className = 'series-status status-progress';
        }
        container.innerHTML = '<div class="no-data"><p>Complete the series using the current version of ScreenPath to see your full session history here.</p></div>';
        return;
      }

      var lastSession = sessions[sessions.length - 1];
      var allComplete = lastSession.rooms && lastSession.rooms.length === 4;
      if (allComplete) {
        badge.textContent = 'Complete';
        badge.className = 'series-status status-complete';
      } else if (sessions.length > 0) {
        badge.textContent = 'In Progress';
        badge.className = 'series-status status-progress';
      }

      container.innerHTML = '';

      sessions.forEach(function(session, sIdx) {
        var sNum = sIdx + 1;
        var startFmt = fmtDate(session.startDate);
        var endFmt   = session.endDate ? fmtDate(session.endDate) : 'In Progress';
        var dateRange = session.endDate ? startFmt + ' to ' + endFmt : 'Started ' + startFmt;

        var heading = document.createElement('h4');
        heading.id  = 'session-doctor-' + sNum;
        heading.textContent = 'Session ' + sNum + ': ' + dateRange;

        var block = document.createElement('div');
        block.className = 'session-block';

        if (session.screenReader) {
          var srLine = document.createElement('p');
          srLine.className = 'session-sr';
          srLine.textContent = 'Screen reader: ' + session.screenReader;
          block.appendChild(srLine);
        }
        if (session.mode) {
          var modeLine = document.createElement('p');
          modeLine.className = 'session-sr';
          modeLine.textContent = 'Mode: ' + modeLabel(session.mode);
          block.appendChild(modeLine);
        }

        if (session.assignedDoctor || session.patientName) {
          var charLine = document.createElement('p');
          charLine.className = 'session-sr';
          var bits = [];
          if (session.assignedDoctor) bits.push('Doctor: ' + session.assignedDoctor);
          if (session.patientName) bits.push('Patient: ' + session.patientName);
          charLine.textContent = bits.join(', ');
          block.appendChild(charLine);
        }

        if (session.workDates && session.workDates.length > 1) {
          var wdLine = document.createElement('p');
          wdLine.className = 'session-meta';
          wdLine.textContent = 'Working dates: ' + session.workDates.map(fmtDate).join(', ');
          block.appendChild(wdLine);
        }

        var tableWrap = document.createElement('div');
        tableWrap.className = 'data-table-wrap';

        var rooms = session.rooms || [];
        var table = document.createElement('table');
        table.setAttribute('aria-label', 'Session ' + sNum + ' results for The Doctor\'s Visit');

        table.innerHTML = '<thead><tr>' +
          '<th scope="col">Room</th>' +
          '<th scope="col">Skill</th>' +
          '<th scope="col">Date Completed</th>' +
          '<th scope="col">Attempts</th>' +
          '<th scope="col">Hints</th>' +
          '<th scope="col">Time Used</th>' +
          '<th scope="col">Time Allowed</th>' +
          '<th scope="col">Used</th>' +
          '</tr></thead>';

        var tbody = document.createElement('tbody');

        DOCTOR_ROOM_META.forEach(function(rm) {
          var roomData = rooms.find(function(r){ return r.roomKey===rm.key; });
          var tr = document.createElement('tr');
          tr.innerHTML =
            '<td>' + rm.name + '</td>' +
            '<td class="td-skill">' + rm.skill + '</td>' +
            '<td>' + (roomData ? fmtDate(roomData.dateCompleted) : 'Not yet') + '</td>' +
            '<td class="td-attempts">' + (roomData ? roomData.attempts : 'Not yet') + '</td>' +
            '<td class="td-attempts">' + (roomData ? (roomData.hints != null ? roomData.hints : 'Not recorded') : 'Not yet') + '</td>' +
            '<td class="td-time">' + (roomData ? fmtTime(roomData.timeUsed) : 'Not yet') + '</td>' +
            '<td class="td-time">' + fmtTime(allowed(roomData, rm)) + '</td>' +
            '<td class="td-pct">' + (roomData ? roomData.pct + '%' : 'Not yet') + '</td>';
          tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        tableWrap.appendChild(table);
        block.appendChild(tableWrap);

        if (rooms.length > 0) {
          var totalTime = rooms.reduce(function(sum, r){ return sum + (r.timeUsed||0); }, 0);
          var totalAttempts = rooms.reduce(function(sum, r){ return sum + (r.attempts||0); }, 0);
          var totalLine = document.createElement('p');
          totalLine.className = 'session-total';
          totalLine.innerHTML = '<strong>Session total:</strong> ' + fmtTime(totalTime) + ' across ' + totalAttempts + ' attempts';
          block.appendChild(totalLine);
        }

        var btns = document.createElement('div');
        btns.className = 'session-btns';

        var shareBtn = document.createElement('button');
        shareBtn.type = 'button';
        shareBtn.className = 'btn-share btn-share-email';
        shareBtn.setAttribute('aria-label', 'Share Session ' + sNum + ' via email');
        shareBtn.textContent = 'Share Session ' + sNum;
        shareBtn.addEventListener('click', function(){ shareDoctorSession(session, sNum); });

        var copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'btn-share btn-share-copy';
        copyBtn.setAttribute('aria-label', 'Copy Session ' + sNum + ' to clipboard');
        copyBtn.textContent = 'Copy Session ' + sNum;
        copyBtn.addEventListener('click', function(){ copyDoctorSession(session, sNum, copyBtn); });

        btns.appendChild(shareBtn);
        btns.appendChild(copyBtn);
        block.appendChild(btns);

        container.appendChild(heading);
        container.appendChild(block);
      });

      if (sessions.length > 0) {
        globalBtns.style.display = 'flex';
        document.getElementById('doctor-share-all').onclick = function(){ shareAllDoctorSessions(); };
        document.getElementById('doctor-copy-all').onclick  = function(){ copyAllDoctorSessions(); };
        document.getElementById('doctor-reset').onclick     = function(){ resetDoctor(); };
      }
    }

    function doctorSessionText(session, sNum) {
      var lines = [];
      var startFmt = fmtDate(session.startDate);
      var endFmt   = session.endDate ? fmtDate(session.endDate) : 'In Progress';
      lines.push('Escape Rooms: The Doctor\'s Visit');
      lines.push('Session ' + sNum + ': ' + startFmt + ' to ' + endFmt);
      if (session.screenReader) lines.push('Screen reader: ' + session.screenReader);
      if (session.mode) lines.push('Mode: ' + modeLabel(session.mode));
      if (session.assignedDoctor) lines.push('Doctor: ' + session.assignedDoctor);
      if (session.patientName) lines.push('Patient: ' + session.patientName);
      lines.push('');

      var rooms = session.rooms || [];
      DOCTOR_ROOM_META.forEach(function(rm) {
        var r = rooms.find(function(x){ return x.roomKey===rm.key; });
        if (r) {
          lines.push('Room ' + rm.key + ', ' + rm.name + ', ' + rm.skill);
          lines.push('Completed: ' + fmtDate(r.dateCompleted) + ', Attempts: ' + r.attempts + (r.hints != null ? ', Hints: ' + r.hints : '') + ', Time: ' + fmtTime(r.timeUsed) + ' of ' + fmtTime(allowed(r, rm)) + ', ' + r.pct + '%');
          lines.push('');
        }
      });

      if (rooms.length > 0) {
        var totalTime = rooms.reduce(function(s,r){ return s+(r.timeUsed||0); },0);
        var totalAttempts = rooms.reduce(function(s,r){ return s+(r.attempts||0); },0);
        lines.push('Total: ' + fmtTime(totalTime) + ' across ' + totalAttempts + ' attempts');
      }

      return lines.join('\n');
    }

    function shareDoctorSession(session, sNum) {
      var text = doctorSessionText(session, sNum);
      var subj = 'ScreenPath Activity Results';
      window.location.href = 'mailto:?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(text);
    }

    function copyDoctorSession(session, sNum, btn) {
      var text = doctorSessionText(session, sNum);
      copyText(text, btn, 'Copy Session ' + sNum);
    }

    function shareAllDoctorSessions() {
      var sessions = loadDoctorSessions();
      var all = sessions.map(function(s,i){ return doctorSessionText(s, i+1); }).join('\n\n---\n\n');
      var subj = 'ScreenPath Activity Results';
      window.location.href = 'mailto:?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(all);
    }

    function copyAllDoctorSessions() {
      var sessions = loadDoctorSessions();
      var all = sessions.map(function(s,i){ return doctorSessionText(s, i+1); }).join('\n\n---\n\n');
      var btn = document.getElementById('doctor-copy-all');
      copyText(all, btn, 'Copy All Sessions');
    }

    function resetDoctor() {
      if (!confirm('This will delete all progress and session history for The Doctor\'s Visit. This cannot be undone. Are you sure?')) return;
      ['sp_doctor_room1_complete','sp_doctor_room2_complete','sp_doctor_room3_complete','sp_doctor_room4_complete',
       'sp_doctor_sessions','sp_doctor_current_session','sp_doctor_mode','sp_doctor_screenreader'].forEach(function(k){
        try { localStorage.removeItem(k); } catch(e){}
      });
      renderDoctorHistory();
      announce('Progress for The Doctor\'s Visit has been reset.');
    }

    // ── ESCAPE ROOMS: THE GROCERY STORE (DINNER AT SEVEN) ───────────
    // sp_grocery_sessions = [ { startDate, workDates[], screenReader,
    //   rooms:[{roomKey,dateCompleted,attempts,timeUsed,timeAllowed,pct}],
    //   endDate, seriesComplete, seriesCompleteDate } ]

    var GROCERY_ROOM_META = [
      { key:'1', name:'The Entrance',         skill:'Matching Questions',     timeAllowed:180, oldTime:360 },
      { key:'2', name:'The Aisles',           skill:'Tables and Checkboxes',  timeAllowed:150, oldTime:300 },
      { key:'3', name:'The Express Checkout', skill:'Links and Verification', timeAllowed:120, oldTime:240 },
      { key:'4', name:'Out the Door',         skill:'Radio Buttons',          timeAllowed:90, oldTime:180 },
    ];

    function loadGrocerySessions() {
      // Finished sessions, plus the session in progress so finished rooms show right away
      var list = recall('sp_grocery_sessions', []);
      var cur = recall('sp_grocery_current_session', null);
      if (cur && cur.rooms && cur.rooms.length) list = list.concat([cur]);
      return list;
    }

    function renderGroceryHistory() {
      var sessions = loadGrocerySessions();
      var container = document.getElementById('grocery-history');
      var badge     = document.getElementById('grocery-status-badge');
      var globalBtns= document.getElementById('grocery-global-btns');

      // Also check legacy simple completion keys
      // Room flags are saved as the text '1'; recall() parses JSON, which turns that into the number 1.
      function groceryDone(n){ var v=recall('sp_grocery_room'+n+'_complete',null); return v===1 || v==='1' || v===true; }
      var r1done = groceryDone(1);
      var r2done = groceryDone(2);
      var r3done = groceryDone(3);
      var r4done = groceryDone(4);

      if (sessions.length === 0) {
        if (!r1done && !r2done && !r3done && !r4done) {
          badge.textContent = 'Not Started';
          badge.className = 'series-status status-notstarted';
          container.innerHTML = '<div class="no-data"><p>You have not started The Grocery Store yet. <a href="grocery-store.html">Go to The Grocery Store</a></p></div>';
          return;
        }
        if (r4done) {
          badge.textContent = 'Complete';
          badge.className = 'series-status status-complete';
        } else {
          badge.textContent = 'In Progress';
          badge.className = 'series-status status-progress';
        }
        container.innerHTML = '<div class="no-data"><p>Complete the series using the current version of ScreenPath to see your full session history here.</p></div>';
        return;
      }

      var lastSession = sessions[sessions.length - 1];
      var allComplete = lastSession.rooms && lastSession.rooms.length === 4;
      if (allComplete) {
        badge.textContent = 'Complete';
        badge.className = 'series-status status-complete';
      } else if (sessions.length > 0) {
        badge.textContent = 'In Progress';
        badge.className = 'series-status status-progress';
      }

      container.innerHTML = '';

      sessions.forEach(function(session, sIdx) {
        var sNum = sIdx + 1;
        var startFmt = fmtDate(session.startDate);
        var endFmt   = session.endDate ? fmtDate(session.endDate) : 'In Progress';
        var dateRange = session.endDate ? startFmt + ' to ' + endFmt : 'Started ' + startFmt;

        var heading = document.createElement('h4');
        heading.id  = 'session-grocery-' + sNum;
        heading.textContent = 'Session ' + sNum + ': ' + dateRange;

        var block = document.createElement('div');
        block.className = 'session-block';

        if (session.screenReader) {
          var srLine = document.createElement('p');
          srLine.className = 'session-sr';
          srLine.textContent = 'Screen reader: ' + session.screenReader;
          block.appendChild(srLine);
        }
        if (session.mode) {
          var modeLine = document.createElement('p');
          modeLine.className = 'session-sr';
          modeLine.textContent = 'Mode: ' + modeLabel(session.mode);
          block.appendChild(modeLine);
        }

        if (session.workDates && session.workDates.length > 1) {
          var wdLine = document.createElement('p');
          wdLine.className = 'session-meta';
          wdLine.textContent = 'Working dates: ' + session.workDates.map(fmtDate).join(', ');
          block.appendChild(wdLine);
        }

        var tableWrap = document.createElement('div');
        tableWrap.className = 'data-table-wrap';

        var rooms = session.rooms || [];
        var table = document.createElement('table');
        table.setAttribute('aria-label', 'Session ' + sNum + ' results for The Grocery Store');

        table.innerHTML = '<thead><tr>' +
          '<th scope="col">Room</th>' +
          '<th scope="col">Skill</th>' +
          '<th scope="col">Date Completed</th>' +
          '<th scope="col">Attempts</th>' +
          '<th scope="col">Hints</th>' +
          '<th scope="col">Time Used</th>' +
          '<th scope="col">Time Allowed</th>' +
          '<th scope="col">Used</th>' +
          '</tr></thead>';

        var tbody = document.createElement('tbody');

        GROCERY_ROOM_META.forEach(function(rm) {
          var roomData = rooms.find(function(r){ return r.roomKey===rm.key; });
          var tr = document.createElement('tr');
          tr.innerHTML =
            '<td>' + rm.name + '</td>' +
            '<td class="td-skill">' + rm.skill + '</td>' +
            '<td>' + (roomData ? fmtDate(roomData.dateCompleted) : 'Not yet') + '</td>' +
            '<td class="td-attempts">' + (roomData ? roomData.attempts : 'Not yet') + '</td>' +
            '<td class="td-attempts">' + (roomData ? (roomData.hints != null ? roomData.hints : 'Not recorded') : 'Not yet') + '</td>' +
            '<td class="td-time">' + (roomData ? fmtTime(roomData.timeUsed) : 'Not yet') + '</td>' +
            '<td class="td-time">' + fmtTime(allowed(roomData, rm)) + '</td>' +
            '<td class="td-pct">' + (roomData ? roomData.pct + '%' : 'Not yet') + '</td>';
          tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        tableWrap.appendChild(table);
        block.appendChild(tableWrap);

        if (rooms.length > 0) {
          var totalTime = rooms.reduce(function(sum, r){ return sum + (r.timeUsed||0); }, 0);
          var totalAttempts = rooms.reduce(function(sum, r){ return sum + (r.attempts||0); }, 0);
          var totalLine = document.createElement('p');
          totalLine.className = 'session-total';
          totalLine.innerHTML = '<strong>Session total:</strong> ' + fmtTime(totalTime) + ' across ' + totalAttempts + ' attempts';
          block.appendChild(totalLine);
        }

        var btns = document.createElement('div');
        btns.className = 'session-btns';

        var shareBtn = document.createElement('button');
        shareBtn.type = 'button';
        shareBtn.className = 'btn-share btn-share-email';
        shareBtn.setAttribute('aria-label', 'Share Session ' + sNum + ' via email');
        shareBtn.textContent = 'Share Session ' + sNum;
        shareBtn.addEventListener('click', function(){ shareGrocerySession(session, sNum); });

        var copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'btn-share btn-share-copy';
        copyBtn.setAttribute('aria-label', 'Copy Session ' + sNum + ' to clipboard');
        copyBtn.textContent = 'Copy Session ' + sNum;
        copyBtn.addEventListener('click', function(){ copyGrocerySession(session, sNum, copyBtn); });

        btns.appendChild(shareBtn);
        btns.appendChild(copyBtn);
        block.appendChild(btns);

        container.appendChild(heading);
        container.appendChild(block);
      });

      if (sessions.length > 0) {
        globalBtns.style.display = 'flex';
        document.getElementById('grocery-share-all').onclick = function(){ shareAllGrocerySessions(); };
        document.getElementById('grocery-copy-all').onclick  = function(){ copyAllGrocerySessions(); };
        document.getElementById('grocery-reset').onclick     = function(){ resetGrocery(); };
      }
    }

    function grocerySessionText(session, sNum) {
      var lines = [];
      var startFmt = fmtDate(session.startDate);
      var endFmt   = session.endDate ? fmtDate(session.endDate) : 'In Progress';
      lines.push('Escape Rooms: The Grocery Store, Dinner at Seven');
      lines.push('Session ' + sNum + ': ' + startFmt + ' to ' + endFmt);
      if (session.screenReader) lines.push('Screen reader: ' + session.screenReader);
      if (session.mode) lines.push('Mode: ' + modeLabel(session.mode));
      lines.push('');

      var rooms = session.rooms || [];
      GROCERY_ROOM_META.forEach(function(rm) {
        var r = rooms.find(function(x){ return x.roomKey===rm.key; });
        if (r) {
          lines.push('Room ' + rm.key + ', ' + rm.name + ', ' + rm.skill);
          lines.push('Completed: ' + fmtDate(r.dateCompleted) + ', Attempts: ' + r.attempts + (r.hints != null ? ', Hints: ' + r.hints : '') + ', Time: ' + fmtTime(r.timeUsed) + ' of ' + fmtTime(allowed(r, rm)) + ', ' + r.pct + '%');
          lines.push('');
        }
      });

      if (rooms.length > 0) {
        var totalTime = rooms.reduce(function(s,r){ return s+(r.timeUsed||0); },0);
        var totalAttempts = rooms.reduce(function(s,r){ return s+(r.attempts||0); },0);
        lines.push('Total: ' + fmtTime(totalTime) + ' across ' + totalAttempts + ' attempts');
      }

      return lines.join('\n');
    }

    function shareGrocerySession(session, sNum) {
      var text = grocerySessionText(session, sNum);
      var subj = 'ScreenPath Activity Results';
      window.location.href = 'mailto:?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(text);
    }

    function copyGrocerySession(session, sNum, btn) {
      var text = grocerySessionText(session, sNum);
      copyText(text, btn, 'Copy Session ' + sNum);
    }

    function shareAllGrocerySessions() {
      var sessions = loadGrocerySessions();
      var all = sessions.map(function(s,i){ return grocerySessionText(s, i+1); }).join('\n\n---\n\n');
      var subj = 'ScreenPath Activity Results';
      window.location.href = 'mailto:?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(all);
    }

    function copyAllGrocerySessions() {
      var sessions = loadGrocerySessions();
      var all = sessions.map(function(s,i){ return grocerySessionText(s, i+1); }).join('\n\n---\n\n');
      var btn = document.getElementById('grocery-copy-all');
      copyText(all, btn, 'Copy All Sessions');
    }

    function resetGrocery() {
      if (!confirm('This will delete all progress and session history for The Grocery Store. This cannot be undone. Are you sure?')) return;
      ['sp_grocery_room1_complete','sp_grocery_room2_complete','sp_grocery_room3_complete','sp_grocery_room4_complete',
       'sp_grocery_sessions','sp_grocery_current_session','sp_grocery_mode','sp_grocery_screenreader'].forEach(function(k){
        try { localStorage.removeItem(k); } catch(e){}
      });
      renderGroceryHistory();
      announce('Progress for The Grocery Store has been reset.');
    }

    // ── ARCADE: GRADE CLIMB ─────────────────
    // sp_arcade_5th_grader_sessions = [ { id, date, result, highestGrade, highestGradeLabel,
    //   questionsCorrect, incorrectTries, lifelinesUsed, subjectsPlayed[], durationSeconds } ]
    // result is 'victory' or 'in progress'. Games saved before Dec 2026 ended on the first wrong answer.
    function arcade5thGraderResult(session) {
      return session.result === 'victory' ? 'Grand Champion' : 'Reached ' + (session.highestGradeLabel || '1st Grade');
    }
    function arcade5thGraderMisses(session) {
      if (session.incorrectTries != null) return session.incorrectTries;
      return session.result === 'victory' ? 0 : 1;
    }

    function loadArcade5thGraderSessions() {
      return recall('sp_arcade_5th_grader_sessions', []);
    }

    function renderArcade5thGraderHistory() {
      var sessions  = loadArcade5thGraderSessions();
      var container = document.getElementById('arcade-5th-grader-history');
      var badge     = document.getElementById('arcade-5th-grader-status-badge');
      var globalBtns= document.getElementById('arcade-5th-grader-global-btns');

      if (sessions.length === 0) {
        badge.textContent = 'Not Started';
        badge.className = 'series-status status-notstarted';
        container.innerHTML = '<div class="no-data"><p>You have not played Grade Climb yet. <a href="grade-climb.html">Play it now</a></p></div>';
        globalBtns.style.display = 'none';
        return;
      }

      var hasVictory = sessions.some(function(s){ return s.result === 'victory'; });
      if (hasVictory) {
        badge.textContent = 'Grand Champion';
        badge.className = 'series-status status-complete';
      } else {
        badge.textContent = 'In Progress';
        badge.className = 'series-status status-progress';
      }

      container.innerHTML = '';

      // Most recent attempt first
      var ordered = sessions.slice().reverse();

      ordered.forEach(function(session, idx) {
        var sNum = sessions.length - idx;
        var resultLabel = arcade5thGraderResult(session);

        var heading = document.createElement('h4');
        heading.id  = 'session-arcade-5th-grader-' + sNum;
        heading.textContent = 'Attempt ' + sNum + ': ' + fmtDate(session.date) + ', ' + resultLabel;

        var block = document.createElement('div');
        block.className = 'session-block';

        var tableWrap = document.createElement('div');
        tableWrap.className = 'data-table-wrap';

        var table = document.createElement('table');
        table.setAttribute('aria-label', 'Attempt ' + sNum + ' results for Grade Climb');

        table.innerHTML = '<thead><tr>' +
          '<th scope="col">Result</th>' +
          '<th scope="col">Highest Grade Reached</th>' +
          '<th scope="col">Questions Correct</th>' +
          '<th scope="col">Incorrect Tries</th>' +
          '<th scope="col">Lifelines Used</th>' +
          '<th scope="col">Subjects Played</th>' +
          '<th scope="col">Time Spent</th>' +
          '</tr></thead>';

        var tbody = document.createElement('tbody');
        var tr = document.createElement('tr');
        var subjectsPlayed = (session.subjectsPlayed && session.subjectsPlayed.length) ? session.subjectsPlayed.join(', ') : 'None';
        tr.innerHTML =
          '<td>' + resultLabel + '</td>' +
          '<td>' + (session.highestGradeLabel || 'None') + '</td>' +
          '<td class="td-attempts">' + (session.questionsCorrect != null ? session.questionsCorrect : 'None') + '</td>' +
          '<td class="td-attempts">' + arcade5thGraderMisses(session) + '</td>' +
          '<td class="td-attempts">' + (session.lifelinesUsed != null ? session.lifelinesUsed : 'None') + '</td>' +
          '<td class="td-skill">' + subjectsPlayed + '</td>' +
          '<td class="td-time">' + fmtTime(session.durationSeconds) + '</td>';
        tbody.appendChild(tr);
        table.appendChild(tbody);
        tableWrap.appendChild(table);
        block.appendChild(tableWrap);

        // Buttons
        var btns = document.createElement('div');
        btns.className = 'session-btns';

        var shareBtn = document.createElement('button');
        shareBtn.type = 'button';
        shareBtn.className = 'btn-share btn-share-email';
        shareBtn.setAttribute('aria-label', 'Share Attempt ' + sNum + ' via email');
        shareBtn.textContent = 'Share Attempt ' + sNum;
        shareBtn.addEventListener('click', function(){ shareArcade5thGraderSession(session, sNum); });

        var copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'btn-share btn-share-copy';
        copyBtn.setAttribute('aria-label', 'Copy Attempt ' + sNum + ' to clipboard');
        copyBtn.textContent = 'Copy Attempt ' + sNum;
        copyBtn.addEventListener('click', function(){ copyArcade5thGraderSession(session, sNum, copyBtn); });

        btns.appendChild(shareBtn);
        btns.appendChild(copyBtn);
        block.appendChild(btns);

        container.appendChild(heading);
        container.appendChild(block);
      });

      globalBtns.style.display = 'flex';
      document.getElementById('arcade-5th-grader-share-all').onclick = function(){ shareAllArcade5thGraderSessions(); };
      document.getElementById('arcade-5th-grader-copy-all').onclick  = function(){ copyAllArcade5thGraderSessions(); };
      document.getElementById('arcade-5th-grader-reset').onclick     = function(){ resetArcade5thGrader(); };
    }

    function arcade5thGraderSessionText(session, sNum) {
      var resultLabel = arcade5thGraderResult(session);
      var subjectsPlayed = (session.subjectsPlayed && session.subjectsPlayed.length) ? session.subjectsPlayed.join(', ') : 'None recorded';
      var lines = [];
      lines.push('Arcade: Grade Climb');
      lines.push('Attempt ' + sNum + ': ' + fmtDate(session.date));
      lines.push('Result: ' + resultLabel);
      lines.push('Highest grade reached: ' + (session.highestGradeLabel || 'None'));
      lines.push('Questions correct: ' + (session.questionsCorrect != null ? session.questionsCorrect : 'None'));
      lines.push('Incorrect tries: ' + arcade5thGraderMisses(session));
      lines.push('Lifelines used: ' + (session.lifelinesUsed != null ? session.lifelinesUsed : 'None'));
      lines.push('Subjects played: ' + subjectsPlayed);
      lines.push('Time spent: ' + fmtTime(session.durationSeconds));
      return lines.join('\n');
    }

    function shareArcade5thGraderSession(session, sNum) {
      var text = arcade5thGraderSessionText(session, sNum);
      var subj = 'ScreenPath Activity Results';
      window.location.href = 'mailto:?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(text);
    }

    function copyArcade5thGraderSession(session, sNum, btn) {
      var text = arcade5thGraderSessionText(session, sNum);
      copyText(text, btn, 'Copy Attempt ' + sNum);
    }

    function shareAllArcade5thGraderSessions() {
      var sessions = loadArcade5thGraderSessions();
      var all = sessions.map(function(s,i){ return arcade5thGraderSessionText(s, i+1); }).join('\n\n---\n\n');
      var subj = 'ScreenPath Activity Results';
      window.location.href = 'mailto:?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(all);
    }

    function copyAllArcade5thGraderSessions() {
      var sessions = loadArcade5thGraderSessions();
      var all = sessions.map(function(s,i){ return arcade5thGraderSessionText(s, i+1); }).join('\n\n---\n\n');
      var btn = document.getElementById('arcade-5th-grader-copy-all');
      copyText(all, btn, 'Copy All Sessions');
    }

    function resetArcade5thGrader() {
      if (!confirm('This will delete all progress and session history for Grade Climb. This cannot be undone. Are you sure?')) return;
      try { localStorage.removeItem('sp_arcade_5th_grader_sessions'); } catch(e){}
      renderArcade5thGraderHistory();
      announce('Progress for Grade Climb has been reset.');
    }

    // ── ARCADE: WORD GUESS ──────────────────────────────────────────
    // sp_word_guess_sessions = [ { date, result, grade, gradeLabel, wordLength,
    //   word, category, guessesUsed, maxGuesses, lifelinesUsed, durationSeconds } ]

    function loadWordGuessSessions() {
      return recall('sp_word_guess_sessions', []);
    }

    function renderWordGuessHistory() {
      var sessions  = loadWordGuessSessions();
      var container = document.getElementById('word-guess-history');
      var badge     = document.getElementById('word-guess-status-badge');
      var globalBtns= document.getElementById('word-guess-global-btns');

      if (sessions.length === 0) {
        badge.textContent = 'Not Started';
        badge.className = 'series-status status-notstarted';
        container.innerHTML = '<div class="no-data"><p>You have not played Word Guess yet. <a href="word-guess.html">Play Word Guess</a></p></div>';
        globalBtns.style.display = 'none';
        return;
      }

      var hasWin = sessions.some(function(s){ return s.result === 'win'; });
      if (hasWin) {
        badge.textContent = 'Solved';
        badge.className = 'series-status status-complete';
      } else {
        badge.textContent = 'In Progress';
        badge.className = 'series-status status-progress';
      }

      container.innerHTML = '';

      // Most recent attempt first
      var ordered = sessions.slice().reverse();

      ordered.forEach(function(session, idx) {
        var sNum = sessions.length - idx;
        var resultLabel = session.result === 'win' ? 'Solved' : 'Out of Guesses';

        var heading = document.createElement('h4');
        heading.id  = 'session-word-guess-' + sNum;
        heading.textContent = 'Attempt ' + sNum + ': ' + fmtDate(session.date) + ', ' + resultLabel;

        var block = document.createElement('div');
        block.className = 'session-block';

        var tableWrap = document.createElement('div');
        tableWrap.className = 'data-table-wrap';

        var table = document.createElement('table');
        table.setAttribute('aria-label', 'Attempt ' + sNum + ' results for Word Guess');

        table.innerHTML = '<thead><tr>' +
          '<th scope="col">Result</th>' +
          '<th scope="col">Grade</th>' +
          '<th scope="col">Word</th>' +
          '<th scope="col">Category</th>' +
          '<th scope="col">Guesses Used</th>' +
          '<th scope="col">Lifelines Used</th>' +
          '<th scope="col">Time Spent</th>' +
          '</tr></thead>';

        var tbody = document.createElement('tbody');
        var tr = document.createElement('tr');
        tr.innerHTML =
          '<td>' + resultLabel + '</td>' +
          '<td>' + (session.gradeLabel || 'None') + '</td>' +
          '<td>' + (session.word || 'None') + '</td>' +
          '<td class="td-skill">' + (session.category || 'None') + '</td>' +
          '<td class="td-attempts">' + (session.guessesUsed != null ? (session.guessesUsed + ' / ' + session.maxGuesses) : 'None') + '</td>' +
          '<td class="td-attempts">' + (session.lifelinesUsed != null ? session.lifelinesUsed : 'None') + '</td>' +
          '<td class="td-time">' + fmtTime(session.durationSeconds) + '</td>';
        tbody.appendChild(tr);
        table.appendChild(tbody);
        tableWrap.appendChild(table);
        block.appendChild(tableWrap);

        // Buttons
        var btns = document.createElement('div');
        btns.className = 'session-btns';

        var shareBtn = document.createElement('button');
        shareBtn.type = 'button';
        shareBtn.className = 'btn-share btn-share-email';
        shareBtn.setAttribute('aria-label', 'Share Attempt ' + sNum + ' via email');
        shareBtn.textContent = 'Share Attempt ' + sNum;
        shareBtn.addEventListener('click', function(){ shareWordGuessSession(session, sNum); });

        var copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'btn-share btn-share-copy';
        copyBtn.setAttribute('aria-label', 'Copy Attempt ' + sNum + ' to clipboard');
        copyBtn.textContent = 'Copy Attempt ' + sNum;
        copyBtn.addEventListener('click', function(){ copyWordGuessSession(session, sNum, copyBtn); });

        btns.appendChild(shareBtn);
        btns.appendChild(copyBtn);
        block.appendChild(btns);

        container.appendChild(heading);
        container.appendChild(block);
      });

      globalBtns.style.display = 'flex';
      document.getElementById('word-guess-share-all').onclick = function(){ shareAllWordGuessSessions(); };
      document.getElementById('word-guess-copy-all').onclick  = function(){ copyAllWordGuessSessions(); };
      document.getElementById('word-guess-reset').onclick     = function(){ resetWordGuess(); };
    }

    function wordGuessSessionText(session, sNum) {
      var resultLabel = session.result === 'win' ? 'Solved' : 'Out of Guesses';
      var lines = [];
      lines.push('Arcade: Word Guess');
      lines.push('Attempt ' + sNum + ': ' + fmtDate(session.date));
      lines.push('Result: ' + resultLabel);
      lines.push('Grade: ' + (session.gradeLabel || 'n/a'));
      lines.push('Word: ' + (session.word || 'n/a'));
      lines.push('Category: ' + (session.category || 'n/a'));
      lines.push('Guesses used: ' + (session.guessesUsed != null ? (session.guessesUsed + ' of ' + session.maxGuesses) : 'n/a'));
      lines.push('Lifelines used: ' + (session.lifelinesUsed != null ? session.lifelinesUsed : 'n/a'));
      lines.push('Time spent: ' + fmtTime(session.durationSeconds));
      return lines.join('\n');
    }

    function shareWordGuessSession(session, sNum) {
      var text = wordGuessSessionText(session, sNum);
      var subj = 'ScreenPath Activity Results';
      window.location.href = 'mailto:?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(text);
    }

    function copyWordGuessSession(session, sNum, btn) {
      var text = wordGuessSessionText(session, sNum);
      copyText(text, btn, 'Copy Attempt ' + sNum);
    }

    function shareAllWordGuessSessions() {
      var sessions = loadWordGuessSessions();
      var all = sessions.map(function(s,i){ return wordGuessSessionText(s, i+1); }).join('\n\n---\n\n');
      var subj = 'ScreenPath Activity Results';
      window.location.href = 'mailto:?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(all);
    }

    function copyAllWordGuessSessions() {
      var sessions = loadWordGuessSessions();
      var all = sessions.map(function(s,i){ return wordGuessSessionText(s, i+1); }).join('\n\n---\n\n');
      var btn = document.getElementById('word-guess-copy-all');
      copyText(all, btn, 'Copy All Sessions');
    }

    function resetWordGuess() {
      if (!confirm('This will delete all progress and session history for Word Guess. This cannot be undone. Are you sure?')) return;
      try { localStorage.removeItem('sp_word_guess_sessions'); } catch(e){}
      renderWordGuessHistory();
      announce('Progress for Word Guess has been reset.');
    }

    // ── SKILL DRILLS: WRITING LAB (FREE WRITE) ───────────────────────
    // sp_writing_lab_sessions = [ { date, grade, gradeLabel, topic, wordCount,
    //   wpm, punctuationTracked, punctuationCount, spellingChecked,
    //   spellingAccuracy, misspelledWords[], durationSeconds } ]

    function loadWritingLabSessions() {
      return recall('sp_writing_lab_sessions', []);
    }

    function renderWritingLabHistory() {
      var sessions  = loadWritingLabSessions();
      var container = document.getElementById('writing-lab-history');
      var badge     = document.getElementById('writing-lab-status-badge');
      var globalBtns= document.getElementById('writing-lab-global-btns');

      if (sessions.length === 0) {
        badge.textContent = 'Not Started';
        badge.className = 'series-status status-notstarted';
        container.innerHTML = '<div class="no-data"><p>You have not tried Free Write in Writing Lab yet. <a href="writing-lab.html">Go to Writing Lab</a></p></div>';
        globalBtns.style.display = 'none';
        return;
      }

      badge.textContent = 'Practicing';
      badge.className = 'series-status status-progress';

      container.innerHTML = '';
      var ordered = sessions.slice().reverse();

      ordered.forEach(function(session, idx) {
        var sNum = sessions.length - idx;

        var heading = document.createElement('h4');
        heading.id  = 'session-writing-lab-' + sNum;
        heading.textContent = 'Attempt ' + sNum + ': ' + fmtDate(session.date) + ', ' + (session.levelLabel || 'Level');

        var block = document.createElement('div');
        block.className = 'session-block';

        var tableWrap = document.createElement('div');
        tableWrap.className = 'data-table-wrap';

        var table = document.createElement('table');
        table.setAttribute('aria-label', 'Attempt ' + sNum + ' results for Writing Lab');

        table.innerHTML = '<thead><tr>' +
          '<th scope="col">Level</th>' +
          '<th scope="col">Topic</th>' +
          '<th scope="col">Words</th>' +
          '<th scope="col">Words / Min</th>' +
          '<th scope="col">Punctuation Marks</th>' +
          '<th scope="col">Spelling Accuracy</th>' +
          '<th scope="col">Misspelled Words</th>' +
          '<th scope="col">Time Spent</th>' +
          '</tr></thead>';

        var tbody = document.createElement('tbody');
        var tr = document.createElement('tr');
        var punctText = session.punctuationTracked ? (session.punctuationCount != null ? session.punctuationCount : 'None') : 'Not tracked';
        var spellText = session.spellingChecked ? (session.spellingAccuracy != null ? session.spellingAccuracy + '%' : 'None') : 'Not checked';
        var misspelledWords = (session.misspelledWords && session.misspelledWords.length) ? session.misspelledWords.join(', ') : (session.spellingChecked ? 'None' : 'None');
        tr.innerHTML =
          '<td>' + (session.levelLabel || 'None') + '</td>' +
          '<td class="td-skill">' + (session.topic || 'None') + '</td>' +
          '<td class="td-attempts">' + (session.wordCount != null ? session.wordCount : 'None') + '</td>' +
          '<td class="td-attempts">' + (session.wpm != null ? session.wpm : 'None') + '</td>' +
          '<td class="td-attempts">' + punctText + '</td>' +
          '<td class="td-attempts">' + spellText + '</td>' +
          '<td class="td-skill">' + misspelledWords + '</td>' +
          '<td class="td-time">' + fmtTime(session.durationSeconds) + '</td>';
        tbody.appendChild(tr);
        table.appendChild(tbody);
        tableWrap.appendChild(table);
        block.appendChild(tableWrap);

        var btns = document.createElement('div');
        btns.className = 'session-btns';

        var shareBtn = document.createElement('button');
        shareBtn.type = 'button';
        shareBtn.className = 'btn-share btn-share-email';
        shareBtn.setAttribute('aria-label', 'Share Attempt ' + sNum + ' via email');
        shareBtn.textContent = 'Share Attempt ' + sNum;
        shareBtn.addEventListener('click', function(){ shareWritingLabSession(session, sNum); });

        var copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'btn-share btn-share-copy';
        copyBtn.setAttribute('aria-label', 'Copy Attempt ' + sNum + ' to clipboard');
        copyBtn.textContent = 'Copy Attempt ' + sNum;
        copyBtn.addEventListener('click', function(){ copyWritingLabSession(session, sNum, copyBtn); });

        btns.appendChild(shareBtn);
        btns.appendChild(copyBtn);
        block.appendChild(btns);

        container.appendChild(heading);
        container.appendChild(block);
      });

      globalBtns.style.display = 'flex';
      document.getElementById('writing-lab-share-all').onclick = function(){ shareAllWritingLabSessions(); };
      document.getElementById('writing-lab-copy-all').onclick  = function(){ copyAllWritingLabSessions(); };
      document.getElementById('writing-lab-reset').onclick     = function(){ resetWritingLab(); };
    }

    function writingLabSessionText(session, sNum) {
      var punctText = session.punctuationTracked ? (session.punctuationCount != null ? session.punctuationCount : 'n/a') : 'Not tracked';
      var spellText = session.spellingChecked ? (session.spellingAccuracy != null ? session.spellingAccuracy + '%' : 'n/a') : 'Not checked';
      var misspelledWords = (session.misspelledWords && session.misspelledWords.length) ? session.misspelledWords.join(', ') : (session.spellingChecked ? 'None' : 'n/a');
      var lines = [];
      lines.push('Skill Drills: Writing Lab');
      lines.push('Attempt ' + sNum + ': ' + fmtDate(session.date));
      lines.push('Level: ' + (session.levelLabel || 'n/a'));
      lines.push('Topic: ' + (session.topic || 'n/a'));
      lines.push('Words written: ' + (session.wordCount != null ? session.wordCount : 'n/a'));
      lines.push('Words per minute: ' + (session.wpm != null ? session.wpm : 'n/a'));
      lines.push('Punctuation marks: ' + punctText);
      lines.push('Spelling accuracy: ' + spellText);
      lines.push('Misspelled words: ' + misspelledWords);
      lines.push('Time spent: ' + fmtTime(session.durationSeconds));
      return lines.join('\n');
    }

    function shareWritingLabSession(session, sNum) {
      var text = writingLabSessionText(session, sNum);
      var subj = 'ScreenPath Activity Results';
      window.location.href = 'mailto:?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(text);
    }

    function copyWritingLabSession(session, sNum, btn) {
      var text = writingLabSessionText(session, sNum);
      copyText(text, btn, 'Copy Attempt ' + sNum);
    }

    function shareAllWritingLabSessions() {
      var sessions = loadWritingLabSessions();
      var all = sessions.map(function(s,i){ return writingLabSessionText(s, i+1); }).join('\n\n---\n\n');
      var subj = 'ScreenPath Activity Results';
      window.location.href = 'mailto:?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(all);
    }

    function copyAllWritingLabSessions() {
      var sessions = loadWritingLabSessions();
      var all = sessions.map(function(s,i){ return writingLabSessionText(s, i+1); }).join('\n\n---\n\n');
      var btn = document.getElementById('writing-lab-copy-all');
      copyText(all, btn, 'Copy All Sessions');
    }

    function resetWritingLab() {
      if (!confirm('This will delete all progress and session history for Writing Lab. This cannot be undone. Are you sure?')) return;
      try { localStorage.removeItem('sp_writing_lab_sessions'); } catch(e){}
      renderWritingLabHistory();
      announce('Progress for Writing Lab has been reset.');
    }

    // ── SKILL DRILLS: DICTATION PRACTICE ─────────────────────────────
    // sp_writing_lab_dictation_sessions = [ { date, grade, gradeLabel, topic,
    //   style, correctWords, totalWords, accuracy, mismatches[], durationSeconds } ]

    function loadDictationPracticeSessions() {
      return recall('sp_writing_lab_dictation_sessions', []);
    }

    function dictationStyleLabel(style) {
      if (style === 'phrase') return 'A Few Words at a Time';
      if (style === 'sentence') return 'Sentence by Sentence';
      return 'Whole Passage';
    }

    function renderDictationPracticeHistory() {
      var sessions  = loadDictationPracticeSessions();
      var container = document.getElementById('dictation-practice-history');
      var badge     = document.getElementById('dictation-practice-status-badge');
      var globalBtns= document.getElementById('dictation-practice-global-btns');

      if (sessions.length === 0) {
        badge.textContent = 'Not Started';
        badge.className = 'series-status status-notstarted';
        container.innerHTML = '<div class="no-data"><p>You have not tried Dictation Practice in Writing Lab yet. <a href="writing-lab.html">Go to Writing Lab</a></p></div>';
        globalBtns.style.display = 'none';
        return;
      }

      badge.textContent = 'Practicing';
      badge.className = 'series-status status-progress';

      container.innerHTML = '';
      var ordered = sessions.slice().reverse();

      ordered.forEach(function(session, idx) {
        var sNum = sessions.length - idx;

        var heading = document.createElement('h4');
        heading.id  = 'session-dictation-practice-' + sNum;
        heading.textContent = 'Attempt ' + sNum + ': ' + fmtDate(session.date) + ', ' + (session.levelLabel || 'Level');

        var block = document.createElement('div');
        block.className = 'session-block';

        var tableWrap = document.createElement('div');
        tableWrap.className = 'data-table-wrap';

        var table = document.createElement('table');
        table.setAttribute('aria-label', 'Attempt ' + sNum + ' results for Dictation Practice');

        table.innerHTML = '<thead><tr>' +
          '<th scope="col">Level</th>' +
          '<th scope="col">Topic</th>' +
          '<th scope="col">Style</th>' +
          '<th scope="col">Accuracy</th>' +
          '<th scope="col">Mismatched Words</th>' +
          '<th scope="col">Time Spent</th>' +
          '</tr></thead>';

        var tbody = document.createElement('tbody');
        var tr = document.createElement('tr');
        var mismatchedWords = (session.mismatches && session.mismatches.length) ? session.mismatches.join(', ') : 'None';
        tr.innerHTML =
          '<td>' + (session.levelLabel || 'None') + '</td>' +
          '<td class="td-skill">' + (session.topic || 'None') + '</td>' +
          '<td>' + dictationStyleLabel(session.style) + '</td>' +
          '<td class="td-attempts">' + (session.accuracy != null ? session.accuracy + '%' : 'None') + '</td>' +
          '<td class="td-skill">' + mismatchedWords + '</td>' +
          '<td class="td-time">' + fmtTime(session.durationSeconds) + '</td>';
        tbody.appendChild(tr);
        table.appendChild(tbody);
        tableWrap.appendChild(table);
        block.appendChild(tableWrap);

        var btns = document.createElement('div');
        btns.className = 'session-btns';

        var shareBtn = document.createElement('button');
        shareBtn.type = 'button';
        shareBtn.className = 'btn-share btn-share-email';
        shareBtn.setAttribute('aria-label', 'Share Attempt ' + sNum + ' via email');
        shareBtn.textContent = 'Share Attempt ' + sNum;
        shareBtn.addEventListener('click', function(){ shareDictationPracticeSession(session, sNum); });

        var copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'btn-share btn-share-copy';
        copyBtn.setAttribute('aria-label', 'Copy Attempt ' + sNum + ' to clipboard');
        copyBtn.textContent = 'Copy Attempt ' + sNum;
        copyBtn.addEventListener('click', function(){ copyDictationPracticeSession(session, sNum, copyBtn); });

        btns.appendChild(shareBtn);
        btns.appendChild(copyBtn);
        block.appendChild(btns);

        container.appendChild(heading);
        container.appendChild(block);
      });

      globalBtns.style.display = 'flex';
      document.getElementById('dictation-practice-share-all').onclick = function(){ shareAllDictationPracticeSessions(); };
      document.getElementById('dictation-practice-copy-all').onclick  = function(){ copyAllDictationPracticeSessions(); };
      document.getElementById('dictation-practice-reset').onclick     = function(){ resetDictationPractice(); };
    }

    function dictationPracticeSessionText(session, sNum) {
      var mismatchedWords = (session.mismatches && session.mismatches.length) ? session.mismatches.join(', ') : 'None';
      var lines = [];
      lines.push('Skill Drills: Dictation Practice');
      lines.push('Attempt ' + sNum + ': ' + fmtDate(session.date));
      lines.push('Level: ' + (session.levelLabel || 'n/a'));
      lines.push('Topic: ' + (session.topic || 'n/a'));
      lines.push('Style: ' + dictationStyleLabel(session.style));
      lines.push('Accuracy: ' + (session.accuracy != null ? session.accuracy + '%' : 'n/a'));
      lines.push('Mismatched words: ' + mismatchedWords);
      lines.push('Time spent: ' + fmtTime(session.durationSeconds));
      return lines.join('\n');
    }

    function shareDictationPracticeSession(session, sNum) {
      var text = dictationPracticeSessionText(session, sNum);
      var subj = 'ScreenPath Activity Results';
      window.location.href = 'mailto:?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(text);
    }

    function copyDictationPracticeSession(session, sNum, btn) {
      var text = dictationPracticeSessionText(session, sNum);
      copyText(text, btn, 'Copy Attempt ' + sNum);
    }

    function shareAllDictationPracticeSessions() {
      var sessions = loadDictationPracticeSessions();
      var all = sessions.map(function(s,i){ return dictationPracticeSessionText(s, i+1); }).join('\n\n---\n\n');
      var subj = 'ScreenPath Activity Results';
      window.location.href = 'mailto:?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(all);
    }

    function copyAllDictationPracticeSessions() {
      var sessions = loadDictationPracticeSessions();
      var all = sessions.map(function(s,i){ return dictationPracticeSessionText(s, i+1); }).join('\n\n---\n\n');
      var btn = document.getElementById('dictation-practice-copy-all');
      copyText(all, btn, 'Copy All Sessions');
    }

    function resetDictationPractice() {
      if (!confirm('This will delete all progress and session history for Dictation Practice. This cannot be undone. Are you sure?')) return;
      try { localStorage.removeItem('sp_writing_lab_dictation_sessions'); } catch(e){}
      renderDictationPracticeHistory();
    renderFormLabHistory();
    renderHeadingsDrillHistory();
    renderSkillDrills();
      announce('Progress for Dictation Practice has been reset.');
    }



    // ---------- SKILL DRILLS: REAL LIFE FORMS ----------
    // sp_formskills_sessions = [ { category, mode, screenReader, attempts, elapsedSeconds, date,
    //   totalFilled, totalFields (rental) | itemCount, orderTotal, fulfillment (MoyCheese) } ]
    function loadFormLabSessions(){ return recall('sp_formskills_sessions', []) || []; }
    function formLabResult(s){
      var m = s.matchTotal != null ? 'Matched the scenario: ' + s.matched + ' of ' + s.matchTotal + (s.mismatchFields && s.mismatchFields.length ? ' (check ' + s.mismatchFields.join(', ') + ')' : '') + '. ' : '';
      return m + formLabBasic(s);
    }
    function formLabBasic(s){
      if (s.orderTotal != null) return s.itemCount + ' item' + (s.itemCount===1?'':'s') + ', total $' + Number(s.orderTotal).toFixed(2);
      if (s.totalFields != null) return s.totalFilled + ' of ' + s.totalFields + ' fields';
      if (s.interviewCode) return 'Interview code ' + s.interviewCode;
      return 'Completed';
    }
    function formLabText(s, n){
      return ['Skill Drills: Real Life Forms','Attempt ' + n + ': ' + fmtDate(s.date),'Form: ' + (s.category||'Form'),
        'Version: ' + (s.mode||'Accessible'),'Screen reader: ' + (s.screenReader||'Not given'),
        'Submit attempts: ' + (s.attempts!=null?s.attempts:'None'),'Time: ' + fmtTime(s.elapsedSeconds),'Result: ' + formLabResult(s)].join('\n');
    }
    function renderFormLabHistory(){
      var sessions = loadFormLabSessions();
      var container = document.getElementById('form-lab-history');
      var badge = document.getElementById('form-lab-status-badge');
      var globalBtns = document.getElementById('form-lab-global-btns');
      if (!sessions.length){
        badge.textContent = 'Not Started'; badge.className = 'series-status status-notstarted';
        container.innerHTML = '<div class="no-data"><p>You have not filled out one of these forms yet. <a href="form-lab.html">Go to Real Life Forms</a></p></div>';
        globalBtns.style.display = 'none';
        return;
      }
      badge.textContent = sessions.length + ' form' + (sessions.length===1?'':'s') + ' completed';
      badge.className = 'series-status status-complete';
      var wrap = document.createElement('div'); wrap.className = 'data-table-wrap';
      var table = document.createElement('table');
      table.innerHTML = '<caption class="visually-hidden">Real Life Forms attempts</caption><thead><tr><th scope="col">Attempt</th><th scope="col">Date</th><th scope="col">Form</th><th scope="col">Version</th><th scope="col">Screen reader</th><th scope="col">Time</th><th scope="col">Submit attempts</th><th scope="col">Result</th></tr></thead>';
      var tb = document.createElement('tbody');
      sessions.forEach(function(s, i){
        var tr = document.createElement('tr');
        [String(i+1), fmtDate(s.date), s.category||'Form', s.mode||'Accessible', s.screenReader||'Not given', fmtTime(s.elapsedSeconds), s.attempts!=null?String(s.attempts):'None', formLabResult(s)].forEach(function(v, c){
          var cell = document.createElement(c===0?'th':'td'); if(c===0) cell.setAttribute('scope','row');
          cell.textContent = v; tr.appendChild(cell);
        });
        tb.appendChild(tr);
      });
      table.appendChild(tb); wrap.appendChild(table);
      container.innerHTML = '';
      // The newest MoyCheese interview code, so a student who comes back later can still open the interview
      var saved = recall('sp_moycheese_interview_code', null);
      if (saved && saved.code){
        var codeP = document.createElement('p'); codeP.className = 'interview-code-line';
        codeP.textContent = 'Your MoyCheese interview code: ' + saved.code;
        container.appendChild(codeP);
      }
      container.appendChild(wrap);
      globalBtns.style.display = 'flex';
      document.getElementById('form-lab-share-all').onclick = function(){
        var all = loadFormLabSessions().map(function(s,i){ return formLabText(s,i+1); }).join('\n\n---\n\n');
        window.location.href = 'mailto:?subject=' + encodeURIComponent('ScreenPath Activity Results') + '&body=' + encodeURIComponent(all);
      };
      document.getElementById('form-lab-copy-all').onclick = function(){
        var all = loadFormLabSessions().map(function(s,i){ return formLabText(s,i+1); }).join('\n\n---\n\n');
        copyText(all, document.getElementById('form-lab-copy-all'), 'Copy All Sessions');
      };
      document.getElementById('form-lab-reset').onclick = function(){
        if (!confirm('This will delete all Real Life Forms history. This cannot be undone. Are you sure?')) return;
        try { localStorage.removeItem('sp_formskills_sessions'); localStorage.removeItem('sp_moycheese_interview_code'); } catch(e){}
        renderFormLabHistory(); announce('Progress for Real Life Forms has been reset.');
      };
    }

    // ---------- SKILL DRILLS: HEADINGS DRILL ----------
    // sp_headings_drill_sessions = [ { date, durationSeconds, incorrectTries, hintsUsed } ]
    function loadHeadingsDrillSessions(){ var s = recall('sp_headings_drill_sessions', []); return Array.isArray(s) ? s : []; }
    function headingsDrillText(s, n){
      return ['Skill Drills: Headings Drill','Attempt ' + n + ': ' + fmtDate(s.date),'Skill practiced: moving by heading',
        'Time used: ' + fmtTime(s.durationSeconds),'Incorrect tries: ' + (s.incorrectTries || 'None'),'Hints used: ' + (s.hintsUsed || 'None')].join('\n');
    }
    function renderHeadingsDrillHistory(){
      var sessions = loadHeadingsDrillSessions();
      var container = document.getElementById('headings-drill-history');
      var badge = document.getElementById('headings-drill-status-badge');
      var globalBtns = document.getElementById('headings-drill-global-btns');
      if (!sessions.length){
        badge.textContent = 'Not Started'; badge.className = 'series-status status-notstarted';
        container.innerHTML = '<div class="no-data"><p>You have not finished the Headings Drill yet. <a href="headings-drill.html">Go to Headings Drill</a></p></div>';
        globalBtns.style.display = 'none';
        return;
      }
      badge.textContent = 'Practicing'; badge.className = 'series-status status-progress';
      container.innerHTML = '';
      function button(kind, text, label, action){
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'btn-share btn-share-' + kind; b.textContent = text;
        b.setAttribute('aria-label', label);
        b.addEventListener('click', function(){ action(b); });
        return b;
      }
      function email(text){
        window.location.href = 'mailto:?subject=' + encodeURIComponent('ScreenPath Activity Results') + '&body=' + encodeURIComponent(text);
      }
      sessions.slice().reverse().forEach(function(s, idx){
        var n = sessions.length - idx;
        var heading = document.createElement('h4');
        heading.id = 'session-headings-drill-' + n;
        heading.textContent = 'Attempt ' + n + ': ' + fmtDate(s.date);
        var block = document.createElement('div'); block.className = 'session-block';
        var wrap = document.createElement('div'); wrap.className = 'data-table-wrap';
        var table = document.createElement('table');
        table.setAttribute('aria-label', 'Attempt ' + n + ' results for Headings Drill');
        table.innerHTML = '<thead><tr><th scope="col">Time Used</th><th scope="col">Incorrect Tries</th><th scope="col">Hints Used</th></tr></thead>';
        var tb = document.createElement('tbody'), tr = document.createElement('tr');
        [fmtTime(s.durationSeconds), s.incorrectTries || 'None', s.hintsUsed || 'None'].forEach(function(v){
          var td = document.createElement('td'); td.textContent = v; tr.appendChild(td);
        });
        tb.appendChild(tr); table.appendChild(tb); wrap.appendChild(table); block.appendChild(wrap);
        var btns = document.createElement('div'); btns.className = 'session-btns';
        btns.appendChild(button('email', 'Share Attempt ' + n, 'Share Attempt ' + n + ' for Headings Drill via email', function(){ email(headingsDrillText(s, n)); }));
        btns.appendChild(button('copy', 'Copy Attempt ' + n, 'Copy Attempt ' + n + ' for Headings Drill to clipboard', function(b){ copyText(headingsDrillText(s, n), b, 'Copy Attempt ' + n); }));
        block.appendChild(btns);
        container.appendChild(heading); container.appendChild(block);
      });
      function all(){ return loadHeadingsDrillSessions().map(function(s, i){ return headingsDrillText(s, i + 1); }).join('\n\n---\n\n'); }
      globalBtns.style.display = 'flex';
      document.getElementById('headings-drill-share-all').onclick = function(){ email(all()); };
      document.getElementById('headings-drill-copy-all').onclick = function(){ copyText(all(), this, 'Copy All Sessions'); };
      document.getElementById('headings-drill-reset').onclick = function(){
        if (!confirm('This will delete all progress and session history for Headings Drill. This cannot be undone. Are you sure?')) return;
        try { localStorage.removeItem('sp_headings_drill_sessions'); } catch(e){}
        renderHeadingsDrillHistory(); announce('Progress for Headings Drill has been reset.');
      };
    }
    // ---------- SKILL DRILLS: LINKS DRILL, TABLES DRILL, FORMS DRILL ----------
    // The drills that use skill-drill.js. To add one, add a line here and its pg_series line in build.py.
    // sp_NAME_drill_sessions = [ { date, durationSeconds, incorrectTries, hintsUsed } ]
    var SKILL_DRILLS = [
      { id: 'links-drill', key: 'sp_links_drill_sessions', name: 'Links Drill', skill: 'finding the right link and going back' },
      { id: 'tables-drill', key: 'sp_tables_drill_sessions', name: 'Tables Drill', skill: 'moving through tables by row and column' },
      { id: 'forms-drill', key: 'sp_forms_drill_sessions', name: 'Forms Drill', skill: 'filling in and sending a form' }
    ];
    function renderSkillDrills(){ SKILL_DRILLS.forEach(renderSkillDrill); }
    function loadSkillDrill(drill){ var s = recall(drill.key, []); return Array.isArray(s) ? s : []; }
    function skillDrillText(drill, s, n){
      return ['Skill Drills: ' + drill.name,'Attempt ' + n + ': ' + fmtDate(s.date),'Skill practiced: ' + drill.skill,
        'Time used: ' + fmtTime(s.durationSeconds),'Incorrect tries: ' + (s.incorrectTries || 'None'),'Hints used: ' + (s.hintsUsed || 'None')].join('\n');
    }
    function renderSkillDrill(drill){
      var sessions = loadSkillDrill(drill);
      var container = document.getElementById(drill.id + '-history');
      var badge = document.getElementById(drill.id + '-status-badge');
      var globalBtns = document.getElementById(drill.id + '-global-btns');
      if (!sessions.length){
        badge.textContent = 'Not Started'; badge.className = 'series-status status-notstarted';
        container.innerHTML = '<div class="no-data"><p>You have not finished the ' + drill.name + ' yet. <a href="' + drill.id + '.html">Go to ' + drill.name + '</a></p></div>';
        globalBtns.style.display = 'none';
        return;
      }
      badge.textContent = 'Practicing'; badge.className = 'series-status status-progress';
      container.innerHTML = '';
      function button(kind, text, label, action){
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'btn-share btn-share-' + kind; b.textContent = text;
        b.setAttribute('aria-label', label);
        b.addEventListener('click', function(){ action(b); });
        return b;
      }
      function email(text){
        window.location.href = 'mailto:?subject=' + encodeURIComponent('ScreenPath Activity Results') + '&body=' + encodeURIComponent(text);
      }
      sessions.slice().reverse().forEach(function(s, idx){
        var n = sessions.length - idx;
        var heading = document.createElement('h4');
        heading.id = 'session-' + drill.id + '-' + n;
        heading.textContent = 'Attempt ' + n + ': ' + fmtDate(s.date);
        var block = document.createElement('div'); block.className = 'session-block';
        var wrap = document.createElement('div'); wrap.className = 'data-table-wrap';
        var table = document.createElement('table');
        table.setAttribute('aria-label', 'Attempt ' + n + ' results for ' + drill.name);
        table.innerHTML = '<thead><tr><th scope="col">Time Used</th><th scope="col">Incorrect Tries</th><th scope="col">Hints Used</th></tr></thead>';
        var tb = document.createElement('tbody'), tr = document.createElement('tr');
        [fmtTime(s.durationSeconds), s.incorrectTries || 'None', s.hintsUsed || 'None'].forEach(function(v){
          var td = document.createElement('td'); td.textContent = v; tr.appendChild(td);
        });
        tb.appendChild(tr); table.appendChild(tb); wrap.appendChild(table); block.appendChild(wrap);
        var btns = document.createElement('div'); btns.className = 'session-btns';
        btns.appendChild(button('email', 'Share Attempt ' + n, 'Share Attempt ' + n + ' for ' + drill.name + ' via email', function(){ email(skillDrillText(drill, s, n)); }));
        btns.appendChild(button('copy', 'Copy Attempt ' + n, 'Copy Attempt ' + n + ' for ' + drill.name + ' to clipboard', function(b){ copyText(skillDrillText(drill, s, n), b, 'Copy Attempt ' + n); }));
        block.appendChild(btns);
        container.appendChild(heading); container.appendChild(block);
      });
      function all(){ return loadSkillDrill(drill).map(function(s, i){ return skillDrillText(drill, s, i + 1); }).join('\n\n---\n\n'); }
      globalBtns.style.display = 'flex';
      document.getElementById(drill.id + '-share-all').onclick = function(){ email(all()); };
      document.getElementById(drill.id + '-copy-all').onclick = function(){ copyText(all(), this, 'Copy All Sessions'); };
      document.getElementById(drill.id + '-reset').onclick = function(){
        if (!confirm('This will delete all progress and session history for ' + drill.name + '. This cannot be undone. Are you sure?')) return;
        try { localStorage.removeItem(drill.key); } catch(e){}
        renderSkillDrill(drill); announce('Progress for ' + drill.name + ' has been reset.');
      };
    }
    // ── INIT ──────────────────────────────────────────────────────
    renderSchoolHistory();
    renderDoctorHistory();
    renderGroceryHistory();
    renderArcade5thGraderHistory();
    renderWordGuessHistory();
    renderWritingLabHistory();
    renderDictationPracticeHistory();
    renderFormLabHistory();
    renderHeadingsDrillHistory();
    renderSkillDrills();
  