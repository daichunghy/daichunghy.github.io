// Builds the two visual investment cases from one data source. English only, like the memos.
// Figures and wording come from the 28 December 2026 notes in portfolio/assets/theses/ and the
// PNJ model in portfolio/assets/projects/. Run: npm run build:deals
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
function page({file, theme, title, description, pdf, model, screens, assumptions, sources, next}) {
  const url = BASE + file;
  const cases = [['case-pnj', 'PNJ'], ['case-kiotviet', 'KiotViet']].map(([name, label]) => `<a href="${name}.html"${file === `${name}.html` ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  return `<!DOCTYPE html>
<html lang="en" class="deal-root">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<meta name="theme-color" content="${theme === 'pnj' ? '#1f3fb5' : '#006b4b'}"/>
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
<link rel="stylesheet" href="styles/deal-case.css?v=deal5"/>
<script type="module" src="js/deal-case.js?v=deal2"></script>
</head>
<body class="deal deal-${theme}">
<header class="top">
<a class="back" href="projects.html#finance-projects" aria-label="Back to portfolio">← <span>Portfolio</span></a>
<nav class="cases" aria-label="Investment cases">${cases}</nav>
<a class="pdf" href="assets/theses/${pdf}">PDF ↗</a>
</header>
<main>
${screens.map((s, i) => `<section class="screen${s.field ? ' field' : ''}" id="${s.id}" aria-labelledby="${s.id}-h">
<div class="screen-head">${i === 0 ? `<h1 id="${s.id}-h">${s.title}</h1>` : `<h2 id="${s.id}-h">${s.title}</h2>`}${s.unit ? `<p>${s.unit}</p>` : ''}</div>
<div class="stage">${s.body}</div>
${i === screens.length - 1 ? `<footer class="end">
<p class="end-links"><a class="solid" href="assets/theses/${pdf}">Read the full memo</a>${model ? `<a href="${model}">Get the Excel model</a>` : ''}<a href="${next[0]}">${next[1]}</a></p>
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
function columns(groups, {min, max, label}) {
  const span = max - min;
  const at = (v) => pct((v - min) / span * 100);
  return `<div class="cols" role="img" aria-label="${label}">${groups.map(([name, bars]) => `<div class="cols-group"><div class="cols-plot"><i class="cols-zero" style="bottom:${at(0)}%"></i>${bars.map(([cls, v, text]) => `<span class="cols-bar ${cls}${v < 0 ? ' neg' : ''}"><i style="bottom:${at(Math.min(0, v))}%;height:${pct(Math.abs(v) / span * 100)}%" ${tip(text)}></i><em style="${v < 0 ? `top:${pct(100 - at(v))}%` : `bottom:${at(v)}%`}">${v < 0 ? '−' : ''}${n(Math.abs(v))}</em></span>`).join('')}</div><strong>${name}</strong></div>`).join('')}</div>`;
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

function scenarioBars() {
  const max = 16500;
  const items = [['Downside', 14870, '30% probability'], ['Base', 7669, '50% probability'], ['Upside', 1352, '20% probability']];
  return `<div class="big-cols"><i class="raise" style="--at:${pct(8000 / max * 100)}"><em>Placement 8,000</em></i>${items.map(([name, need, why]) => `<div class="big-col"><span class="big-plot"><i class="${need > 8000 ? 'over' : ''}" style="height:${pct(need / max * 100)}%" ${tip(`${name}: ${bn(need)}`)}></i><em style="bottom:${pct(need / max * 100)}%">${n(need)}</em></span><strong>${name}</strong><small>${why}</small></div>`).join('')}</div>`;
}

function pnj() {
  return page({
    file: 'case-pnj.html', theme: 'pnj', pdf: 'PNJ_Credit_Note.pdf', model: 'assets/projects/PNJ_3statement_scenario_model.xlsx',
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
    file: 'case-kiotviet.html', theme: 'kv', pdf: 'KiotViet_Growth_Brief.pdf',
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
    next: ['case-pnj.html', 'Next: PNJ']
  });
}

for (const [name, build] of [['case-pnj', pnj], ['case-kiotviet', kiotviet]]) {
  await fs.writeFile(path.join(root, 'portfolio', `${name}.html`), build());
}
console.log('Built 2 investment cases.');
