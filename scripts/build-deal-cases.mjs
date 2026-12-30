// Builds the visual finance reports from one data source. English only, like the memos.
// PNJ and KiotViet: the 28 December 2026 notes in portfolio/assets/theses/ and the PNJ model in
// portfolio/assets/projects/. Vinamilk: the DCF workbook, valuation report and budget dashboard
// in portfolio/assets/projects/. Run: npm run build:deals
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'https://daichunghy.github.io/portfolio/';
const n = (v, d = 0) => new Intl.NumberFormat('en-US', {minimumFractionDigits: d, maximumFractionDigits: d}).format(v);
const signed = (v) => (v < 0 ? '−' : '+') + n(Math.abs(v));
const pct = (v) => Math.round(v * 1000) / 1000;
const tip = (text) => `data-tip="${text.replaceAll('"', '&quot;')}" tabindex="0"`;
const bn = (v) => `VND ${n(v)}bn`;
const usd = (v) => `US$${n(v)}m`;

/* ---------- shared layout: one screen, one idea ---------- */
function page({file, theme, title, description, top, primary, model, screens, assumptions, sources, next}) {
  const url = BASE + file;
  const cases = [['case-pnj', 'PNJ'], ['case-kiotviet', 'KiotViet'], ['case-vinamilk-valuation', 'VNM DCF'], ['case-vinamilk-dashboard', 'VNM plan']].map(([name, label]) => `<a href="${name}.html"${file === `${name}.html` ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  return `<!DOCTYPE html>
<html lang="en" class="deal-root">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<meta name="theme-color" content="${{pnj: '#003068', kv: '#0067e0', vnm: '#0213b0'}[theme]}"/>
<title>${title} | Dai Chung Hy</title>
<meta name="description" content="${description}"/>
<meta property="og:type" content="article"/>
<meta property="og:site_name" content="Dai Chung Hy | Đái Chung Hy"/>
<meta property="og:title" content="${title}"/>
<meta property="og:description" content="${description}"/>
<meta property="og:url" content="${url}"/>
<meta property="og:image" content="${BASE}assets/og-portfolio-card.jpg"/>
<meta name="twitter:card" content="summary_large_image"/>
<meta property="og:locale" content="en_US"/>
<link rel="canonical" href="${url}"/>
<link rel="icon" href="assets/favicon.svg"/>
<link rel="stylesheet" href="styles/deal-case.css?v=deal7"/>
<script type="module" src="js/deal-case.js?v=deal2"></script>
</head>
<body class="deal deal-${theme}">
<header class="top">
<a class="back" href="projects.html#finance-projects" aria-label="Back to portfolio">← <span>Portfolio</span></a>
<nav class="cases" aria-label="Finance projects">${cases}</nav>
<a class="pdf" href="${top[0]}">${top[1]}</a>
</header>
<main>
${screens.map((s, i) => `<section class="screen${s.field ? ' field' : ''}" id="${s.id}" aria-labelledby="${s.id}-h">
<div class="screen-head">${i === 0 ? `<h1 id="${s.id}-h">${s.title}</h1>` : `<h2 id="${s.id}-h">${s.title}</h2>`}${s.unit ? `<p>${s.unit}</p>` : ''}</div>
<div class="stage">${s.body}</div>
${i === screens.length - 1 ? `<footer class="end">
<p class="end-links"><a class="solid" href="${primary[0]}">${primary[1]}</a>${model ? `<a href="${model}">Get the Excel model</a>` : ''}<a href="${next[0]}">${next[1]}</a></p>
<details><summary>Assumptions and sources</summary><ul>${assumptions.map((t) => `<li>${t}</li>`).join('')}</ul><p>${sources}</p><p>Personal project built with AI assistance, using public information only and without access to management. Not investment advice.</p></details>
</footer>` : ''}
</section>`).join('\n')}
</main>
<nav class="steps" aria-label="Sections">${screens.map((s, i) => `<a href="#${s.id}"${i === 0 ? ' aria-current="true"' : ''}><span>${s.step}</span></a>`).join('')}</nav>
</body>
</html>
`;
}

/* A segmented switch between two views of the same question. */
const views = (id, options) => `<div class="views"><div class="switch" role="group">${options.map(([label], i) => `<button type="button" data-view="${id}-${i}" aria-pressed="${i === 0}">${label}</button>`).join('')}</div>${options.map(([, body], i) => `<div class="view" data-panel="${id}-${i}"${i ? ' hidden' : ''}>${body}</div>`).join('')}</div>`;

/* Waterfall: vertical columns on wide screens, horizontal rows on phones. */
function waterfall(items, {min, max, ref} = {}) {
  const span = max - min;
  const at = (v) => pct(((v - min) / span) * 100);
  let run = 0;
  const cols = items.map(([label, value, kind]) => {
    const lo = kind === 'total' ? Math.min(0, value) : Math.min(run, run + value);
    const hi = kind === 'total' ? Math.max(0, value) : Math.max(run, run + value);
    run = kind === 'total' ? value : run + value;
    const cls = kind === 'total' ? (value < 0 ? 'total down' : 'total') : value < 0 ? 'down' : 'up';
    const shown = kind === 'total' ? (value < 0 ? '−' + n(-value) : n(value)) : signed(value);
    return `<li class="wf-col ${cls}" style="--from:${at(lo)};--size:${pct(at(hi) - at(lo))}"><span class="wf-label">${label}</span><span class="wf-plot"><i class="wf-zero" style="--at:${at(0)}"></i>${ref === undefined ? '' : `<i class="wf-ref" style="--at:${at(ref)}"></i>`}<i class="wf-bar" ${tip(`${label}: ${shown.replace('+', '')} VND bn`)}></i><em>${shown}</em></span></li>`;
  });
  return `<ol class="wf">${cols.join('')}</ol>`;
}

/* Columns around a zero line: month-end cash, or profit beside cash flow. */
function columns(groups, {min, max, label, fmt = (v) => n(v)}) {
  const span = max - min;
  const at = (v) => pct((v - min) / span * 100);
  return `<div class="cols" role="img" aria-label="${label}">${groups.map(([name, bars]) => `<div class="cols-group"><div class="cols-plot"><i class="cols-zero" style="bottom:${at(0)}%"></i>${bars.map(([cls, v, text]) => `<span class="cols-bar ${cls}${v < 0 ? ' neg' : ''}"><i style="bottom:${at(Math.min(0, v))}%;height:${pct(Math.abs(v) / span * 100)}%" ${tip(text)}></i><em style="${v < 0 ? `top:${pct(100 - at(v))}%` : `bottom:${at(v)}%`}">${v < 0 ? '−' : ''}${fmt(Math.abs(v))}</em></span>`).join('')}</div><strong>${name}</strong></div>`).join('')}</div>`;
}

/* Labelled horizontal bars. A row may carry a range [low, high] and a note. */
function bars(rows, max) {
  const at = (v) => pct(v / max * 100);
  return `<div class="hbars">${rows.map(([name, value, text, cls = '', note = '']) => {
    const [lo, hi] = Array.isArray(value) ? value : [value, value];
    return `<div class="hbar ${cls}"><h3>${name}${note ? `<small>${note}</small>` : ''}</h3><div class="hbar-track" ${tip(`${name}: ${text}`)}><i style="width:${at(lo)}%"></i>${hi > lo ? `<u style="left:${at(lo)}%;width:${pct(at(hi) - at(lo))}%"></u>` : ''}<em style="left:${at(hi)}%">${text}</em></div></div>`;
  }).join('')}</div>`;
}

const conditions = (items) => `<ul class="timeline">${items.map(([name, need]) => `<li><b>${name}</b><p>${need}</p></li>`).join('')}</ul>`;

/* ---------- PNJ ---------- */
// Month-end cash in 2027, base case, VND bn (model sheet "Liquidity 2027").
const NO_SHARES = [1704, 727, -925, -1432, -1938, -2445, -2951, -3458, -4665, -5171, -5678, -6185];
const JULY_SHARES = [null, null, null, null, null, null, 5049, 4542, 3335, 2829, 2322, 1815];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function cashPath() {
  const groups = MONTHS.map((m, i) => [m, [
    ['none', NO_SHARES[i], `${m} 2027, no new shares: VND ${n(NO_SHARES[i])}bn`],
    ...(JULY_SHARES[i] === null ? [] : [['paid', JULY_SHARES[i], `${m} 2027, shares paid in July: VND ${n(JULY_SHARES[i])}bn`]])
  ]]);
  return `<div class="cash">${columns(groups, {min: -7200, max: 5800, label: 'Month-end cash turns negative in March 2027 and reaches minus VND 6,185bn in December without new shares.'})}
<p class="legend"><span><i class="k-none"></i>No new shares</span><span><i class="k-paid"></i>VND 8,000bn of shares paid in July</span></p></div>`;
}

function conversionChart() {
  const years = [['FY2023A', 1971, 1508], ['FY2024A', 2113, 83], ['FY2025A', 2828, 19]];
  return `<div class="conversion">${columns(years.map(([y, profit, cash]) => [y, [['profit', profit, `${y} net profit: VND ${n(profit)}bn`], ['ocf', cash, `${y} operating cash flow: VND ${n(cash)}bn`]]]), {min: 0, max: 3200, label: 'Operating cash flow fell from VND 1,508bn to VND 19bn while net profit rose to VND 2,828bn.'})}
<p class="legend"><span><i class="k-profit"></i>Net profit</span><span><i class="k-ocf"></i>Operating cash flow</span></p></div>`;
}

/* Three scenarios against one reference line. */
function bigCols(items, {ref, refLabel, max, warn, unit}) {
  return `<div class="big-cols"><i class="raise" style="--at:${pct(ref / max * 100)}"><em>${refLabel}</em></i>${items.map(([name, value, why]) => `<div class="big-col"><span class="big-plot"><i class="${warn(value) ? 'over' : ''}" style="height:${pct(value / max * 100)}%" ${tip(`${name}: ${unit(value)}`)}></i><em style="bottom:${pct(value / max * 100)}%">${n(value)}</em></span><strong>${name}</strong><small>${why}</small></div>`).join('')}</div>`;
}

const scenarioBars = () => bigCols([['Downside', 14870, '30% probability'], ['Base', 7669, '50% probability'], ['Upside', 1352, '20% probability']], {ref: 8000, refLabel: 'Placement 8,000', max: 16500, warn: (v) => v > 8000, unit: bn});

function pnj() {
  return page({
    file: 'case-pnj.html', theme: 'pnj', top: ['assets/theses/PNJ_Credit_Note.pdf', 'PDF ↗'], primary: ['assets/theses/PNJ_Credit_Note.pdf', 'Read the full memo'], model: 'assets/projects/PNJ_3statement_scenario_model.xlsx',
    title: 'Do not fund the PNJ placement before the 2026 audit',
    description: 'PNJ’s VND 8,000bn private placement in charts: monthly cash, cash conversion, funding requirement, equity, issue price and conditions.',
    screens: [
      {id: 'question', step: 'Overview', field: true, title: 'Do not fund the PNJ placement<br>before the 2026 audit', unit: 'Month-end cash in 2027, base case, VND bn. The cash runs out in March.', body: cashPath()},
      {id: 'cash', step: 'Cash flow', title: 'Weak cash conversion', unit: 'Net profit against operating cash flow, audited, VND bn', body: conversionChart()},
      {id: 'gap', step: 'Funding', title: 'Cash needed against the placement', unit: 'Funding required before new capital, to end-2027, VND bn. Without a VND 1,500bn stock sale, the base case needs about 9,200.', body: scenarioBars()},
      {id: 'equity', step: 'Equity', title: 'Equity falls 59% in the base case', unit: 'Shareholders’ equity, VND bn', body: waterfall([['FY2025A', 13275, 'total'], ['Downside 2026E', -3000, 'total'], ['Base 2026E', 5489, 'total'], ['Upside 2026E', 9694, 'total']], {min: -3800, max: 14500})},
      {id: 'price', step: 'Issue price', title: 'The shares cannot be priced today', unit: 'VND per share. At 14,545 the base case returns about 16% a year against a 25% target.', body: bars([
        ['Book value, June 2026', 26300, '26,300', 'muted', 'Lowest issue price allowed today'],
        ['Placement price assumed', 14545, '14,545', '', 'About 16% a year'],
        ['30-day average', 12900, '12,900', 'muted', 'Raises about VND 7,100bn at the 550m share limit'],
        ['Market price, 25 December', 12050, '12,050', 'muted'],
        ['Price for a 25% return', 5100, '5,100', 'key']
      ], 31000)},
      {id: 'call', step: 'Conditions', field: true, title: 'What would change the answer', body: conditions([
        ['Audit', 'A clean opinion on 2026 with the buyback liability measured'],
        ['Exchange programme', 'At least 30% of the covered value accepted by 8 February'],
        ['Banks', 'Loans extended to 2029 and the gold stock released, or a bridge before March'],
        ['Instrument', 'VND 2,500bn convertible, 4 years, 12% a year, first claim on at least 3,750bn of gold'],
        ['Other money', 'At least VND 8,000bn of new shares committed at the same time, 10,500bn in total'],
        ['Conversion and control', 'Conversion no lower than the placement price, one board seat, money held in escrow']
      ])}
    ],
    assumptions: [
      'Goods covered by the buyback promise: VND 30,000bn downside, 26,000bn base, 21,058bn upside. Customers who accept the exchange: 10%, 30%, 50%. Other customers who sell back: 90%, 80%, 60%.',
      'Loss on goods bought back: 50%, 42%, 38%. Loss on goods exchanged: 30%, 25%, 20%. Provision in 2026: VND 13,050bn, 8,065bn, 4,506bn.',
      'The 2027 buyback is spread evenly by month with the actual loan dates. Banks renew about half of what falls due in February and March.',
      'Returns assume VND 8,000bn raised at 14,545 a share, net profit of VND 2,950bn in 2031 and an exit at 11x earnings, before dividends.'
    ],
    sources: 'Sources: PNJ audited 2025 accounts and 2026 interim and quarterly statements; Vietcap meeting note, 21 October 2026; Vietstock, 8 December 2026; Tuoi Tre, 21 August 2026; TCBS retail report, September 2026; Stockbiz share prices.',
    next: ['case-kiotviet.html', 'Next: KiotViet']
  });
}

/* ---------- KiotViet ---------- */
function priceMax() {
  const at = (v) => pct(v / 320 * 100);
  const points = [[16, 'Downside', 'lo first'], [65, 'Base', 'hi'], [175, 'Upside', 'lo']];
  return `<div class="nline" role="img" aria-label="Value today that gives a 25 percent return: US$16m downside, US$65m base, US$175m upside, US$72m probability-weighted. Pre-money ceiling US$45m. The 2023 suggested value was US$200 to 300m.">
<div class="nline-track">
<span class="band" style="left:${at(200)}%;width:${pct(at(300) - at(200))}%"><em>Value suggested<br>in 2023<br>US$200–300m</em></span>
<span class="ceiling" style="left:${at(45)}%" ${tip('Pre-money ceiling: US$45m')}><em>Pre-money<br>ceiling US$45m</em></span>
${points.map(([v, label, cls]) => `<span class="pt ${cls}" style="left:${at(v)}%" ${tip(`${label}: ${usd(v)}`)}><b></b><em>${label} ${v}</em></span>`).join('')}
<span class="wavg" style="left:${at(72)}%" ${tip(`Probability-weighted: ${usd(72)}`)}></span>
</div>
<div class="nline-axis">${[0, 100, 200, 300].map((v) => `<span style="left:${at(v)}%">${v}</span>`).join('')}</div>
</div>`;
}

function priceLadder() {
  const at = (v) => pct(v / 520 * 100);
  const rows = [['KiotViet', 270, 490, '270–490k', 'us', 'Over 300,000 users'], ['Viettel, VNPT', 59, 100, '59–100k', '', 'Customers not reported'], ['MISA eShop', 0, 0, 'Free under VND 1bn of yearly sales', '', 'Over 400,000 in the group'], ['Sapo', 0, 0, 'Free for two years', '', 'Over 230,000 customers'], ['Sổ Bán Hàng', 0, 0, 'Free with QR payments', '', '600,000, mostly free']];
  return `<div class="ranges ladder">${rows.map(([name, lo, hi, label, cls, who]) => `<div class="range-row ${cls}"><h3>${name}<small>${who}</small></h3><div class="range-track" ${tip(`${name}: ${label}${hi ? ' VND a month' : ''}. ${who}`)}>${hi ? `<u style="left:${at(lo)}%;width:${pct(at(hi) - at(lo))}%"></u>` : '<b></b>'}<em style="left:${hi ? at(hi) : 0}%">${label}</em></div></div>`).join('')}</div>`;
}

function exitChart() {
  const max = 540;
  const rows = [['Downside', 50, 31, '4m at 5x'], ['Base', 199, 83, '15m at 8x'], ['Upside', 533, 145, '38m at 10.5x']];
  return `<div class="exit">${rows.map(([name, total, cash, ebitda]) => `<div class="exit-row"><h3>${name}<small>EBITDA US$${ebitda}</small></h3><div class="exit-bar"><i class="mine" style="width:${pct(cash / max * 100)}%" ${tip(`${name}, implied net cash: ${usd(cash)}`)}></i><i class="ord" style="width:${pct((total - cash) / max * 100)}%" ${tip(`${name}, rest of the money to shareholders: ${usd(total - cash)}`)}></i></div><p><strong>${usd(total)}</strong> <small>of which net cash ${usd(cash)}</small></p></div>`).join('')}
<p class="legend"><span><i class="mine"></i>Implied net cash at exit</span><span><i class="ord"></i>Rest of the money to all shareholders</span></p></div>`;
}

function kiotviet() {
  return page({
    file: 'case-kiotviet.html', theme: 'kv', top: ['assets/theses/KiotViet_Growth_Brief.pdf', 'PDF ↗'], primary: ['assets/theses/KiotViet_Growth_Brief.pdf', 'Read the full memo'],
    title: 'No KiotViet deal at today’s price expectations',
    description: 'KiotViet minority growth investment in charts: entry value, competitor pricing, reverse valuation, exit scenarios, sensitivity and terms.',
    screens: [
      {id: 'question', step: 'Overview', field: true, title: 'No KiotViet deal at today’s<br>price expectations', unit: 'Value today that gives a 25% return, US$ m. The diamond is the probability-weighted value, 72.', body: priceMax()},
      {id: 'market', step: 'Pricing', title: 'Entry-tier pricing', unit: 'VND a month. Most rivals offer a free basic plan; KiotViet still raised list prices 22–35% after July 2023.', body: priceLadder()},
      {id: 'reverse', step: 'Reverse valuation', title: 'Reverse valuation of a US$200m entry', unit: 'Paying shops, thousand. A 25% return needs about US$135m of revenue in 2031.', body: bars([
        ['Base case, 2026E', 330, '330', 'muted'],
        ['Upside case, 2031E', 500, 'about 500', ''],
        ['Required at US$200m', [610, 730], '610–730', 'key']
      ], 900)},
      {id: 'exit', step: 'Exit', title: 'Exit value and net cash', unit: 'Money to all shareholders in 2031, US$ m', body: exitChart()},
      {id: 'sensitivity', step: 'Sensitivity', title: 'Users are not paying shops', unit: 'Value today that gives a 25% return, US$ m, probability-weighted', body: bars([
        ['As modelled', 72, '72', ''],
        ['Paying shops 30% lower', 59, '59', '', 'Revenue and EBITDA also 30% lower'],
        ['2024 revenue 15% too high', [35, 45], '35–45', 'muted'],
        ['Pre-money ceiling', 45, '45', 'key', 'Still holds']
      ], 90)},
      {id: 'call', step: 'Terms', field: true, title: 'Terms if the price is accepted', unit: 'US$10m of senior preferred shares, repaid once before others. About 30% a year expected.', body: `<ul class="triggers"><li><strong>Up to US$45m</strong>pre-money, for an 18% stake</li><li><strong>Up to US$55m</strong>if audited 2024 revenue is about VND 980bn</li><li><strong>Walk away</strong>if over 45% of shops leave in year one, or a shop earns less than twice what it costs to win</li></ul>
${conditions([['Audited accounts', '2024 and 2025, and why equity grew only 5%'], ['Billing records', 'Paying shops, discounts, revenue per shop'], ['Churn by cohort', 'Shops lost by signup year'], ['Cash balance', 'About two fifths of base-case exit money'], ['2021 agreement', 'Earlier investors must approve a new senior class']])}`}
    ],
    assumptions: [
      'Scenario probabilities: 30% downside, 50% base, 20% upside. Shops lost in the first year: 45%, 35%, 28%; each later year: 22%, 18%, 13%. Yearly price growth: 0%, 4%, 6%.',
      'Reverse valuation: a 25% return on US$200m needs about US$620m in 2031; even with US$150m of net cash that means about US$135m of revenue. At US$200m the expected return is about 2% a year.',
      'US$45m is less than the roughly US$52m already raised and about 80% below the 2023 figure, so earlier investors would probably refuse unless the company needs cash soon.',
      'Amounts use VND 26,000 to the US dollar; money received is after a 2% transfer tax. 2024 revenue of about US$38m is estimated from staff costs and margin.'
    ],
    sources: 'Sources: Forbes Vietnam (April 2023); EMIS; CafeBiz (October 2025); provider price lists (December 2026); VnExpress; CafeF; multiples.vc.',
    next: ['case-vinamilk-valuation.html', 'Next: Vinamilk valuation']
  });
}

/* ---------- Vinamilk valuation ---------- */
// VND per share and VND bn, from Vinamilk_3statement_DCF.xlsx (sheets Summary, Valuation range, Base).
function footballField() {
  const lo = 45, hi = 100, price = 53.2;
  const at = (v) => pct((v - lo) / (hi - lo) * 100);
  const rows = [['Discounted cash flow', 'Bear to bull', 51.2, 87.3, 72.8], ['DCF, rates moved', 'WACC and growth ±1 point, base case', 60.3, 94.2, 72.8], ['Peer price to earnings', 'Vietnam to regional median', 55.6, 69.7], ['Broker targets', 'November 2026', 68.6, 74.7]];
  return `<div class="field-chart">${rows.map(([name, note, a, b, mid]) => `<div class="ff-row"><h3>${name}<small>${note}</small></h3><div class="ff-track" ${tip(`${name}: VND ${n(a, 1)} to ${n(b, 1)} thousand a share`)}><i style="left:${at(a)}%;width:${pct(at(b) - at(a))}%"></i>${mid ? `<b style="left:${at(mid)}%"></b>` : ''}<em class="lo" style="left:${at(a)}%">${n(a, 1)}</em><em class="hi" style="left:${at(b)}%">${n(b, 1)}</em><s style="left:${at(price)}%"></s></div></div>`).join('')}
<p class="legend"><span><i class="k-price"></i>Market price 53.2</span><span><i class="k-base"></i>Base-case value 72.8</span></p></div>`;
}

function recovery() {
  const rows = [['Q1', 12935, 16149, '+25%'], ['Q2', 16725, 18847, '+13%'], ['Q3', 16953, 18465, '+9%']];
  return `<div class="conversion">${columns(rows.map(([q, before, now, g]) => [`${q}: ${g}`, [['profit', before, `${q} 2025 net revenue: VND ${n(before)}bn`], ['ocf', now, `${q} 2026 net revenue: VND ${n(now)}bn`]]]), {min: 0, max: 20500, label: 'Net revenue rose 25, 13 and 9 percent on the year in the first three quarters of 2026.'})}
<p class="legend"><span><i class="k-profit"></i>2025</span><span><i class="k-ocf"></i>2026</span></p></div>`;
}

function impliedGrowth() {
  const items = [['Bear', 'up', 2], ['Base', 'up', 2.5], ['Bull', 'up', 3], ['Share price implies', 'down', -2.2]];
  return `<div class="conversion implied">${columns(items.map(([name, cls, v]) => [name, [[cls, v, `${name}: ${v < 0 ? '−' : ''}${n(Math.abs(v), 1)}% a year after 2031`]]]), {min: -3, max: 3.6, fmt: (v) => `${n(v, 1)}%`, label: 'Terminal growth is 2.0 percent in the bear case, 2.5 in the base case and 3.0 in the bull case. The share price implies minus 2.2 percent.'})}</div>`;
}

function heatGrid() {
  const growth = ['1.5%', '2.0%', '2.5%', '3.0%', '3.5%'];
  const rows = [['9.0%', [75.0, 78.8, 83.1, 88.2, 94.2]], ['9.5%', [70.7, 73.9, 77.6, 81.9, 86.8]], ['10.0%', [66.8, 69.6, 72.8, 76.4, 80.6]], ['10.5%', [63.3, 65.8, 68.6, 71.7, 75.3]], ['11.0%', [60.3, 62.4, 64.8, 67.5, 70.6]]];
  const shade = (v) => Math.round(8 + (v - 60) / 35 * 92);
  return `<table class="heat"><caption class="sr-only">Base-case value per share, VND thousand, by WACC and terminal growth</caption><thead><tr><th scope="col">WACC \\ growth</th>${growth.map((g) => `<th scope="col">${g}</th>`).join('')}</tr></thead><tbody>${rows.map(([wacc, values]) => `<tr><th scope="row">${wacc}</th>${values.map((v, i) => `<td class="${shade(v) > 45 ? 'dark' : ''}${wacc === '10.0%' && i === 2 ? ' base' : ''}" style="--shade:${shade(v)}%">${n(v, 1)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function vinamilkValuation() {
  return page({
    file: 'case-vinamilk-valuation.html', theme: 'vnm', top: ['assets/projects/Vinamilk_valuation_report.pdf', 'PDF ↗'], primary: ['assets/projects/Vinamilk_valuation_report.pdf', 'Read the full report'], model: 'assets/projects/Vinamilk_3statement_DCF.xlsx',
    title: 'The share price assumes Vinamilk will shrink',
    description: 'Vinamilk (HOSE: VNM) equity valuation in charts: valuation range, recovery, reverse DCF, scenarios, equity bridge, sensitivity and what would change the view.',
    screens: [
      {id: 'question', step: 'Overview', field: true, title: 'The share price assumes<br>Vinamilk will shrink', unit: 'Value per share by method, VND thousand. The base case is 72.8, 37% above the close on 25 December 2026.', body: footballField()},
      {id: 'results', step: 'Results', title: 'Growth returned in 2026, then slowed', unit: 'Net revenue by quarter, VND bn, Vietnamese standards. From 2021 to 2025 it grew only 1.1% a year.', body: recovery()},
      {id: 'implied', step: 'Reverse DCF', title: 'The market still prices decline', unit: 'Cash flow growth a year after 2031. Brokers use 2.0% to 2.5%; VND 53,200 only works at −2.2%.', body: impliedGrowth()},
      {id: 'scenarios', step: 'Scenarios', title: 'Only the bear case is below the price', unit: 'Value per share, VND. Weighted 25% bear, 50% base and 25% bull, it is 71,007.', body: bigCols([['Bear', 51190, 'Sales +1.5% a year, margin 27.4%'], ['Base', 72777, 'Sales +6.4% to 4.5%, margin 28.9%'], ['Bull', 87284, 'Sales +7.5% to 6.0%, margin 30.0%']], {ref: 53200, refLabel: 'Market price 53,200', max: 100000, warn: (v) => v < 53200, unit: (v) => `VND ${n(v)} a share`})},
      {id: 'bridge', step: 'Equity bridge', title: 'From enterprise value to equity', unit: 'Base case, VND bn. The value after 2031 is 71% of enterprise value.', body: waterfall([['Enterprise value', 139724, 'total'], ['Cash and deposits', 26538], ['Dividend paid', -5225], ['Q4 2026 cash flow', 2382], ['Investments', 957], ['Borrowings', -8482], ['Minority interest', -3793], ['Equity value', 152101, 'total']], {min: 0, max: 178000})},
      {id: 'sensitivity', step: 'Sensitivity', title: 'Every point on the grid is above the price', unit: 'Base-case value per share, VND thousand. The market price is 53.2.', body: heatGrid()},
      {id: 'call', step: 'My view', field: true, title: 'What would change my view', body: `<ul class="triggers"><li><strong>+37%</strong>to the base-case value of VND 72,800</li><li><strong>8%</strong>dividend yield, VND 4,350 a share for the year</li><li><strong>VND 18tn</strong>of cash and deposits above borrowings</li></ul>
${conditions([['Margin', 'Gross margin below 27% on IFRS for two years'], ['Vietnam sales', 'Domestic revenue falls'], ['Dividend', 'The dividend is cut'], ['Capital', 'Heavy spending outside dairy']])}`}
    ],
    assumptions: [
      'WACC 10.0%: risk-free rate 4.49% (10-year government bond, 25 December 2026), beta 0.75, equity risk premium 8.13% (Damodaran, January 2026), pre-tax cost of debt 4.6%.',
      'A linked three-statement model for each scenario, 2026E to 2031E, on the IFRS basis. Free cash flow to the firm for 2027E to 2031E is discounted to 31 December 2026.',
      '2026E adds a fourth quarter grown at the third-quarter rate. 2027E and 2028E use the middle of six broker forecasts; later years are my own estimates.',
      'IFRS revenue (VND 54.2tn in 2025) is lower than net revenue on Vietnamese standards (VND 63.6tn). The risk-free rate is in VND and the risk premium is built in US dollars, which is an approximation.'
    ],
    sources: 'Sources: Vinamilk Annual Report 2025 with IFRS accounts audited by KPMG; 2026 quarterly results as reported by TCBS Research; broker reports from MBS, ACBS, Vietcap, BVSC, TCBS and eBroker; share price from VNDirect. Not affiliated with or endorsed by Vinamilk.',
    next: ['case-vinamilk-dashboard.html', 'Next: Vinamilk plan and actual']
  });
}

/* ---------- Vinamilk plan and actual ---------- */
// From Budget_vs_Actual_dashboard.xlsx (sheets Data, PBT bridge, Full year outlook, Commentary).
const QUARTERS = ['Q1 25', 'Q2 25', 'Q3 25', 'Q4 25', 'Q1 26', 'Q2 26', 'Q3 26'];

function planChart(rows, max, what, label) {
  return `<div class="cash plan">${columns(rows.map(([q, plan, actual]) => [q, [['none', plan, `${q} ${what} plan: VND ${n(plan)}bn`], ['paid', actual, `${q} ${what} actual: VND ${n(actual)}bn`]]]), {min: 0, max, label})}
<p class="legend"><span><i class="k-none"></i>Plan</span><span><i class="k-paid"></i>Actual</span></p></div>`;
}

function ratioChart(values, max, what, label, mark) {
  return `<div class="conversion ratio">${columns(QUARTERS.map((q, i) => [q, [[mark(i), values[i], `${q} ${what}: ${n(values[i], 1)}%`]]]), {min: 0, max, fmt: (v) => `${n(v, 1)}%`, label})}</div>`;
}

function vinamilkDashboard() {
  const excel = 'assets/projects/Budget_vs_Actual_dashboard.xlsx';
  return page({
    file: 'case-vinamilk-dashboard.html', theme: 'vnm', top: [excel, 'Excel ↓'], primary: [excel, 'Get the Excel dashboard'],
    title: 'Vinamilk is ahead of its 2026 plan after nine months',
    description: 'Vinamilk (HOSE: VNM) plan against actual in charts: quarterly revenue and profit, profit bridge, cost ratio, gross margin and full-year outlook.',
    screens: [
      {id: 'question', step: 'Overview', field: true, title: 'Vinamilk is ahead of plan<br>after nine months', unit: 'Net revenue by quarter of 2026 against plan, VND bn. Year to date it is 4,775 above plan. The quarterly split of the annual plan is mine.', body: planChart([['Q1', 13510, 16149], ['Q2', 17469, 18847], ['Q3', 17707, 18465]], 20500, 'revenue', 'Actual revenue was above plan in each of the first three quarters of 2026.')},
      {id: 'profit', step: 'Profit', title: 'Net profit is 25% above plan', unit: 'Net profit by quarter of 2026, VND bn. Year to date: 8,604 against a plan of 6,877.', body: `<div class="conversion">${columns([['Q1', 1657, 2458], ['Q2', 2599, 3184], ['Q3', 2621, 2962]].map(([q, plan, actual]) => [q, [['profit', plan, `${q} net profit plan: VND ${n(plan)}bn`], ['ocf', actual, `${q} net profit actual: VND ${n(actual)}bn`]]]), {min: 0, max: 3500, label: 'Net profit was above plan in each quarter.'})}
<p class="legend"><span><i class="k-profit"></i>Plan</span><span><i class="k-ocf"></i>Actual</span></p></div>`},
      {id: 'bridge', step: 'Profit bridge', title: 'Sales volume did most of the work', unit: 'Profit before tax, first nine months of 2025 to 2026, VND bn', body: waterfall([['9M 2025', 8173, 'total'], ['Higher revenue', 2838], ['Better gross margin', 580], ['Selling and admin', -1419], ['Finance and other', 435], ['9M 2026', 10607, 'total']], {min: 0, max: 13500})},
      {id: 'costs', step: 'Costs', title: 'Costs grew slower than revenue', unit: 'Selling and admin expense as a share of net revenue. It rose 12% over nine months, so it is flagged; the share fell from 25.3% to 24.8%.', body: ratioChart([27.8, 25.0, 23.8, 21.9, 25.9, 24.5, 24.0], 31, 'selling and admin to revenue', 'Selling and admin expense fell from 25.3 to 24.8 percent of revenue, nine months against nine months.', (i) => i > 3 ? 'up' : 'profit')},
      {id: 'margin', step: 'Margin', title: 'Margin slipped in the third quarter', unit: 'Gross margin by quarter. Up from 41.4% to 42.5% over nine months, but milk powder prices are rising.', body: ratioChart([40.3, 42.0, 41.8, 40.4, 42.7, 43.5, 41.4], 49, 'gross margin', 'Gross margin fell from 43.5 percent in the second quarter of 2026 to 41.4 percent in the third.', (i) => i === 6 ? 'down' : i > 3 ? 'up' : 'profit')},
      {id: 'call', step: 'Outlook', field: true, title: '2026 should finish above plan', unit: 'Nine months actual plus my fourth-quarter estimate. In 2025 Vinamilk reached 98.8% of its revenue plan.', body: `<ul class="triggers"><li><strong>VND 72.0tn</strong>revenue, 8% above the plan of 66.5tn</li><li><strong>VND 11.5tn</strong>net profit, 17% above the plan of 9.8tn</li><li><strong>Watch</strong>gross margin, which was 41.4% in the third quarter</li></ul>
${conditions([['Revenue', 'Likely to keep growing. Track domestic sales each quarter'], ['Margin', 'Milk powder prices are rising. Watch closely'], ['Spending', 'Check marketing spend if growth slows'], ['Guidance', 'Management may raise it']])}`}
    ],
    assumptions: [
      'Figures are on Vietnamese accounting standards. The 2026 plan, approved on 22 April 2026, is VND 66,477bn of revenue and VND 9,828bn of net profit.',
      'The quarterly plan is my split of the annual plan by the 2025 pattern. The company does not publish a quarterly plan.',
      'Full-year estimate: fourth-quarter revenue grows 8.9% on the fourth quarter of 2025 and net profit 1%.',
      'A line gets commentary when it moves by both VND 500bn and 5%. A positive variance helps profit.'
    ],
    sources: 'Sources: TCBS Research Q2 and Q3 2026 updates, the 2026 shareholder meeting and the Vinamilk Annual Report 2025. Not affiliated with or endorsed by Vinamilk.',
    next: ['case-pnj.html', 'Next: PNJ']
  });
}

/* ---------- Report panels on the home and projects pages ---------- */
const mini = {
  cash: () => `<div class="mini mini-cash" role="img" aria-label="Month-end cash falls from VND 1,704bn in January to minus VND 6,185bn in December 2027.">${NO_SHARES.map((v, i) => `<span class="${v < 0 ? 'neg' : ''}" style="--size:${pct(Math.abs(v) / 8000)}">${i === 0 || i === 11 ? `<em>${v < 0 ? '−' : ''}${n(Math.abs(v))}</em>` : ''}</span>`).join('')}</div>`,
  bars: (label, rows, max) => `<div class="mini mini-bars" role="img" aria-label="${label}">${rows.map(([name, lo, hi, text, cls = '']) => `<div class="mini-row ${cls}"><b>${name}</b><span><i style="left:${pct(lo / max * 100)}%;width:${pct((hi - lo) / max * 100)}%"></i></span><em>${text}</em></div>`).join('')}</div>`,
  plan: () => `<div class="mini mini-plan" role="img" aria-label="Net revenue was above plan in each of the first three quarters of 2026.">${[['Q1', 13510, 16149], ['Q2', 17469, 18847], ['Q3', 17707, 18465]].map(([q, plan, actual]) => `<div><span><i class="plan" style="height:${pct(plan / 190)}%"></i><i style="height:${pct(actual / 190)}%"><em>${n(actual)}</em></i></span><b>${q}</b></div>`).join('')}</div>`
};

function reportPanels() {
  const items = [
    {cls: 'r-pnj', brand: 'PNJ', meta: 'HOSE: PNJ', page: 'case-pnj', headline: 'Do not fund the PNJ placement before the 2026 audit',
      caption: 'Month-end cash in 2027 without new shares, VND bn', chart: mini.cash(),
      skills: ['Three-statement model', 'Scenario analysis', 'Monthly cash forecast', 'Credit memo'],
      links: [['assets/theses/PNJ_Credit_Note.pdf', 'Read the credit note ↗'], ['assets/projects/PNJ_3statement_scenario_model.xlsx', 'Get the Excel model ↓']]},
    {cls: 'r-kv', brand: 'KiotViet', meta: 'Private company', page: 'case-kiotviet', headline: 'No KiotViet deal at today’s price expectations',
      caption: 'Pre-money value, US$ m', chart: mini.bars('The pre-money ceiling is US$45m against US$200 to 300m suggested in 2023.', [['Ceiling', 0, 45, '45', 'key'], ['Suggested in 2023', 200, 300, '200–300']], 340),
      skills: ['Revenue estimate', 'Competitor pricing', 'Valuation range', 'Investment memo'],
      links: [['assets/theses/KiotViet_Growth_Brief.pdf', 'Read the memo ↗']]},
    {cls: 'r-vnm', brand: 'Vinamilk', meta: 'HOSE: VNM', page: 'case-vinamilk-valuation', headline: 'The share price assumes Vinamilk will shrink',
      caption: 'Value per share against the price, VND thousand', chart: mini.bars('Share price VND 53.2 thousand against values of 51.2 in the bear case, 72.8 in the base case and 87.3 in the bull case.', [['Share price', 0, 53.2, '53.2', 'key'], ['Bear', 0, 51.2, '51.2'], ['Base', 0, 72.8, '72.8'], ['Bull', 0, 87.3, '87.3']], 100),
      skills: ['Three-statement model', 'DCF and WACC', 'Peer multiples', 'Sensitivity analysis'],
      links: [['assets/projects/Vinamilk_valuation_report.pdf', 'Read the report ↗'], ['assets/projects/Vinamilk_3statement_DCF.xlsx', 'Get the Excel model ↓']]},
    {cls: 'r-vnm light', brand: 'Vinamilk', meta: 'HOSE: VNM', page: 'case-vinamilk-dashboard', headline: 'Vinamilk is ahead of plan after nine months',
      caption: 'Net revenue in 2026 against plan, VND bn', chart: mini.plan(),
      skills: ['Budget vs actual', 'Profit bridge', 'Cost ratio analysis', 'Excel dashboard'],
      links: [['assets/projects/Budget_vs_Actual_dashboard.xlsx', 'Get the dashboard ↓']]}
  ];
  return `<section id="finance-projects" class="reports page-width" aria-labelledby="fp-title">
<h2 id="fp-title">Finance projects</h2>
<div class="report-grid">
${items.map((r) => `<article class="report ${r.cls}">
<p class="report-co"><b>${r.brand}</b> <span>${r.meta}</span></p>
<h3><a href="${r.page}.html">${r.headline}</a></h3>
<figure><figcaption>${r.caption}</figcaption>${r.chart}</figure>
<ul class="report-skills" aria-label="Skills used">${r.skills.map((t) => `<li>${t}</li>`).join('')}</ul>
<p class="report-links"><a class="solid" href="${r.page}.html">See the charts ↗</a>${r.links.map(([href, text]) => `<a href="${href}">${text}</a>`).join('')}</p>
</article>`).join('\n')}
</div>
<p class="report-foot">Personal projects built with AI assistance. Not investment advice.</p>
</section>`;
}

const reports = [['case-pnj', pnj], ['case-kiotviet', kiotviet], ['case-vinamilk-valuation', vinamilkValuation], ['case-vinamilk-dashboard', vinamilkDashboard]];
for (const [name, build] of reports) {
  await fs.writeFile(path.join(root, 'portfolio', `${name}.html`), build());
}
for (const name of ['index', 'projects']) {
  const file = path.join(root, 'portfolio', `${name}.html`);
  const html = await fs.readFile(file, 'utf8');
  const marked = /<!-- reports:start -->[\s\S]*?<!-- reports:end -->/;
  if (!marked.test(html)) throw new Error(`${name}.html has no report panel markers`);
  await fs.writeFile(file, html.replace(marked, () => `<!-- reports:start -->${reportPanels()}<!-- reports:end -->`));
}
console.log(`Built ${reports.length} finance reports.`);
