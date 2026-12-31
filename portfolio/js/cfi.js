const gallery = document.querySelector('.cfi');
const viewer = gallery.querySelector('dialog');
if (typeof viewer.showModal === 'function') {
  gallery.querySelectorAll('.cfi-preview').forEach(link => {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      viewer.querySelector('strong').textContent = link.dataset.title;
      const image = viewer.querySelector('img');
      image.alt = link.dataset.title;
      image.src = link.href;
      viewer.querySelector('a').href = link.nextElementSibling.href;
      viewer.showModal();
    });
  });
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
}
