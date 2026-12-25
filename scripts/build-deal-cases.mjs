// Builds the two visual investment cases (English and Vietnamese) from one data source.
// Figures come from the PDFs in portfolio/assets/theses/. Run: npm run build:deals
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'https://daichunghy.github.io/portfolio/';
let lang = 'en';
const T = (en, vi) => (lang === 'vi' ? vi : en);
const n = (v, d = 0) => new Intl.NumberFormat(lang === 'vi' ? 'vi-VN' : 'en-US', {minimumFractionDigits: d, maximumFractionDigits: d}).format(v);
const signed = (v) => (v < 0 ? '−' : '+') + n(Math.abs(v));
const pct = (v) => Math.round(v * 1000) / 1000;
const tip = (text) => `data-tip="${text.replaceAll('"', '&quot;')}" tabindex="0"`;
const bn = (v) => T(`VND ${n(v)}bn`, `${n(v)} tỷ đồng`);
const usd = (v) => T(`US$${n(v)}m`, `${n(v)} triệu USD`);

/* ---------- shared layout: one screen, one idea ---------- */
function page({file, theme, title, description, pdf, screens, assumptions, sources, next}) {
  const viName = file.replace('.html', '.vi.html');
  const url = BASE + (lang === 'vi' ? viName : file);
  const projects = T('projects.html', 'projects.vi.html');
  const other = (name) => T(`${name}.html`, `${name}.vi.html`);
  const cases = [['case-pnj', 'PNJ'], ['case-kiotviet', 'KiotViet']].map(([name, label]) => `<a href="${other(name)}"${file === `${name}.html` ? ' aria-current="page"' : ''}>${label}</a>`).join('');
  return `<!DOCTYPE html>
<html lang="${lang}" class="deal-root">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<meta name="theme-color" content="${theme === 'pnj' ? '#1f3fb5' : '#006b4b'}"/>
<title>${title} | ${T('Dai Chung Hy', 'Đái Chung Hy')}</title>
<meta name="description" content="${description}"/>
<meta property="og:type" content="article"/>
<meta property="og:site_name" content="Dai Chung Hy | Đái Chung Hy"/>
<meta property="og:title" content="${title}"/>
<meta property="og:description" content="${description}"/>
<meta property="og:url" content="${url}"/>
<meta property="og:image" content="${BASE}assets/og-portfolio-card.jpg"/>
<meta name="twitter:card" content="summary_large_image"/>
<meta property="og:locale" content="${T('en_US', 'vi_VN')}"/>
<link rel="canonical" href="${url}"/>
<link rel="alternate" hreflang="en" href="${BASE + file}"/>
<link rel="alternate" hreflang="vi" href="${BASE + viName}"/>
<link rel="alternate" hreflang="x-default" href="${BASE + file}"/>
<link rel="icon" href="assets/favicon.svg"/>
<link rel="stylesheet" href="styles/deal-case.css?v=deal2"/>
<script type="module" src="js/deal-case.js?v=deal2"></script>
</head>
<body class="deal deal-${theme}">
<header class="top">
<a class="back" href="${projects}#investment-theses" aria-label="${T('Back to portfolio', 'Về portfolio')}">← <span>Portfolio</span></a>
<nav class="cases" aria-label="${T('Investment cases', 'Hồ sơ đầu tư')}">${cases}</nav>
<a class="pdf" href="assets/theses/${pdf}">PDF ↗</a>
<nav class="locale-switcher" data-locale-switcher aria-label="${T('Language', 'Ngôn ngữ')}"><a data-locale-link href="${viName}" lang="vi" hreflang="vi" aria-label="VI — Tiếng Việt"${lang === 'vi' ? ' aria-current="page"' : ''}>VI</a><a data-locale-link href="${file}" lang="en" hreflang="en" aria-label="EN — English"${lang === 'en' ? ' aria-current="page"' : ''}>EN</a></nav>
</header>
<main>
${screens.map((s, i) => `<section class="screen${s.field ? ' field' : ''}" id="${s.id}" aria-labelledby="${s.id}-h">
<div class="screen-head">${i === 0 ? `<h1 id="${s.id}-h">${s.title}</h1>` : `<h2 id="${s.id}-h">${s.title}</h2>`}${s.unit ? `<p>${s.unit}</p>` : ''}</div>
<div class="stage">${s.body}</div>
${i === screens.length - 1 ? `<footer class="end">
<p class="end-links"><a class="solid" href="assets/theses/${pdf}">${T('Read the full memo', 'Đọc bản đầy đủ')}</a><a href="${next[0]}">${next[1]}</a></p>
<details><summary>${T('Assumptions and sources', 'Giả định và nguồn')}</summary><ul>${assumptions.map((t) => `<li>${t}</li>`).join('')}</ul><p>${sources}</p><p>${T('Public information only, to 24 December 2026, without access to management. Estimates are mine. Not investment advice.', 'Chỉ dùng thông tin công khai đến 24/12/2026, không tiếp cận ban lãnh đạo. Ước tính là của tác giả. Không phải khuyến nghị đầu tư.')}</p></details>
</footer>` : ''}
</section>`).join('\n')}
</main>
<nav class="steps" aria-label="${T('Sections', 'Các phần')}">${screens.map((s, i) => `<a href="#${s.id}"${i === 0 ? ' aria-current="true"' : ''}><span>${s.step}</span></a>`).join('')}</nav>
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
    return `<li class="wf-col ${cls}" style="--from:${at(lo)};--size:${pct(at(hi) - at(lo))}"><span class="wf-label">${label}</span><span class="wf-plot"><i class="wf-zero" style="--at:${at(0)}"></i>${ref === undefined ? '' : `<i class="wf-ref" style="--at:${at(ref)}"></i>`}<i class="wf-bar" ${tip(`${label}: ${shown.replace('+', '')} ${T('VND bn', 'tỷ đồng')}`)}></i><em>${shown}</em></span></li>`;
  });
  return `<ol class="wf">${cols.join('')}</ol>`;
}

/* ---------- PNJ ---------- */
// Month-end adjusted close, VND thousand, Jan 2024 to Dec 2026 (memo Exhibit 1, CafeF data).
const PRICE = [58.4, 57.7, 63.5, 61, 60.3, 61.3, 62.3, 65.6, 63.4, 61.7, 60.5, 63.7, 63.5, 61.6, 54.6, 46.7, 54.1, 54.5, 55.3, 56.1, 55.4, 62.9, 60.6, 64.6, 85.2, 81.8, 72.5, 67.8, 66.3, 63.5, 31.5, 42.6, 27.1, 16, 12.8, 12.75];

function priceChart() {
  const W = 1000, H = 100, max = 90;
  const x = (i) => pct((i / (PRICE.length - 1)) * 100);
  const y = (v) => pct(100 - (v / max) * 100);
  const d = PRICE.map((v, i) => `${i ? 'L' : 'M'}${pct((i / (PRICE.length - 1)) * W)} ${y(v)}`).join('');
  const months = T(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12']);
  const hits = PRICE.map((v, i) => `<i class="hit" style="left:${x(i)}%;top:${y(v)}%" data-tip="${months[i % 12]} ${2024 + Math.floor(i / 12)}: ${n(v, 1)} ${T('VND thousand', 'nghìn đồng')}"></i>`).join('');
  const flag = (i, text, cls) => `<span class="flag ${cls}" style="left:${x(i)}%;top:${y(PRICE[i])}%"><b></b><em>${text}</em></span>`;
  return `<div class="line-chart price" role="img" aria-label="${T('PNJ share price fell from about VND 85 thousand in early 2026 to VND 12.75 thousand in December 2026.', 'Giá cổ phiếu PNJ giảm từ khoảng 85 nghìn đồng đầu năm 2026 còn 12,75 nghìn đồng vào tháng 12/2026.')}">
<div class="yaxis">${[90, 60, 30, 0].map((v) => `<span style="top:${y(v)}%">${v}</span>`).join('')}</div>
<div class="plot">${[90, 60, 30, 0].map((v) => `<i class="grid" style="top:${y(v)}%"></i>`).join('')}
<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="area" d="${d}L${W} 100L0 100Z"/><path class="line" d="${d}"/></svg>
${flag(30, T('Jul 2026: lab director prosecuted', 'T7/2026: khởi tố giám đốc phòng giám định'), 'a')}
${flag(33, T('Oct: VND 8,000bn placement approved', 'T10: duyệt phát hành 8.000 tỷ'), 'b')}
<span class="end" style="top:${y(12.75)}%">${n(12.75, 2)}</span>
${hits}</div>
<div class="xaxis"><span>2024</span><span>2025</span><span>2026</span></div>
</div>`;
}

function scenarioBars() {
  const max = 16000;
  const items = [
    [T('Downside', 'Xấu'), 14700, T('90% ask for cash', '90% đòi tiền mặt')],
    [T('Base', 'Cơ sở'), 9550, T('80% ask for cash', '80% đòi tiền mặt')],
    [T('Upside', 'Tốt'), 3300, T('60% ask for cash', '60% đòi tiền mặt')]
  ];
  return `<div class="big-cols"><i class="raise" style="--at:${pct(8000 / max * 100)}"><em>${T('Raising 8,000', 'Huy động 8.000')}</em></i>${items.map(([name, need, why]) => `<div class="big-col"><span class="big-plot"><i class="${need > 8000 ? 'over' : ''}" style="height:${pct(need / max * 100)}%" ${tip(`${name}: ${bn(need)}`)}></i><em style="bottom:${pct(need / max * 100)}%">${n(need)}</em></span><strong>${name}</strong><small>${why}</small></div>`).join('')}</div>`;
}

function coverChart() {
  const max = 8800;
  const w = (v) => pct(v / max * 100);
  const banks = T('Banks', 'Ngân hàng'), pay = T('Other secured', 'Nợ bảo đảm khác'), bond = T('New bond', 'Trái phiếu mới');
  const rows = [
    [T('Today', 'Hiện nay'), 4800, [['bank', banks, 3700], ['pay', pay, 2000], ['bond', bond, 2500]], T('Bond: nothing left', 'Trái phiếu: không còn gì'), 'bad'],
    [T('Base case, 2028', 'Cơ sở, 2028'), 4950, [['bank', banks, 4200], ['bond', bond, 2500]], T('Bond recovers 96%', 'Trái phiếu thu hồi 96%'), 'ok'],
    [T('Downside, 2027', 'Kịch bản xấu, 2027'), 4450, [['bank', banks, 4450], ['bond', bond, 2500]], T('Bond recovers 32%', 'Trái phiếu thu hồi 32%'), 'bad']
  ];
  return `<div class="cover">${rows.map(([name, gold, claims, result, tone]) => `<div class="cover-row"><h3>${name}</h3><div class="cover-bars">
<div class="cover-bar gold" style="width:${w(gold)}%" ${tip(`${T('Gold inventory, liquidation value', 'Vàng tồn kho, giá trị thanh lý')}: ${bn(gold)}`)}><span>${T('Gold', 'Vàng')} ${n(gold)}</span></div>
<div class="cover-claims">${claims.map(([cls, label, v]) => `<div class="cover-bar ${cls}" style="width:${w(v)}%" ${tip(`${label}: ${bn(v)}`)}><span>${n(v)}</span></div>`).join('')}</div>
<i class="cover-line" style="left:${w(gold)}%"></i></div><p class="verdict-tag ${tone}">${result}</p></div>`).join('')}
<p class="legend"><span><i class="gold"></i>${T('Gold that can be sold', 'Vàng có thể thanh lý')}</span><span><i class="bank"></i>${banks}</span><span><i class="pay"></i>${pay}</span><span><i class="bond"></i>${bond}</span></p></div>`;
}

function irrChart() {
  const at = (v) => pct((v + 100) / 150 * 100);
  const rows = [
    [T('Buy shares', 'Mua cổ phiếu'), [-100, 15, 30], 11, 25, T('Decline', 'Từ chối'), 'bad', 'navy'],
    [T('Bond, second in line', 'Trái phiếu hạng hai'), [-68, 25, 41], 20, 20, T('Do not offer', 'Không chào'), 'bad', 'gold'],
    [T('Bond, first in line, raise 8,000', 'Hạng nhất, huy động 8.000'), [-2, -1, 41], 17, 20, T('Do not offer', 'Không chào'), 'bad', 'gold'],
    [T('Bond, first in line, raise 10,500', 'Hạng nhất, huy động 10.500'), [-2, 23, 37], 24, 20, T('Reassess', 'Xem xét lại'), 'ok', 'gold']
  ];
  const sc = [T('Downside', 'Xấu'), T('Base', 'Cơ sở'), T('Upside', 'Tốt')];
  const minus = (v) => (v < 0 ? '−' : '') + n(Math.abs(v));
  return `<div class="irr">${rows.map(([name, pts, w, req, verdict, tone, color]) => `<div class="irr-row"><h3>${name}</h3><div class="irr-track ${color}">
<i class="irr-zero" style="left:${at(0)}%"></i><i class="irr-span" style="left:${at(Math.min(...pts))}%;width:${pct(at(Math.max(...pts)) - at(Math.min(...pts)))}%"></i>
${pts.map((v, i) => `<i class="irr-dot" style="left:${at(v)}%" ${tip(`${sc[i]}: ${i === 0 ? '' : '≈ '}${minus(v)}%`)}></i>`).join('')}
<i class="irr-req" style="left:${at(req)}%" ${tip(`${T('Required return', 'Lợi suất yêu cầu')}: ${req}%`)}></i>
<i class="irr-main" style="left:${at(w)}%" ${tip(`${T('Probability-weighted', 'Bình quân theo xác suất')}: ${w}%`)}><em>${w}%</em></i>
</div><p class="verdict-tag ${tone}">${verdict}</p></div>`).join('')}
<div class="irr-axis">${[-100, -50, 0, 25].map((v) => `<span style="left:${at(v)}%">${minus(v)}%</span>`).join('')}</div>
<p class="legend"><span><i class="dot-main"></i>${T('Probability-weighted', 'Bình quân theo xác suất')}</span><span><i class="dot-open"></i>${T('Downside, base, upside', 'Xấu, cơ sở, tốt')}</span><span><i class="tick"></i>${T('Required return', 'Lợi suất yêu cầu')}</span></p></div>`;
}

function pnj() {
  const tests = [
    [T('Feb 2027', 'T2/2027'), T('30% take goods instead of cash', '30% khách chịu đổi hàng')],
    [T('Mar 2027', 'T3/2027'), T('Banks extend the loans', 'Ngân hàng gia hạn nợ')],
    [T('Mar 2027', 'T3/2027'), T('Clean audit', 'Kiểm toán sạch')],
    [T('Apr 2027', 'T4/2027'), T('Sales hold up', 'Doanh thu giữ được')],
    [T('Apr 2027', 'T4/2027'), T('8,000 in equity committed', 'Đủ 8.000 tỷ vốn cam kết')]
  ];
  return page({
    file: 'case-pnj.html', theme: 'pnj', pdf: 'PNJ_Credit_Note.pdf',
    title: T('PNJ: is VND 8,000bn enough?', 'PNJ: 8.000 tỷ đồng có đủ?'),
    description: T('Credit case on PNJ’s VND 8,000bn recapitalisation, told in charts: cash flow, scenarios, collateral and returns.', 'Phân tích tín dụng đợt tái cấp vốn 8.000 tỷ đồng của PNJ bằng biểu đồ: dòng tiền, kịch bản, tài sản bảo đảm và lợi suất.'),
    screens: [
      {id: 'question', step: T('Question', 'Câu hỏi'), field: true, title: T('PNJ needs VND&nbsp;8,000bn.<br>Is that enough?', 'PNJ cần 8.000&nbsp;tỷ&nbsp;đồng.<br>Liệu có đủ?'), unit: T('Share price, VND thousand', 'Giá cổ phiếu, nghìn đồng'), body: priceChart()},
      {id: 'cash', step: T('Cash', 'Dòng tiền'), title: T('Profit never became cash', 'Lãi không biến thành tiền'), unit: T('2021 to 2025, VND bn', '2021 đến 2025, tỷ đồng'), body: waterfall([[T('Net profit', 'Lợi nhuận'), 9752, 'total'], [T('Inventory', 'Tồn kho'), -9335], [T('Other', 'Khác'), 571], [T('Operating cash', 'Tiền kinh doanh'), 988, 'total'], [T('Capex', 'Đầu tư'), -403], [T('Dividends', 'Cổ tức'), -2755], [T('Funding gap', 'Thiếu hụt'), -2170, 'total']], {min: -2600, max: 10400})},
      {id: 'gap', step: T('Gap', 'Thiếu vốn'), title: T('The base case needs 9,550', 'Kịch bản cơ sở cần 9.550'), unit: T('Cash needed by 2027, VND bn', 'Tiền cần đến 2027, tỷ đồng'), body: views('gap', [
        [T('Three scenarios', 'Ba kịch bản'), scenarioBars()],
        [T('What is inside 9,550', '9.550 gồm những gì'), waterfall([[T('Customers', 'Trả khách'), 6500], [T('Banks', 'Trả ngân hàng'), 4300], [T('Capex, buffer', 'Đầu tư, dự trữ'), 1150], [T('Lost stock', 'Mất tồn kho'), 1700], [T('Trading cash', 'Tiền kinh doanh'), -2550], [T('Cash in hand', 'Tiền sẵn có'), -1550], [T('Needed', 'Cần'), 9550, 'total']], {min: 0, max: 15000, ref: 8000})]
      ])},
      {id: 'gold', step: T('Collateral', 'Tài sản'), title: T('The gold is already pledged', 'Vàng đã đem thế chấp'), unit: T('Gold stock against debts secured on it, VND bn', 'Vàng tồn kho so với nợ được bảo đảm bằng vàng, tỷ đồng'), body: coverChart()},
      {id: 'return', step: T('Return', 'Lợi suất'), title: T('Only one structure is worth a look', 'Chỉ một cấu trúc đáng xem xét'), unit: T('Annual return to 2031', 'Lợi suất mỗi năm đến 2031'), body: irrChart()},
      {id: 'call', step: T('Call', 'Kết luận'), field: true, title: T('Wait for the audit. Do not commit yet.', 'Chờ kiểm toán. Chưa xuống tiền.'), unit: T('What has to be true first', 'Điều kiện phải đạt trước'), body: `<ol class="timeline">${tests.map(([d, t]) => `<li><time>${d}</time><p>${t}</p></li>`).join('')}</ol>`}
    ],
    assumptions: [
      T('Scenario weights: 30% downside, 50% base, 20% upside.', 'Trọng số kịch bản: 30% xấu, 50% cơ sở, 20% tốt.'),
      T('Banks lend at most 80% of gold value; bond recovery includes other assets.', 'Ngân hàng cho vay tối đa 80% giá trị vàng; thu hồi trái phiếu tính cả tài sản khác.'),
      T('Terms for another look: VND 10,500bn raise, including a VND 2,500bn four-year convertible at 12%, first claim on 1.5× gold.', 'Điều khoản để xem xét lại: huy động 10.500 tỷ, gồm 2.500 tỷ trái phiếu chuyển đổi 4 năm, lãi 12%, bảo đảm hạng nhất bằng vàng 1,5×.'),
      T('“≈” returns are read from the memo’s exhibit.', 'Lợi suất có dấu “≈” được đọc từ biểu đồ trong bản ghi nhớ.'),
      T('Police confirmed in August 2026 that PNJ’s imports were lawful; the buy-back promises remain.', 'Tháng 8/2026 công an xác nhận hàng nhập của PNJ hợp pháp; cam kết mua lại vẫn còn.')
    ],
    sources: T('PNJ audited and quarterly statements and Q3 2026 update; VnEconomy, DNSE, VietnamBiz, Vietstock, 24HMoney, CafeF, VnExpress; Vietcap, MBS, Pinetree; Yahoo Finance; Decree 200/2026.', 'Báo cáo tài chính kiểm toán, báo cáo quý và cập nhật quý 3/2026 của PNJ; VnEconomy, DNSE, VietnamBiz, Vietstock, 24HMoney, CafeF, VnExpress; Vietcap, MBS, Pinetree; Yahoo Finance; Nghị định 200/2026.'),
    next: [T('case-kiotviet.html', 'case-kiotviet.vi.html'), T('Next: KiotViet', 'Tiếp: KiotViet')]
  });
}

/* ---------- KiotViet ---------- */
function priceMax() {
  const at = (v) => pct(v / 320 * 100);
  const points = [[16, T('Downside', 'Xấu'), 'lo first'], [65, T('Base', 'Cơ sở'), 'hi'], [175, T('Upside', 'Tốt'), 'lo']];
  return `<div class="nline" role="img" aria-label="${T('Highest entry price for a 25 percent return: US$16m downside, US$65m base, US$175m upside, US$72m weighted. My ceiling is US$45m. The 2023 indication was US$200 to 300m.', 'Giá mua tối đa để đạt lợi suất 25%: 16 triệu USD (xấu), 65 (cơ sở), 175 (tốt), bình quân 72. Trần đề xuất 45 triệu USD. Mức nêu năm 2023 là 200–300 triệu USD.')}">
<div class="nline-track">
<span class="band" style="left:${at(200)}%;width:${pct(at(300) - at(200))}%"><em>${T('2023 indication<br>US$200–300m', 'Mức nêu 2023<br>200–300 tr. USD')}</em></span>
<span class="ceiling" style="left:${at(45)}%" ${tip(T('My pre-money ceiling: US$45m', 'Trần định giá trước đầu tư: 45 triệu USD'))}><em>${T('My ceiling 45', 'Trần của tôi: 45')}</em></span>
${points.map(([v, label, cls]) => `<span class="pt ${cls}" style="left:${at(v)}%" ${tip(`${label}: ${usd(v)}`)}><b></b><em>${label} ${v}</em></span>`).join('')}
<span class="wavg" style="left:${at(72)}%" ${tip(`${T('Probability-weighted', 'Bình quân theo xác suất')}: ${usd(72)}`)}></span>
</div>
<div class="nline-axis">${[0, 100, 200, 300].map((v) => `<span style="left:${at(v)}%">${v}</span>`).join('')}</div>
</div>`;
}

function marketChart() {
  const at = (v) => pct(v / 180 * 100);
  const rows = [[T('KiotViet revenue, 2026', 'Doanh thu KiotViet, 2026'), 35, 60, 'us'], [T('Serviceable market, 2026', 'Thị trường phục vụ được, 2026'), 110, 130, ''], [T('Serviceable market, 2031', 'Thị trường phục vụ được, 2031'), 140, 160, '']];
  return `<div class="ranges">${rows.map(([name, lo, hi, cls]) => `<div class="range-row ${cls}"><h3>${name}</h3><div class="range-track" ${tip(`${name}: ${lo}–${hi} ${T('US$m', 'triệu USD')}`)}><i style="width:${at(lo)}%"></i><u style="left:${at(lo)}%;width:${pct(at(hi) - at(lo))}%"></u><em style="left:${at(hi)}%">${lo}–${hi}</em></div></div>`).join('')}</div>`;
}

function priceLadder() {
  const at = (v) => pct(v / 520 * 100);
  const rows = [['KiotViet', 270, 490, T('270–490k', '270–490 nghìn'), 'us'], ['Viettel, VNPT', 59, 100, T('59–100k', '59–100 nghìn'), ''], ['MISA eShop', 0, 0, T('Free under VND 1bn sales', 'Miễn phí nếu doanh thu dưới 1 tỷ'), ''], ['Sapo', 0, 0, T('Free for 2 years', 'Miễn phí 2 năm'), ''], [T('Sổ Bán Hàng', 'Sổ Bán Hàng'), 0, 0, T('Free with QR payments', 'Miễn phí kèm thanh toán QR'), ''], ['POS365', 0, 0, T('Free to end-2028', 'Miễn phí đến hết 2028'), '']];
  return `<div class="ranges ladder">${rows.map(([name, lo, hi, label, cls]) => `<div class="range-row ${cls}"><h3>${name}</h3><div class="range-track" ${tip(`${name}: ${label}${hi ? T(' VND a month', ' đồng/tháng') : ''}`)}>${hi ? `<u style="left:${at(lo)}%;width:${pct(at(hi) - at(lo))}%"></u>` : '<b></b>'}<em style="left:${hi ? at(hi) : 0}%">${label}</em></div></div>`).join('')}</div>`;
}

function growthChart() {
  const years = [2025, 2026, 2027, 2028, 2029, 2030, 2031];
  const add = [105, 95, 85, 80, 80, 80, 80], churn = [61, 73, 76, 76, 76, 76, 77], net = [44, 22, 9, 4, 4, 4, 3];
  return `<div class="growth">${years.map((y, i) => `<div class="growth-col" ${tip(`${y}: +${add[i]} ${T('added', 'mới')}, −${churn[i]} ${T('lost', 'rời')}, ${T('net', 'ròng')} +${net[i]} ${T('thousand', 'nghìn')}`)}><strong>+${net[i]}</strong><span class="g-up"><i style="height:${pct(add[i] / 105 * 100)}%"><em>${add[i]}</em></i></span><span class="g-down"><i style="height:${pct(churn[i] / 105 * 100)}%"><em>${churn[i]}</em></i></span><small>${y}</small></div>`).join('')}</div>
<p class="legend"><span><i class="k-add"></i>${T('New merchants', 'Khách mới')}</span><span><i class="k-churn"></i>${T('Lost merchants', 'Khách rời')}</span><span><b>+</b>${T('Net change, thousand', 'Tăng ròng, nghìn')}</span></p>`;
}

function unitChart() {
  const series = [[T('Upside', 'Tốt'), 'up', [0, .93, 1.6, 2.19, 2.7, 3.14], T('churn 28% then 13%', 'rời 28% rồi 13%')], [T('Base', 'Cơ sở'), 'base', [0, .83, 1.38, 1.82, 2.18, 2.48], T('churn 35% then 18%', 'rời 35% rồi 18%')], [T('Downside', 'Xấu'), 'down', [0, .65, 1.01, 1.29, 1.5, 1.68], T('churn 45% then 22%', 'rời 45% rồi 22%')]];
  const max = 3.5;
  const x = (i) => i * 20, y = (v) => pct(100 - v / max * 100);
  return `<div class="line-chart unit" role="img" aria-label="${T('Gross profit per merchant passes acquisition cost in year two and reaches 1.7 to 3.1 times by year five.', 'Lãi gộp mỗi khách vượt chi phí thu hút ở năm thứ hai và đạt 1,7 đến 3,1 lần ở năm thứ năm.')}">
<div class="yaxis">${[3, 2, 1, 0].map((v) => `<span style="top:${y(v)}%">${v}×</span>`).join('')}</div>
<div class="plot">${[3, 2, 0].map((v) => `<i class="grid" style="top:${y(v)}%"></i>`).join('')}<i class="breakeven" style="top:${y(1)}%"><em>${T('Cost recovered', 'Hòa vốn thu hút')}</em></i>
<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${series.map(([, cls, v]) => `<path class="line ${cls}" d="${v.map((q, i) => `${i ? 'L' : 'M'}${x(i)} ${y(q)}`).join('')}"/>`).join('')}</svg>
${series.map(([name, cls, v, note]) => v.slice(1).map((q, i) => `<i class="mark ${cls}" style="left:${x(i + 1)}%;top:${y(q)}%" ${tip(`${name}, ${T('year', 'năm')} ${i + 1}: ${n(q, 1)}×`)}></i>`).join('') + `<span class="end-label" style="top:${y(v[5])}%"><b>${name} ${n(v[5], 1)}×</b><small>${note}</small></span>`).join('')}
</div>
<div class="xaxis">${[0, 1, 2, 3, 4, 5].map((i) => `<span style="left:${i * 20}%">${i}</span>`).join('')}</div>
<p class="axis-title">${T('Years since a merchant joins', 'Số năm kể từ khi khách tham gia')}</p>
</div>`;
}

function scaleChart() {
  const X = 1000, Y = 650;
  const x = (v) => pct(v / X * 100), y = (v) => pct(100 - v / Y * 100);
  const need = (m) => 135e6 * 26000 / (m * 1000 * 12) / 1000; // ARPU (VND thousand) that gives US$135m
  const curve = [];
  for (let m = 450; m <= X; m += 10) curve.push(`${curve.length ? 'L' : 'M'}${x(m)} ${y(need(m))}`);
  const points = [[T('Down ’31', 'Xấu ’31'), 185, 315, 'model low'], [T('Today', 'Hiện nay'), 330, 334, 'model'], [T('Base ’31', 'Cơ sở ’31'), 355, 415, 'model left above'], [T('Up ’31', 'Tốt ’31'), 500, 486, 'model left above'], [T('610k', '610 nghìn'), 610, 480, 'need above'], [T('730k', '730 nghìn'), 730, 401, 'need above']];
  return `<div class="line-chart scale">
<div class="yaxis">${[600, 400, 200, 0].map((v) => `<span style="top:${y(v)}%">${v}${v ? 'k' : ''}</span>`).join('')}</div>
<div class="plot">${[600, 400, 200, 0].map((v) => `<i class="grid" style="top:${y(v)}%"></i>`).join('')}
<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="zone" d="${curve.join('')}L100 0L${x(450)} 0Z"/><path class="line need" d="${curve.join('')}"/></svg>
<i class="market" style="left:${x(640)}%"><em>${T('All 640,000 households above VND 1bn', 'Toàn bộ 640.000 hộ trên 1 tỷ')}</em></i>
<span class="zone-label">${T('Justifies US$200m', 'Đủ cho 200 triệu USD')}</span>
${points.map(([label, m, a, cls]) => `<span class="pt ${cls}" style="left:${x(m)}%;top:${y(a)}%" ${tip(`${label}: ${n(m)}${T('k merchants', ' nghìn khách')} × ${n(a)}${T('k VND a month', ' nghìn đồng/tháng')}`)}><b></b><em>${label}</em></span>`).join('')}
<span class="pt you" style="left:${x(355)}%;top:${y(415)}%" data-you hidden><b></b></span>
</div>
<div class="xaxis">${[0, 200, 400, 600, 800, 1000].map((v) => `<span style="left:${x(v)}%">${v}${v ? 'k' : ''}</span>`).join('')}</div>
<p class="axis-title">${T('Paying merchants (across), monthly revenue per merchant, VND (up)', 'Số khách trả phí (ngang), doanh thu mỗi khách mỗi tháng, đồng (dọc)')}</p>
</div>
<div class="sim" data-sim data-unit="${T('US$%m', '% triệu USD')}" data-yes="${T('Enough for US$200m', 'Đủ cho định giá 200 triệu USD')}" data-no="${T('Short of US$135m', 'Chưa tới 135 triệu USD')}" data-locale="${T('en-US', 'vi-VN')}" hidden>
<p class="sim-title">${T('Try your own assumptions', 'Thử giả định của bạn')}</p>
<label>${T('Paying merchants, thousand', 'Khách trả phí, nghìn')} <output data-out="m">355</output><input type="range" min="100" max="900" step="5" value="355" data-in="m"></label>
<label>${T('Revenue per merchant a month, VND thousand', 'Doanh thu mỗi khách mỗi tháng, nghìn đồng')} <output data-out="a">415</output><input type="range" min="200" max="600" step="5" value="415" data-in="a"></label>
<p class="sim-result" aria-live="polite">${T('2031 revenue', 'Doanh thu 2031')}: <strong data-rev></strong> <span data-judge></span></p>
</div>`;
}

function exitChart() {
  const max = 540;
  const nameNew = T('New investor (us)', 'Nhà đầu tư mới'), nameOld = T('Existing preferred', 'Cổ phần ưu đãi cũ'), nameOrd = T('Ordinary shares', 'Cổ phần phổ thông');
  const rows = [[T('Downside', 'Xấu'), 50, [10, 40, 0]], [T('Base', 'Cơ sở'), 200, [36, 0, 162]], [T('Upside', 'Tốt'), 535, [97, 0, 436]]];
  const cls = ['mine', 'old', 'ord'], names = [nameNew, nameOld, nameOrd];
  return `<div class="exit">${rows.map(([name, total, parts]) => `<div class="exit-row"><h3>${name}<small>${usd(total)}</small></h3><div class="exit-bar">${parts.map((v, i) => v ? `<i class="${cls[i]}" style="width:${pct(v / max * 100)}%" ${tip(`${name}, ${names[i]}: ${usd(v)}`)}></i>` : '').join('')}</div><p><strong>${usd(parts[0])}</strong> <small>${T('back on US$10m', 'thu về từ 10 triệu USD')}</small></p></div>`).join('')}
<p class="legend">${names.map((label, i) => `<span><i class="${cls[i]}"></i>${label}</span>`).join('')}</p></div>`;
}

function kiotviet() {
  const checks = [T('Audited accounts', 'Báo cáo kiểm toán'), T('Who actually pays', 'Ai thực sự trả phí'), T('Retention by cohort', 'Giữ chân theo nhóm'), T('Revenue per merchant', 'Doanh thu mỗi khách'), T('2021 investor terms', 'Điều khoản vòng 2021')];
  return page({
    file: 'case-kiotviet.html', theme: 'kv', pdf: 'KiotViet_Growth_Brief.pdf',
    title: T('KiotViet: what is it worth?', 'KiotViet: đáng giá bao nhiêu?'),
    description: T('Minority growth investment case on KiotViet, told in charts: market, churn, unit economics, reverse valuation and exit.', 'Hồ sơ đầu tư cổ phần thiểu số vào KiotViet bằng biểu đồ: thị trường, khách rời bỏ, hiệu quả đơn vị, định giá ngược và thoái vốn.'),
    screens: [
      {id: 'question', step: T('Price', 'Giá'), field: true, title: T('US$200–300m?<br>I would pay up to 45.', '200–300 triệu USD?<br>Tôi chỉ trả tối đa 45.'), unit: T('Highest price that still earns 25% a year, US$ m', 'Giá mua tối đa để vẫn lãi 25% mỗi năm, triệu USD'), body: priceMax()},
      {id: 'market', step: T('Market', 'Thị trường'), title: T('A small market with free rivals', 'Thị trường nhỏ, đối thủ miễn phí'), body: views('market', [
        [T('Size, US$ m', 'Quy mô, triệu USD'), marketChart()],
        [T('Entry price a month, VND', 'Giá gói thấp nhất mỗi tháng'), priceLadder()]
      ])},
      {id: 'growth', step: T('Growth', 'Tăng trưởng'), title: T('After 2027, merchant count stalls', 'Sau 2027, số khách gần đứng yên'), unit: T('Paying merchants, thousand', 'Khách trả phí, nghìn'), body: growthChart()},
      {id: 'unit', step: T('Payback', 'Hoàn vốn'), title: T('Each merchant still pays back', 'Mỗi khách vẫn hoàn được vốn'), unit: T('Gross profit earned, as a multiple of the cost to win a merchant, by year', 'Lãi gộp tích lũy so với chi phí thu hút một khách, theo năm'), body: unitChart()},
      {id: 'scale', step: T('US$200m', '200 triệu'), title: T('US$200m needs 610,000 merchants', 'Giá 200 triệu cần 610.000 khách'), unit: T('Revenue per merchant a month (up) by paying merchants (across), 2031', 'Doanh thu mỗi khách mỗi tháng (dọc) theo số khách trả phí (ngang), 2031'), body: scaleChart()},
      {id: 'exit', step: T('Downside', 'Rủi ro'), title: T('Even the bad case returns the money', 'Kịch bản xấu vẫn thu lại vốn'), unit: T('US$10m in at a US$45m valuation: what comes back in 2031', 'Góp 10 triệu USD ở định giá 45: thu về bao nhiêu năm 2031'), body: exitChart()},
      {id: 'call', step: T('Call', 'Kết luận'), field: true, title: T('Go to diligence, at up to US$45m', 'Thẩm định tiếp, giá tối đa 45 triệu'), body: `<ul class="triggers"><li><strong>${T('Up to US$55m', 'Trả tới 55 triệu')}</strong>${T('if the audit confirms revenue', 'nếu kiểm toán xác nhận doanh thu')}</li><li><strong>${T('Walk away', 'Rút lui')}</strong>${T('if over 45% of new merchants leave in year one', 'nếu năm đầu mất hơn 45% khách mới')}</li></ul>
<ol class="timeline">${checks.map((t, i) => `<li><time>${i + 1}</time><p>${t}</p></li>`).join('')}</ol>`}
    ],
    assumptions: [
      T('2031 cases weighted 30% downside, 50% base, 20% upside; churn 45/22%, 35/18%, 28/13% (first year, then each year).', 'Trọng số 30% xấu, 50% cơ sở, 20% tốt; tỷ lệ rời 45/22%, 35/18%, 28/13% (năm đầu, sau đó mỗi năm).'),
      T('US$200m needs US$135m revenue in 2031: 34% EBITDA margin, 10.5× exit, VND 26,000 per US$.', 'Giá 200 triệu cần doanh thu 135 triệu USD năm 2031: biên EBITDA 34%, thoái vốn 10,5×, tỷ giá 26.000.'),
      T('Terms: US$10m for 18%, senior preferred, 2× 2026 EV/EBITDA net of cash; expected IRR about 30%. Walk away also if LTV/CAC is below 2.0×.', 'Điều khoản: 10 triệu USD đổi 18%, cổ phần ưu đãi ưu tiên, EV/EBITDA 2026 là 2× sau trừ tiền mặt; IRR kỳ vọng khoảng 30%. Cũng rút lui nếu LTV/CAC dưới 2,0×.'),
      T('FY2024 revenue of about VND 980bn is my estimate; the company publishes no accounts.', 'Doanh thu 2024 khoảng 980 tỷ đồng là ước tính; công ty không công bố báo cáo tài chính.')
    ],
    sources: T('Forbes Vietnam (April 2023); EMIS; CafeBiz (October 2025); Cong An Da Nang (May 2026); Doanh Nghiep Hoi Nhap (July 2026); VnExpress; CafeF; provider price lists; multiples.vc.', 'Forbes Việt Nam (4/2023); EMIS; CafeBiz (10/2025); Công an Đà Nẵng (5/2026); Doanh nghiệp Hội nhập (7/2026); VnExpress; CafeF; bảng giá nhà cung cấp; multiples.vc.'),
    next: [T('case-pnj.html', 'case-pnj.vi.html'), T('Next: PNJ', 'Tiếp: PNJ')]
  });
}

for (const [name, build] of [['case-pnj', pnj], ['case-kiotviet', kiotviet]]) {
  for (const locale of ['en', 'vi']) {
    lang = locale;
    await fs.writeFile(path.join(root, 'portfolio', `${name}${locale === 'vi' ? '.vi' : ''}.html`), build());
  }
}
console.log('Built 2 investment cases in English and Vietnamese.');
