// Builds the two visual investment cases from one data source. English only, like the memos.
// Figures and terms come from the PDFs in portfolio/assets/theses/. Run: npm run build:deals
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
function page({file, theme, title, description, pdf, screens, assumptions, sources, next}) {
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
<link rel="stylesheet" href="styles/deal-case.css?v=deal3"/>
<script type="module" src="js/deal-case.js?v=deal2"></script>
</head>
<body class="deal deal-${theme}">
<header class="top">
<a class="back" href="projects.html#investment-theses" aria-label="Back to portfolio">← <span>Portfolio</span></a>
<nav class="cases" aria-label="Investment cases">${cases}</nav>
<a class="pdf" href="assets/theses/${pdf}">PDF ↗</a>
</header>
<main>
${screens.map((s, i) => `<section class="screen${s.field ? ' field' : ''}" id="${s.id}" aria-labelledby="${s.id}-h">
<div class="screen-head">${i === 0 ? `<h1 id="${s.id}-h">${s.title}</h1>` : `<h2 id="${s.id}-h">${s.title}</h2>`}${s.unit ? `<p>${s.unit}</p>` : ''}</div>
<div class="stage">${s.body}</div>
${i === screens.length - 1 ? `<footer class="end">
<p class="end-links"><a class="solid" href="assets/theses/${pdf}">Read the full memo</a><a href="${next[0]}">${next[1]}</a></p>
<details><summary>Assumptions and sources</summary><ul>${assumptions.map((t) => `<li>${t}</li>`).join('')}</ul><p>${sources}</p><p>Prepared from public information to 24 December 2026, without access to management. Estimates are the author’s. Not investment advice.</p></details>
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
    const cls = kind === 'total' ? 'total' : value < 0 ? 'down' : 'up';
    const shown = kind === 'total' ? (value < 0 ? '−' + n(-value) : n(value)) : signed(value);
    return `<li class="wf-col ${cls}" style="--from:${at(lo)};--size:${pct(at(hi) - at(lo))}"><span class="wf-label">${label}</span><span class="wf-plot"><i class="wf-zero" style="--at:${at(0)}"></i>${ref === undefined ? '' : `<i class="wf-ref" style="--at:${at(ref)}"></i>`}<i class="wf-bar" ${tip(`${label}: ${shown.replace('+', '')} VND bn`)}></i><em>${shown}</em></span></li>`;
  });
  return `<ol class="wf">${cols.join('')}</ol>`;
}

/* ---------- PNJ ---------- */
// Month-end adjusted close, VND thousand, Jan 2024 to Dec 2026 (memo Exhibit 1, CafeF data).
const PRICE = [58.4, 57.7, 63.5, 61, 60.3, 61.3, 62.3, 65.6, 63.4, 61.7, 60.5, 63.7, 63.5, 61.6, 54.6, 46.7, 54.1, 54.5, 55.3, 56.1, 55.4, 62.9, 60.6, 64.6, 85.2, 81.8, 72.5, 67.8, 66.3, 63.5, 31.5, 42.6, 27.1, 16, 12.8, 12.75];

