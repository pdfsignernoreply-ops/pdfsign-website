/**
 * reseller-apply.js: the application on /reseller-program. No libraries.
 * Three steps against pdfsigner-api (Hira, 20 Dec 2026: no anonymous uploads):
 *   1. firm details + captcha  → POST /api/reseller/apply          (a 6-digit code is emailed)
 *      or, for a returning applicant, email + captcha → POST /api/reseller/apply/login
 *   2. the code                → POST /api/reseller/apply/verify   (an applicant session, 2 hours)
 *   3. the firm document       → POST /api/reseller/apply/document (only with that session)
 * The API checks everything again; the checks here only save a round trip.
 * Captcha: Cloudflare Turnstile, rendered explicitly so it can be reset after a failed send.
 */
(function () {
  'use strict';

  // Cloudflare Turnstile site key (public). The matching secret is TURNSTILE_SECRET_KEY on pdfsigner-api.
  // Widget for pdfsign.in, created by Hira on 20 Dec 2026 (Cloudflare dashboard → Turnstile).
  var TURNSTILE_SITE_KEY = '0x4AAAAAAG4py_YNp3gCvmbN';
  var API = 'https://api.pdfsign.in/api/reseller/apply';
  var STORE = 'pdfsign_reseller_applicant';   // sessionStorage: { token, email, firm, reference }
  var MAX_BYTES = 5 * 1024 * 1024;
  var STATES = ['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh',
    'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
    'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep',
    'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry',
    'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
    'West Bengal'];
  // ISO 3166-1 alpha-2 (same list as pdfsigner-api/_reseller-application.js); names come from the browser.
  var COUNTRIES = ('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS '
    + 'BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK '
    + 'FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM '
    + 'JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS '
    + 'MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW '
    + 'SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM '
    + 'US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW').split(' ');

  var $ = function (id) { return document.getElementById(id); };
  var details = $('rp-form'), resume = $('rp-resume'), verify = $('rp-verify'), upload = $('rp-upload'), done = $('rp-done');
  if (!details) return;
  var fileInput = $('document'), zone = $('drop-zone'), fileLabel = $('dz-file');
  var currentEmail = '', cameFrom = 'details';

  /* ── Small helpers ── */
  function store(v) { try { if (v) sessionStorage.setItem(STORE, JSON.stringify(v)); else sessionStorage.removeItem(STORE); } catch (_) {} }
  function stored() { try { return JSON.parse(sessionStorage.getItem(STORE) || 'null'); } catch (_) { return null; } }
  function read(r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, body: j }; }); }
  function post(path, body, token) {
    var h = { 'Content-Type': 'application/json' };
    if (token) h.Authorization = 'Bearer ' + token;
    return fetch(API + path, { method: 'POST', headers: h, body: JSON.stringify(body) }).then(read);
  }
  function setErr(form, field, msg) {
    var e = $(field + '-e'); if (e) e.textContent = msg || '';
    var input = form.elements[field];
    if (input && input.setAttribute) { if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }
  }
  function clear(form) {
    [].slice.call(form.querySelectorAll('.err')).forEach(function (e) { e.textContent = ''; });
    [].slice.call(form.querySelectorAll('[aria-invalid]')).forEach(function (e) { e.removeAttribute('aria-invalid'); });
    var st = form.querySelector('.rp-status'); st.hidden = true; st.textContent = '';
  }
  function status(form, msg) { var st = form.querySelector('.rp-status'); st.textContent = msg; st.hidden = false; st.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  function busy(btn, on, label) {
    if (on) { btn.dataset.label = btn.textContent; btn.disabled = true; btn.textContent = label || 'Sending…'; }
    else { btn.disabled = false; btn.textContent = btn.dataset.label || btn.textContent; }
  }
  function focusFirstError(form) { var f = form.querySelector('[aria-invalid=true]'); if (f) f.focus(); }
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  /* ── Which step is showing ── */
  function show(which) {
    [details, resume, verify, upload, done].forEach(function (el) { el.hidden = el !== which; });
    var step = which === verify ? 2 : which === upload ? 3 : which === done ? 4 : 1;
    [1, 2, 3].forEach(function (n) {
      var li = $('pg-' + n);
      if (n === step) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      li.classList.toggle('done', n < step);
    });
    $('apply-sub').hidden = which !== details;
    if (which !== details) {
      var h = which.querySelector('.rp-step-h') || which;
      if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
      setTimeout(function () { h.focus(); }, 30);
    }
  }

  /* ── Captcha (one widget per public form) ── */
  var widgets = {}, tokens = {};
  function renderCaptcha(id) {
    if (widgets[id] !== undefined || !window.turnstile) return;
    widgets[id] = window.turnstile.render('#' + id, {
      sitekey: TURNSTILE_SITE_KEY, theme: 'dark', action: 'reseller-apply',
      callback: function (t) { tokens[id] = t; },
      'expired-callback': function () { tokens[id] = ''; },
      'error-callback': function () { tokens[id] = ''; }
    });
  }
  function resetCaptcha(id) { tokens[id] = ''; if (window.turnstile && widgets[id] !== undefined) window.turnstile.reset(widgets[id]); }
  (function waitForTurnstile(n) {
    if (window.turnstile) { renderCaptcha('captcha'); return; }
    if (n > 100) { $('captcha-e').textContent = 'The captcha did not load. Check your connection and reload the page.'; return; }
    setTimeout(function () { waitForTurnstile(n + 1); }, 100);
  })(0);

  /* ── Step 1: country-dependent fields ── */
  var stateSel = $('state'), countrySel = $('country');
  STATES.forEach(function (s) { var o = document.createElement('option'); o.value = s; o.textContent = s; stateSel.appendChild(o); });
  var names = null;
  try { names = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (_) { /* old browser: show codes */ }
  COUNTRIES.map(function (c) { return { c: c, n: (names && names.of(c)) || c }; })
    .sort(function (a, b) { return a.n.localeCompare(b.n); })
    .forEach(function (x) { var o = document.createElement('option'); o.value = x.c; o.textContent = x.n; countrySel.appendChild(o); });
  countrySel.value = 'IN';
  function applyCountry() {
    var india = countrySel.value === 'IN';
    [].slice.call(details.querySelectorAll('.in-only')).forEach(function (e) { e.hidden = !india; });
    [].slice.call(details.querySelectorAll('.not-in')).forEach(function (e) { e.hidden = india; });
    stateSel.required = india;
    $('taxId').placeholder = india ? '27ABCDE1234F1Z5' : '';
    $('phone').placeholder = india ? '98765 43210' : '+44 20 7946 0000';
    $('phone-h').textContent = india ? 'A 10-digit mobile number.' : 'Start with + and your country code.';
    setErr(details, 'state', ''); setErr(details, 'taxId', ''); setErr(details, 'phone', '');
  }
  var countryTouched = false;
  countrySel.addEventListener('change', function () { countryTouched = true; applyCountry(); });
  applyCountry();
  // Preselect the visitor's country (Cloudflare's guess, served by this site's Worker). Never overrides a choice.
  fetch('/api/cf-geo', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (g) {
    if (!countryTouched && g && COUNTRIES.indexOf(g.country) >= 0 && g.country !== countrySel.value) { countrySel.value = g.country; applyCountry(); }
  }).catch(function () {});

  var REQUIRED = { firmName: 'Enter your firm’s registered name.', firmType: 'Choose your type of firm.', businessType: 'Choose what your firm does.',
    country: 'Choose your country.', city: 'Enter your city.', contactName: 'Enter the name of the person we should contact.' };
  function detailValues() {
    var el = details.elements, t = function (n) { return (el[n].value || '').trim(); };
    return {
      firmName: t('firmName'), firmType: t('firmType'), businessType: t('businessType'),
      country: t('country'), taxId: t('taxId').toUpperCase(), pan: t('pan').toUpperCase().replace(/\s/g, ''),
      city: t('city'), state: t('country') === 'IN' ? t('state') : t('region'), website: t('website'), contactName: t('contactName'),
      email: t('email').toLowerCase(), phone: t('phone'), monthlyVolume: t('monthlyVolume'), message: t('message'),
      agree: el.agree.checked, hp: el.hp.value
    };
  }
  function detailCheck(v) {
    var errs = {};
    Object.keys(REQUIRED).forEach(function (k) { if (!v[k] || v[k].length < (k === 'firmName' || k === 'contactName' || k === 'city' ? 2 : 1)) errs[k] = REQUIRED[k]; });
    if (!EMAIL_RE.test(v.email)) errs.email = 'Enter a valid email address.';
    var india = v.country === 'IN', ph = v.phone.replace(/[\s\-().]/g, '').replace(/^00/, '+');
    if (india && !v.state) errs.state = 'Choose your state or union territory.';
    if (india && !/^(?:\+?91|0)?[6-9][0-9]{9}$/.test(ph)) errs.phone = 'Enter a 10-digit Indian mobile number.';
    if (!india && !/^\+[1-9][0-9]{6,14}$/.test(ph)) errs.phone = 'Enter the number with + and the country code, for example +44 20 7946 0000.';
    if (india && v.taxId && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v.taxId.replace(/\s/g, ''))) errs.taxId = 'A GSTIN has 15 characters, for example 27ABCDE1234F1Z5.';
    if (india && v.pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(v.pan)) errs.pan = 'A PAN has 10 characters, for example ABCDE1234F.';
    if (!v.agree) errs.agree = 'Please confirm the details are correct and accept the terms.';
    if (!tokens.captcha) errs.captcha = 'Please complete the captcha.';
    return errs;
  }

  function goVerify(email, from) {
    currentEmail = email; cameFrom = from; $('rv-mail').textContent = email;
    verify.elements.code.value = ''; clear(verify); show(verify);
  }

  details.addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = $('rp-submit'); if (btn.disabled) return;
    clear(details);
    var v = detailValues(), errs = detailCheck(v);
    if (Object.keys(errs).length) {
      Object.keys(errs).forEach(function (k) { setErr(details, k, errs[k]); });
      status(details, 'Please correct the highlighted fields.'); focusFirstError(details); return;
    }
    v.captchaToken = tokens.captcha;
    busy(btn, true);
    post('', v).then(function (res) {
      if (res.status === 200 && res.body.success) { goVerify(v.email, 'details'); return; }
      var b = res.body || {};
      if (b.fields) Object.keys(b.fields).forEach(function (k) { setErr(details, k, b.fields[k]); });
      if (b.field === 'captcha') setErr(details, 'captcha', b.error);
      status(details, b.error || 'We could not send your details. Please try again.'); focusFirstError(details);
    }).catch(function () {
      status(details, 'We could not reach our server. Check your connection and try again, or write to help@pdfsign.in.');
    }).then(function () { resetCaptcha('captcha'); busy(btn, false); });
  });

  /* ── Returning applicant ── */
  function openResume(email, msg) {
    clear(resume); show(resume); renderCaptcha('captcha-resume');
    if (email) resume.elements.email.value = email;
    if (msg) status(resume, msg);
  }
  $('rp-resume-link').addEventListener('click', function (e) { e.preventDefault(); openResume(); });
  $('rp-new-link').addEventListener('click', function (e) { e.preventDefault(); show(details); details.elements.firmName.focus(); });
  resume.addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = $('rs-submit'); if (btn.disabled) return;
    clear(resume);
    var email = (resume.elements.email.value || '').trim().toLowerCase();
    if (!EMAIL_RE.test(email)) { $('rs-email-e').textContent = 'Enter a valid email address.'; resume.elements.email.setAttribute('aria-invalid', 'true'); resume.elements.email.focus(); return; }
    if (!tokens['captcha-resume']) { $('rs-captcha-e').textContent = 'Please complete the captcha.'; return; }
    busy(btn, true);
    post('/login', { email: email, captchaToken: tokens['captcha-resume'] }).then(function (res) {
      if (res.status === 200) { goVerify(email, 'resume'); return; }
      status(resume, (res.body && res.body.error) || 'We could not send a code. Please try again.');
    }).catch(function () { status(resume, 'We could not reach our server. Check your connection and try again.'); })
      .then(function () { resetCaptcha('captcha-resume'); busy(btn, false); });
  });

  /* ── Step 2: the code ── */
  var codeIn = verify.elements.code;
  codeIn.addEventListener('input', function () { codeIn.value = codeIn.value.replace(/\D/g, '').slice(0, 6); });
  verify.addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = $('rv-submit'); if (btn.disabled) return;
    clear(verify);
    if (!/^[0-9]{6}$/.test(codeIn.value)) { setErr(verify, 'code', 'Enter the 6-digit code from the email.'); codeIn.focus(); return; }
    busy(btn, true, 'Checking…');
    post('/verify', { email: currentEmail, code: codeIn.value }).then(function (res) {
      if (res.status === 200 && res.body.token) {
        var s = { token: res.body.token, email: currentEmail, firm: res.body.firmName, reference: res.body.reference };
        store(s); afterSignIn(s, res.body.status); return;
      }
      setErr(verify, 'code', (res.body && res.body.error) || 'That code did not work.'); codeIn.focus();
    }).catch(function () { status(verify, 'We could not reach our server. Check your connection and try again.'); })
      .then(function () { busy(btn, false); });
  });
  // A new code needs a new captcha tick: send the applicant back to the form they came from.
  $('rv-again').addEventListener('click', function (e) {
    e.preventDefault();
    if (cameFrom === 'details') { show(details); status(details, 'Tick the captcha and press Continue again to get a new code.'); }
    else openResume(currentEmail);
  });
  $('rv-back').addEventListener('click', function (e) { e.preventDefault(); show(details); details.elements.email.focus(); });

  /* ── Signed in ── */
  function afterSignIn(s, st) {
    if (st === 'pending') { showDone(s.reference, s.email, true); return; }
    if (st !== 'awaiting_document') { store(null); show(details); return; }
    $('ru-mail').textContent = s.email; $('ru-firm').textContent = s.firm || '';
    clear(upload); show(upload);
  }
  function showDone(reference, email, already) {
    $('rp-ref').textContent = reference || ''; $('rp-mail').textContent = email || '';
    if (already) done.querySelector('h3').textContent = 'Your application is under review';
    show(done);
  }
  // Back on the page within the session's 2 hours: carry on where they were.
  (function () {
    var s = stored(); if (!s || !s.token) return;
    fetch(API + '/status', { headers: { Authorization: 'Bearer ' + s.token } }).then(read).then(function (res) {
      if (res.status === 200) { s.reference = res.body.reference; afterSignIn(s, res.body.status); } else store(null);
    }).catch(function () {});
  })();

  /* ── Step 3: the document ── */
  function describeFile(f) {
    if (!f) { fileLabel.hidden = true; zone.classList.remove('has-file'); return; }
    fileLabel.textContent = f.name + ' · ' + (f.size / 1024 / 1024).toFixed(2) + ' MB';
    fileLabel.hidden = false; zone.classList.add('has-file');
  }
  function checkFile(f) {
    if (!f) return 'Attach a firm document (PDF, JPG or PNG).';
    if (f.size > MAX_BYTES) return 'The document is larger than 5 MB. Please upload a smaller file.';
    if (!/\.(pdf|jpe?g|png)$/i.test(f.name) && !/^(application\/pdf|image\/(jpeg|png))$/.test(f.type)) return 'Only PDF, JPG or PNG files can be uploaded.';
    return '';
  }
  fileInput.addEventListener('change', function () { var f = fileInput.files[0]; describeFile(f); setErr(upload, 'document', f ? checkFile(f) : ''); });
  ['dragenter', 'dragover'].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.remove('over'); }); });
  zone.addEventListener('drop', function (e) {
    var files = e.dataTransfer && e.dataTransfer.files;
    if (!files || !files.length) return;
    try { fileInput.files = files; } catch (_) { /* old browsers: keep the picker */ }
    describeFile(files[0]); setErr(upload, 'document', checkFile(files[0]));
  });
  function readAsBase64(f) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result).replace(/^data:[^,]*,/, '')); };
      r.onerror = function () { reject(r.error); };
      r.readAsDataURL(f);
    });
  }
  upload.addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = $('ru-submit'); if (btn.disabled) return;
    clear(upload);
    var s = stored(), f = fileInput.files[0], kind = upload.elements.docKind.value, errs = {};
    if (!kind) errs.docKind = 'Choose which document you are uploading.';
    var fe = checkFile(f); if (fe) errs.document = fe;
    if (Object.keys(errs).length) { Object.keys(errs).forEach(function (k) { setErr(upload, k, errs[k]); }); focusFirstError(upload); return; }
    if (!s || !s.token) { openResume('', 'Your sign-in has ended. Enter your email to get a new code.'); return; }
    busy(btn, true);
    readAsBase64(f).then(function (b64) {
      return post('/document', { docKind: kind, document: b64, documentName: f.name }, s.token);
    }).then(function (res) {
      if (res.status === 200 && res.body.success) {
        store(null); showDone(res.body.reference, s.email, false);
        if (window.gtag) window.gtag('event', 'reseller_application');
        return;
      }
      if (res.status === 401) { store(null); openResume(s.email, 'Your sign-in has ended. Get a new code to continue.'); return; }
      var b = res.body || {};
      if (b.fields) Object.keys(b.fields).forEach(function (k) { setErr(upload, k, b.fields[k]); });
      status(upload, b.error || 'We could not send your document. Please try again.'); focusFirstError(upload);
    }).catch(function () { status(upload, 'We could not reach our server. Check your connection and try again.'); })
      .then(function () { busy(btn, false); });
  });
})();
