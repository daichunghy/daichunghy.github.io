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

const scenarioButtons = [...document.querySelectorAll('[data-scenario]')];
for (const button of scenarioButtons) {
  button.addEventListener('click', () => {
    for (const other of scenarioButtons) {
      const on = other === button;
      other.classList.toggle('on', on);
      other.setAttribute('aria-pressed', String(on));
    }
    for (const list of document.querySelectorAll('[data-drivers]')) list.hidden = list.dataset.drivers !== button.dataset.scenario;
  });
}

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