function priceChart() {
  const W = 1000, max = 90;
  const x = (i) => pct((i / (PRICE.length - 1)) * 100);
  const y = (v) => pct(100 - (v / max) * 100);
  const d = PRICE.map((v, i) => `${i ? 'L' : 'M'}${pct((i / (PRICE.length - 1)) * W)} ${y(v)}`).join('');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const hits = PRICE.map((v, i) => `<i class="hit" style="left:${x(i)}%;top:${y(v)}%" data-tip="${months[i % 12]} ${2024 + Math.floor(i / 12)}: VND ${n(v, 1)} thousand"></i>`).join('');
  const flag = (i, text, cls) => `<span class="flag ${cls}" style="left:${x(i)}%;top:${y(PRICE[i])}%"><b></b><em>${text}</em></span>`;
  return `<div class="line-chart price" role="img" aria-label="PNJ share price fell from about VND 85 thousand in early 2026 to VND 12.75 thousand in December 2026.">
<div class="yaxis">${[90, 60, 30, 0].map((v) => `<span style="top:${y(v)}%">${v}</span>`).join('')}</div>
<div class="plot">${[90, 60, 30, 0].map((v) => `<i class="grid" style="top:${y(v)}%"></i>`).join('')}
<svg viewBox="0 0 ${W} 100" preserveAspectRatio="none" aria-hidden="true"><path class="area" d="${d}L${W} 100L0 100Z"/><path class="line" d="${d}"/></svg>
${flag(30, 'Jul 2026: former laboratory director prosecuted', 'a')}
${flag(33, 'Oct 2026: placement approved by shareholders', 'b')}
<span class="end" style="top:${y(12.75)}%">12.75</span>
${hits}</div>
<div class="xaxis"><span>2024</span><span>2025</span><span>2026</span></div>
</div>`;
}

function scenarioBars() {
  const max = 16000;
  const items = [
    ['Downside', 14700, '90% redemption rate'],
    ['Base', 9550, '80% redemption rate'],
    ['Upside', 3300, '60% redemption rate']
  ];
  return `<div class="big-cols"><i class="raise" style="--at:${pct(8000 / max * 100)}"><em>Placement 8,000</em></i>${items.map(([name, need, why]) => `<div class="big-col"><span class="big-plot"><i class="${need > 8000 ? 'over' : ''}" style="height:${pct(need / max * 100)}%" ${tip(`${name}: ${bn(need)}`)}></i><em style="bottom:${pct(need / max * 100)}%">${n(need)}</em></span><strong>${name}</strong><small>${why}</small></div>`).join('')}</div>`;
}

function coverChart() {
  const max = 8800;
  const w = (v) => pct(v / max * 100);
  const banks = 'Bank borrowings', pay = 'Other secured payables', bond = 'Convertible bond';
  const rows = [
    ['October 2026', 4800, [['bank', banks, 3700], ['pay', pay, 2000], ['bond', bond, 2500]], 'No residual value for the bond', 'bad'],
    ['Base case, 2028E', 4950, [['bank', banks, 4200], ['bond', bond, 2500]], 'Bond recovery 96%, incl. other assets', 'ok'],
    ['Downside, 2027E', 4450, [['bank', banks, 4450], ['bond', bond, 2500]], 'Bond recovery 32%, other assets only', 'bad']
  ];
  return `<div class="cover">${rows.map(([name, gold, claims, result, tone]) => `<div class="cover-row"><h3>${name}</h3><div class="cover-bars">
<div class="cover-bar gold" style="width:${w(gold)}%" ${tip(`Gold inventory, liquidation value: ${bn(gold)}`)}><span>Gold ${n(gold)}</span></div>
<div class="cover-claims">${claims.map(([cls, label, v]) => `<div class="cover-bar ${cls}" style="width:${w(v)}%" ${tip(`${label}: ${bn(v)}`)}><span>${n(v)}</span></div>`).join('')}</div>
<i class="cover-line" style="left:${w(gold)}%"></i></div><p class="verdict-tag ${tone}">${result}</p></div>`).join('')}
<p class="legend"><span><i class="gold"></i>Gold inventory, liquidation value</span><span><i class="bank"></i>${banks}</span><span><i class="pay"></i>${pay}</span><span><i class="bond"></i>${bond}</span></p></div>`;
}

