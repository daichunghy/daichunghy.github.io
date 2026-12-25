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

/* ---------- shared layout ---------- */
function page({file, theme, title, description, pdf, hero, path: steps, sections, sources, next}) {
  const viName = file.replace('.html', '.vi.html');
  const url = BASE + (lang === 'vi' ? viName : file);
  const projects = T('projects.html', 'projects.vi.html');
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<meta name="theme-color" content="${theme === 'pnj' ? '#0f2744' : '#08352a'}"/>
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
<link rel="stylesheet" href="styles/home-v2.css?v=cases8"/>
<link rel="stylesheet" href="styles/deal-case.css?v=deal1"/>
<link rel="stylesheet" href="styles/bilingual.css?v=bilingual1"/>
<script type="module" src="js/language-switch.js?v=bilingual1"></script>
<script type="module" src="js/deal-case.js?v=deal1"></script>
</head>
<body class="deal deal-${theme}">
<header class="deal-top">
<a class="deal-back" href="${projects}#investment-theses">← ${T('Investment cases', 'Hồ sơ đầu tư')}</a>
<a class="deal-pdf" href="assets/theses/${pdf}">${T('Full memo (PDF)', 'Bản đầy đủ (PDF)')} ↗</a>
<nav class="locale-switcher" data-locale-switcher aria-label="${T('Language', 'Ngôn ngữ')}"><a data-locale-link href="${viName}" lang="vi" hreflang="vi" aria-label="VI — Tiếng Việt"${lang === 'vi' ? ' aria-current="page"' : ''}>VI</a><a data-locale-link href="${file}" lang="en" hreflang="en" aria-label="EN — English"${lang === 'en' ? ' aria-current="page"' : ''}>EN</a></nav>
</header>
<main>
<section class="deal-hero"><div class="deal-wrap">${hero}</div></section>
<nav class="deal-path deal-wrap" aria-label="${T('Line of reasoning', 'Mạch lập luận')}"><ol>
${steps.map(([id, q, a], i) => `<li><a href="#${id}"><b>${i + 1}</b><span>${q}</span><strong>${a}</strong></a></li>`).join('\n')}
</ol></nav>
${sections.map((s, i) => `<section class="deal-step deal-wrap" id="${s.id}" aria-labelledby="${s.id}-h">
<div class="deal-head"><p class="deal-num">${s.num ?? i + 1}</p><h2 id="${s.id}-h">${s.title}</h2><p class="deal-so">${s.so}</p></div>
${s.body}
</section>`).join('\n')}
<footer class="deal-foot deal-wrap">
<p>${T('Public information only, to 24 December 2026, without access to management. Estimates are the author’s. Not investment advice.', 'Chỉ dùng thông tin công khai đến 24/12/2026, không có tiếp cận ban lãnh đạo. Các ước tính là của tác giả. Không phải khuyến nghị đầu tư.')}</p>
<p>${T('Sources', 'Nguồn')}: ${sources}</p>
<p class="deal-next"><a href="assets/theses/${pdf}">${T('Read the two-page memo', 'Đọc bản ghi nhớ hai trang (tiếng Anh)')} ↗</a><a href="${next[0]}">${next[1]} →</a></p>
</footer>
</main>
</body>
</html>
`;
}

const card = (title, body, note = '') => `<figure class="chart-card"><figcaption>${title}</figcaption>${body}${note ? `<p class="chart-note">${note}</p>` : ''}</figure>`;

const stats = (items) => `<dl class="deal-stats">${items.map(([v, l]) => `<div><dt>${l}</dt><dd>${v}</dd></div>`).join('')}</dl>`;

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
${flag(30, T('Jul 2026 · lab director prosecuted', 'T7/2026 · khởi tố giám đốc phòng giám định'), 'a')}
${flag(33, T('Oct · VND 8,000bn placement approved', 'T10 · duyệt phát hành 8.000 tỷ'), 'b')}
<span class="end" style="top:${y(12.75)}%">${n(12.75, 2)}</span>
${hits}</div>
<div class="xaxis"><span>2024</span><span>2025</span><span>2026</span></div>
</div>`;
}

