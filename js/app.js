// app.js - starts every page.
//
// 1. Read which page this is from <body data-page="roses">
// 2. fetch() the JSON files: site.json, pages.json, products.json, pages/roses.json
// 3. Draw the header, footer, cart drawer + quick-view popup, then run the page template
// 4. ONE click listener handles buttons anywhere on the page (cart, hearts, share ...)

let SITE, PAGES, PRODUCTS, PRODUCTS_BY_ID, PAGE;

async function loadJSON(path) {
  const res = await fetch(path, { cache: 'no-store' });   // always the newest data
  if (!res.ok) throw new Error(`${path} - ${res.status}`);
  return res.json();
}

async function start() {
  const main = document.getElementById('page');
  try {
    // Promise.all downloads all four files at the same time.
    [SITE, PAGES, PRODUCTS, PAGE] = await Promise.all([
      loadJSON('data/site.json'),
      loadJSON('data/pages.json'),
      loadJSON('data/products.json'),
      loadJSON(`data/pages/${document.body.dataset.page}.json`),
      window.STYLES_READY // from boot.js: wait for the CSS too
    ]);
  } catch (err) {
    main.innerHTML = `
      <div class="alert alert-danger my-5">
        <h1 class="h5">The page data could not be loaded.</h1>
        <p class="mb-1">${esc(err.message)}</p>
        <p class="mb-0">Browsers block <code>fetch()</code> when a page is opened by double-clicking it.
        Open the site with VS Code <strong>Live Server</strong>, or run <code>node tools/serve.js</code>
        and visit <a href="http://localhost:8080">http://localhost:8080</a>.</p>
      </div>`;
    console.error(err);
    return;
  }

  // A lookup table so we can find a product by id quickly: PRODUCTS_BY_ID['roses-3']
  PRODUCTS_BY_ID = Object.fromEntries(PRODUCTS.map(p => [p.id, p]));

  document.title = `${PAGE.title} | ${SITE.brand}`;
  document.getElementById('site-header').innerHTML = renderHeader(SITE);
  document.getElementById('site-footer').innerHTML = renderFooter(SITE);
  document.body.insertAdjacentHTML('beforeend', renderOverlays());

  (Templates[PAGE.template] || Templates.content)(main, PAGE);
  main.setAttribute('aria-busy', 'false');

  updateCounts();
  drawCartDrawer();
  setupLiveSearch();
  setupNewsletter();
  setupScrollEffects();
  revealOnScroll();
}

// ---------- header badges + cart drawer stay in sync with the store ----------
function updateCounts() {
  const counts = { cart: Store.cartCount(), wishlist: Store.wishlist().length };
  document.querySelectorAll('[data-count]').forEach(el => {
    const n = counts[el.dataset.count];
    if (el.textContent !== String(n) && n) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    el.textContent = n;
    el.classList.toggle('d-none', !n);
  });
}

function drawCartDrawer() {
  const body = document.getElementById('cartDrawerBody');
  if (!body) return;
  const summary = cartSummary();
  body.innerHTML = summary.lines.length ? `
    <div class="flex-grow-1 overflow-auto">${cartLines(summary, true)}</div>
    <div class="border-top p-3 bg-body-tertiary">
      ${cartTotals(summary)}
      <a class="btn btn-dark btn-lg w-100 mt-3" href="pages/Cart.html">${t('goToCart')}</a>
    </div>` : emptyState({ icon: 'fa-bag-shopping', title: t('cartEmpty'), cls: 'my-auto mx-3',
      buttons: `<button class="btn btn-dark" data-bs-dismiss="offcanvas">${t('continueShopping')}</button>` });
}

document.addEventListener('store-changed', () => { updateCounts(); drawCartDrawer(); });

// ---------- small pop-up message in the corner (Bootstrap "toast") ----------
function showToast(message, link) {
  let box = document.getElementById('toasts');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toasts';
    box.className = 'toast-container position-fixed bottom-0 end-0 p-3';
    document.body.appendChild(box);
  }
  const el = document.createElement('div');
  el.className = 'toast align-items-center text-bg-dark border-0';
  el.setAttribute('role', 'status');
  el.innerHTML = `<div class="d-flex"><div class="toast-body">${esc(message)}
      ${link ? ` <a class="text-white fw-semibold ms-2" href="${href(link)}">${t('view')}</a>` : ''}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div>`;
  box.appendChild(el);
  new bootstrap.Toast(el, { delay: 2500 }).show();
  el.addEventListener('hidden.bs.toast', () => el.remove());
}

// Turn an "Add To Cart" button into "Added ✓" for a moment.
function flashAdded(btn) {
  if (btn.dataset.label === undefined) btn.dataset.label = btn.innerHTML;
  btn.innerHTML = btn.querySelector('.btn-add-icon')
    ? `<span class="btn-add-icon"><i class="fa-solid fa-check"></i></span><span>${t('added')}</span>`   // product card button
    : `<i class="fa-solid fa-check me-1"></i> ${t('added')}`;
  btn.classList.add('btn-success', 'added');
  clearTimeout(btn._timer);
  btn._timer = setTimeout(() => { btn.innerHTML = btn.dataset.label; btn.classList.remove('btn-success', 'added'); }, 1500);
}

// ---------- quick view popup ----------
function openQuickView(id) {
  const p = PRODUCTS_BY_ID[id];
  const body = document.getElementById('quickViewBody');
  body.innerHTML = `
    <button type="button" class="qv-close" data-bs-dismiss="modal" aria-label="Close"><i class="fa-solid fa-xmark"></i></button>
    <div class="qv-grid">
      <div class="qv-media zoom" id="qvZoom">
        <img src="${href(p.image)}" alt="${esc(p.name)}">
        ${percentOff(p) ? `<span class="qv-off">${percentOff(p)}% OFF</span>` : ''}
        <span class="qv-hint"><i class="fa-solid fa-magnifying-glass-plus"></i>${t('hoverZoom')}</span>
      </div>
      <div class="qv-info">${productBuyBox(p, 'qv', false)}</div>
    </div>`;
  setupBuyBox(body, p, 'qv');
  setupZoom(document.getElementById('qvZoom'));
  bootstrap.Modal.getOrCreateInstance(document.getElementById('quickView')).show();
}

