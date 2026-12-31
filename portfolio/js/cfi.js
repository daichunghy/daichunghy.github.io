const gallery = document.querySelector('.cfi');
const track = gallery.querySelector('.cfi-track');
const slides = [...track.children];
const viewer = gallery.querySelector('dialog');
const full = viewer.querySelector('img');
const vi = document.documentElement.lang === 'vi';
let index = 0;

function show(next) {
  const count = slides.length;
  index = (next + count) % count;
  const slide = slides[index];
  const title = slide.firstElementChild.alt;
  const refocus = track.contains(document.activeElement);
  slides.forEach((link, i) => {
    // Keep the two ends adjacent, moving the farthest slide offscreen.
    let position = (i - index + count) % count;
    if (position > count / 2) position -= count;
    link.classList.toggle('wrap', Math.abs(position - Number(link.style.getPropertyValue('--pos'))) > 1);
    link.style.setProperty('--pos', position);
    link.tabIndex = position === 0 ? 0 : -1;
    if (position === 0) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
  if (refocus) slide.focus({preventScroll:true});
  gallery.querySelector('.cfi-nav span').textContent =
    [index + 1, count].map(n => String(n).padStart(2,'0')).join(' / ');
  gallery.querySelector('.cfi-caption h3').textContent = title;
  gallery.querySelectorAll('a[target]').forEach(a => a.href = slide.dataset.verify);
  viewer.querySelector('strong').textContent = full.alt = title;
  if (viewer.open) full.src = slide.href;
}

gallery.querySelectorAll('[data-step]').forEach(button => {
  const step = Number(button.dataset.step);
  button.setAttribute('aria-label', step < 0
    ? (vi ? 'Chứng chỉ trước' : 'Previous certificate')
    : (vi ? 'Chứng chỉ tiếp theo' : 'Next certificate'));
  button.onclick = () => show(index + step);
});
gallery.addEventListener('keydown', event => {
  if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  show(index + (event.key === 'ArrowRight' ? 1 : -1));
});

let dragged = false;
for (const surface of [track, full]) {
  let start;
  surface.ondragstart = () => false;
  surface.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    dragged = false;
    start = event.clientX;
    event.target.setPointerCapture(event.pointerId);
  };
  surface.onpointermove = event => {
    if (start === undefined || !event.isPrimary) return;
    const dx = event.clientX - start;
    if (Math.abs(dx) > 6) dragged = true;
    if (!dragged || surface !== track) return;
    const limit = slides[index].offsetWidth;
    track.classList.add('dragging');
    track.style.setProperty('--drag', Math.max(-limit,Math.min(limit,dx)) + 'px');
  };
  surface.onpointerup = surface.onpointercancel = event => {
    if (start === undefined || !event.isPrimary) return;
    const dx = event.clientX - start;
    start = undefined;
    track.classList.remove('dragging');
    track.style.removeProperty('--drag');
    if (event.type === 'pointerup' && Math.abs(dx) > 32) {
      dragged = true;
      show(index - Math.sign(dx));
    }
  };
}
slides.forEach((slide,i) => {
  slide.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (dragged && event.detail) return event.preventDefault();
    if (index === i && !viewer.showModal) return;
    event.preventDefault();
    if (index !== i) return show(i);
    full.src = slide.href;
    viewer.showModal();
  });
});
viewer.onclick = event => { if (event.target === viewer) viewer.close(); };
viewer.onclose = () => slides[index].focus({preventScroll:true});
show(0);

// Treat a trackpad swipe and its momentum as one gesture.
let wheelDistance = 0;
let lastWheel = -Infinity;
track.addEventListener('wheel', event => {
  if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
  event.preventDefault();
  if (event.timeStamp - lastWheel > 150) wheelDistance = 0;
  lastWheel = event.timeStamp;
  if (wheelDistance === null) return;
  wheelDistance += event.deltaX;
  if (Math.abs(wheelDistance) >= 30) {
    show(index + Math.sign(wheelDistance));
    wheelDistance = null;
  }
}, {passive:false});
