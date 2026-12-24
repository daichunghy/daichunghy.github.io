/* opening stage: dish or bouquet slider, layered depth, falling petals */
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('[data-stage]');
const slides = [...stage.querySelectorAll('[data-slide]')];
const dots = [...stage.querySelectorAll('[data-go]')];
let at = 0, timer;

function go(n) {
  n = (n + slides.length) % slides.length;
  if (n === at) return;
  slides.forEach((s, i) => { s.classList.toggle('was', i === at); s.classList.toggle('on', i === n); s.inert = i !== n; });
  dots.forEach((d, i) => d.setAttribute('aria-current', i === n));
  slides[n].dataset.colors.split(',').forEach((c, i) => stage.style.setProperty(`--c${i + 1}`, c));
  at = n;
}
const rest = () => clearInterval(timer);
if (!still) timer = setInterval(() => scrollY < innerHeight / 2 && !document.hidden && go(at + 1), 5500);
dots.forEach((d, i) => d.addEventListener('click', () => { rest(); go(i); }));
stage.addEventListener('focusin', rest);

let startX = null;
stage.addEventListener('pointerdown', e => startX = e.clientX);
stage.addEventListener('pointerup', e => {
  if (startX !== null && Math.abs(e.clientX - startX) > 60) { rest(); go(at + (e.clientX < startX ? 1 : -1)); }
  startX = null;
});
if (!still && matchMedia('(pointer: fine)').matches) stage.addEventListener('pointermove', e => {
  stage.style.setProperty('--mx', (e.clientX / innerWidth - 0.5).toFixed(3));
  stage.style.setProperty('--my', (e.clientY / innerHeight - 0.5).toFixed(3));
});
slides.forEach((s, i) => s.inert = i !== 0);