function irrChart() {
  const at = (v) => pct((v + 100) / 150 * 100);
  const rows = [
    ['Placement at VND 14,545', [-100, 15, 30], 11, 25, 'Decline', 'bad', 'navy'],
    ['Convertible, second-ranking pledge', [-68, 25, 41], 20, 20, 'Do not offer', 'bad', 'gold'],
    ['First-ranking pledge, VND 8,000bn raise', [-2, -1, 41], 17, 20, 'Do not offer', 'bad', 'gold'],
    ['First-ranking pledge, VND 10,500bn raise', [-2, 23, 37], 24, 20, 'Reassess', 'ok', 'gold']
  ];
  const sc = ['Downside', 'Base', 'Upside'];
  const minus = (v) => (v < 0 ? '−' : '') + n(Math.abs(v));
  return `<div class="irr">${rows.map(([name, pts, w, req, verdict, tone, color]) => `<div class="irr-row"><h3>${name}</h3><div class="irr-track ${color}">
<i class="irr-zero" style="left:${at(0)}%"></i><i class="irr-span" style="left:${at(Math.min(...pts))}%;width:${pct(at(Math.max(...pts)) - at(Math.min(...pts)))}%"></i>
${pts.map((v, i) => `<i class="irr-dot" style="left:${at(v)}%" ${tip(`${sc[i]} IRR: ${i === 0 ? '' : '≈ '}${minus(v)}%`)}></i>`).join('')}
<i class="irr-req" style="left:${at(req)}%" ${tip(`Required return: ${req}%`)}></i>
<i class="irr-main" style="left:${at(w)}%" ${tip(`Probability-weighted IRR: ${w}%`)}><em>${w}%</em></i>
</div><p class="verdict-tag ${tone}">${verdict}</p></div>`).join('')}
<div class="irr-axis">${[-100, -50, 0, 25].map((v) => `<span style="left:${at(v)}%">${minus(v)}%</span>`).join('')}</div>
<p class="legend"><span><i class="dot-main"></i>Probability-weighted IRR</span><span><i class="dot-open"></i>Downside, base, upside</span><span><i class="tick"></i>Required return</span></p></div>`;
}

function pnj() {
  const conditions = [
    ['8 Feb 2027', 'In-kind programme closes', 'Acceptance of at least 30% of commitments'],
    ['By 29 Mar 2027', 'Bank maturities', 'Facilities committed to 2029; gold inventory released'],
    ['Mar 2027', 'FY2026 audited accounts', 'Unqualified opinion; liabilities within 5.0x equity'],
    ['To Apr 2027', 'Retail sales run-rate', 'About VND 1,400bn a month'],
    ['Apr 2027', 'Investment decision', 'VND 8,000bn of third-party equity committed']
  ];
  return page({
    file: 'case-pnj.html', theme: 'pnj', pdf: 'PNJ_Credit_Note.pdf',
    title: 'PNJ’s VND 8,000bn recapitalisation',
    description: 'Special situations credit note on PNJ in charts: cash conversion, funding requirement, collateral coverage, IRR and conditions precedent.',
    screens: [
      {id: 'question', step: 'Overview', field: true, title: 'PNJ’s VND&nbsp;8,000bn<br>recapitalisation', unit: 'Share price, VND thousand (adjusted, month-end)', body: priceChart()},
      {id: 'cash', step: 'Cash flow', title: 'Weak cash conversion', unit: 'Bridge from net profit to funding shortfall, FY2021–25 cumulative, VND bn', body: waterfall([['Net profit', 9752, 'total'], ['Inventory build-up', -9335], ['Depreciation and other', 571], ['Operating cash flow', 988, 'total'], ['Capital expenditure', -403], ['Dividends paid', -2755], ['Funding shortfall', -2170, 'total']], {min: -2600, max: 10400})},
      {id: 'gap', step: 'Funding', title: 'Funding requirement exceeds the placement', unit: 'Funding requirement to end-2027 before new capital, VND bn', body: views('gap', [
        ['By scenario', scenarioBars()],
        ['Base case bridge', waterfall([['Customer claims, net of resale', 6500], ['Repayment of borrowings', 4300], ['Capex and minimum cash', 1150], ['Unrecovered inventory', 1700], ['Operating cash before claims', -2550], ['Opening cash', -1550], ['Funding requirement', 9550, 'total']], {min: 0, max: 15000, ref: 8000})]
      ])},
      {id: 'gold', step: 'Collateral', title: 'Collateral coverage and recovery', unit: 'Liquidation value of gold inventory against secured claims, VND bn', body: coverChart()},
      {id: 'return', step: 'Returns', title: 'IRR against required return', unit: 'IRR to 2031 by scenario and structure', body: irrChart()},
      {id: 'call', step: 'Recommendation', field: true, title: 'No commitment before the FY2026 audit', unit: 'Conditions precedent', body: `<ol class="timeline">${conditions.map(([date, milestone, need]) => `<li><time>${date}</time><p><strong>${milestone}</strong>${need}</p></li>`).join('')}</ol>`}
    ],
    assumptions: [
      'Scenario probabilities: 30% downside, 50% base, 20% upside.',
      'Banks lend no more than 80% of gold inventory value; bond recovery includes other assets.',
      'Terms for reassessment: VND 10,500bn total capital raise, including a VND 2,500bn four-year secured convertible bond with a 12% annual cash coupon, a VND 13,060 conversion price and a first-ranking pledge over at least VND 3,750bn of gold inventory (1.5x cover).',
      'Returns are after 2% transaction costs. IRR values marked “≈” are read from the memo’s exhibit.',
      'Police confirmed in August 2026 that PNJ’s imports were lawful; the repurchase undertakings remain.'
    ],
    sources: 'Sources: PNJ audited and quarterly statements and Q3 2026 update; VnEconomy, DNSE, VietnamBiz, Vietstock, 24HMoney, CafeF, VnExpress; Vietcap, MBS, Pinetree; Yahoo Finance; Decree 200/2026.',
    next: ['case-kiotviet.html', 'Next: KiotViet']
  });
}

