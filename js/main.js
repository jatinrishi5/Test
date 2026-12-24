(function () {
  'use strict';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function fmt(n) { return Math.abs(n).toLocaleString('en-CA'); }
  function money(n) { return n < 0 ? '(' + fmt(n) + ')' : fmt(n); }

  // ---------- Mobile navigation ----------
  var toggle = $('.nav-toggle');
  var nav = $('#site-nav');
  function setNav(open) {
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('open', open);
  }
  if (toggle && nav) {
    toggle.addEventListener('click', function () { setNav(toggle.getAttribute('aria-expanded') !== 'true'); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) setNav(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setNav(false); toggle.focus(); }
    });
    document.addEventListener('click', function (e) {
      if (nav.classList.contains('open') && !nav.contains(e.target) && !toggle.contains(e.target)) setNav(false);
    });
    window.matchMedia('(min-width: 901px)').addEventListener('change', function (mq) { if (mq.matches) setNav(false); });
  }

  // ---------- Scroll progress ----------
  var bar = $('#scroll-bar');
  function onScroll() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = (max > 0 ? Math.min(100, window.scrollY / max * 100) : 0) + '%';
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  // ---------- Scrollspy for the main nav ----------
  var spyLinks = $$('[data-spy]');
  if ('IntersectionObserver' in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        spyLinks.forEach(function (a) {
          var on = a.getAttribute('href') === '#' + entry.target.id;
          a.classList.toggle('active', on);
          if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    spyLinks.forEach(function (a) {
      var target = document.querySelector(a.getAttribute('href'));
      if (target) spy.observe(target);
    });
  }

  // ---------- Hero persona + example ledger ----------
  var SVC = {
    personal: ['svc-tab-1', 'Personal tax returns'],
    selfemp: ['svc-tab-2', 'Self-employed & small business tax'],
    corp: ['svc-tab-3', 'Corporate tax & year-end'],
    books: ['svc-tab-4', 'Bookkeeping'],
    payroll: ['svc-tab-5', 'Payroll'],
    setup: ['svc-tab-6', 'Business set-up & incorporation'],
    planning: ['svc-tab-7', 'Tax planning'],
    cra: ['svc-tab-8', 'CRA support & catch-up filing'],
    cfo: ['svc-tab-9', 'Advisory & fractional CFO']
  };

  var PERSONAS = {
    employee: {
      type: 'T1 · Employee',
      handle: 'Your T1 return, RRSP and credits, and a benefits check',
      services: ['personal', 'planning'], ptype: 'personal',
      rows: [
        ['Employment income (T4)', 72400],
        ['RRSP deduction', -6000],
        ['Taxable income', 66400, 'sub'],
        ['Tax withheld by employer', 12990],
        ['Tax payable after credits', -10850],
        ['Estimated refund', 2140, 'total']
      ]
    },
    selfemployed: {
      type: 'T1 + T2125 · Self-employed',
      handle: 'Your T1 and T2125, GST/HST filings, and an instalment plan',
      services: ['selfemp', 'books', 'planning'], ptype: 'business',
      rows: [
        ['Gross sales', 96000],
        ['Business expenses', -31500],
        ['Net business income', 64500, 'sub'],
        ['Income tax and CPP', -15400],
        ['Instalments already paid', 12000],
        ['Balance owing by Apr 30', -3400, 'total']
      ]
    },
    owner: {
      type: 'T2 · Corporation (CCPC)',
      handle: 'Bookkeeping, payroll, your T2 return, and salary vs. dividend planning',
      services: ['corp', 'books', 'payroll'], ptype: 'business',
      rows: [
        ['Revenue', 480000],
        ['Operating expenses', -318000],
        ['Owner salary', -72000],
        ['Net income before tax', 90000, 'sub'],
        ['Corporate tax, 12.2% small business rate (ON)', -10980],
        ['Retained in the business', 79020, 'total']
      ]
    },
    newcomer: {
      type: 'T1 · Newcomer, part-year resident',
      handle: 'Your first Canadian return, part-year residency, and benefit applications',
      services: ['personal'], ptype: 'personal',
      rows: [
        ['Canadian employment income (Sep–Dec)', 18600],
        ['Income before arriving in Canada', 'Reported, not taxed'],
        ['Tax withheld by employer', 2450],
        ['Tax payable after credits', -1120],
        ['Estimated refund', 1330, 'total']
      ]
    }
  };

  var ledgerRows = $('#ledger-rows');
  var stamp = $('#stamp');

  function renderLedger(p) {
    var frag = document.createDocumentFragment();
    p.rows.forEach(function (r, i) {
      var tr = document.createElement('tr');
      if (r[2]) tr.className = r[2];
      if (!reduceMotion) { tr.classList.add('row-in'); tr.style.animationDelay = (i * 70) + 'ms'; }
      var th = document.createElement('th');
      th.scope = 'row';
      th.textContent = r[0];
      var td = document.createElement('td');
      td.className = 'num';
      var value = typeof r[1] === 'number' ? money(r[1]) : r[1];
      if (r[2] === 'total') {
        var span = document.createElement('span');
        span.textContent = value;
        td.appendChild(span);
      } else {
        td.textContent = value;
      }
      tr.appendChild(th);
      tr.appendChild(td);
      frag.appendChild(tr);
    });
    ledgerRows.textContent = '';
    ledgerRows.appendChild(frag);
    $('#ledger-type').textContent = p.type;
    stamp.classList.remove('stamp-in');
    void stamp.offsetWidth;
    stamp.classList.add('stamp-in');
  }

  function swapText(el, text) {
    el.textContent = text;
    el.classList.remove('swap');
    void el.offsetWidth;
    el.classList.add('swap');
  }

  function renderServiceLinks(container, keys) {
    container.textContent = '';
    keys.forEach(function (k) {
      var a = document.createElement('a');
      a.href = '#services';
      a.className = 'svc-link';
      a.setAttribute('data-svc', SVC[k][0]);
      a.textContent = SVC[k][1];
      container.appendChild(a);
    });
    container.classList.remove('swap');
    void container.offsetWidth;
    container.classList.add('swap');
  }

  $$('input[name="persona"]').forEach(function (radio) {
    radio.addEventListener('change', function () {
      var p = PERSONAS[radio.value];
      swapText($('#pr-handle'), p.handle);
      renderServiceLinks($('#pr-services'), p.services);
      var cta = $('#hero-cta');
      cta.setAttribute('data-plan', SVC[p.services[0]][1]);
      cta.setAttribute('data-type', p.ptype);
      renderLedger(p);
    });
  });

  // ---------- Count-up stats ----------
  var counters = $$('[data-count]');
  if (!reduceMotion && 'IntersectionObserver' in window) {
    var countObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        countObs.unobserve(entry.target);
        var el = entry.target;
        var end = +el.getAttribute('data-count');
        var start = performance.now();
        var dur = 1300;
        (function tick(now) {
          var t = Math.min(1, (now - start) / dur);
          var eased = 1 - Math.pow(1 - t, 3);
          el.textContent = Math.round(end * eased).toLocaleString('en-CA');
          if (t < 1) requestAnimationFrame(tick);
        })(start);
      });
    }, { threshold: 0.6 });
    counters.forEach(function (c) { countObs.observe(c); });
  }

  // ---------- Tabs (services, checklist) ----------
  function selectTab(tab, focus) {
    var list = tab.closest('[role="tablist"]');
    var tabs = $$('[role="tab"]', list);
    tabs.forEach(function (t, i) {
      var selected = t === tab;
      t.setAttribute('aria-selected', String(selected));
      t.tabIndex = selected ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !selected;
      if (selected && list.hasAttribute('data-active')) list.setAttribute('data-active', String(i));
    });
    if (focus) tab.focus();
    if (list.scrollWidth > list.clientWidth) {
      list.scrollTo({ left: Math.max(0, tab.offsetLeft - list.offsetLeft - 8), behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  }

  $$('[role="tablist"]').forEach(function (list) {
    var tabs = $$('[role="tab"]', list);
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { selectTab(tab); });
      tab.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = tabs[(i + 1) % tabs.length];
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === 'Home') next = tabs[0];
        else if (e.key === 'End') next = tabs[tabs.length - 1];
        if (next) { e.preventDefault(); selectTab(next, true); }
      });
    });
  });

  // Service links (hero, Who we help) open the matching service
  document.addEventListener('click', function (e) {
    var link = e.target.closest('[data-svc]');
    if (!link) return;
    var tab = document.getElementById(link.getAttribute('data-svc'));
    if (tab) selectTab(tab);
  });

  // ---------- How it works: draw the timeline once it scrolls into view ----------
  var timeline = $('#timeline');
  if (timeline && !reduceMotion && 'IntersectionObserver' in window) {
    var rect = timeline.getBoundingClientRect();
    if (rect.top > window.innerHeight) {
      timeline.classList.add('pre');
      var tlObs = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) {
          timeline.classList.remove('pre');
          tlObs.disconnect();
        }
      }, { threshold: 0.4 });
      tlObs.observe(timeline);
    }
  }

  // ---------- CRA deadlines: worked out from the CRA's rules, so they never go stale ----------
  // Each year: instalments on the 15th of Mar/Jun/Sep/Dec, T4/T4A/T5 slips on the last day of
  // February, RRSP on day 60, T3 on day 90, personal returns Apr 30, self-employed Jun 15 and
  // T2 (December 31 year end) Jun 30. A date on a weekend or holiday moves to the next business day.
  var craDeadlines = (function () {
    var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    function ymd(d) { return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
    function easter(y) { // Gregorian Easter Sunday
      var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
      var f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
      var i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
      return new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
    }
    function holidays(y) { // the federal holidays that can touch these dates
      var e = easter(y), out = {};
      out[ymd(new Date(y, e.getMonth(), e.getDate() - 2))] = 1; // Good Friday
      out[ymd(new Date(y, e.getMonth(), e.getDate() + 1))] = 1; // Easter Monday
      var canada = new Date(y, 6, 1);
      out[ymd(canada.getDay() === 0 ? new Date(y, 6, 2) : canada)] = 1; // Canada Day (observed)
      return out;
    }
    function businessDay(d) {
      var hol = holidays(d.getFullYear());
      while (d.getDay() === 0 || d.getDay() === 6 || hol[ymd(d)]) d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
      return d;
    }
    function forYear(y) {
      var p = y - 1, rules = [
        [new Date(y, 0, 60), 'RRSP deadline', 'Last day for RRSP contributions you can deduct on your ' + p + ' return'],
        [new Date(y, 2, 0), 'T4/T5 slips due', 'T4, T4A and T5 slips for ' + p + ' due to recipients and the CRA'],
        [new Date(y, 2, 15), 'First quarterly instalment', 'First quarterly instalment for individuals who pay by instalments'],
        [new Date(y, 0, 90), 'T3 trust returns due', 'T3 returns for trusts with a December 31, ' + p + ' year end'],
        [new Date(y, 3, 30), 'Personal returns and balances due', p + ' personal tax returns due, and any balance owing must be paid, including for the self-employed'],
        [new Date(y, 5, 15), 'Self-employed filing deadline', p + ' filing deadline for self-employed individuals and their spouses'],
        [new Date(y, 5, 15), 'second instalment', 'Second quarterly instalment also due'],
        [new Date(y, 5, 30), 'T2 corporate returns due', 'T2 returns for corporations with a December 31, ' + p + ' year end'],
        [new Date(y, 8, 15), 'Third quarterly instalment', 'Third quarterly instalment for individuals who pay by instalments'],
        [new Date(y, 11, 15), 'Fourth quarterly instalment', 'Fourth quarterly instalment for individuals who pay by instalments']
      ];
      return rules.map(function (r) { return { date: businessDay(r[0]), short: r[1], long: r[2] }; });
    }
    return function (from, count) {
      var y = from.getFullYear(), all = forYear(y).concat(forYear(y + 1)), merged = [];
      all.sort(function (a, b) { return a.date - b.date; });
      all.forEach(function (it) { // same day: one entry ("RRSP deadline, T4/T5 slips due")
        var last = merged[merged.length - 1];
        if (last && ymd(last.date) === ymd(it.date)) { last.short += ', ' + it.short; last.long += '. ' + it.long; }
        else merged.push({ date: it.date, short: it.short, long: it.long });
      });
      return merged.filter(function (it) { return it.date >= from; }).slice(0, count).map(function (it) {
        var d = it.date;
        it.label = MONTHS[d.getMonth()] + ' ' + d.getDate();
        it.labelYear = it.label + ', ' + d.getFullYear();
        it.iso = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
        return it;
      });
    };
  })();

  (function () {
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var items = craDeadlines(today, 6);
    var list = $('#deadlines');
    if (!items.length || !list) return;
    list.innerHTML = '';
    items.forEach(function (it, i) {
      var li = document.createElement('li');
      if (i === 0) li.className = 'is-next';
      var t = document.createElement('time');
      t.setAttribute('datetime', it.iso);
      t.textContent = it.labelYear;
      var s = document.createElement('span');
      s.textContent = it.long;
      li.appendChild(t); li.appendChild(s); list.appendChild(li);
    });
    var next = items[0], days = Math.round((next.date - today) / 86400000);
    var cd = $('.countdown'), chip = $('.deadline-chip');
    if (cd) {
      if (days === 0) { $('.cd-label', cd).textContent = 'Deadline'; $('#cd-days').textContent = 'Today'; $('#cd-unit').textContent = ''; }
      else { $('#cd-days').textContent = days; $('#cd-unit').textContent = days === 1 ? 'day' : 'days'; }
      $('#cd-what').textContent = next.labelYear + ' · ' + next.short;
      cd.hidden = false;
    }
    if (chip) {
      $('#chip-date').textContent = next.label;
      $('#chip-days').textContent = days === 0 ? 'today' : days + (days === 1 ? ' day' : ' days');
      chip.hidden = false;
    }
    // FAQ: "For the 2026 tax year, returns are due April 30, 2027" rolls over after April 30
    var taxYear = today.getFullYear() - (today < new Date(today.getFullYear(), 4, 1) ? 1 : 0);
    $$('.js-tax-year').forEach(function (el) { el.textContent = taxYear; });
    $$('.js-file-year').forEach(function (el) { el.textContent = taxYear + 1; });
  })();

  // ---------- Document checklist: counter + ring ----------
  var CIRC = 2 * Math.PI * 18;
  $$('.checklist').forEach(function (panel) {
    var boxes = $$('input[type="checkbox"]', panel);
    var count = $('.cl-count span', panel);
    var ring = $('.ring-fg', panel);
    var ringNum = $('.ring-num', panel);
    ring.style.strokeDasharray = CIRC;
    ring.style.strokeDashoffset = CIRC;
    panel.addEventListener('change', function () {
      var done = boxes.filter(function (b) { return b.checked; }).length;
      var pct = done / boxes.length;
      count.textContent = done;
      ring.style.strokeDashoffset = CIRC * (1 - pct);
      ringNum.textContent = Math.round(pct * 100) + '%';
      panel.classList.toggle('complete', done === boxes.length);
    });
  });

  // ---------- FAQ: accordion ----------
  var items = $$('.acc-item');
  var triggers = items.map(function (item) { return $('.acc-trigger', item); });
  items.forEach(function (item, index) {
    var btn = triggers[index];
    btn.addEventListener('click', function () {
      var open = !item.classList.contains('open');
      item.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', String(open));
    });
    btn.addEventListener('keydown', function (e) {
      var visible = triggers.filter(function (t) { return !t.closest('.acc-item').classList.contains('match-hidden'); });
      var i = visible.indexOf(btn);
      var target = null;
      if (e.key === 'ArrowDown') target = visible[(i + 1) % visible.length];
      else if (e.key === 'ArrowUp') target = visible[(i - 1 + visible.length) % visible.length];
      else if (e.key === 'Home') target = visible[0];
      else if (e.key === 'End') target = visible[visible.length - 1];
      if (target) { e.preventDefault(); target.focus(); }
    });
  });

  // ---------- FAQ: search ----------
  var faqQ = $('#faq-q');
  if (faqQ) {
    faqQ.addEventListener('input', function () {
      var q = faqQ.value.trim().toLowerCase();
      var shown = 0;
      items.forEach(function (item) {
        var match = !q || item.textContent.toLowerCase().indexOf(q) > -1;
        item.classList.toggle('match-hidden', !match);
        if (match) shown++;
        if (q && match && !item.classList.contains('open')) {
          item.classList.add('open');
          $('.acc-trigger', item).setAttribute('aria-expanded', 'true');
        }
      });
      $('#faq-empty').hidden = shown > 0;
      $('#faq-count').textContent = q ? (shown + (shown === 1 ? ' question matches' : ' questions match')) : '';
    });
  }

  // ---------- Intake form (3 steps) ----------
  var form = $('#intake');
  var success = $('#intake-success');
  var steps = $$('.step', form);
  var fill = $('.progress-fill', form);
  var track = $('.progress-track', form);
  var stepLabel = $('#step-label');
  var stepName = $('#step-name');
  var planNote = $('#plan-note');
  var fitResult = $('#fit-result');
  var current = 1;
  var chosenPlan = '';

  function clientType() {
    var r = $('input[name="clientType"]:checked', form);
    return r ? r.value : '';
  }
  function checked(name) {
    return $$('input[name="' + name + '"]:checked', form).map(function (c) { return c.value; });
  }
  var OPTION_SERVICES = {
    employment: ['personal'], investments: ['personal', 'planning'], student: ['personal'], newcomer: ['personal'],
    rental: ['personal', 'planning'], selfemployed: ['selfemp'], sold: ['personal', 'planning'], behind: ['cra'],
    soleprop: ['selfemp'], corp: ['corp'], planning: ['setup'], books: ['books'], gst: ['selfemp'],
    payroll: ['payroll'], cfo: ['cfo'], cra: ['cra']
  };
  function suggestion() {
    var type = clientType();
    var picks = [];
    if (type === 'personal' || type === 'both') picks = picks.concat(checked('personal'));
    if (type === 'business' || type === 'both') picks = picks.concat(checked('business'));
    var keys = [];
    picks.forEach(function (v) {
      (OPTION_SERVICES[v] || []).forEach(function (k) { if (keys.indexOf(k) === -1) keys.push(k); });
    });
    var order = Object.keys(SVC);
    keys.sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
    return keys.map(function (k) { return SVC[k][1]; }).join(' · ');
  }
  function updateFit() { fitResult.textContent = suggestion() || 'Select what applies to see the matching services'; }
  function updateGroups() {
    var type = clientType();
    $$('.check-group', form).forEach(function (g) {
      var group = g.getAttribute('data-group');
      g.hidden = !(type === 'both' || type === group);
    });
    updateFit();
  }
  function showStep(n, focus) {
    current = n;
    steps.forEach(function (s) { s.hidden = +s.getAttribute('data-step') !== n; });
    var step = steps[n - 1];
    stepLabel.textContent = 'Step ' + n + ' of ' + steps.length;
    stepName.textContent = step.getAttribute('data-name');
    fill.style.width = (n / steps.length * 100) + '%';
    track.setAttribute('aria-valuenow', String(n));
    if (focus) $('.step-title', step).focus();
    if (n === 3) checkUploads();
  }
  function setError(id, msg) {
    var el = document.getElementById(id);
    if (el) el.textContent = msg;
  }

  var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var phonePattern = /^[+()\-.\s\d]{7,20}$/;

  // ---------- Backend (Vercel functions that save to Supabase) ----------
  // On Vercel the API is same-origin. The GitHub Pages copy posts to the Vercel site.
  var API_BASE = /\.github\.io$/.test(location.hostname) ? 'https://jrishicpas.vercel.app' : '';
  var CONTACT_EMAIL = 'hello@example.com';
  function postJSON(path, data, timeoutMs) {
    var ctrl = 'AbortController' in window ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs || 15000) : null;
    return fetch(API_BASE + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (json) {
        if (!r.ok || !json.ok) { var err = new Error(json.error || 'Request failed'); err.fields = json.fields; err.data = json; throw err; }
        return json;
      });
    }).finally(function () { if (timer) clearTimeout(timer); });
  }
  function pageSource() { return location.origin + location.pathname; }

  // ---------- Booking calendar (shown after the form) ----------
  // Open times come from the firm's Google Calendar through /api/booking and are
  // shown in the visitor's own time zone. Booking creates the meeting with a
  // Google Meet link and any uploaded documents, and Google emails the invitation.
  // On a preview link before Google is connected, example times are shown instead.
  var booker = { token: '', email: '', first: '', notes: '', docs: 0, byDay: {}, keys: [], month: null, day: '', start: '', preview: false, busy: false };
  var bookerEl = $('#booker');
  var BOOK_MIN = 20;
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dayKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function keyDate(k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function monthStart(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
  function fmtTime(d) { var h = d.getHours(); return ((h % 12) || 12) + ':' + pad2(d.getMinutes()) + (h < 12 ? ' am' : ' pm'); }
  function fmtDay(d, year) {
    var o = { weekday: 'long', month: 'long', day: 'numeric' };
    if (year) o.year = 'numeric';
    return d.toLocaleDateString('en-CA', o);
  }
  function tzName(style) {
    try {
      var p = new Intl.DateTimeFormat('en-CA', { timeZoneName: style }).formatToParts(new Date());
      for (var i = 0; i < p.length; i++) if (p[i].type === 'timeZoneName') return p[i].value;
    } catch (e) { /* older browser */ }
    return '';
  }
  function bookerShow(step) {
    ['pick', 'confirm', 'done'].forEach(function (s) { $('#booker-' + s).hidden = s !== step; });
  }
  function bookerStatus(text) {
    var el = $('#booker-status');
    el.textContent = text || '';
    el.hidden = !text;
    if (text) bookerShow('');
  }
  // When booking isn't possible, fall back to "we'll email you to schedule".
  function bookerUnavailable(text) {
    bookerEl.hidden = true;
    setScheduling(false);
    $('#success-title').textContent = 'Thanks' + (booker.first ? ', ' + booker.first : '') + '!';
    $('#success-text').textContent = text;
    if (booker.docs) showDocsStatus('Your documents were uploaded and sent to JRishiCPAs.', 'ok');
  }
  function setSlots(list) {
    booker.byDay = {};
    list.forEach(function (iso) {
      var k = dayKey(new Date(iso));
      (booker.byDay[k] = booker.byDay[k] || []).push(iso);
    });
    booker.keys = Object.keys(booker.byDay).sort();
    booker.day = booker.keys[0] || '';
    booker.month = monthStart(booker.day ? keyDate(booker.day) : new Date());
  }
  function renderMonth() {
    var m = booker.month;
    $('#booker-month').textContent = m.toLocaleDateString('en-CA', { month: 'long', year: 'numeric' });
    var grid = $('#booker-days');
    grid.textContent = '';
    var today = dayKey(new Date());
    var count = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    for (var i = 0; i < m.getDay(); i++) grid.appendChild(document.createElement('span'));
    for (var d = 1; d <= count; d++) {
      var date = new Date(m.getFullYear(), m.getMonth(), d);
      var k = dayKey(date);
      var n = (booker.byDay[k] || []).length;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'booker-date' + (k === today ? ' is-today' : '') + (k === booker.day ? ' is-selected' : '');
      b.textContent = d;
      b.disabled = !n;
      b.setAttribute('aria-pressed', k === booker.day ? 'true' : 'false');
      b.setAttribute('aria-label', fmtDay(date) + (n ? ', ' + n + ' time' + (n === 1 ? '' : 's') + ' available' : ', no times available'));
      b.setAttribute('data-day', k);
      grid.appendChild(b);
    }
    var first = booker.keys.length ? monthStart(keyDate(booker.keys[0])) : m;
    var last = booker.keys.length ? monthStart(keyDate(booker.keys[booker.keys.length - 1])) : m;
    $('#booker-prev').disabled = m.getTime() <= first.getTime();
    $('#booker-next').disabled = m.getTime() >= last.getTime();
  }
  function renderTimes() {
    var box = $('#booker-slots');
    box.textContent = '';
    if (!booker.day) { $('#booker-day').textContent = 'Pick a day'; return; }
    $('#booker-day').textContent = fmtDay(keyDate(booker.day));
    booker.byDay[booker.day].forEach(function (iso) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'booker-slot';
      b.textContent = fmtTime(new Date(iso));
      b.setAttribute('data-start', iso);
      box.appendChild(b);
    });
  }
  function pickDay(k) {
    booker.day = k;
    renderMonth();
    renderTimes();
  }
  function chooseTime(iso) {
    booker.start = iso;
    var s = new Date(iso);
    var e = new Date(s.getTime() + BOOK_MIN * 60000);
    var tz = tzName('short');
    $('#bc-when').textContent = fmtDay(s, true) + ', ' + fmtTime(s) + ' – ' + fmtTime(e) + (tz ? ' ' + tz : '');
    $('#bc-email').textContent = booker.email;
    $('#bc-docs-row').hidden = !booker.docs;
    $('#bc-docs').textContent = booker.docs + ' document' + (booker.docs === 1 ? '' : 's') + ' attached to the invitation';
    $('#booker-error').textContent = '';
    bookerShow('confirm');
    $('.booker-step-title', $('#booker-confirm')).focus();
  }
  function bookerDone(r) {
    var s = new Date(r.start);
    var tz = tzName('short');
    var docs = r.attached || 0;
    $('#bd-when').textContent = fmtDay(s, true) + ' at ' + fmtTime(s) + (tz ? ' ' + tz : '');
    $('#bd-text').textContent = booker.preview
      ? 'Preview mode: no meeting was booked and no invitation was sent.'
      : (r.already ? 'You already have this call booked. ' : '') +
        'Google is emailing your invitation' + (booker.email ? ' to ' + booker.email : '') +
        (docs ? ' with your ' + (docs === 1 ? 'document' : docs + ' documents') + ' attached' : '') +
        '. It has the Google Meet link for the call.';
    var meet = $('#bd-meet');
    meet.hidden = !r.meet;
    if (r.meet) meet.href = r.meet;
    bookerStatus('');
    bookerShow('done');
    $('#success-title').textContent = 'You’re booked' + (booker.first ? ', ' + booker.first : '') + '!';
    $('#success-text').textContent = 'We look forward to talking with you.';
    if (docs) showDocsStatus('Your documents are attached to the meeting invitation.', 'ok');
    $('.booker-step-title', $('#booker-done')).focus();
  }
  // Example times for preview links: weekdays 9 am – 4:30 pm, with some taken.
  function demoSlots(closed) {
    var out = [];
    var base = new Date();
    for (var i = 1; i <= 21; i++) {
      var day = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
      if (day.getDay() === 0 || day.getDay() === 6) continue;
      var key = day.getFullYear() + '-' + ('0' + (day.getMonth() + 1)).slice(-2) + '-' + ('0' + day.getDate()).slice(-2);
      if (closed.indexOf(key) !== -1) continue;
      for (var j = 0; j < 16; j++) {
        if ((i + j) % 4 === 0) continue;
        out.push(new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9 + Math.floor(j / 2), (j % 2) * 30).toISOString());
      }
    }
    return out;
  }
  function loadSlots() {
    bookerStatus('Loading available times…');
    var url = API_BASE + '/api/booking?step=slots' + (booker.token ? '&token=' + encodeURIComponent(booker.token) : '');
    var ctrl = 'AbortController' in window ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 20000) : null;
    return fetch(url, { headers: { Accept: 'application/json' }, signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .catch(function () { return {}; })
      .then(function (data) {
        if (timer) clearTimeout(timer);
        var later = ' We’ll email you' + (booker.email ? ' at ' + booker.email : '') + ' to set up a time.';
        if (data.who) {
          booker.email = data.who.email;
          booker.first = String(data.who.name || '').trim().split(/\s+/)[0];
          if (booker.resume) $('#success-title').textContent = 'Welcome back' + (booker.first ? ', ' + booker.first : '') + '! Pick a time.';
          $('#success-text').textContent = 'Choose a time for your free 20-minute call below. You’ll get a calendar invitation at ' + booker.email + '.';
        }
        booker.preview = !data.enabled && !!data.preview;
        $('#booker-preview').hidden = !booker.preview;
        if (booker.preview) setSlots(demoSlots(data.closed || []));
        else if (data.expired) return bookerUnavailable('This booking link has expired. Please send the form again, or email us to book your call.');
        else if (data.booked) return bookerDone(data.booked.start ? { start: data.booked.start, meet: data.booked.meet, already: true } : {});
        else if (!data.enabled || !booker.token) return bookerUnavailable('We received your request, but online booking isn’t available right now.' + later);
        else setSlots(data.slots || []);
        if (!booker.keys.length) return bookerUnavailable('We received your request. There are no open times in the next few weeks.' + later);
        bookerStatus('');
        renderMonth();
        renderTimes();
        bookerShow('pick');
      });
  }
  // Shows the booking calendar. opts: { token, email, first, notes, docs }.
  function showBooker(opts) {
    if (!bookerEl) return false;
    booker.token = opts.token || '';
    booker.email = opts.email || '';
    booker.first = opts.first || '';
    booker.notes = opts.notes || '';
    booker.docs = opts.docs || 0;
    booker.resume = !!opts.resume;
    booker.busy = false;
    $('#booker-tz').textContent = tzName('long') ? 'Times in ' + tzName('long') : 'Times in your local time zone';
    bookerEl.hidden = false;
    setScheduling(true);
    loadSlots();
    return true;
  }
  function resetBooker() {
    if (!bookerEl) return;
    bookerEl.hidden = true;
    booker = { token: '', email: '', first: '', notes: '', docs: 0, byDay: {}, keys: [], month: null, day: '', start: '', preview: false, busy: false };
    bookerStatus('');
    setScheduling(false);
  }
  if (bookerEl) {
    $('#booker-days').addEventListener('click', function (e) {
      var b = e.target.closest('.booker-date');
      if (!b || b.disabled) return;
      pickDay(b.getAttribute('data-day'));
      // On phones the times sit below the calendar: bring them into view.
      if (window.innerWidth < 760) $('#booker-day').scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
    });
    $('#booker-slots').addEventListener('click', function (e) {
      var b = e.target.closest('.booker-slot');
      if (b) chooseTime(b.getAttribute('data-start'));
    });
    $('#booker-prev').addEventListener('click', function () {
      booker.month = new Date(booker.month.getFullYear(), booker.month.getMonth() - 1, 1);
      renderMonth();
    });
    $('#booker-next').addEventListener('click', function () {
      booker.month = new Date(booker.month.getFullYear(), booker.month.getMonth() + 1, 1);
      renderMonth();
    });
    $('#booker-back').addEventListener('click', function () {
      bookerShow('pick');
      var sel = $('.booker-slot[data-start="' + booker.start + '"]');
      if (sel) sel.focus();
    });
    $('#booker-submit').addEventListener('click', function () {
      if (booker.busy) return;
      var btn = this;
      booker.busy = true;
      btn.disabled = true;
      btn.textContent = 'Booking…';
      $('#booker-error').textContent = '';
      var done = booker.preview
        ? new Promise(function (resolve) { setTimeout(function () { resolve({ ok: true, start: booker.start, meet: '', attached: 0 }); }, 600); })
        : postJSON('/api/booking?step=book', { token: booker.token, start: booker.start, notes: booker.notes }, 30000);
      done.then(bookerDone).catch(function (err) {
        if (err && err.data && err.data.taken) {
          loadSlots().then(function () {
            $('#booker-day').textContent = 'Sorry, that time was just taken. Please pick another.';
          });
          return;
        }
        $('#booker-error').textContent = (err && err.data && err.data.error) || 'We couldn’t book that time just now. Please try again, or email us.';
      }).finally(function () {
        booker.busy = false;
        btn.disabled = false;
        btn.textContent = 'Confirm booking';
      });
    });
  }
  // Puts the booking section into (or out of) its full-width scheduling layout.
  function setScheduling(on) {
    var grid = $('#book .contact-grid');
    if (grid) grid.classList.toggle('is-scheduling', on);
    $('#intake-success').classList.toggle('is-scheduling', on);
  }
  // ---------- Documents (saved to the firm's Google Drive) ----------
  // The box appears only when /api/uploads says uploads are on (or, on a preview
  // link, in preview mode before Google is connected). Files are uploaded
  // after the request is saved, then attached to the meeting invitation when
  // the visitor books a time in the booking calendar.
  var DOC_TYPES = ['pdf', 'jpg', 'jpeg', 'png', 'heic', 'heif', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'txt'];
  var DOC_MAX_FILES = 10, DOC_MAX_FILE = 10 * 1024 * 1024, DOC_MAX_TOTAL = 25 * 1024 * 1024;
  var docs = [];
  var uploads = { checked: false, enabled: false, preview: false, token: '', count: 0 };
  var docInput = $('#docs');

  function checkUploads() {
    if (uploads.checked || !docInput) return;
    uploads.checked = true;
    fetch(API_BASE + '/api/uploads?step=config', { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (c) {
        uploads.enabled = !!(c && c.enabled);
        // Preview links show the box before Google is connected; nothing is uploaded.
        uploads.preview = !uploads.enabled && !!(c && c.preview);
        $('#upload-field').hidden = !(uploads.enabled || uploads.preview);
        $('#upload-preview').hidden = !uploads.preview;
      })
      .catch(function () { /* stays hidden */ });
  }
  function fmtSize(n) { return n < 1024 * 1024 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1024 / 1024).toFixed(1) + ' MB'; }
  function extOf(name) { var m = /\.([A-Za-z0-9]+)$/.exec(name); return m ? m[1].toLowerCase() : ''; }
  function addDocs(list) {
    var problems = [];
    var total = docs.reduce(function (n, d) { return n + d.file.size; }, 0);
    Array.prototype.forEach.call(list, function (file) {
      if (DOC_TYPES.indexOf(extOf(file.name)) === -1) problems.push(file.name + ': this type of file isn’t accepted.');
      else if (!file.size) problems.push(file.name + ': the file is empty.');
      else if (file.size > DOC_MAX_FILE) problems.push(file.name + ': larger than 10 MB.');
      else if (docs.length >= DOC_MAX_FILES) problems.push(file.name + ': you can add up to 10 files.');
      else if (total + file.size > DOC_MAX_TOTAL) problems.push(file.name + ': your files can add up to 25 MB in total.');
      else if (!docs.some(function (d) { return d.file.name === file.name && d.file.size === file.size; })) {
        total += file.size;
        docs.push({ file: file, state: '', progress: 0, note: '' });
      }
    });
    setError('docs-error', problems.join(' '));
    renderDocs();
  }
  function renderDocs() {
    var ul = $('#file-list');
    if (!ul) return;
    ul.textContent = '';
    docs.forEach(function (d, i) {
      var li = document.createElement('li');
      var ext = document.createElement('span');
      ext.className = 'file-ext';
      ext.setAttribute('aria-hidden', 'true');
      ext.textContent = extOf(d.file.name).slice(0, 4);
      var meta = document.createElement('span');
      meta.className = 'file-meta';
      var name = document.createElement('span');
      name.className = 'file-name';
      name.textContent = d.file.name;
      var note = document.createElement('span');
      note.className = 'file-note';
      meta.appendChild(name);
      meta.appendChild(note);
      var bar = document.createElement('span');
      bar.className = 'file-bar';
      bar.setAttribute('aria-hidden', 'true');
      var fillBar = document.createElement('span');
      bar.appendChild(fillBar);
      li.appendChild(ext);
      li.appendChild(meta);
      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'file-remove';
      remove.setAttribute('aria-label', 'Remove ' + d.file.name);
      remove.innerHTML = '<span aria-hidden="true">&times;</span>';
      remove.addEventListener('click', function () {
        docs.splice(i, 1);
        setError('docs-error', '');
        renderDocs();
        docInput.focus();
      });
      li.appendChild(remove);
      li.appendChild(bar);
      d.el = li; d.noteEl = note; d.fillEl = fillBar; d.removeEl = remove;
      ul.appendChild(li);
      updateDoc(d);
    });
  }
  function updateDoc(d) {
    if (!d.el) return;
    d.el.className = 'file-item' + (d.state ? ' is-' + d.state : '');
    d.noteEl.textContent = d.note || fmtSize(d.file.size);
    d.fillEl.style.width = (d.progress || 0) + '%';
    d.removeEl.hidden = !!d.state && d.state !== 'failed';
  }
  // POSTs one chunk with upload progress (fetch can't report upload progress).
  function sendChunk(url, blob, onProgress) {
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      x.open('POST', url);
      x.setRequestHeader('Content-Type', 'application/octet-stream');
      x.timeout = 90000;
      if (x.upload) x.upload.onprogress = function (e) { if (e.lengthComputable) onProgress(e.loaded); };
      x.onload = function () {
        var j = {};
        try { j = JSON.parse(x.responseText); } catch (e) { /* not JSON */ }
        if (x.status >= 200 && x.status < 300 && j.ok) resolve(j);
        else reject(new Error(j.error || 'Upload failed'));
      };
      x.onerror = x.ontimeout = function () { reject(new Error('Upload failed. Check your connection.')); };
      x.send(blob);
    });
  }
  function uploadDoc(d, token) {
    var f = d.file;
    d.state = 'uploading'; d.progress = 0; d.note = 'Uploading…';
    updateDoc(d);
    return postJSON('/api/uploads?step=start', { token: token, name: f.name, size: f.size }, 30000).then(function (s) {
      function from(offset) {
        var end = Math.min(offset + s.chunkSize, f.size);
        var url = API_BASE + '/api/uploads?step=chunk&sid=' + encodeURIComponent(s.sid) + '&offset=' + offset;
        return sendChunk(url, f.slice(offset, end), function (loaded) {
          d.progress = Math.min(99, Math.round((offset + loaded) / f.size * 100));
          updateDoc(d);
        }).then(function (r) {
          if (r.done) return;
          if (!(r.next > offset)) throw new Error('Upload failed');
          return from(r.next);
        });
      }
      return from(0);
    }).then(function () {
      d.state = 'done'; d.progress = 100; d.note = fmtSize(f.size) + ' · uploaded';
      updateDoc(d);
      return true;
    }).catch(function (err) {
      d.state = 'failed'; d.progress = 0;
      d.note = (err && err.message && err.message !== 'Request failed' && err.message !== 'Failed to fetch') ? err.message : 'Upload failed';
      updateDoc(d);
      return false;
    });
  }
  function uploadAll(token, btn) {
    var i = 0, ok = 0;
    if (docInput) docInput.disabled = true;
    function next() {
      if (i >= docs.length) return Promise.resolve(ok);
      var d = docs[i++];
      if (d.state === 'done') { ok++; return next(); }
      btn.textContent = 'Uploading ' + i + ' of ' + docs.length + '…';
      return uploadDoc(d, token).then(function (good) { if (good) ok++; return next(); });
    }
    return next().finally(function () { if (docInput) docInput.disabled = false; });
  }
  function showDocsStatus(text, tone) {
    var el = $('#docs-status');
    if (!el) return;
    el.textContent = text;
    el.className = 'docs-status' + (tone ? ' is-' + tone : '');
    el.hidden = !text;
  }
  // Message under the thank-you heading once the request (and any files) are in.
  function docsSummary(uploaded, calendarOn) {
    if (!docs.length) return showDocsStatus('');
    var failed = docs.filter(function (d) { return d.state !== 'done'; }).map(function (d) { return d.file.name; });
    var plural = function (n) { return n + ' document' + (n === 1 ? '' : 's'); };
    if (uploaded === -2) {
      return showDocsStatus('Preview mode: your documents weren’t sent, because file uploads aren’t connected yet.', 'warn');
    }
    if (uploaded <= 0) {
      return showDocsStatus('We couldn’t upload your documents just now. You can bring them to your call or email them to us.', 'warn');
    }
    var text = calendarOn
      ? 'Your ' + plural(uploaded) + (uploaded === 1 ? ' is' : ' are') + ' uploaded. Once you pick a time, ' + (uploaded === 1 ? 'it’s' : 'they’re') + ' attached to your meeting invite.'
      : 'Your ' + plural(uploaded) + (uploaded === 1 ? ' was' : ' were') + ' uploaded and sent to JRishiCPAs.';
    if (failed.length) text += ' We couldn’t upload ' + failed.join(', ') + '; you can email ' + (failed.length === 1 ? 'it' : 'them') + ' to us.';
    showDocsStatus(text, failed.length ? 'warn' : 'ok');
  }
  if (docInput) {
    var zone = $('#dropzone');
    docInput.addEventListener('change', function () {
      addDocs(docInput.files);
      docInput.value = '';
    });
    ['dragenter', 'dragover'].forEach(function (ev) {
      docInput.addEventListener(ev, function () { zone.classList.add('is-dragover'); });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      docInput.addEventListener(ev, function () { zone.classList.remove('is-dragover'); });
    });
  }

  var fieldRules = {
    name: function (v) {
      if (!v) return 'Please enter your name.';
      if (v.length < 2) return 'Name must be at least 2 characters.';
      return '';
    },
    email: function (v) {
      if (!v) return 'Please enter your email address.';
      if (!emailPattern.test(v)) return 'Enter a valid email, for example name@example.com.';
      return '';
    },
    phone: function (v) {
      if (v && !phonePattern.test(v)) return 'Enter a valid phone number, for example (555) 010-0000.';
      return '';
    }
  };
  function validateField(input) {
    var msg = fieldRules[input.name](input.value.trim());
    input.closest('.field').classList.toggle('invalid', !!msg);
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    setError(input.name + '-error', msg);
    return !msg;
  }
  function validateStep(n) {
    if (n === 1) {
      var ok = !!clientType();
      setError('clientType-error', ok ? '' : 'Please choose who this is for.');
      if (!ok) $('input[name="clientType"]', form).focus();
      return ok;
    }
    if (n === 2) {
      var ok2 = !!suggestion();
      setError('situation-error', ok2 ? '' : 'Select at least one option that applies to you.');
      return ok2;
    }
    var first = null;
    Object.keys(fieldRules).forEach(function (name) {
      var input = form.elements[name];
      if (!validateField(input) && !first) first = input;
    });
    if (first) first.focus();
    return !first;
  }

  if (form) {
    $$('input[name="clientType"]', form).forEach(function (r) {
      r.addEventListener('change', function () { setError('clientType-error', ''); updateGroups(); });
    });
    $$('.check-group input', form).forEach(function (c) {
      c.addEventListener('change', function () { setError('situation-error', ''); updateFit(); });
    });
    $$('[data-next]', form).forEach(function (btn) {
      btn.addEventListener('click', function () { if (validateStep(current)) showStep(current + 1, true); });
    });
    $$('[data-back]', form).forEach(function (btn) {
      btn.addEventListener('click', function () { showStep(current - 1, true); });
    });
    Object.keys(fieldRules).forEach(function (name) {
      var input = form.elements[name];
      input.addEventListener('blur', function () {
        if (input.value.trim() || input.closest('.field').classList.contains('invalid')) validateField(input);
      });
      input.addEventListener('input', function () {
        if (input.closest('.field').classList.contains('invalid')) validateField(input);
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (current !== steps.length) {
        if (validateStep(current)) showStep(current + 1, true);
        return;
      }
      if (!validateStep(3)) return;
      var submitBtn = $('button[type="submit"]', form);
      var submitError = $('#submit-error');
      if (submitBtn.disabled) return;
      var firstName = form.elements.name.value.trim().split(/\s+/)[0];
      var services = suggestion() || chosenPlan;
      var type = clientType();
      var situations = [];
      if (type === 'personal' || type === 'both') situations = situations.concat(checked('personal'));
      if (type === 'business' || type === 'both') situations = situations.concat(checked('business'));
      var payload = {
        clientType: type,
        situations: situations,
        services: services,
        name: form.elements.name.value.trim(),
        email: form.elements.email.value.trim(),
        phone: form.elements.phone.value.trim(),
        province: form.elements.province.value,
        message: form.elements.message.value.trim(),
        company: form.elements.company ? form.elements.company.value : '',
        source: pageSource()
      };
      var label = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending\u2026';
      if (submitError) submitError.textContent = '';

      postJSON('/api/consultation', payload).then(function (json) {
        uploads.token = (json && json.token) || '';
        if (!docs.length) return 0;
        if (!uploads.token) return uploads.preview ? -2 : -1; // uploads aren't available right now
        return uploadAll(uploads.token, submitBtn).then(function (ok) {
          uploads.count = ok;
          if (ok) postJSON('/api/uploads?step=complete', { token: uploads.token }, 30000).catch(function () { /* best effort */ });
          return ok;
        });
      }).then(function (uploaded) {
        var notes = [services ? 'Services: ' + services : '', payload.phone ? 'Phone: ' + payload.phone : '', payload.message]
          .filter(Boolean).join('\n').slice(0, 1000);
        var calendarOn = showBooker({ token: uploads.token, email: payload.email, first: firstName, notes: notes, docs: uploaded > 0 ? uploaded : 0 });
        docsSummary(uploaded, calendarOn);
        if (calendarOn) {
          $('#success-title').textContent = 'Thanks, ' + firstName + '! Now pick a time.';
          $('#success-text').textContent =
            'Choose a time for your free 20-minute call below. You\u2019ll get a calendar invitation at ' + payload.email + '.';
        } else {
          $('#success-title').textContent = 'Thanks, ' + firstName + '!';
          $('#success-text').textContent =
            'We received your request' + (services ? ' about ' + services : '') + '. We\u2019ll email ' +
            payload.email + ' to schedule your call.';
        }
        form.hidden = true;
        success.hidden = false;
        success.focus({ preventScroll: true });
        // The layout changes when the calendar appears, so bring the card's top into view.
        $('#book .intake-card').scrollIntoView({ block: 'start', behavior: 'smooth' });
      }).catch(function (err) {
        if (submitError) {
          submitError.textContent = (err && err.name !== 'AbortError' && err.message && err.message !== 'Request failed' && err.message !== 'Failed to fetch'
            ? err.message : 'We couldn\u2019t send your request just now.') + ' ';
          var a = document.createElement('a');
          a.href = 'mailto:' + CONTACT_EMAIL + '?subject=' + encodeURIComponent('Consultation request: ' + payload.name);
          a.textContent = 'Email us instead';
          submitError.appendChild(a);
        }
      }).finally(function () {
        submitBtn.disabled = false;
        submitBtn.innerHTML = label;
      });
    });

    $('#intake-reset').addEventListener('click', function () {
      form.reset();
      chosenPlan = '';
      planNote.hidden = true;
      $$('.field', form).forEach(function (f) { f.classList.remove('invalid'); });
      $$('[aria-invalid]', form).forEach(function (el) { el.removeAttribute('aria-invalid'); });
      $$('.error', form).forEach(function (el) { el.textContent = ''; });
      updateGroups();
      showStep(1);
      resetBooker();
      docs = [];
      renderDocs();
      uploads.token = ''; uploads.count = 0;
      showDocsStatus('');
      success.hidden = true;
      form.hidden = false;
      $('.step-title', steps[0]).focus();
    });

    // Any "Choose"/"Book this service" button pre-fills the intake form
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-plan]');
      if (!btn) return;
      chosenPlan = btn.getAttribute('data-plan');
      var type = btn.getAttribute('data-type');
      var radio = type ? $('input[name="clientType"][value="' + type + '"]', form) : null;
      if (radio) radio.checked = true;
      setError('clientType-error', '');
      updateGroups();
      planNote.textContent = 'You\u2019re asking about: ' + chosenPlan + '.';
      planNote.hidden = false;
      if (!form.hidden) showStep(clientType() ? 2 : 1);
    });

    updateGroups();
    showStep(1);

    // The "Choose a time" link in the confirmation email (?book=<token>#book) opens
    // the booking calendar directly, for anyone who closed the page before booking.
    var resume = '';
    try { resume = new URLSearchParams(location.search).get('book') || ''; } catch (e) { /* old browser */ }
    if (resume && bookerEl) {
      if (history.replaceState) history.replaceState(null, '', location.pathname + location.hash);
      form.hidden = true;
      success.hidden = false;
      $('#success-title').textContent = 'Pick a time for your call';
      $('#success-text').textContent = 'Choose a time for your free 20-minute call below.';
      showBooker({ token: resume, resume: true });
      setTimeout(function () { $('#book .intake-card').scrollIntoView({ block: 'start' }); }, 60);
    }
  }

  // ---------- Newsletter ----------
  var nl = $('#newsletter-form');
  if (nl) {
    var nlInput = $('#nl-email');
    nl.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = nlInput.value.trim();
      var msg = !v ? 'Please enter your email address.' : (!emailPattern.test(v) ? 'Enter a valid email, for example name@example.com.' : '');
      setError('nl-error', msg);
      nlInput.setAttribute('aria-invalid', msg ? 'true' : 'false');
      if (msg) { nlInput.focus(); return; }
      var nlBtn = $('button[type="submit"]', nl);
      if (nlBtn.disabled) return;
      var nlLabel = nlBtn.textContent;
      nlBtn.disabled = true;
      nlBtn.textContent = 'Subscribing…';
      var hp = $('#nl-company');
      postJSON('/api/subscribe', { email: v, company: hp ? hp.value : '', source: pageSource() }).then(function () {
        nl.reset();
        nlInput.removeAttribute('aria-invalid');
        $('#nl-success').hidden = false;
      }).catch(function (err) {
        setError('nl-error', err && err.message && err.message !== 'Request failed' && err.message !== 'Failed to fetch'
          ? err.message : 'We couldn’t subscribe you just now. Please try again later.');
      }).finally(function () {
        nlBtn.disabled = false;
        nlBtn.textContent = nlLabel;
      });
    });
  }

  // ---------- Hide the mobile contact bar while the booking form is on screen ----------
  var mobileCta = $('#mobile-cta');
  var book = $('#book');
  if (mobileCta && book && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      mobileCta.classList.toggle('is-hidden', entries[0].isIntersecting);
    }, { threshold: 0.15 }).observe(book);
  }

  // ---------- Software logos: seamless, gap-free loop at any width ----------
  var marquee = $('#marquee');
  if (marquee && !reduceMotion) {
    var track = $('.marquee-track', marquee);
    var original = $('.marquee-group', track);
    var SPEED = 45; // pixels per second

    var fillMarquee = function () {
      $$('.marquee-group[data-clone]', track).forEach(function (g) { g.remove(); });
      var groupWidth = original.getBoundingClientRect().width;
      if (!groupWidth) return;
      // Copies needed so the strip is always full while one set scrolls out.
      var copies = Math.max(2, Math.ceil(marquee.clientWidth / groupWidth) + 1);
      $$('.marquee-group', track).forEach(function (g) { if (g !== original) g.remove(); });
      for (var i = 1; i < copies; i++) {
        var clone = original.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        clone.setAttribute('data-clone', '');
        $$('img', clone).forEach(function (img) { img.alt = ''; });
        track.appendChild(clone);
      }
      track.style.setProperty('--shift', groupWidth + 'px');
      track.style.setProperty('--duration', (groupWidth / SPEED) + 's');
    };

    var resizeTimer;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(fillMarquee, 150);
    });
    window.addEventListener('load', fillMarquee);
    fillMarquee();
  }

  // ---------- Google reviews ----------
  // Paste the links from the firm's Google Business Profile here. The reviews box in the
  // About section stays hidden until `read` is filled in. See "Google reviews" in README.md.
  var GOOGLE_REVIEWS = {
    read: '',  // the profile's share link
    write: ''  // the "Get more reviews" link
  };
  (function () {
    var box = $('#google-reviews');
    if (!box || !/^https:\/\//.test(GOOGLE_REVIEWS.read)) return;
    $('#reviews-read').href = GOOGLE_REVIEWS.read;
    var write = $('#reviews-write');
    if (/^https:\/\//.test(GOOGLE_REVIEWS.write)) write.href = GOOGLE_REVIEWS.write; else write.hidden = true;
    box.hidden = false;
  })();

  // ---------- Footer year ----------
  var year = $('#year');
  if (year) year.textContent = new Date().getFullYear();
})();
