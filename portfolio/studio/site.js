/* shared motion: header state, image reveal, gentle depth */
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const head = document.querySelector('header.bar');
const layers = [...document.querySelectorAll('[data-depth]')];
let mx = 0, my = 0, queued = false;

function paint() {
  queued = false;
  head?.classList.toggle('solid', scrollY > 24);
  if (still) return;
  for (const el of layers) {
    const box = el.parentElement.getBoundingClientRect();
    if (box.bottom < -200 || box.top > innerHeight + 200) continue;
    const d = +el.dataset.depth, off = (box.top + box.height / 2 - innerHeight / 2) / innerHeight;
    el.style.translate = `${mx * d * 30}px ${off * d * 70 + my * d * 18}px`;
  }
}
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
addEventListener('scroll', queue, { passive: true });
addEventListener('resize', queue);
if (matchMedia('(pointer: fine)').matches) addEventListener('pointermove', e => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; queue(); }, { passive: true });
paint();

if (!still) {
  const seen = new IntersectionObserver(list => list.forEach(({ isIntersecting, target }) => {
    if (isIntersecting) { target.classList.add('in'); seen.unobserve(target); }
  }), { threshold: 0.18 });
  document.querySelectorAll('.reveal').forEach(el => { el.classList.add('wait'); seen.observe(el); });
}
