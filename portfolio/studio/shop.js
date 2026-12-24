/* cart drawer and product panel shared by the two shop designs */
const $ = s => document.querySelector(s);
const cart = new Map();
const drawer = $('#cart'), lines = $('#lines'), panel = $('#product');
const money = v => '$' + v.toFixed(2);

function draw() {
  const items = [...cart.values()];
  const count = items.reduce((a, i) => a + i.qty, 0), total = items.reduce((a, i) => a + i.qty * i.price, 0);
  document.querySelectorAll('[data-count]').forEach(el => el.textContent = count);
  $('#total').textContent = money(total);
  $('#checkout').disabled = !count;
  $('#empty').hidden = !!count;
  $('#note').textContent = '';
  lines.replaceChildren(...items.map(item => {
    const li = document.createElement('li');
    li.innerHTML = `<img alt=""><div><b></b><span></span></div><div class="qty"><button type="button" aria-label="Remove one">−</button><output></output><button type="button" aria-label="Add one">+</button></div>`;
    li.querySelector('img').src = item.img;
    li.querySelector('b').textContent = item.name;
    li.querySelector('span').textContent = money(item.price);
    li.querySelector('output').textContent = item.qty;
    const [less, more] = li.querySelectorAll('button');
    less.onclick = () => { if (!--item.qty) cart.delete(item.name); draw(); };
    more.onclick = () => { item.qty++; draw(); };
    return li;
  }));
}
function add(name, price, img) {
  const item = cart.get(name) || { name, price, img, qty: 0 };
  item.qty++; cart.set(name, item); draw();
}

document.addEventListener('click', e => {
  const quick = e.target.closest('[data-add]');
  if (quick) { const d = quick.closest('[data-name]').dataset; add(d.name, +d.price, d.img); drawer.showModal(); }
  if (e.target.closest('[data-open-cart]')) drawer.showModal();
  if (e.target.closest('[data-close]') || e.target.matches('dialog')) e.target.closest('dialog').close();
  const view = e.target.closest('[data-view]');
  if (view && panel) {
    const d = view.closest('[data-name]').dataset;
    panel.dataset.name = d.name; panel.dataset.price = d.price; panel.dataset.img = d.img;
    panel.querySelector('img').src = d.img; panel.querySelector('img').alt = d.name;
    panel.querySelector('h2').textContent = d.name; panel.querySelector('p').textContent = d.about;
    panel.querySelectorAll('[name=size]').forEach((r, i) => {
      r.checked = !i;
      r.nextElementSibling.querySelector('b').textContent = money(+d.price + +r.value);
    });
    panel.showModal();
  }
});
$('#choose')?.addEventListener('click', () => {
  const size = panel.querySelector('[name=size]:checked');
  add(`${panel.dataset.name}, ${size.dataset.label}`, +panel.dataset.price + +size.value, panel.dataset.img);
  panel.close(); drawer.showModal();
});
$('#checkout').addEventListener('click', () => $('#note').textContent = 'Online payment is not connected on this design yet.');

/* collection filter */
document.querySelectorAll('[data-filter]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('[data-filter]').forEach(o => o.setAttribute('aria-pressed', o === b));
  const run = () => document.querySelectorAll('[data-tone]').forEach(card => card.hidden = b.dataset.filter !== 'all' && card.dataset.tone !== b.dataset.filter);
  document.startViewTransition ? document.startViewTransition(run) : run();
}));
draw();
