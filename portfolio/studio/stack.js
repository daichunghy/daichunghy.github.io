/* the burger assembles layer by layer as the page scrolls */
const section = document.getElementById('stack');
const layers = [...section.querySelectorAll('[data-y]')];
const finish = section.querySelector('.finish');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const paint = () => {
  const r = section.getBoundingClientRect();
  const p = still ? 1 : Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
  const t = Math.min(1, p / 0.72), k = 1 - t * t * (3 - 2 * t);
  layers.forEach((el, i) => {
    const gap = (i - (layers.length - 1) / 2) * 21 * k;
    el.style.top = `calc(50% + var(--u) * ${+el.dataset.y + gap})`;
    el.style.setProperty('--sway', `${Math.sin(i * 2.1) * 9 * k}deg`);
    el.style.setProperty('--label', Math.min(1, k * 2.2));
  });
  finish.classList.toggle('show', p > 0.7);
};
addEventListener('scroll', paint, { passive: true });
addEventListener('resize', paint);
paint();