/* ---------- KiotViet ---------- */
function priceMax() {
  const at = (v) => pct(v / 320 * 100);
  const points = [[16, 'Downside', 'lo first'], [65, 'Base', 'hi'], [175, 'Upside', 'lo']];
  return `<div class="nline" role="img" aria-label="Entry value for a 25 percent IRR: US$16m downside, US$65m base, US$175m upside, US$72m probability-weighted. Proposed pre-money ceiling US$45m. The 2023 indicated valuation was US$200 to 300m.">
<div class="nline-track">
<span class="band" style="left:${at(200)}%;width:${pct(at(300) - at(200))}%"><em>2023 indicated<br>valuation<br>US$200–300m</em></span>
<span class="ceiling" style="left:${at(45)}%" ${tip('Proposed pre-money ceiling: US$45m')}><em>Pre-money<br>ceiling US$45m</em></span>
${points.map(([v, label, cls]) => `<span class="pt ${cls}" style="left:${at(v)}%" ${tip(`${label}: ${usd(v)}`)}><b></b><em>${label} ${v}</em></span>`).join('')}
<span class="wavg" style="left:${at(72)}%" ${tip(`Probability-weighted: ${usd(72)}`)}></span>
</div>
<div class="nline-axis">${[0, 100, 200, 300].map((v) => `<span style="left:${at(v)}%">${v}</span>`).join('')}</div>
</div>`;
}

function marketChart() {
  const at = (v) => pct(v / 180 * 100);
  const rows = [['KiotViet revenue, 2026E', 35, 60, 'us'], ['Serviceable market, 2026E', 110, 130, ''], ['Serviceable market, 2031E', 140, 160, '']];
  return `<div class="ranges">${rows.map(([name, lo, hi, cls]) => `<div class="range-row ${cls}"><h3>${name}</h3><div class="range-track" ${tip(`${name}: US$${lo}–${hi}m`)}><i style="width:${at(lo)}%"></i><u style="left:${at(lo)}%;width:${pct(at(hi) - at(lo))}%"></u><em style="left:${at(hi)}%">${lo}–${hi}</em></div></div>`).join('')}</div>`;
}

