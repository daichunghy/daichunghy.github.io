// Tooltips, the scenario switch and the revenue simulator. Charts read fine without it.
const tipBox = document.createElement('div');
tipBox.className = 'deal-tip';
tipBox.setAttribute('role', 'status');
tipBox.hidden = true;
document.body.append(tipBox);

function showTip(target) {
  tipBox.textContent = target.dataset.tip;
  tipBox.hidden = false;
  const box = target.getBoundingClientRect();
  const own = tipBox.getBoundingClientRect();
  const left = Math.min(Math.max(8, box.left + box.width / 2 - own.width / 2), innerWidth - own.width - 8);
  const top = box.top - own.height - 10;
  tipBox.style.left = `${left}px`;
  tipBox.style.top = `${top < 8 ? box.bottom + 10 : top}px`;
}
const hideTip = () => { tipBox.hidden = true; };
for (const type of ['pointerover', 'focusin']) {
  document.addEventListener(type, (event) => {
    const target = event.target.closest?.('[data-tip]');
    if (target) showTip(target); else hideTip();
  });
}
addEventListener('scroll', hideTip, {passive: true});
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') hideTip(); });

document.documentElement.classList.add('js');

// Switch between two views of the same question.
for (const button of document.querySelectorAll('[data-view]')) {
  button.addEventListener('click', () => {
    const group = button.closest('.views');
    for (const other of group.querySelectorAll('[data-view]')) other.setAttribute('aria-pressed', String(other === button));
    for (const panel of group.querySelectorAll('[data-panel]')) panel.hidden = panel.dataset.panel !== button.dataset.view;
  });
}

// Progress rail: mark the screen in view and let its chart draw in.
const screens = [...document.querySelectorAll('.screen')];
const steps = [...document.querySelectorAll('.steps a')];
function track() {
  let current = 0;
  screens.forEach((screen, i) => {
    const top = screen.getBoundingClientRect().top;
    if (top < innerHeight * 0.75) screen.classList.add('seen');
    if (top < Math.min(180, innerHeight * 0.3)) current = i;
  });
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) current = steps.length - 1;
  if (steps[current] && !steps[current].hasAttribute('aria-current')) {
    const active = steps[current];
    active.parentElement.scrollLeft = active.offsetLeft - (innerWidth - active.offsetWidth)/2;
  }
  steps.forEach((step, i) => {
    step.classList.toggle('done', i < current);
    if (i === current) step.setAttribute('aria-current', 'true'); else step.removeAttribute('aria-current');
  });
}
addEventListener('scroll', track, {passive: true});
addEventListener('resize', track);
requestAnimationFrame(track);
document.addEventListener('toggle', track, true);

// Left and right arrows move between screens.
addEventListener('keydown', (event) => {
  if (event.target.closest?.('input,button,summary') || !['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
  const at = steps.findIndex((step) => step.hasAttribute('aria-current'));
  screens[at + (event.key === 'ArrowRight' ? 1 : -1)]?.scrollIntoView();
});

const sim = document.querySelector('[data-sim]');
if (sim) {
  sim.hidden = false;
  const inputs = Object.fromEntries([...sim.querySelectorAll('[data-in]')].map((el) => [el.dataset.in, el]));
  const you = document.querySelector('[data-you]');
  const format = new Intl.NumberFormat(sim.dataset.locale, {maximumFractionDigits: 0});
  const update = (moved) => {
    const merchants = Number(inputs.m.value);
    const arpu = Number(inputs.a.value);
    // thousand merchants × thousand VND × 12 months, converted at VND 26,000 per US$, in US$ m
    const revenue = merchants * arpu * 12 / 26000;
    for (const key of ['m', 'a']) sim.querySelector(`[data-out="${key}"]`).textContent = format.format(Number(inputs[key].value));
    sim.querySelector('[data-rev]').textContent = sim.dataset.unit.replace('%', () => format.format(revenue));
    const judge = sim.querySelector('[data-judge]');
    judge.textContent = revenue >= 135 ? sim.dataset.yes : sim.dataset.no;
    judge.className = revenue >= 135 ? 'ok' : 'bad';
    if (you && moved) {
      you.hidden = false;
      you.style.left = `${merchants / 10}%`;
      you.style.top = `${100 - arpu / 6.5}%`;
    }
  };
  for (const input of Object.values(inputs)) input.addEventListener('input', () => update(true));
  update(false);
}
