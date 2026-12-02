# Pricing from 1 January 2027 — the website (branch feature/pricing-2027-site)

Not deployed (`*.md` is in `.assetsignore`). Written 2 December 2026. Source of the decisions: pdfsigner-api
`docs/pricing-2027.md` §1-3 and §10 step 6.

## What the pricing section does now

- Three tabs — **Sign only**, **Sign + Toolbox** (opens first), **Enterprise** — a proper ARIA tablist (Left / Right,
  Home / End, roving tabindex, one tabpanel each). No Team cards (Team holders renew from their reminder e-mails; a
  line under the prices says so).
- Data: `GET https://api.pdfsign.in/api/pricing?view=all` at page load. Until it answers, or if it cannot be reached,
  the page draws the API's own built-in list (`js/pricing-plans.js` FALLBACK = pdfsigner-api `api/_catalogue.js`),
  evaluated at the visitor's clock — the same behaviour as before (built-in prices, then the live ones). The fallback
  never offers Sign only (the page cannot see the owner's switch).
- A plan with `on_sale: false` never gets a Buy button: it shows its price and "Available from 1 January 2027"
  (from `sale_from`, India time; dollar visitors read "… (India time)"), or "Not on sale at the moment" when no date
  is ahead (Sign only after 1 January with the switch off).
- A price about to change shows both: "₹999 /year" and "₹2,499 a year from 1 January 2027" (from `next_price_*`).
- Yearly cards: "Save N%" = (monthly × 12 − yearly) / (monthly × 12), rounded down, from the prices shown (15% in
  December, 30% from 1 January; dollars 44% / 30%). Enterprise has no monthly plan, so no badge.
- Buy buttons call the same create-link flow with the plan id (`{plan, customerCountry:'IN'}`, the international
  modal for dollars, hover-prefetch for India) — unchanged apart from the plan ids now coming from the cards.
- An open page asks the API again just after a scheduled change that is less than 7 days ahead (so a page left open
  over midnight on 31 December redraws itself). Nothing in the site changes at midnight.
- When that answer changes a price or the on-sale state of any plan the page draws (`buyTermsChanged`), the page
  drops the payment links it made on hover (India), so a click asks for a new link at the price the card now shows;
  an open international modal re-labels its button with the new price, or closes if the plan is no longer on sale.
  (A link made before midnight also expires at midnight on the server: create-link `changeExpiry`.)
- The logic is in `js/pricing-plans.js` (pure, no DOM); `index.html` only draws it.

## Price claims changed

| File:line (after the change) | Was | Now |
|---|---|---|
| index.html:3294-3326 (pricing section) | Solo/Team toggle, ₹99 / ₹999 / ₹4,999 in the HTML, Team ₹3,499 / ₹13,999 in the script, "🔥 Most Popular", "Best value" | three tabs drawn from the API; "Save N%"; no fixed price in the HTML |
| index.html:2368-2470 (JSON-LD SoftwareApplication) | five offers incl. Team, "Monthly Solo Plan ₹99" … | each offer says when it applies: December prices with `priceValidUntil 2026-12-31`, January prices with `validFrom 2027-01-01T00:00:00+05:30` (Sign + Toolbox, Enterprise); the page replaces them with the live on-sale offers at load. Sign only is not in the written list (it depends on the switch); the live list adds it when it is on sale |
| index.html:2385 (featureList) | "Team licence (5 seats)" | removed |
| index.html:2503 (JSON-LD FAQ) and 3637-3640 (FAQ) | "What is the team plan?" Rs.3,499 / Rs.13,999 | "Can I still buy a Team licence for 5 PCs?" — no longer offered to new buyers; existing ones keep working and renew from the reminder e-mail |
| index.html:3631 (FAQ) | "Solo licences … Team licences cover 5 PCs" | "Every licence (Monthly, Annual or Perpetual, in every plan) is for 1 Windows device" |
| index.html:2514 (JSON-LD LocalBusiness) | `"priceRange": "₹99 - ₹13,999"` | removed (no single range is true before and after 1 January) |
| index.html:3278 (international comparison, "Starting price") | "$2.99 / month" | computed: lowest monthly price on sale now ($2.99 in December, $3.99 from 1 January with Sign only on, $5.99 with it off); written text "Monthly, yearly or one-time" |
| index.html (both comparison tables) | row "Team licence (multi-seat) ✓" | row removed |
| index.html:3862 (who-uses card) | "Multi-signer team licences available" | "Enterprise plan adds AutoSign for PDFs dropped in a folder" |
| index.html:3977, 4064 (roadmap "Live Now") | "Team Licences for Firms — Annual ₹3,499 or Perpetual ₹13,999" | "AutoSign (Enterprise plan)" (live since 3.8.1) |
| bulk-pdf-signing.html:44 / repair-pdf.html:44 (JSON-LD) | AggregateOffer ₹99-₹4,999 | two Sign + Toolbox AggregateOffers: ₹99-₹4,999 valid until 31 Dec 2026, ₹299-₹5,999 from 1 Jan 2027 |
| bulk-pdf-signing.html:62, 209 | "plans start at ₹99/month (Annual ₹999, Perpetual ₹4,999)" | "choose a monthly, yearly or one-time Perpetual plan; every plan includes bulk signing" + link |
| bulk-pdf-signing.html:202 | "See plans — from ₹99" | "See plans and prices" |
| repair-pdf.html:75, 211 | "Repair and the other PDFToolbox tools are included" | "… in the evaluation and in the Sign + Toolbox and Enterprise plans (not in Sign only)" |
| llms.txt:22-30 | Solo/Team price table, "30-day free trial" | the three plans in words, link to today's prices, Team not offered; "Free evaluation (up to 30 days or 100 signed PDFs)" |
| blog/batch-sign-audit-reports-dsc-ca-firms.html:59, 260-266, 317 | Team Plan ₹3,499 / ₹13,999, "less than ₹700 per CA", "most cost-effective option" | one licence per PC, Team no longer offered to new buyers, link to today's prices |
| blog/best-pdf-signing-software-india-2026.html:179, 293 | ₹99 / ₹999 / ₹4,999 | "Monthly, yearly or one-time Perpetual plans — today's prices" |
| blog/bulk-sign-multiple-pdf-files-at-once.html:336 | "₹99/mo or ₹4,999 one-time" | "Monthly, yearly or one-time Perpetual" |
| blog/digitally-sign-gst-invoices-india-dsc.html:231-238 | 5-row price table incl. Team | Billing column (monthly / yearly / once), no Team rows, link to today's prices |
| blog/emudhra-capricorn-signer-digital-comparison.html:173, 185 | "₹99/month" | "a monthly, yearly or one-time paid plan" |
| blog/epass-2003-3003-token-pdf-signing-windows.html:327-332 | ₹99 / ₹999 / ₹4,999 table | Billing column + link to today's prices |
| blog/how-to-digitally-sign-pdf-using-dsc.html:132, 314, 428, 489 | "starting at ₹99/month" (4×) | "costs far less" / "a fraction of that" (against Acrobat's ₹1,300-₹1,800 a month: true at ₹199-₹299) |
| blog/msme-dsc-government-tender-india.html:301 | "PDFSign costs ₹999 per year — less than 0.01% …" | "A yearly PDFSign licence costs less than ₹5,000 — a small fraction …" (highest yearly price: Enterprise ₹4,499 from 1 January) |
| reseller-portal.html:196-205, 336-375 (shown on each wholesale card) | written-in `PLAN_RETAIL` "Retail ₹99 / ₹999 / ₹4,999 / ₹3,499 / ₹13,999"; Team always offered | retail read from `GET /api/pricing?view=all` (`resellerRetail` in js/pricing-plans.js): December "Retail ₹999 · ₹2,499 from 1 January 2027", Team "Not sold to new buyers from 1 January 2027"; from 1 January the new retail prices and no Team card or Team choice in the order form (the server refuses a Team order then anyway). If the list cannot be reached: no retail figure, plans listed as before. The reseller's own wholesale prices are unchanged (from `/api/reseller/pricing`) |
| reseller-portal.html:157-159, 200 (plan names) | "1 Month / 1 Year / Perpetual" | "Sign + Toolbox — 1 Month / 1 Year / Perpetual" (from 1 January a "1 Year" Sign only plan also exists) |

## Price claims left as they are

| File:line | Claim | Why left |
|---|---|---|
| admin.html:778-783, 1857-1858 (also 305, 307, 443, 847-848) | staff issue form "Lifetime — ₹4,999", Team prices, `PLAN_RETAIL` | old staff page, not a customer page; the API's own staff page is the live one. Owner: retire or update |
| reseller-portal.html:199 | the portal lists only the five old plan ids (Sign + Toolbox and Team) | not a price claim. Enterprise and Sign only plans cannot be ordered from the portal even if staff set a wholesale price for them. Owner: say if resellers should sell them (separate change) |
| marketing/g2-listing.md:102-110, 155 | $1.99 / $11.99 / $59.99, Team, "under $2/month" | internal draft, not deployed (`marketing` is in `.assetsignore`); already out of date today |
| index.html:3279-3281; blog/best-pdf-signing-software-india-2026.html:296, 360; blog/how-to-digitally-sign-pdf-using-dsc.html:266, 313, 428 | Acrobat / competitor prices | other companies' prices, not checked here |
| blog/msme-dsc-government-tender-india.html:30, 213-216 | DSC certificate prices | Certifying Authorities' prices, not PDFSign's |
| blog/epass-2003-3003-token-pdf-signing-windows.html:324 | heading "Sign PDFs All Year for Less Than a Tender Fee" | no figure; tender fees vary. Owner may reword |
| llms.txt:58 | "free 30-day trial, no credit card" | evaluation is 30 days or 100 signed PDFs; not a price |
| bulk-pdf-signing.html:201 | "After that, simple one-time or yearly plans." | true (leaves out monthly) |
| /global (Vercel app, another repo) | "Team License (5 Users)" card | not in this repo; needs the same change there |
| eula.html:72-73, privacy.html:83 | Team licence terms / seat management | still true for existing Team licences |

Fixed on 2 Dec (factual errors, by Claude): blog/best-pdf-signing-software-india-2026.html:174 now says the timestamp is added when the server can be reached and that PDFSign does not yet embed LTV data (it said every signature has a timestamp, "legally valid", and LTV embedded); index.html:2472 softwareVersion and llms.txt "Current version" now 3.9.1 (were 3.0.0; update at each release); llms.txt "Accepted on all Indian government portals" now "Signed PDFs are tested with uploads to the GeM portal".

Noticed, not price claims, not changed (owner to decide; the LTV, version and portal items above are now fixed): bulk-pdf-signing.html:45 `aggregateRating` 4.8 from 120
(source unknown — self-made rating markup); blog/best-pdf-signing-software-india-2026.html:174 says LTV data is
embedded (PDFSign does not embed LTV); llms.txt "Accepted on all Indian government portals" and "Current version:
3.0.0" (also `softwareVersion` 3.0.0 in index.html:2472); blog/batch-sign-audit-reports-dsc-ca-firms.html:59 and
:317 say each CA needs their own licence (a licence is per PC, not per person). At 375px the page scrolls sideways
because of the trust cards (`.trust-grid`, before this change too — the pricing section itself fits).

## Tests

`node C:\PDFSign-Testing\web\test-pricing-plans.js` (31 checks). Fixtures are made by the API's own
`api/_catalogue.js` (`mergeCatalogue` + `publicRow`) for December, 1 ms before and at the change, and 1 January with
the Sign only switch on and off; the December one equals the live `?view=all` answer of 2 December 2026. Checked:
tabs and order, no Team, default tab, every card's price / coming price / Save % / button or status in rupees and
dollars, the fallback against the API catalogue, dates in India time, structured-data offers, the refresh timer,
an old four-field API answer, bad answers, and the honest-words rules (no Lifetime, no "most popular", 33 PDF tools).
Fix round: `buyTermsChanged` (true across the change and for the owner's switch, false for the same list and for
the December fallback against the live December list, Team rows ignored, a plan added or gone counts) and
`resellerRetail` (December, 1 January switch on and off, at the change and 1 ms before, no list, old four-field
answer), plus a source check that applyLivePricing compares before it replaces the rows and that the reseller portal
has no written-in retail price.

Browser (local `python -m http.server 8100`, live API, create-link blocked in the page): 1366×768 and 375px;
tabs by keyboard and click; Sign only / Enterprise cards; dollars and the international modal; the India Buy click
sends `{plan:'enterprise-yearly', customerCountry:'IN'}` (blocked before it left); January switch on / off drawn
from the fallback rows; structured data replaced by the live offers.
Fix round (same setup, create-link stubbed inside the page, nothing sent): a hover link for `yearly` survives a
re-fetch of the same live list and is dropped when the January list is applied (card ₹2,499, "Save 30%"); the
international modal's button goes from "$19.99" to "$49.99", and the modal closes when the plan goes off sale.
Reseller portal with a fake session (every `/api/reseller/*` call answered inside the page, fictional "Asha Kumar,
Acme Ltd"), live public list: December retail and coming prices, Team "Not sold to new buyers from 1 January
2027"; January list: three cards, Team gone from the cards and the order form; list unreachable: no retail line,
five cards. 1366×768 and 375px, no sideways scroll.

## Owner checks before / after deploy

1. Deploy (git push) before the price-change e-mails send readers to Pricing; it works in December as it is.
2. After deploy: open pdfsign.in#pricing from India and from outside India (or a VPN): three tabs, Sign + Toolbox
   first, December prices with the 1 January price under each, Sign only and Enterprise Perpetual "Available from
   1 January 2027". Press one Buy button and check that the Razorpay page shows the card's price (leave it unpaid);
   not done here (no create-link call was made in testing).
3. On 1 January after midnight India time: reload; Sign + Toolbox ₹299 / ₹2,499 / ₹5,999 with "Save 30%",
   Enterprise both buyable; Sign only buyable only once the switch is on (else "Not on sale at the moment").
4. Google Rich Results test on pdfsign.in (offers) after deploy.
5. The /global page still shows a Team card (other repo). admin.html still has old prices (above).
6. Reseller portal: log in as a reseller (or ask one) and check the retail lines in December and that Team is gone on
   1 January. Not checked here against the real reseller API (a fake session was used).