function priceLadder() {
  const at = (v) => pct(v / 520 * 100);
  const rows = [['KiotViet', 270, 490, '270–490k', 'us'], ['Viettel, VNPT', 59, 100, '59–100k', ''], ['MISA eShop', 0, 0, 'Free under VND 1bn annual sales', ''], ['Sapo', 0, 0, 'Free for two years', ''], ['Sổ Bán Hàng', 0, 0, 'Free with QR payments', ''], ['POS365', 0, 0, 'Free to end-2028', '']];
  return `<div class="ranges ladder">${rows.map(([name, lo, hi, label, cls]) => `<div class="range-row ${cls}"><h3>${name}</h3><div class="range-track" ${tip(`${name}: ${label}${hi ? ' VND a month' : ''}`)}>${hi ? `<u style="left:${at(lo)}%;width:${pct(at(hi) - at(lo))}%"></u>` : '<b></b>'}<em style="left:${hi ? at(hi) : 0}%">${label}</em></div></div>`).join('')}</div>`;
}

function growthChart() {
  const years = [2025, 2026, 2027, 2028, 2029, 2030, 2031];
  const add = [105, 95, 85, 80, 80, 80, 80], churn = [61, 73, 76, 76, 76, 76, 77], net = [44, 22, 9, 4, 4, 4, 3];
  return `<div class="growth">${years.map((y, i) => `<div class="growth-col" ${tip(`${y}: ${add[i]}k gross additions, ${churn[i]}k churned, net +${net[i]}k`)}><strong>+${net[i]}</strong><span class="g-up"><i style="height:${pct(add[i] / 105 * 100)}%"><em>${add[i]}</em></i></span><span class="g-down"><i style="height:${pct(churn[i] / 105 * 100)}%"><em>${churn[i]}</em></i></span><small>${y}</small></div>`).join('')}</div>
<p class="legend"><span><i class="k-add"></i>Gross additions</span><span><i class="k-churn"></i>Churned merchants</span><span><b>+</b>Net additions</span></p>`;
}

function unitChart() {
  const series = [['Upside', 'up', [0, .93, 1.6, 2.19, 2.7, 3.14], 'churn 28%, then 13%'], ['Base', 'base', [0, .83, 1.38, 1.82, 2.18, 2.48], 'churn 35%, then 18%'], ['Downside', 'down', [0, .65, 1.01, 1.29, 1.5, 1.68], 'churn 45%, then 22%']];
  const max = 3.5;
  const x = (i) => i * 20, y = (v) => pct(100 - v / max * 100);
  return `<div class="line-chart unit" role="img" aria-label="Cumulative gross profit per merchant passes customer acquisition cost in year two and reaches 1.7 to 3.1 times by year five.">
<div class="yaxis">${[3, 2, 1, 0].map((v) => `<span style="top:${y(v)}%">${v}x</span>`).join('')}</div>
<div class="plot">${[3, 2, 0].map((v) => `<i class="grid" style="top:${y(v)}%"></i>`).join('')}<i class="breakeven" style="top:${y(1)}%"><em>CAC recovered</em></i>
<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${series.map(([, cls, v]) => `<path class="line ${cls}" d="${v.map((q, i) => `${i ? 'L' : 'M'}${x(i)} ${y(q)}`).join('')}"/>`).join('')}</svg>
${series.map(([name, cls, v, note]) => v.slice(1).map((q, i) => `<i class="mark ${cls}" style="left:${x(i + 1)}%;top:${y(q)}%" ${tip(`${name}, year ${i + 1}: ${n(q, 1)}x CAC`)}></i>`).join('') + `<span class="end-label" style="top:${y(v[5])}%"><b>${name} ${n(v[5], 1)}x</b><small>${note}</small></span>`).join('')}
</div>
<div class="xaxis">${[0, 1, 2, 3, 4, 5].map((i) => `<span style="left:${i * 20}%">${i}</span>`).join('')}</div>
<p class="axis-title">Years since acquisition</p>
</div>`;
}