const SCENARIOS = () => [
  {key: 'down', name: T('Downside', 'Xấu'), p: 30, need: 14700, rows: [30000, '10%', '90%', '50%', 13050, 2300]},
  {key: 'base', name: T('Base', 'Cơ sở'), p: 50, need: 9550, rows: [26000, '30%', '80%', '42%', 8050, 1700]},
  {key: 'up', name: T('Upside', 'Tốt'), p: 20, need: 3300, rows: [21058, '50%', '60%', '38%', 4500, 0]}
];

function scenarioBlock() {
  const max = 16000;
  const labels = [T('Buy-back commitments, VND bn', 'Cam kết mua lại, tỷ đồng'), T('Take goods instead of cash', 'Khách chọn đổi hàng'), T('Others who redeem', 'Khách còn lại đòi tiền'), T('Loss on goods bought back', 'Lỗ trên hàng mua lại'), T('Provision needed, VND bn', 'Dự phòng cần lập, tỷ đồng'), T('Inventory not recovered, VND bn', 'Tồn kho không thu hồi, tỷ đồng')];
  const sc = SCENARIOS();
  const bars = sc.map((s) => `<button type="button" class="sc-row${s.key === 'base' ? ' on' : ''}" data-scenario="${s.key}" aria-pressed="${s.key === 'base'}">
<span class="sc-name">${s.name}<small>${s.p}%</small></span><span class="sc-track"><i class="${s.need > 8000 ? 'over' : 'under'}" style="width:${pct(s.need / max * 100)}%"></i><u style="left:50%"></u></span><strong>${n(s.need)}</strong></button>`).join('');
  const tables = sc.map((s) => `<dl class="sc-drivers" data-drivers="${s.key}"${s.key === 'base' ? '' : ' hidden'}>${s.rows.map((v, i) => `<div><dt>${labels[i]}</dt><dd>${typeof v === 'number' ? n(v) : v}</dd></div>`).join('')}</dl>`).join('');
  return `<div class="split">
${card(T('Cash needed to end-2027, VND bn', 'Tiền cần đến cuối 2027, tỷ đồng'), `<div class="sc">${bars}<p class="sc-key"><u></u>${T('Placement: 8,000', 'Đợt phát hành: 8.000')}</p></div>`, T('Pick a scenario to see its assumptions.', 'Chọn một kịch bản để xem giả định.'))}
${card(T('What drives it', 'Yếu tố quyết định'), tables)}
</div>`;
}

