(() => {
  const setup = grid => {
    grid.querySelectorAll('.deck').forEach(deck => {
      const slides = [...deck.querySelectorAll('.slide')];
      const [prev, next] = deck.querySelectorAll('[data-step]');
      const count = deck.querySelector('.deck-nav span');
      let at = 0;
      const show = i => {
        at = Math.max(0, Math.min(slides.length - 1, i));
        slides.forEach((s, n) => s.classList.toggle('on', n === at));
        count.textContent = `${at + 1} / ${slides.length}`;
        prev.disabled = at === 0;
        next.disabled = at === slides.length - 1;
      };
      prev.addEventListener('click', () => show(at - 1));
      next.addEventListener('click', () => show(at + 1));
      deck.addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft') show(at - 1);
        if (e.key === 'ArrowRight') show(at + 1);
      });
      const stage = deck.querySelector('.deck-window');
      let x = null;
      stage.addEventListener('pointerdown', e => { x = e.clientX; });
      stage.addEventListener('pointerup', e => {
        if (x !== null && Math.abs(e.clientX - x) > 40) show(at + (e.clientX < x ? 1 : -1));
        x = null;
      });
      show(0);
    });
    grid.classList.add('ready');
  };
  document.querySelectorAll('.decks').forEach(setup);
})();
