/* opening scene: scrolling lifts the headline away and raises the screens out of the landscape */
const sky = document.getElementById('sky');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const paint = () => {
  if (still) return;
  const r = sky.getBoundingClientRect();
  const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
  const q = Math.min(1, p / 0.75);
  sky.style.setProperty('--p', p.toFixed(4));
  sky.style.setProperty('--q', (q * q * (3 - 2 * q)).toFixed(4));
};
addEventListener('scroll', paint, { passive: true });
addEventListener('resize', paint);
if (!still && matchMedia('(pointer: fine)').matches) sky.addEventListener('pointermove', e => {
  sky.style.setProperty('--mx', (e.clientX / innerWidth - 0.5).toFixed(3));
  sky.style.setProperty('--my', (e.clientY / innerHeight - 0.5).toFixed(3));
});
paint();