function scaleChart() {
  const X = 1000, Y = 650;
  const x = (v) => pct(v / X * 100), y = (v) => pct(100 - v / Y * 100);
  const need = (m) => 135e6 * 26000 / (m * 1000 * 12) / 1000; // ARPU (VND thousand) that gives US$135m
  const curve = [];
  for (let m = 450; m <= X; m += 10) curve.push(`${curve.length ? 'L' : 'M'}${x(m)} ${y(need(m))}`);
  const points = [['Downside 2031E', 185, 315, 'model low'], ['2026E', 330, 334, 'model'], ['Base 2031E', 355, 415, 'model left above'], ['Upside 2031E', 500, 486, 'model left above'], ['610k', 610, 480, 'need above'], ['730k', 730, 401, 'need above']];
  return `<div class="line-chart scale">
<div class="yaxis">${[600, 400, 200, 0].map((v) => `<span style="top:${y(v)}%">${v}</span>`).join('')}</div>
<div class="plot">${[600, 400, 200, 0].map((v) => `<i class="grid" style="top:${y(v)}%"></i>`).join('')}
<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="zone" d="${curve.join('')}L100 0L${x(450)} 0Z"/><path class="line need" d="${curve.join('')}"/></svg>
<i class="market" style="left:${x(640)}%"><em>640,000 household businesses subject to e-invoicing</em></i>
<span class="zone-label">Supports a US$200m entry</span>
${points.map(([label, m, a, cls]) => `<span class="pt ${cls}" style="left:${x(m)}%;top:${y(a)}%" ${tip(`${label}: ${n(m)}k paying merchants at VND ${n(a)}k monthly ARPU`)}><b></b><em>${label}</em></span>`).join('')}
<span class="pt you" style="left:${x(355)}%;top:${y(415)}%" data-you hidden><b></b></span>
</div>
<div class="xaxis">${[0, 200, 400, 600, 800, 1000].map((v) => `<span style="left:${x(v)}%">${n(v)}</span>`).join('')}</div>
<p class="axis-title">Paying merchants, thousand (horizontal); monthly ARPU, VND thousand (vertical)</p>
</div>
<div class="sim" data-sim data-unit="US$%m" data-yes="Supports a US$200m entry" data-no="Below the US$135m required" data-locale="en-US" hidden>
<p class="sim-title">Sensitivity</p>
<label>Paying merchants, thousand <output data-out="m">355</output><input type="range" min="100" max="900" step="5" value="355" data-in="m"></label>
<label>Monthly ARPU, VND thousand <output data-out="a">415</output><input type="range" min="200" max="600" step="5" value="415" data-in="a"></label>
<p class="sim-result" aria-live="polite">2031E revenue: <strong data-rev></strong> <span data-judge></span></p>
</div>`;
}

function exitChart() {
  const max = 540;
  const rows = [['Downside', 50, [10, 40, 0]], ['Base', 200, [36, 0, 162]], ['Upside', 535, [97, 0, 436]]];
  const cls = ['mine', 'old', 'ord'], names = ['New investor', 'Existing preferred', 'Ordinary shares'];
  return `<div class="exit">${rows.map(([name, total, parts]) => `<div class="exit-row"><h3>${name}<small>Exit equity ${usd(total)}</small></h3><div class="exit-bar">${parts.map((v, i) => v ? `<i class="${cls[i]}" style="width:${pct(v / max * 100)}%" ${tip(`${name}, ${names[i]}: ${usd(v)}`)}></i>` : '').join('')}</div><p><strong>${usd(parts[0])}</strong> <small>${n(parts[0] / 10, 1)}x MOIC on US$10m</small></p></div>`).join('')}
<p class="legend">${names.map((label, i) => `<span><i class="${cls[i]}"></i>${label}</span>`).join('')}</p></div>`;
}