// ---------- ONE click listener for the whole page ("event delegation") ----------
// It works for buttons added later too, because it checks what was clicked.
const CLICKS = {
  '[data-add]': btn => {
    Store.addToCart(btn.dataset.add);
    flashAdded(btn);
    showToast(`${PRODUCTS_BY_ID[btn.dataset.add].name} ${SITE.text.addedToCart}`, 'Cart.html');
  },
  '[data-wish]': btn => {
    const id = btn.dataset.wish;
    const added = Store.toggleWish(id);
    document.querySelectorAll(`[data-wish="${CSS.escape(id)}"]`).forEach(b => b.classList.toggle('active', added));
    showToast(SITE.text[added ? 'wishAdded' : 'wishRemoved'], added ? 'Cart.html#wishlist' : null);
  },
  '[data-quick]': btn => openQuickView(btn.dataset.quick),
  '[data-share]': async btn => {
    const url = new URL(btn.dataset.share, document.baseURI).href;
    if (navigator.share) navigator.share({ title: btn.dataset.name, url }).catch(() => {});
    else { await navigator.clipboard?.writeText(url); showToast(SITE.text.linkCopied); }
  },
  // + / - on a cart line (cart page and drawer)
  '[data-line]': btn => {
    const i = Number(btn.dataset.line);
    Store.setQty(i, Store.cart()[i].qty + Number(btn.dataset.change));
  },
  '[data-remove]': btn => Store.setQty(Number(btn.dataset.remove), 0),
  // + / - next to a quantity box (product page and quick view)
  '[data-step]': btn => {
    const input = btn.closest('[data-stepper]').querySelector('input');
    input.value = Math.min(20, Math.max(1, (parseInt(input.value, 10) || 1) + Number(btn.dataset.step)));
  },
  '[data-toggle-password]': btn => {
    const input = document.getElementById(btn.dataset.togglePassword);
    input.type = input.type === 'password' ? 'text' : 'password';
    btn.querySelector('i').className = `fa-solid ${input.type === 'password' ? 'fa-eye' : 'fa-eye-slash'}`;
  },
  '#backToTop': () => window.scrollTo({ top: 0, behavior: 'smooth' }),
  '#signOutBtn': () => { Store.signOut(); location.href = 'index.html'; }
};
document.addEventListener('click', e => {
  for (const [selector, handler] of Object.entries(CLICKS)) {
    const el = e.target.closest(selector);
    if (el) { handler(el, e); return; }
  }
});

// ---------- header search: suggestions while you type ----------
function setupLiveSearch() {
  const input = document.getElementById('headerSearch');
  const box = document.getElementById('searchSuggest');
  if (!input) return;
  let timer;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => { // wait until typing pauses (a "debounce")
      const q = input.value.trim();
      if (q.length < 2) { box.classList.add('d-none'); return; }
      const { products } = searchProducts(q);
      box.innerHTML = products.length ? each(products.slice(0, 6), p => `
        <a class="list-group-item list-group-item-action d-flex align-items-center gap-2" href="${esc(productUrl(p.id))}">
          <img src="${href(p.image)}" alt="" width="40" height="40" class="rounded object-fit-cover">
          <span class="flex-grow-1 text-truncate">${esc(p.name)}</span><small class="price">${money(p.price)}</small>
        </a>`) + `<a class="list-group-item list-group-item-action small text-center" href="pages/search.html?q=${encodeURIComponent(q)}">${t('seeAllResults', { count: products.length })}</a>`
        : `<div class="list-group-item small text-secondary">${t('noMatches')} "${esc(q)}"</div>`;
      box.classList.remove('d-none');
    }, 200);
  });
  input.addEventListener('blur', () => setTimeout(() => box.classList.add('d-none'), 150));
  input.addEventListener('keydown', e => { if (e.key === 'Escape') { box.classList.add('d-none'); input.blur(); } });
  // Press "/" anywhere (when not typing in a box) to jump into the search bar.
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !e.target.closest('input, textarea, select')) { e.preventDefault(); input.focus(); }
  });
}

// ---------- footer newsletter (practice: the email is only kept in this browser) ----------
function setupNewsletter() {
  const form = document.getElementById('newsletterForm');
  if (!form) return;
  onValidSubmit(form, () => {
    Store.write('if_newsletter', form.email.value.trim());
    form.innerHTML = `<p class="newsletter-thanks fade-in mb-0"><i class="fa-solid fa-circle-check me-2"></i>${esc(form.dataset.thanks)}</p>`;
  });
}

// ---------- scroll effects: header shadow + back-to-top button ----------
function setupScrollEffects() {
  const header = document.querySelector('.site-header');
  const top = document.getElementById('backToTop');
  const onScroll = () => {
    header?.classList.toggle('scrolled', scrollY > 10);
    top?.classList.toggle('show', scrollY > 600);
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

// Fade things in as they scroll into view (elements with class "reveal").
const revealer = 'IntersectionObserver' in window
  ? new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add('visible'); revealer.unobserve(en.target); }
  }), { rootMargin: '0px 0px -40px 0px' })
  : null;
function revealOnScroll() {
  document.querySelectorAll('.reveal:not(.visible)').forEach(el => (revealer ? revealer.observe(el) : el.classList.add('visible')));
}

start();
