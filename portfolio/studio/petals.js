/* real petals drifting down through the scene */
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const base = new URL('img/cut/', import.meta.url), ids = [0, 1, 3, 4, 5];
  for (const box of document.querySelectorAll('[data-petals]')) {
    const count = +box.dataset.petals;
    for (let i = 0; i < count; i++) {
      const img = new Image(), depth = (i % 3) / 2;
      img.src = new URL(`petal${ids[i % ids.length]}.webp`, base);
      img.alt = '';
      img.style.cssText = `position:absolute;top:-12%;left:${(i * 61.8) % 100}%;width:${14 + depth * 34}px;filter:blur(${depth === 1 ? 2.5 : 0}px);opacity:${0.65 + depth * 0.3}`;
      box.append(img);
      const drift = ((i % 5) - 2) * 60;
      img.animate([
        { transform: 'translate3d(0,0,0) rotate3d(1,1,0,0deg)' },
        { transform: `translate3d(${drift}px,62vh,0) rotate3d(1,.4,.6,220deg)` },
        { transform: `translate3d(${drift * -0.4}px,125vh,0) rotate3d(.6,1,.4,420deg)` },
      ], { duration: 11000 + (i % 7) * 1700, delay: -i * 1450, iterations: Infinity, easing: 'linear' });
    }
  }
}