function coverChart() {
  const max = 8800;
  const w = (v) => pct(v / max * 100);
  const banks = T('Banks', 'Ngân hàng'), pay = T('Other secured', 'Nợ bảo đảm khác'), bond = T('New bond', 'Trái phiếu mới');
  const rows = [
    [T('Today, Oct 2026', 'Hiện tại, T10/2026'), 4800, [['bank', banks, 3700], ['pay', pay, 2000], ['bond', bond, 2500]], T('Bond: nothing left', 'Trái phiếu: không còn gì'), 'bad'],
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
    [T('Share placement at VND 14,545', 'Mua cổ phiếu riêng lẻ giá 14.545'), [-100, 15, 30], 11, 25, T('Decline', 'Từ chối'), 'bad', 'navy'],
    [T('Convertible bond, second claim on gold', 'Trái phiếu chuyển đổi, bảo đảm hạng hai'), [-68, 25, 41], 20, 20, T('Do not offer', 'Không chào'), 'bad', 'gold'],
    [T('First claim on gold, raise 8,000', 'Bảo đảm hạng nhất, huy động 8.000'), [-2, -1, 41], 17, 20, T('Do not offer', 'Không chào'), 'bad', 'gold'],
    [T('First claim on gold, raise 10,500', 'Bảo đảm hạng nhất, huy động 10.500'), [-2, 23, 37], 24, 20, T('Reassess', 'Xem xét lại'), 'ok', 'gold']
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

function columns(title, values, years, {neg = false} = {}) {
  const hi = Math.max(...values, 0), lo = Math.min(...values, 0), span = hi - lo;
  const zero = pct(-lo / span * 100);
  return `<div class="mini"><h3>${title}</h3><div class="mini-cols">${values.map((v, i) => {
    const h = pct(Math.abs(v) / span * 100);
    const text = (v < 0 ? '−' : '') + n(Math.abs(v) / 1000, 1);
    return `<div class="mini-col${v < 0 ? ' neg' : ''}${i === 0 ? ' actual' : ''}" ${tip(`${years[i]}: ${v < 0 ? '−' : ''}${n(Math.abs(v))} ${T('VND bn', 'tỷ đồng')}`)}><span class="mini-plot"><i style="bottom:${v < 0 ? pct(zero - h) : zero}%;height:${h}%"></i><em style="bottom:${v < 0 ? zero : pct(zero + h)}%">${text}</em></span><small>${years[i].slice(2)}</small></div>`;
  }).join('')}</div></div>`;
}

function pnj() {
  const years = ['2025A', '2026E', '2027E', '2028E', '2029E', '2030E', '2031E'];
  const vnd = T('VND trillion', 'nghìn tỷ đồng');
  const timeline = [
    [T('8 Feb 2027', '8/2/2027'), T('At least 30% take goods, not cash', 'Ít nhất 30% khách chọn đổi hàng')],
    [T('By 29 Mar 2027', 'Trước 29/3/2027'), T('Banks extend to 2029 and release gold', 'Ngân hàng gia hạn đến 2029, giải chấp vàng')],
    [T('Mar 2027', 'T3/2027'), T('Clean FY2026 audit', 'Kiểm toán 2026 chấp nhận toàn phần')],
    [T('To Apr 2027', 'Đến T4/2027'), T('Sales near VND 1,400bn a month', 'Doanh thu khoảng 1.400 tỷ/tháng')],
    [T('Apr 2027', 'T4/2027'), T('VND 8,000bn equity committed', 'Cam kết đủ 8.000 tỷ vốn cổ phần')]
  ];
  return page({
    file: 'case-pnj.html', theme: 'pnj', pdf: 'PNJ_Credit_Note.pdf',
    title: T('PNJ: is VND 8,000bn enough?', 'PNJ: 8.000 tỷ đồng có đủ?'),
    description: T('Credit case on PNJ’s VND 8,000bn recapitalisation, told in charts: cash flow, scenarios, collateral and returns.', 'Phân tích tín dụng đợt tái cấp vốn 8.000 tỷ đồng của PNJ bằng biểu đồ: dòng tiền, kịch bản, tài sản bảo đảm và lợi suất.'),
    hero: `<p class="deal-kicker">${T('Credit and special situations · Vietnam jewellery retail', 'Tín dụng và tình huống đặc biệt · Bán lẻ trang sức Việt Nam')}</p>
<h1>${T('PNJ wants VND 8,000bn.<br>Is it enough?', 'PNJ cần 8.000 tỷ đồng.<br>Liệu có đủ?')}</h1>
<p class="deal-verdict"><span>${T('My call', 'Kết luận')}</span>${T('No commitment until the FY2026 audit', 'Chưa cam kết vốn trước kiểm toán 2026')}</p>
${stats([[n(9550), T('VND bn needed, base case', 'tỷ đồng cần, kịch bản cơ sở')], ['11%', T('expected return vs 25% required', 'lợi suất kỳ vọng, yêu cầu 25%')], ['−' + n(2170), T('VND bn funding gap before the crisis, FY2021–25', 'tỷ đồng thiếu hụt trước khủng hoảng, 2021–25')]])}`,
    path: [
      ['shock', T('What broke?', 'Chuyện gì xảy ra?'), T('A run on buy-back promises', 'Khách ồ ạt đòi mua lại')],
      ['cash', T('Healthy before?', 'Trước đó có khỏe?'), T('No, cash was weak', 'Không, dòng tiền yếu')],
      ['need', T('Is 8,000 enough?', '8.000 có đủ?'), T('Not in the base case', 'Kịch bản cơ sở: không')],
      ['cover', T('Is a lender covered?', 'Chủ nợ có được bảo đảm?'), T('Gold is already pledged', 'Vàng đã thế chấp')],
      ['return', T('Does it pay?', 'Lợi suất đủ không?'), T('11% against 25%', '11% so với 25%')]
    ],
    sections: [
      {id: 'shock', title: T('A promise became a liability', 'Lời hứa mua lại thành gánh nợ'), so: T('Police later confirmed the imports were lawful. The buy-back promises remain.', 'Sau đó công an xác nhận hàng nhập khẩu hợp pháp. Cam kết mua lại vẫn còn.'), body: card(T('PNJ share price, VND thousand', 'Giá cổ phiếu PNJ, nghìn đồng'), priceChart(), T('Adjusted month-end close. CafeF data.', 'Giá đóng cửa điều chỉnh cuối tháng. Dữ liệu CafeF.'))},
      {id: 'cash', title: T('Profit never became cash', 'Lãi không thành tiền'), so: T('Inventory absorbed 96% of five years of profit. Dividends ran on borrowing and new shares.', 'Tồn kho hút 96% lợi nhuận 5 năm. Cổ tức trả bằng vay nợ và phát hành thêm.'), body: card(T('From net profit to funding gap, FY2021–25, VND bn', 'Từ lợi nhuận ròng đến thiếu hụt vốn, 2021–25, tỷ đồng'), waterfall([[T('Net profit', 'Lợi nhuận ròng'), 9752, 'total'], [T('Inventory build-up', 'Tăng tồn kho'), -9335], [T('Depreciation, other', 'Khấu hao, khác'), 571], [T('Operating cash flow', 'Dòng tiền kinh doanh'), 988, 'total'], [T('Capital spending', 'Đầu tư tài sản'), -403], [T('Dividends', 'Cổ tức'), -2755], [T('Funding gap', 'Thiếu hụt vốn'), -2170, 'total']], {min: -2600, max: 10400}), T('Audited accounts.', 'Báo cáo tài chính đã kiểm toán.'))},
      {id: 'need', title: T('The base case needs more than 8,000', 'Kịch bản cơ sở cần hơn 8.000'), so: T('Outcome depends on how many customers ask for cash.', 'Kết quả phụ thuộc vào số khách đòi tiền mặt.'), body: scenarioBlock() + card(T('Where the base-case 9,550 comes from, VND bn', 'Con số 9.550 của kịch bản cơ sở gồm gì, tỷ đồng'), waterfall([[T('Customer claims', 'Trả khách hàng'), 6500], [T('Repay borrowings', 'Trả nợ vay'), 4300], [T('Capex and minimum cash', 'Đầu tư, tiền tối thiểu'), 1150], [T('Lost inventory', 'Tồn kho mất'), 1700], [T('Operating cash', 'Tiền từ kinh doanh'), -2550], [T('Cash in hand', 'Tiền sẵn có'), -1550], [T('Required', 'Cần huy động'), 9550, 'total']], {min: 0, max: 15000, ref: 8000}), T('Dashed line: the 8,000 placement. My estimates.', 'Đường nét đứt: đợt phát hành 8.000. Ước tính của tác giả.'))},
      {id: 'cover', title: T('The gold is spoken for', 'Vàng đã có người giữ'), so: T('A new bond ranking second has little to fall back on.', 'Trái phiếu mới xếp hạng hai gần như không có gì để dựa.'), body: card(T('Gold inventory against secured claims, VND bn', 'Vàng tồn kho so với các khoản nợ có bảo đảm, tỷ đồng'), coverChart(), T('Banks assumed to lend at most 80% of gold value. Recovery includes other assets. My estimates.', 'Giả định ngân hàng cho vay tối đa 80% giá trị vàng. Thu hồi tính cả tài sản khác. Ước tính của tác giả.'))},
      {id: 'return', title: T('Only one structure works', 'Chỉ một cấu trúc đáng làm'), so: T('A first claim on gold and a larger raise of 10,500.', 'Bảo đảm hạng nhất bằng vàng và huy động lớn hơn: 10.500.'), body: card(T('Annual return to 2031, by structure', 'Lợi suất hằng năm đến 2031, theo cấu trúc'), irrChart(), T('Scenarios weighted 30% downside, 50% base, 20% upside. “≈” values are read from the memo’s exhibit.', 'Trọng số 30% xấu, 50% cơ sở, 20% tốt. Giá trị “≈” đọc từ biểu đồ trong bản ghi nhớ.'))},
      {id: 'verdict', num: '✓', title: T('What would change my answer', 'Điều gì khiến tôi đổi ý'), so: T('Five tests, all before April 2027.', 'Năm phép thử, đều trước tháng 4/2027.'), body: `<ol class="timeline">${timeline.map(([d, t]) => `<li><time>${d}</time><p>${t}</p></li>`).join('')}</ol>
<ul class="terms">${[[n(10500), T('VND bn total raise', 'tỷ đồng tổng huy động')], [n(2500), T('VND bn secured convertible, 4 years', 'tỷ đồng trái phiếu chuyển đổi, 4 năm')], ['12%', T('annual cash coupon', 'lãi suất tiền mặt mỗi năm')], [T('1.5×', '1,5×'), T('gold cover, first claim', 'bảo đảm bằng vàng, hạng nhất')], [n(13060), T('VND conversion price', 'đồng, giá chuyển đổi')]].map(([v, l]) => `<li><strong>${v}</strong>${l}</li>`).join('')}</ul>
${card(T('Base case after an 8,000 share issue, VND trillion', 'Kịch bản cơ sở sau khi phát hành 8.000 tỷ, nghìn tỷ đồng'), `<div class="minis">${columns(T('Net profit', 'Lợi nhuận ròng'), [2828, -8850, 100, 950, 1500, 2300, 2950], years)}${columns(T('Borrowings', 'Nợ vay'), [4223, 4300, 2000, 3900, 4600, 3300, 2000], years)}${columns(T('Shareholders’ equity', 'Vốn chủ sở hữu'), [13275, 3850, 11950, 12900, 13950, 15600, 17650], years)}</div>`, T('2025 actual, later years estimated.', '2025 là số thực, các năm sau là ước tính.'))}`}
    ],
    sources: T('PNJ audited and quarterly statements and Q3 2026 update; VnEconomy, DNSE, VietnamBiz, Vietstock, 24HMoney, CafeF, VnExpress; Vietcap, MBS, Pinetree; Yahoo Finance; Decree 200/2026.', 'Báo cáo tài chính kiểm toán, báo cáo quý và cập nhật quý 3/2026 của PNJ; VnEconomy, DNSE, VietnamBiz, Vietstock, 24HMoney, CafeF, VnExpress; Vietcap, MBS, Pinetree; Yahoo Finance; Nghị định 200/2026.'),
    next: [T('case-kiotviet.html', 'case-kiotviet.vi.html'), T('Next case: KiotViet', 'Hồ sơ tiếp: KiotViet')]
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
<p class="axis-title">${T('Paying merchants (across) · monthly revenue per merchant, VND (up)', 'Số khách trả phí (ngang) · doanh thu mỗi khách mỗi tháng, đồng (dọc)')}</p>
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
  return `<div class="exit">${rows.map(([name, total, parts]) => `<div class="exit-row"><h3>${name}<small>${usd(total)}</small></h3><div class="exit-bar">${parts.map((v, i) => v ? `<i class="${cls[i]}" style="width:${pct(v / max * 100)}%" ${tip(`${name} · ${names[i]}: ${usd(v)}`)}></i>` : '').join('')}</div><p><strong>${usd(parts[0])}</strong> <small>${T('back on US$10m', 'thu về từ 10 triệu USD')}</small></p></div>`).join('')}
<p class="legend">${names.map((label, i) => `<span><i class="${cls[i]}"></i>${label}</span>`).join('')}</p></div>`;
}

function kiotviet() {
  return page({
    file: 'case-kiotviet.html', theme: 'kv', pdf: 'KiotViet_Growth_Brief.pdf',
    title: T('KiotViet: what is it worth?', 'KiotViet: đáng giá bao nhiêu?'),
    description: T('Minority growth investment case on KiotViet, told in charts: market, churn, unit economics, reverse valuation and exit.', 'Hồ sơ đầu tư cổ phần thiểu số vào KiotViet bằng biểu đồ: thị trường, khách rời bỏ, hiệu quả đơn vị, định giá ngược và thoái vốn.'),
    hero: `<p class="deal-kicker">${T('Growth equity · Vietnam point-of-sale software', 'Đầu tư tăng trưởng · Phần mềm bán hàng Việt Nam')}</p>
<h1>${T('US$200–300m?<br>I would pay up to US$45m.', '200–300 triệu USD?<br>Tôi chỉ trả tối đa 45.')}</h1>
<p class="deal-verdict"><span>${T('My call', 'Kết luận')}</span>${T('Proceed to diligence, well below that range', 'Tiếp tục thẩm định, giá thấp hơn nhiều')}</p>
<figure class="hero-chart"><figcaption>${T('Highest price that still earns 25% a year, US$ m', 'Giá mua tối đa để vẫn lãi 25%/năm, triệu USD')}</figcaption>${priceMax()}</figure>
${stats([[T('US$10m', '10 triệu USD'), T('for 18%, senior preferred', 'đổi 18%, cổ phần ưu đãi')], [T('2×', '2×'), T('2026 EV/EBITDA, net of cash', 'EV/EBITDA 2026, trừ tiền mặt')], ['~30%', T('expected IRR, target 25%', 'IRR kỳ vọng, mục tiêu 25%')]])}`,
    path: [
      ['market', T('Big enough?', 'Thị trường đủ lớn?'), T('Modest: US$110–130m', 'Vừa phải: 110–130 triệu')],
      ['growth', T('Still growing?', 'Còn tăng khách?'), T('Churn catches up', 'Khách rời đuổi kịp')],
      ['unit', T('Does a customer pay back?', 'Một khách có lãi?'), T('Yes, in year two', 'Có, từ năm thứ hai')],
      ['price', T('What does US$200m need?', 'Giá 200 triệu cần gì?'), T('Almost the whole market', 'Gần hết thị trường')],
      ['exit', T('Who gets paid?', 'Ai được chia tiền?'), T('Preference protects downside', 'Ưu đãi che chắn rủi ro')]
    ],
    sections: [
      {id: 'market', title: T('A real but contested market', 'Thị trường có thật nhưng đông đối thủ'), so: T('Rivals are cheap or free, yet KiotViet raised list prices 22–35%.', 'Đối thủ rẻ hoặc miễn phí, KiotViet vẫn tăng giá niêm yết 22–35%.'), body: `<div class="split">${card(T('Annual revenue, US$ m', 'Doanh thu hằng năm, triệu USD'), marketChart(), T('Light end of each bar: estimate range.', 'Đầu nhạt của mỗi thanh: khoảng ước tính.'))}${card(T('Entry price per month, VND', 'Giá gói thấp nhất mỗi tháng, đồng'), priceLadder(), T('Provider price lists, December 2026.', 'Bảng giá nhà cung cấp, tháng 12/2026.'))}</div>`},
      {id: 'growth', title: T('From 2027, growth is nearly flat', 'Từ 2027, khách gần như không tăng'), so: T('So the case rests on revenue per merchant, not merchant count.', 'Vậy luận điểm dựa vào doanh thu mỗi khách, không phải số khách.'), body: card(T('Paying merchants, thousand, base case', 'Khách trả phí, nghìn, kịch bản cơ sở'), growthChart())},
      {id: 'unit', title: T('Each merchant earns back its cost', 'Mỗi khách hoàn được chi phí'), so: T('How much it earns after that depends on retention.', 'Lãi nhiều hay ít sau đó tùy vào giữ chân khách.'), body: card(T('Cumulative gross profit ÷ acquisition cost', 'Lãi gộp cộng dồn ÷ chi phí thu hút khách'), unitChart(), T('My estimates.', 'Ước tính của tác giả.'))},
      {id: 'price', title: T('US$200m needs 610,000–730,000 merchants', 'Giá 200 triệu cần 610–730 nghìn khách'), so: T('My upside case reaches about 500,000.', 'Kịch bản tốt của tôi chỉ đạt khoảng 500.000.'), body: card(T('What a 25% return requires by 2031', 'Để đạt 25%/năm, đến 2031 cần gì'), scaleChart(), T('Curve: US$135m revenue (34% EBITDA margin, 10.5× exit). VND 26,000 per US$.', 'Đường cong: doanh thu 135 triệu USD (biên EBITDA 34%, thoái vốn 10,5×). Tỷ giá 26.000.'))},
      {id: 'exit', title: T('Structure limits the loss', 'Cấu trúc giao dịch giới hạn mức lỗ'), so: T('In the downside, the new money is repaid ahead of older preferred shares.', 'Kịch bản xấu: tiền mới được trả trước cổ phần ưu đãi cũ.'), body: card(T('2031 proceeds for US$10m invested at US$45m pre-money, US$ m', 'Tiền thu về 2031 khi góp 10 triệu USD ở định giá 45, triệu USD'), exitChart(), T('Bar length: net proceeds to all shareholders. The downside returns our money; base and upside multiply it.', 'Độ dài thanh: tiền ròng chia cho cổ đông. Kịch bản xấu vẫn thu lại vốn, cơ sở và tốt nhân vốn lên.'))},
      {id: 'verdict', num: '✓', title: T('What I would check before signing', 'Cần kiểm tra gì trước khi ký'), so: T('FY2024 revenue is my estimate, so it comes first.', 'Doanh thu 2024 là tôi ước tính, nên kiểm trước tiên.'), body: `<ol class="timeline">${[['1', T('Audited FY2024–25 accounts', 'Báo cáo kiểm toán 2024–25')], ['2', T('Billing records: who actually pays', 'Dữ liệu thu phí: ai thực sự trả tiền')], ['3', T('Cohort retention', 'Tỷ lệ giữ chân theo nhóm')], ['4', T('Net revenue per merchant', 'Doanh thu ròng mỗi khách')], ['5', T('2021 shareholders’ agreement', 'Thỏa thuận cổ đông 2021')]].map(([d, t]) => `<li><time>${d}</time><p>${t}</p></li>`).join('')}</ol>
<ul class="triggers"><li class="ok"><strong>${T('Pay up to US$55m', 'Trả tới 55 triệu USD')}</strong>${T('if audit confirms about VND 980bn revenue', 'nếu kiểm toán xác nhận doanh thu khoảng 980 tỷ')}</li><li class="bad"><strong>${T('Walk away', 'Rút lui')}</strong>${T('if first-year churn is above 45% or LTV/CAC below 2.0×', 'nếu năm đầu mất hơn 45% khách hoặc LTV/CAC dưới 2,0×')}</li></ul>`}
    ],
    sources: T('Forbes Vietnam (April 2023); EMIS; CafeBiz (October 2025); Cong An Da Nang (May 2026); Doanh Nghiep Hoi Nhap (July 2026); VnExpress; CafeF; provider price lists; multiples.vc.', 'Forbes Việt Nam (4/2023); EMIS; CafeBiz (10/2025); Công an Đà Nẵng (5/2026); Doanh nghiệp Hội nhập (7/2026); VnExpress; CafeF; bảng giá nhà cung cấp; multiples.vc.'),
    next: [T('case-pnj.html', 'case-pnj.vi.html'), T('Next case: PNJ', 'Hồ sơ tiếp: PNJ')]
  });
}

for (const [name, build] of [['case-pnj', pnj], ['case-kiotviet', kiotviet]]) {
  for (const locale of ['en', 'vi']) {
    lang = locale;
    await fs.writeFile(path.join(root, 'portfolio', `${name}${locale === 'vi' ? '.vi' : ''}.html`), build());
  }
}
console.log('Built 2 investment cases in English and Vietnamese.');
