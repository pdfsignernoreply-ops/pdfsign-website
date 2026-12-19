/* product.js: behaviour of the product pages (/pdf-toolbox, /autosign). No libraries.
   - header: menus (click and keyboard), mobile menu, darker background after scrolling
   - reveal on scroll (.rv, .rv-scale, .process) with IntersectionObserver
   - download panel: every [data-dl] link opens it; its main button is the real /api/download link,
     which download-gate.js then handles exactly as on the home page
   - floating download button after the hero
   - tool categories (Toolbox): tabs and tool chips that change the preview
   - demos: [data-demo] stages step through data-step values; paused when off screen or under reduced motion */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  root.classList.add('js');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(s, c) { return (c || doc).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); }

  /* ── Header ── */
  var head = $('.site-head');
  function onScroll() { if (head) head.classList.toggle('scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  function closeMenus(except) {
    $$('.menu button[aria-expanded]').forEach(function (b) {
      if (b === except) return;
      b.setAttribute('aria-expanded', 'false');
      var d = doc.getElementById(b.getAttribute('aria-controls')); if (d) d.classList.remove('open');
    });
  }
  $$('.menu button[aria-controls]').forEach(function (b) {
    var d = doc.getElementById(b.getAttribute('aria-controls'));
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = b.getAttribute('aria-expanded') !== 'true';
      closeMenus(b);
      b.setAttribute('aria-expanded', String(open)); d.classList.toggle('open', open);
      if (open) { var first = $('a', d); if (first && e.detail === 0) first.focus(); }
    });
    b.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowDown') return;
      e.preventDefault(); closeMenus(b);
      b.setAttribute('aria-expanded', 'true'); d.classList.add('open');
      var first = $('a', d); if (first) first.focus();
    });
    d.addEventListener('keydown', function (e) {
      var links = $$('a', d), i = links.indexOf(doc.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); links[(i + 1) % links.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); links[(i - 1 + links.length) % links.length].focus(); }
      if (e.key === 'Escape') { closeMenus(); b.focus(); }
    });
  });
  doc.addEventListener('click', function () { closeMenus(); });
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenus(); });
  var burger = $('.burger'), menu = $('.menu');
  if (burger && menu) burger.addEventListener('click', function () {
    var open = burger.getAttribute('aria-expanded') !== 'true';
    burger.setAttribute('aria-expanded', String(open)); menu.classList.toggle('open', open);
  });

  /* ── Reveal on scroll ── */
  var targets = $$('.rv,.rv-scale,.process');
  if (reduce || !('IntersectionObserver' in window)) targets.forEach(function (t) { t.classList.add('in'); });
  else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    targets.forEach(function (t) { io.observe(t); });
  }

  /* ── Download panel ── */
  var dlg = doc.getElementById('dl-panel'), lastFocus = null;
  function openPanel(e) {
    if (!dlg) return;
    e.preventDefault(); lastFocus = doc.activeElement;
    dlg.classList.add('open'); dlg.setAttribute('aria-hidden', 'false');
    var main = $('.btn-primary', dlg); if (main) main.focus();
    doc.body.style.overflow = 'hidden';
  }
  function closePanel() {
    if (!dlg) return;
    dlg.classList.remove('open'); dlg.setAttribute('aria-hidden', 'true'); doc.body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  }
  $$('[data-dl]').forEach(function (a) { a.addEventListener('click', openPanel); });
  if (dlg) {
    dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('[data-close]')) closePanel(); });
    dlg.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closePanel();
      if (e.key === 'Tab') { // keep focus inside the panel
        var f = $$('a[href],button', dlg).filter(function (x) { return x.offsetParent !== null; });
        if (!f.length) return;
        if (e.shiftKey && doc.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && doc.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    var more = $('.dlg-more', dlg), steps = $('.dlg-steps', dlg);
    if (more && steps) more.addEventListener('click', function () {
      var open = steps.hidden; steps.hidden = !open; more.setAttribute('aria-expanded', String(open));
    });
  }

  /* ── Floating download button ── */
  var fl = $('.float-dl'), hero = $('.hero'), finalSec = $('.final');
  if (fl && hero && 'IntersectionObserver' in window) {
    var heroOut = false, finalIn = false;
    function upd() { fl.classList.toggle('show', heroOut && !finalIn); fl.tabIndex = (heroOut && !finalIn) ? 0 : -1; }
    new IntersectionObserver(function (es) { heroOut = !es[0].isIntersecting; upd(); }).observe(hero);
    if (finalSec) new IntersectionObserver(function (es) { finalIn = es[0].isIntersecting; upd(); }).observe(finalSec);
  }

  /* ── Tool categories (Toolbox) ── */
  $$('[data-cats]').forEach(function (box) {
    var tabs = $$('[role=tab]', box);
    function show(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
        doc.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) tab.focus();
      var panel = doc.getElementById(tab.getAttribute('aria-controls'));
      var chip = $('.chip[aria-pressed=true]', panel) || $('.chip', panel); if (chip) pick(chip);
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { show(t); });
      t.addEventListener('keydown', function (e) {
        var n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (n) { e.preventDefault(); show(tabs[(i + n + tabs.length) % tabs.length], true); }
      });
    });
    function pick(chip) {
      var panel = chip.closest('[role=tabpanel]');
      $$('.chip', panel).forEach(function (c) { c.setAttribute('aria-pressed', String(c === chip)); });
      var pv = $('.preview', panel); if (!pv) return;
      $('.pv-title', pv).textContent = chip.getAttribute('data-title');
      $('.pv-sum', pv).textContent = chip.getAttribute('data-summary');
      $('.pv-crumb', pv).textContent = chip.getAttribute('data-title');
      var shot = chip.getAttribute('data-shot'), img = $('.pv-img', pv), mock = $('.pv-mock', pv);
      $('.pv-glyph', pv).textContent = chip.getAttribute('data-glyph') || '📄';
      if (shot) { img.src = shot; img.alt = 'PDFSign ' + chip.getAttribute('data-title') + ' screen'; img.hidden = false; mock.hidden = true; }
      else { img.hidden = true; img.removeAttribute('src'); mock.hidden = false; }
      pv.classList.remove('swap'); void pv.offsetWidth; pv.classList.add('swap');
    }
    $$('.chip', box).forEach(function (c) {
      c.addEventListener('click', function () { pick(c); });
      c.addEventListener('mouseenter', function () { if (window.matchMedia('(hover:hover)').matches) pick(c); });
      c.addEventListener('focus', function () { pick(c); });
    });
    if (tabs.length) show(tabs[0]);
    // category tiles elsewhere on the page open their tab
    $$('[data-cat]').forEach(function (a) {
      a.addEventListener('click', function () {
        var t = doc.getElementById('tab-' + a.getAttribute('data-cat')); if (t) show(t);
      });
    });
  });

  /* ── Step demos ── */
  $$('[data-demo]').forEach(function (stage) {
    var steps = (stage.getAttribute('data-steps') || '').split(',').map(Number);
    var n = steps.length, i = 0, timer = null, visible = true, loops = 0;
    var count = $('[data-count]', stage);
    var toggle = $('[data-demo-toggle]', stage.parentNode);
    if (reduce) { for (var k = 1; k <= n; k++) stage.classList.add('on-' + k); stage.setAttribute('data-step', String(n)); if (toggle) toggle.hidden = true; return; }
    function set(k) {
      stage.setAttribute('data-step', String(k));
      for (var j = 1; j <= n; j++) stage.classList.toggle('on-' + j, j <= k);
    }
    function tick() {
      i = (i + 1) % (n + 1);
      set(i);
      if (i === n && count) { loops++; count.textContent = String(Number(count.getAttribute('data-count')) + loops); }
      timer = setTimeout(tick, i === n ? 1600 : steps[Math.min(i, n - 1)]);
    }
    function play() { if (!timer && visible) timer = setTimeout(tick, 700); }
    function stop() { clearTimeout(timer); timer = null; }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting; if (visible && !stage.paused) play(); else stop();
    }).observe(stage);
    else play();
    if (toggle) toggle.addEventListener('click', function () {
      stage.paused = !stage.paused;
      toggle.setAttribute('aria-pressed', String(stage.paused));
      toggle.textContent = stage.paused ? 'Play animation' : 'Pause animation';
      if (stage.paused) stop(); else play();
    });
  });
})();
