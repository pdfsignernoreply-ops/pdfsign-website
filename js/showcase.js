/**
 * showcase.js: scroll effects of the product-first pages (css/showcase.css). No libraries.
 * - [data-tilt]: the hero app window flattens as the page scrolls (--t from 1 to 0).
 * - [data-story]: a pinned app screen zooms from tool to tool as the visitor scrolls through the steps.
 * - [data-scrub]: sets --p (0 to 1) as the section scrolls into view (the "PDF websites" section).
 * - .priv: starts its loop when in view.
 * With prefers-reduced-motion the hero stays flat, the scrub sits at its end state and zooms jump without easing
 * (the CSS turns transitions off).
 */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var vh = function () { return window.innerHeight || document.documentElement.clientHeight; };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  var tilts = [].slice.call(document.querySelectorAll('[data-tilt]'));
  var scrubs = [].slice.call(document.querySelectorAll('[data-scrub]'));

  /* ---- Story ---- */
  var stories = [].slice.call(document.querySelectorAll('[data-story]')).map(function (root) {
    var screen = root.querySelector('.story-screen');
    var steps = [].slice.call(root.querySelectorAll('.story-steps .st'));
    var dots = root.querySelector('.story-dots');
    root.style.setProperty('--n', steps.length);
    var layers = {};
    // One layer per screen; the first one is already in the HTML.
    [].slice.call(screen.querySelectorAll('.story-layer')).forEach(function (l) { layers[l.getAttribute('data-screen')] = l; });
    steps.forEach(function (st) {
      var src = st.getAttribute('data-screen');
      if (layers[src]) return;
      var l = document.createElement('div');
      l.className = 'story-layer';
      l.setAttribute('data-screen', src);
      var img = document.createElement('img');
      img.src = src; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
      l.appendChild(img);
      screen.appendChild(l);
      layers[src] = l;
    });
    Object.keys(layers).forEach(function (k) {
      if (!layers[k].querySelector('.story-ring')) {
        var r = document.createElement('span'); r.className = 'story-ring'; layers[k].appendChild(r);
      }
    });
    var dotEls = steps.map(function () { var i = document.createElement('i'); if (dots) dots.appendChild(i); return i; });
    return { root: root, steps: steps, layers: layers, dots: dotEls, cur: -1 };
  });

  // Box of an element inside an HTML layer, in % of the layer (offsets ignore the zoom transform).
  function boxOf(layer, el) {
    if (!el) return null;
    var x = 0, y = 0, e = el;
    while (e && e !== layer) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
    if (e !== layer) return null;
    var W = layer.offsetWidth, H = layer.offsetHeight;
    return [x / W * 100, y / H * 100, el.offsetWidth / W * 100, el.offsetHeight / H * 100];
  }

  function placeRing(layer, b, sc) {
    var ring = layer.querySelector('.story-ring');
    layer.style.setProperty('--s', sc);
    ring.style.left = b[0] + '%'; ring.style.top = b[1] + '%'; ring.style.width = b[2] + '%'; ring.style.height = b[3] + '%';
    ring.classList.add('on');
  }

  function show(s, k) {
    if (k === s.cur) return;
    s.cur = k;
    var st = s.steps[k];
    var src = st.getAttribute('data-screen');
    var box = (st.getAttribute('data-box') || '').split(',').map(parseFloat);
    var target = st.getAttribute('data-target');
    if (target && s.layers[src]) {
      // An HTML layer is not zoomed; if it is taller than its window it slides so the target is in view.
      var layer = s.layers[src], el = layer.querySelector(target), win = layer.parentNode;
      var b = boxOf(layer, el);
      if (b) {
        var LH = layer.offsetHeight, WH = win.clientHeight;
        var y = b[1] / 100 * LH, hh = b[3] / 100 * LH;
        var dy = LH > WH ? clamp(WH / 2 - (y + hh / 2), WH - LH, 0) : 0;
        layer.style.transform = 'translateY(' + dy + 'px)';
        placeRing(layer, b, 1);
      }
      s.steps.forEach(function (x, i) { x.classList.toggle('on', i === k); });
      s.dots.forEach(function (x, i) { x.classList.toggle('on', i === k); });
      return;
    }
    s.steps.forEach(function (x, i) { x.classList.toggle('on', i === k); });
    s.dots.forEach(function (x, i) { x.classList.toggle('on', i === k); });
    Object.keys(s.layers).forEach(function (key) {
      var layer = s.layers[key], ring = layer.querySelector('.story-ring');
      var on = key === src;
      layer.classList.toggle('on', on);
      if (!on) return;
      if (box.length === 4 && !isNaN(box[0])) {
        var l = box[0], t = box[1], w = box[2], h = box[3];
        var sc = clamp(Math.min(46 / w, 46 / h), 1, 2.6);
        var cx = l + w / 2, cy = t + h / 2;
        var tx = clamp(50 - sc * cx, 100 - 100 * sc, 0), ty = clamp(50 - sc * cy, 100 - 100 * sc, 0);
        layer.style.transform = 'translate(' + tx + '%,' + ty + '%) scale(' + sc + ')';
        layer.style.setProperty('--s', sc);
        ring.style.left = l + '%'; ring.style.top = t + '%'; ring.style.width = w + '%'; ring.style.height = h + '%';
        ring.classList.add('on');
      } else {
        layer.style.transform = 'none';
        layer.style.setProperty('--s', 1);
        ring.classList.remove('on');
      }
    });
  }

  function frame() {
    var H = vh();
    tilts.forEach(function (el) {
      var r = el.getBoundingClientRect();
      var t = reduce ? 0 : clamp(r.top / (H * 0.55), 0, 1);
      el.style.setProperty('--t', t.toFixed(3));
    });
    scrubs.forEach(function (el) {
      var r = el.getBoundingClientRect();
      var c = r.top + r.height / 2; // 0 while the middle of the element is low in the window, 1 once it is above the middle
      var p = reduce ? 1 : clamp((H * 0.85 - c) / (H * 0.45), 0, 1);
      el.style.setProperty('--p', p.toFixed(3));
    });
    stories.forEach(function (s) {
      var r = s.root.getBoundingClientRect();
      var span = r.height - H;
      var prog = span > 0 ? clamp(-r.top / span, 0, 0.9999) : 0;
      show(s, Math.floor(prog * s.steps.length));
    });
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () { ticking = false; frame(); });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', function () { stories.forEach(function (s) { s.cur = -1; }); onScroll(); });
  frame();

  /* ---- Privacy loop: run only while in view ---- */
  var privs = document.querySelectorAll('.priv');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { e.target.classList.toggle('in', e.isIntersecting); });
    }, { threshold: 0.25 });
    privs.forEach(function (p) { io.observe(p); });
  } else {
    privs.forEach(function (p) { p.classList.add('in'); });
  }
})();