function kiotviet() {
  const items = [['Revenue, margin', 'Audited FY2024–25 accounts'], ['Paying merchants', 'Billing records'], ['ARPU', 'Net ARPU by merchant'], ['Retention', 'Cohort retention data'], ['Headcount', 'Payroll by function'], ['Capital raised', '2021 shareholders’ agreement']];
  return page({
    file: 'case-kiotviet.html', theme: 'kv', pdf: 'KiotViet_Growth_Brief.pdf',
    title: 'KiotViet minority growth investment',
    description: 'Investment memorandum on KiotViet in charts: serviceable market, churn, unit economics, reverse valuation and exit waterfall.',
    screens: [
      {id: 'question', step: 'Overview', field: true, title: 'KiotViet minority<br>growth investment', unit: 'Entry value for a 25% IRR, US$ m. The diamond is the probability-weighted value, 72.', body: priceMax()},
      {id: 'market', step: 'Market', title: 'Serviceable market and entry-tier pricing', body: views('market', [
        ['Revenue, US$ m', marketChart()],
        ['Entry-tier pricing, VND', priceLadder()]
      ])},
      {id: 'growth', step: 'Growth', title: 'Churn offsets new acquisitions from 2027', unit: 'Paying merchants added and churned, base case, thousand', body: growthChart()},
      {id: 'unit', step: 'Unit economics', title: 'CAC payback in the second year', unit: 'Cumulative gross profit per merchant as a multiple of CAC', body: unitChart()},
      {id: 'scale', step: 'Reverse valuation', title: 'Reverse valuation of a US$200m entry', unit: 'Scale needed for US$135m of 2031E revenue', body: scaleChart()},
      {id: 'exit', step: 'Exit', title: 'Exit waterfall', unit: '2031E equity proceeds for US$10m at US$45m pre-money, US$ m', body: exitChart()},
      {id: 'call', step: 'Recommendation', field: true, title: 'Proceed to confirmatory diligence', unit: 'US$10m for 18%, senior preferred, 1x non-participating', body: `<ul class="triggers"><li><strong>Up to US$45m</strong>pre-money entry valuation</li><li><strong>Up to US$55m</strong>if audited accounts confirm FY2024 revenue of about VND 980bn</li><li><strong>Withdraw</strong>if first-year churn exceeds 45% or LTV/CAC falls below 2.0x</li></ul>
<ul class="timeline">${items.map(([metric, item]) => `<li><b>${metric}</b><p>${item}</p></li>`).join('')}</ul>`}
    ],
    assumptions: [
      'Scenario probabilities: 30% downside, 50% base, 20% upside. Churn in the first year, then each later year: 45% and 22%, 35% and 18%, 28% and 13%.',
      'Reverse valuation: a 25% IRR on a US$200m entry needs US$620m exit equity, or US$45m EBITDA at 10.5x with US$150m net cash, which is US$135m revenue at a 34% margin. Converted at VND 26,000 per US$.',
      'A US$200m entry equates to 14x 2026E EV/EBITDA, against 10.5x for listed peer TOTVS, and an expected IRR of about 2%.',
      'Exit waterfall assumes US$52m of existing 1x preference, converting to ordinary shares in the base and upside cases.',
      'At the US$45m ceiling: 2x 2026E EV/EBITDA net of cash; expected IRR about 30% against a 25% target.',
      'FY2024 revenue of about VND 980bn is an estimate; the company does not publish accounts.'
    ],
    sources: 'Sources: Forbes Vietnam (April 2023); EMIS; CafeBiz (October 2025); Cong An Da Nang (May 2026); Doanh Nghiep Hoi Nhap (July 2026); VnExpress; CafeF; provider price lists; multiples.vc.',
    next: ['case-pnj.html', 'Next: PNJ']
  });
}

for (const [name, build] of [['case-pnj', pnj], ['case-kiotviet', kiotviet]]) {
  await fs.writeFile(path.join(root, 'portfolio', `${name}.html`), build());
}
console.log('Built 2 investment cases.');
