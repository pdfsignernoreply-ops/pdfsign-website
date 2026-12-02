/**
 * pricing-plans.js — the pure logic of the pricing section on index.html (three plans from 1 January 2027:
 * Sign only, Sign + Toolbox, Enterprise). reseller-portal.html uses it too, for its retail figures (resellerRetail).
 *
 * No DOM, no network and no clock of its own: every function takes the price rows (and `now` where a moment
 * matters), so a node script can test it against fixtures for December and for after 1 January.
 *
 * Where the rows come from: GET https://api.pdfsign.in/api/pricing?view=all (the API's catalogue merged with the
 * staff Pricing tab). Each row: { plan, tier, tier_label, duration, price_inr, price_usd, on_sale, sale_from,
 * sale_until, next_price_inr, next_price_usd, next_price_from, recommended }. Amounts are paise / cents; INR
 * includes GST. price_* is the price NOW; next_* is a change still ahead; on_sale says whether a new buyer can buy
 * the plan at this moment (the server's rule: dates, and for Sign only also the owner's switch). The page never
 * decides who may buy what — it shows what the API says, so nothing has to be redeployed at midnight.
 *
 * Until the API answers (or if it never does) the page draws fallbackRows(now): the API's own built-in list
 * (api/_catalogue.js of pdfsigner-api, 1 December 2026). Keep FALLBACK in step with that file.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PDFSignPricing = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // 1 January 2027, 00:00 India time (api/_catalogue.js PRICE_CHANGE_AT).
  var PRICE_CHANGE_AT = '2026-12-31T18:30:00.000Z';

  // The three tabs, in order. Team plans are not sold on the website (existing Team licences renew from their
  // reminder e-mails), so a 'team' row is never drawn.
  var TIER_ORDER = ['sign-only', 'sign-toolbox', 'enterprise'];
  var TIER_LABEL = { 'sign-only': 'Sign only', 'sign-toolbox': 'Sign + Toolbox', enterprise: 'Enterprise' };
  var DURATIONS = ['monthly', 'yearly', 'perpetual'];

  // What each tier includes, in plain words. Sign only = the app's five signing tools (api/_tools.js SIGNING_TOOLS:
  // sign, bulk sign, sign & stamp, bulk sign & stamp, verify). The PDF Toolbox = the 33 other PDF tools of the tool
  // catalogue (39 tools minus the five signing tools and AutoSign). AutoSign = AutoSignView: it watches a folder and
  // signs a new PDF only where it finds the words you set; anything else goes to Review, unsigned.
  var TIER_NOTE = {
    'sign-only': 'Digital signing only: sign one PDF or many at once (bulk sign), sign & stamp, bulk sign & stamp, '
      + 'and signature verification. The PDF Toolbox and AutoSign are not included. Needs PDFSign 3.10 or later.',
    'sign-toolbox': 'Everything in Sign only, plus the PDF Toolbox: 33 PDF tools to convert, merge, split, compress, '
      + 'edit, OCR and more.',
    enterprise: 'Everything in Sign + Toolbox, plus AutoSign: it watches a folder and signs each new PDF at the place '
      + 'where it finds the words you choose (for example “Authorised Signatory”). A PDF where it does not '
      + 'find them waits, unsigned, for your review.',
  };
  var TIER_FEATURES = {
    'sign-only': ['Unlimited PDF signings', 'Sign one PDF or many at once (bulk sign)', 'Sign & stamp, bulk sign & stamp',
      'Signature verification', 'All DSC tokens supported'],
    'sign-toolbox': ['Everything in Sign only', 'PDF Toolbox: 33 PDF tools', 'Unlimited PDF signings',
      'All DSC tokens supported'],
    enterprise: ['Everything in Sign + Toolbox', 'AutoSign: watches a folder and signs new PDFs where it finds the words you choose; others wait unsigned for review',
      'Unlimited PDF signings', 'All DSC tokens supported'],
  };
  // A Sign only key is refused by PDFSign 3.9.1 and older (the API's version gate).
  var TIER_REQUIREMENT = { 'sign-only': 'Needs PDFSign 3.10 or later' };
  var DURATION_FEATURES = {
    monthly: ['1 Windows device', 'Email support'],
    yearly: ['1 Windows device', 'Priority email support', 'Free upgrades for 1 year'],
    perpetual: ['1 Windows device', 'Free upgrades for 1 year', 'Priority + WhatsApp support'],
  };
  var DURATION_NAME = { monthly: 'Monthly', yearly: 'Annual', perpetual: 'Perpetual' };
  var DURATION_BUTTON = { monthly: 'Get Monthly Plan', yearly: 'Get Annual Plan', perpetual: 'Get Perpetual Licence' };
  var PERIOD = { monthly: '/month', yearly: '/year', perpetual: 'one-time' };
  var PER_WORDS = { monthly: ' a month', yearly: ' a year', perpetual: ' one-time' };
  var MONTHLY_DESC = 'For occasional signers who need flexibility to start or stop any time.';
  var PERPETUAL_DESC = 'Pay once, use forever. Free upgrades for 1 year included.';

  // The API's built-in price list (api/_catalogue.js PLANS without team). saleFrom: not sold before that moment.
  // needsSwitch: sold only while the owner's switch is on — the page cannot see the switch, so the fallback never
  // offers such a plan (the live answer replaces the fallback within a second when the API is up).
  var FALLBACK = [
    { plan: 'sign-only-monthly', tier: 'sign-only', duration: 'monthly', inr: 19900, usd: 399, saleFrom: PRICE_CHANGE_AT, needsSwitch: true },
    { plan: 'sign-only-yearly', tier: 'sign-only', duration: 'yearly', inr: 199900, usd: 3999, saleFrom: PRICE_CHANGE_AT, needsSwitch: true },
    { plan: 'sign-only-perpetual', tier: 'sign-only', duration: 'perpetual', inr: 499900, usd: 9999, saleFrom: PRICE_CHANGE_AT, needsSwitch: true },
    { plan: 'monthly', tier: 'sign-toolbox', duration: 'monthly', inr: 9900, usd: 299, next: { inr: 29900, usd: 599, from: PRICE_CHANGE_AT } },
    { plan: 'yearly', tier: 'sign-toolbox', duration: 'yearly', inr: 99900, usd: 1999, next: { inr: 249900, usd: 4999, from: PRICE_CHANGE_AT } },
    { plan: 'lifetime', tier: 'sign-toolbox', duration: 'perpetual', inr: 499900, usd: 5999, next: { inr: 599900, usd: 11999, from: PRICE_CHANGE_AT } },
    { plan: 'enterprise-yearly', tier: 'enterprise', duration: 'yearly', inr: 399900, usd: 4900, next: { inr: 449900, usd: 7999, from: PRICE_CHANGE_AT } },
    { plan: 'enterprise-perpetual', tier: 'enterprise', duration: 'perpetual', inr: 1199900, usd: 24999, saleFrom: PRICE_CHANGE_AT },
  ];

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
    'November', 'December'];
  var IST_OFFSET_MS = 330 * 60 * 1000;

  function ms(v) {
    if (v === null || v === undefined || v === '') return null;
    var t = v instanceof Date ? v.getTime() : (typeof v === 'number' ? v : Date.parse(v));
    return isFinite(t) ? t : null;
  }
  function isoOrNull(v) { var t = ms(v); return t === null ? null : new Date(t).toISOString(); }
  function posInt(v) { var n = Number(v); return (v !== null && v !== '' && isFinite(n) && n > 0) ? Math.round(n) : null; }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // ── Rows ──────────────────────────────────────────────────────────────────────────────────────────────────
  // The fallback list as the API would answer at `now` (same shape as a live row).
  function fallbackRows(now) {
    var t = ms(now);
    return FALLBACK.map(function (c) {
      var changed = !!(c.next && t >= ms(c.next.from));
      var notYet = !!(c.saleFrom && t < ms(c.saleFrom));
      return {
        plan: c.plan, tier: c.tier, tier_label: TIER_LABEL[c.tier], duration: c.duration,
        price_inr: changed ? c.next.inr : c.inr, price_usd: changed ? c.next.usd : c.usd,
        on_sale: !notYet && !c.needsSwitch,
        sale_from: notYet ? c.saleFrom : null, sale_until: null,
        next_price_inr: c.next && !changed ? c.next.inr : null,
        next_price_usd: c.next && !changed ? c.next.usd : null,
        next_price_from: c.next && !changed ? c.next.from : null,
        recommended: c.tier === 'sign-toolbox',
      };
    });
  }

  // An older API (before the three tiers) sent only { plan, label, price_inr, price_usd }: the tier and duration
  // then come from the plan id, as the app's prefix rule reads them.
  function tierFromPlan(plan) {
    if (/^sign-only(-|$)/.test(plan)) return 'sign-only';
    if (/^enterprise(-|$)/.test(plan)) return 'enterprise';
    if (/^team(-|$)/.test(plan)) return 'team';
    if (plan === 'monthly' || plan === 'yearly' || plan === 'lifetime') return 'sign-toolbox';
    return null;
  }
  function durationFromPlan(plan) {
    if (/monthly$/.test(plan)) return 'monthly';
    if (/yearly$/.test(plan)) return 'yearly';
    if (/(lifetime|perpetual)$/.test(plan)) return 'perpetual';
    return null;
  }

  // The API's answer → clean rows, or null when nothing usable came back (the page then keeps the fallback).
  function normaliseRows(data) {
    if (!Array.isArray(data)) return null;
    var out = [];
    var seen = {};
    data.forEach(function (r) {
      if (!r || typeof r.plan !== 'string' || has(seen, r.plan)) return;
      var inr = posInt(r.price_inr), usd = posInt(r.price_usd);
      if (inr === null || usd === null) return;
      var tier = typeof r.tier === 'string' && r.tier ? r.tier : tierFromPlan(r.plan);
      var duration = DURATIONS.indexOf(r.duration) >= 0 ? r.duration : durationFromPlan(r.plan);
      if (!tier || !duration) return;
      var nextInr = posInt(r.next_price_inr), nextUsd = posInt(r.next_price_usd), nextFrom = isoOrNull(r.next_price_from);
      var hasNext = nextInr !== null && nextUsd !== null && nextFrom !== null;
      seen[r.plan] = true;
      out.push({
        plan: r.plan, tier: tier, duration: duration, price_inr: inr, price_usd: usd,
        // An old API listed only plans on sale and had no such field.
        on_sale: has(r, 'on_sale') ? r.on_sale === true : true,
        sale_from: isoOrNull(r.sale_from), sale_until: isoOrNull(r.sale_until),
        next_price_inr: hasNext ? nextInr : null, next_price_usd: hasNext ? nextUsd : null,
        next_price_from: hasNext ? nextFrom : null,
        recommended: has(r, 'recommended') ? r.recommended === true : tier === 'sign-toolbox',
      });
    });
    return out.length ? out : null;
  }

  // ── Tabs ──────────────────────────────────────────────────────────────────────────────────────────────────
  // [{ tier, label, plans: [monthly?, yearly?, perpetual?], recommended }] for the tiers that have plans, in tab
  // order; team and unknown tiers are left out.
  function groupTiers(rows) {
    var list = Array.isArray(rows) ? rows : [];
    var groups = [];
    TIER_ORDER.forEach(function (tier) {
      var plans = [];
      DURATIONS.forEach(function (d) {
        for (var i = 0; i < list.length; i++) {
          if (list[i].tier === tier && list[i].duration === d) { plans.push(list[i]); break; }
        }
      });
      if (plans.length) {
        groups.push({ tier: tier, label: TIER_LABEL[tier], plans: plans,
          recommended: plans.some(function (p) { return p.recommended; }) });
      }
    });
    return groups;
  }

  // The tab that opens first: the recommended tier (Sign + Toolbox), else Sign + Toolbox, else the first.
  function defaultTier(groups) {
    if (!groups || !groups.length) return null;
    for (var i = 0; i < groups.length; i++) if (groups[i].recommended) return groups[i].tier;
    for (var j = 0; j < groups.length; j++) if (groups[j].tier === 'sign-toolbox') return 'sign-toolbox';
    return groups[0].tier;
  }

  // ── Money and dates ──────────────────────────────────────────────────────────────────────────────────────
  function groupIndian(n) {
    var s = String(Math.round(Math.abs(n)));
    var last3 = s.slice(-3), rest = s.slice(0, -3);
    return (n < 0 ? '-' : '') + (rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' : '') + last3;
  }
  function groupWestern(s) { return s.replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  // The number alone: INR in whole rupees with Indian grouping ("2,499"), USD with cents ("49.99").
  function amountText(minor, currency) {
    if (currency === 'USD') {
      var parts = (Math.round(minor) / 100).toFixed(2).split('.');
      return groupWestern(parts[0]) + '.' + parts[1];
    }
    return groupIndian(Math.round(minor / 100));
  }
  function symbol(currency) { return currency === 'USD' ? '$' : '₹'; }
  function money(minor, currency) { return symbol(currency) + amountText(minor, currency); }

  // A moment in India time: "1 January 2027", with the time only when it is not midnight ("…, 10:30 am").
  function indiaDate(iso) {
    var t = ms(iso);
    if (t === null) return null;
    var d = new Date(t + IST_OFFSET_MS);
    var text = d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
    var h = d.getUTCHours(), m = d.getUTCMinutes();
    if (h || m) text += ', ' + ((h % 12) || 12) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? ' am' : ' pm');
    return text;
  }
  // Rupee prices are India's; a dollar visitor is told the date is India's (midnight in India is still 31 December
  // in the Americas).
  function whenText(iso, currency) {
    var s = indiaDate(iso);
    return s && currency === 'USD' ? s + ' (India time)' : s;
  }
  // "2026-12-31": the last India day before a moment (schema.org priceValidUntil).
  function indiaDayBefore(iso) {
    var t = ms(iso);
    if (t === null) return null;
    return new Date(t - 1 + IST_OFFSET_MS).toISOString().slice(0, 10);
  }

  // Save N% on a yearly plan against twelve months of its monthly plan, rounded DOWN; null when there is no
  // saving (or no monthly plan to compare with).
  function savePercent(monthlyMinor, yearlyMinor) {
    var m = posInt(monthlyMinor), y = posInt(yearlyMinor);
    if (m === null || y === null) return null;
    var full = m * 12;
    if (y >= full) return null;
    var pct = Math.floor(((full - y) * 100) / full);
    return pct >= 1 ? pct : null;
  }

  function priceOf(row, currency) { return currency === 'USD' ? row.price_usd : row.price_inr; }

  // ── Cards ─────────────────────────────────────────────────────────────────────────────────────────────────
  // Everything a card shows, as text. group: the row's tier group (for the monthly price behind "Save N%").
  function cardView(row, currency, group) {
    var cur = currency === 'USD' ? 'USD' : 'INR';
    var price = priceOf(row, cur);
    var next = cur === 'USD' ? row.next_price_usd : row.next_price_inr;
    var view = {
      plan: row.plan, tier: row.tier, duration: row.duration,
      tierLabel: TIER_LABEL[row.tier] || row.tier,
      name: DURATION_NAME[row.duration],
      symbol: symbol(cur), amount: amountText(price, cur), period: PERIOD[row.duration],
      // "₹2,499 a year from 1 January 2027": the coming price, while it is still ahead.
      nextLine: next && row.next_price_from && next !== price
        ? money(next, cur) + PER_WORDS[row.duration] + ' from ' + whenText(row.next_price_from, cur) : null,
      featured: row.duration === 'yearly',
      badge: null, desc: null,
      features: (TIER_FEATURES[row.tier] || []).concat(DURATION_FEATURES[row.duration] || []),
      requirement: TIER_REQUIREMENT[row.tier] || null,
      buyable: row.on_sale === true,
      button: DURATION_BUTTON[row.duration],
      buttonLabel: DURATION_BUTTON[row.duration] + ', ' + (TIER_LABEL[row.tier] || row.tier),
      // Instead of a button: a plan a new buyer cannot buy now is never offered.
      status: row.on_sale === true ? null
        : (row.sale_from ? 'Available from ' + whenText(row.sale_from, cur) : 'Not on sale at the moment'),
    };
    if (row.duration === 'monthly') view.desc = MONTHLY_DESC;
    else if (row.duration === 'perpetual') view.desc = PERPETUAL_DESC;
    else {
      var monthly = null;
      (group && group.plans || []).forEach(function (p) { if (p.duration === 'monthly') monthly = p; });
      var pct = monthly ? savePercent(priceOf(monthly, cur), price) : null;
      if (pct) {
        view.badge = 'Save ' + pct + '%';
        view.desc = 'Save ' + money(priceOf(monthly, cur) * 12 - price, cur) + ' vs paying monthly. For regular signers.';
      } else {
        view.desc = 'For regular signers who sign all year.';
      }
    }
    return view;
  }

  // The lowest monthly price a new buyer can pay now ("$2.99 / month"), or null.
  function startingMonthly(rows, currency) {
    var best = null;
    (rows || []).forEach(function (r) {
      if (r.tier === 'team' || r.duration !== 'monthly' || r.on_sale !== true) return;
      var p = priceOf(r, currency);
      if (best === null || p < best) best = p;
    });
    return best === null ? null : money(best, currency) + ' / month';
  }

  // The earliest scheduled moment still ahead (a price change, a plan going on or off sale), in ms from now, so
  // an open page can ask the API again then. null when there is none within 7 days.
  function nextChangeDelay(rows, now) {
    var t = ms(now), best = null;
    (rows || []).forEach(function (r) {
      [r.sale_from, r.sale_until, r.next_price_from].forEach(function (v) {
        var at = ms(v);
        if (at !== null && at > t && (best === null || at < best)) best = at;
      });
    });
    if (best === null || best - t > 7 * 24 * 3600 * 1000) return null;
    return best - t;
  }

  // schema.org offers for the plans on sale now, in rupees (the structured data of index.html), with the last day
  // of a price that is about to change.
  function jsonLdOffers(rows) {
    var out = [];
    groupTiers(rows).forEach(function (g) {
      g.plans.forEach(function (r) {
        if (r.on_sale !== true) return;
        var o = {
          '@type': 'Offer',
          name: g.label + ' — ' + DURATION_NAME[r.duration],
          price: String(Math.round(r.price_inr / 100)),
          priceCurrency: 'INR',
          description: g.label + ', ' + (r.duration === 'perpetual' ? 'Perpetual licence' : DURATION_NAME[r.duration] + ' plan')
            + ', 1 Windows device',
          url: 'https://pdfsign.in/#pricing',
        };
        if (r.next_price_from) o.priceValidUntil = indiaDayBefore(r.next_price_from);
        out.push(o);
      });
    });
    return out;
  }

  // Whether a new price list changes what a Buy button would charge (a price, or whether the plan is on sale) for
  // any plan the page draws. A payment link made on hover holds the price it was made at, so the page drops such
  // links when this is true (the re-fetch just after midnight on 31 December).
  function buyTermsChanged(oldRows, newRows) {
    function terms(rows) {
      var out = {};
      (Array.isArray(rows) ? rows : []).forEach(function (r) {
        if (r && TIER_ORDER.indexOf(r.tier) >= 0) out[r.plan] = [r.price_inr, r.price_usd, r.on_sale === true].join('|');
      });
      return out;
    }
    var a = terms(oldRows), b = terms(newRows), k;
    for (k in a) if (has(a, k) && (!has(b, k) || a[k] !== b[k])) return true;
    for (k in b) if (has(b, k) && !has(a, k)) return true;
    return false;
  }

  // The reseller portal's retail line for one plan id, from the public list (normaliseRows of ?view=all; null when it
  // did not answer). { show: false } = a new buyer cannot buy the plan now (Team from 1 January 2027): the portal
  // hides it (the server refuses such an order anyway). retail / note are null when the list is unknown — the portal
  // then shows no retail figure rather than a written-in one that may be out of date.
  function resellerRetail(rows, plan) {
    var row = null;
    (Array.isArray(rows) ? rows : []).forEach(function (r) { if (r && r.plan === plan) row = r; });
    if (!row) return { show: true, retail: null, note: null };
    if (row.on_sale !== true) return { show: false, retail: null, note: null };
    var notes = [];
    if (row.next_price_inr && row.next_price_from && row.next_price_inr !== row.price_inr) {
      notes.push(money(row.next_price_inr, 'INR') + ' from ' + indiaDate(row.next_price_from));
    }
    if (row.sale_until) notes.push('Not sold to new buyers from ' + indiaDate(row.sale_until));
    return { show: true, retail: 'Retail ' + money(row.price_inr, 'INR'), note: notes.length ? notes.join(' · ') : null };
  }

  return {
    PRICE_CHANGE_AT: PRICE_CHANGE_AT, TIER_ORDER: TIER_ORDER, TIER_LABEL: TIER_LABEL, TIER_NOTE: TIER_NOTE,
    TIER_FEATURES: TIER_FEATURES, DURATION_FEATURES: DURATION_FEATURES, FALLBACK: FALLBACK,
    fallbackRows: fallbackRows, normaliseRows: normaliseRows, groupTiers: groupTiers, defaultTier: defaultTier,
    amountText: amountText, money: money, indiaDate: indiaDate, whenText: whenText, indiaDayBefore: indiaDayBefore,
    savePercent: savePercent, cardView: cardView, startingMonthly: startingMonthly, nextChangeDelay: nextChangeDelay,
    jsonLdOffers: jsonLdOffers, buyTermsChanged: buyTermsChanged, resellerRetail: resellerRetail,
  };
});
