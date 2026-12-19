/**
 * plan-cards.js: draws the price cards of ONE plan (tier) on a product landing page (/pdf-toolbox, /autosign).
 *
 * It does not hold a price of its own. It uses the site's /js/pricing-plans.js (window.PDFSignPricing, the same
 * logic as the home page's pricing section) and the same API, so a price change on the API reaches these pages
 * with no redeploy. Until the API answers it draws PDFSignPricing.fallbackRows(now); if pricing-plans.js did not
 * load at all, the static "See plans and prices" link in the HTML stays as it is.
 *
 * Markup: <div class="plan-cards" data-tier="sign-toolbox" aria-live="polite">…fallback link…</div>
 * data-style="row" draws one compact row (name, price, button) without the feature lists.
 * Every Buy button goes to https://pdfsign.in/#pricing, where checkout already lives; this file never starts a payment.
 */
(function () {
  'use strict';
  var API = 'https://api.pdfsign.in/api/pricing?view=all';
  var PRICING_URL = 'https://pdfsign.in/#pricing';

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }

  function draw(box, rows) {
    var P = window.PDFSignPricing;
    var tier = box.getAttribute('data-tier');
    var group = null;
    P.groupTiers(rows).forEach(function (g) { if (g.tier === tier) group = g; });
    if (!group) return; // keep the static link
    var row = box.getAttribute('data-style') === 'row';
    var list = el('div', row ? 'plan-row' : 'plan-grid');
    list.setAttribute('role', 'list');
    group.plans.forEach(function (row) {
      var v = P.cardView(row, 'INR', group);
      var card = el('div', 'plan' + (v.featured ? ' featured' : ''));
      card.setAttribute('role', 'listitem');
      if (v.badge) card.appendChild(el('span', 'plan-badge', v.badge));
      card.appendChild(el('h3', 'plan-name', v.name));
      var price = el('p', 'plan-price');
      price.appendChild(el('span', 'plan-amount', v.symbol + v.amount));
      price.appendChild(el('span', 'plan-period', ' ' + v.period));
      card.appendChild(price);
      if (v.nextLine) card.appendChild(el('p', 'plan-next', v.nextLine));
      if (row) {
        if (!v.nextLine) card.appendChild(el('p', 'plan-next', ''));
      } else {
        if (v.desc) card.appendChild(el('p', 'plan-desc', v.desc));
        var ul = el('ul', 'plan-features');
        (box.getAttribute('data-lead') ? [box.getAttribute('data-lead')] : []).concat(P.DURATION_FEATURES[v.duration] || [])
          .forEach(function (f) { ul.appendChild(el('li', null, f)); });
        card.appendChild(ul);
      }
      if (v.buyable) {
        var a = el('a', 'btn-green plan-btn', v.button);
        a.href = PRICING_URL;
        a.setAttribute('aria-label', v.buttonLabel + ', on the pricing page');
        card.appendChild(a);
      } else if (v.status) {
        card.appendChild(el('p', 'plan-status', v.status));
      }
      list.appendChild(card);
    });
    if (row) list.style.setProperty('--cols', group.plans.length);
    box.textContent = '';
    box.appendChild(list);
    var foot = el('p', 'plan-foot', 'All prices include GST. Pay on the pricing page by UPI, card or net banking; ' +
      'the GST invoice is e-mailed to you.');
    box.appendChild(foot);
  }

  function start() {
    var P = window.PDFSignPricing;
    var boxes = document.querySelectorAll('.plan-cards[data-tier]');
    if (!P || !boxes.length) return;
    var fallback = P.fallbackRows(new Date());
    boxes.forEach(function (b) { draw(b, fallback); });
    if (!window.fetch) return;
    fetch(API, { headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        var rows = P.normaliseRows(data);
        if (rows) boxes.forEach(function (b) { draw(b, rows); });
      })
      .catch(function () { /* the fallback stays */ });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
