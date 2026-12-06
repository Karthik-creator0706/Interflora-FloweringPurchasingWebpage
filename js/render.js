// render.js - small functions that turn JSON data into HTML text.
// Every function here RETURNS a string of HTML; app.js / pages.js put it on the page.
// Pieces used in more than one place (cart lines, size picker, page title ...)
// live here ONCE, so a change in one spot updates the whole site.

// ---------- helpers ----------

// esc() makes text safe to put inside HTML. Without it, a product called
// "<b>Rose" would turn the rest of the page bold.
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// All shop pages live in the "pages/" folder; only index.html stays in the main folder.
// pagePath("All Flowers.html") -> "pages/All Flowers.html". Every page has <base href="../">,
// so links, images and data always start from the main folder.
function pagePath(link) {
  if (!link || /^(https?:|tel:|mailto:|#|pages\/|index\.html)/.test(link)) return link;
  return /\.html([?#]|$)/.test(link) ? `pages/${link}` : link;
}

// href() turns a file name like "All Flowers.html" into a safe link ("pages/All%20Flowers.html").
function href(link) {
  if (!link) return '#';
  return esc(/^(https?:|tel:|mailto:)/.test(link) ? link : encodeURI(pagePath(link)));
}
const isExternal = link => /^https?:/.test(link || '');
const newTab = link => (isExternal(link) ? 'target="_blank" rel="noopener"' : '');

// money(650) -> "Rs.650"   (Indian number format: Rs.1,50,000)
const money = amount => SITE.currency + Number(amount).toLocaleString('en-IN');

// Percent off, worked out from the prices so it is always correct.
const percentOff = p => (p.oldPrice ? Math.round((1 - p.price / p.oldPrice) * 100) : 0);

// Link to a product's own page.
const productUrl = id => `pages/ProductDetails.html?id=${encodeURIComponent(id)}`;

// t('cartTitle') -> "Your Cart". All words shown on screen live in data/site.json "text".
// Words in {curly} are filled in: t('seeAllResults', { count: 5 }) -> "See all 5 results".
const t = (key, fill = {}) => esc((SITE.text[key] ?? key).replace(/\{(\w+)\}/g, (_, k) => fill[k]));

// Map over a list and glue the HTML pieces together (used everywhere).
const each = (list, fn) => (list || []).map(fn).join('');

// The big serif page heading used on most pages.
const pageTitle = (text, extra = '') => `<h1 class="page-title ${extra}">${esc(text)}</h1>`;

// A row of small outline buttons: [{ label, href }]
const linkButtons = items => `<div class="d-flex flex-wrap gap-2">
  ${each(items, l => `<a class="btn btn-outline-dark btn-sm" href="${href(l.href)}">${esc(l.label)}</a>`)}
</div>`;

// ---------- header ----------
function renderHeader(site) {
  const user = Store.currentUser();
  // One header button: the icon sits in a soft circle, a small label sits under it (computers only).
  // `extra` = attributes for the link, `badge` = the little number on cart / wishlist.
  const button = (l, label, extra = '', badge = '') => `
    <a href="${href(l.href)}" ${extra} class="head-link ${l.desktopOnly ? 'd-none d-lg-flex' : 'd-flex'}" title="${esc(label)}">
      <span class="head-icon"><i class="fa-solid ${l.icon}"></i>${badge}</span><span class="head-label">${esc(label)}</span>
    </a>`;
  const icon = l => {
    // Signed in: the account button opens a small menu instead.
    if (l.id === 'account' && user) {
      return `
        <div class="dropdown">
          ${button({ ...l, href: '#' }, `${SITE.text.hi}, ${user.firstName}`, 'data-bs-toggle="dropdown" aria-expanded="false"')}
          <ul class="dropdown-menu dropdown-menu-end shadow-sm">
            <li><a class="dropdown-item" href="${href('Track Your Order.html')}">${t('myOrders')}</a></li>
            <li><a class="dropdown-item" href="${href('Cart.html#wishlist')}">${t('myWishlist')}</a></li>
            <li><hr class="dropdown-divider"></li>
            <li><button class="dropdown-item" id="signOutBtn">${t('signOut')}</button></li>
          </ul>
        </div>`;
    }
    // Search: a rounded search bar on desktops (press "/" to jump into it), just the icon on phones.
    if (l.href === 'search.html') {
      return `
        <form class="header-search d-none d-lg-flex" role="search" action="pages/search.html" autocomplete="off">
          <i class="fa-solid fa-magnifying-glass"></i>
          <input type="search" name="q" id="headerSearch" placeholder="${t('searchPlaceholder')}" aria-label="${esc(l.label)}">
          <kbd title="Press / to search">/</kbd>
          <div class="list-group shadow search-suggest d-none" id="searchSuggest"></div>
        </form>
        <span class="d-lg-none">${button({ ...l, desktopOnly: false }, l.label)}</span>`;
    }
    const badge = l.id === 'cart' || l.id === 'wishlist'
      ? `<span class="count badge rounded-pill" data-count="${l.id}"></span>` : '';
    // The cart button opens the slide-in drawer instead of leaving the page.
    const drawer = l.id === 'cart' ? 'data-bs-toggle="offcanvas" data-bs-target="#cartDrawer"' : '';
    return button(l, l.label, drawer, badge);
  };

  const menu = each(site.menu, (item, i) => `
    <li class="nav-item dropdown dropdown-mega">
      <a class="nav-link dropdown-toggle fw-semibold" href="#" role="button" data-bs-toggle="dropdown" aria-expanded="false" id="menu${i}">${esc(item.label)}</a>
      <div class="dropdown-menu p-3 p-lg-4" aria-labelledby="menu${i}">
        <div class="container"><div class="row g-3 g-lg-4">
          ${each(item.columns, col => `
            <div class="col-6 col-lg">
              <div class="mega-title mb-2">${esc(col.title)}</div>
              ${each(col.links, l => `<a class="mega-link" href="${href(l.href)}">${esc(l.label)}</a>`)}
            </div>`)}
        </div></div>
      </div>
    </li>`);

  // Links that are hidden from the icon row on phones show up inside the menu instead.
  const mobileExtras = each(site.headerLinks.filter(l => l.desktopOnly), l =>
    `<li class="nav-item d-lg-none"><a class="nav-link" href="${href(l.href)}"><i class="fa-solid ${l.icon} me-2"></i>${esc(l.label)}</a></li>`);

  return `
    <div class="announcement text-center py-2 px-3">
      <strong>${esc(site.announcement.text)}</strong>
      <a class="ms-2 d-none d-sm-inline" href="${href(site.announcement.link.href)}">${esc(site.announcement.link.label)}</a>
    </div>
    <header class="site-header border-bottom bg-white sticky-top">
      <div class="container d-flex align-items-center py-2 py-lg-3">
        <button class="navbar-toggler d-lg-none me-2 border-0 fs-4 p-1" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav" aria-label="Open menu">
          <i class="fa-solid fa-bars"></i>
        </button>
        <a href="index.html" class="brand">${esc(site.brand)}</a>
        <nav class="header-icons ms-auto d-flex align-items-center">${each(site.headerLinks, icon)}</nav>
      </div>
      <nav class="navbar navbar-expand-lg py-0">
        <div class="container">
          <div class="collapse navbar-collapse" id="mainNav">
            <ul class="navbar-nav mx-auto">${menu}${mobileExtras}</ul>
          </div>
        </div>
      </nav>
    </header>`;
}

// ---------- footer ----------
function renderFooter(site) {
  const f = site.footer;
  // Each link group: a plain heading on desktops, a tap-to-open button on phones.
  const group = (g, i) => `
    <div class="col-lg-3 footer-group">
      <h6 class="footer-heading d-none d-lg-block">${esc(g.title)}</h6>
      <button class="footer-toggle d-lg-none collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#footGroup${i}" aria-expanded="false">
        ${esc(g.title)} <i class="fa-solid fa-chevron-down"></i>
      </button>
      <ul class="list-unstyled small collapse d-lg-block mb-0" id="footGroup${i}">
        ${each(g.links, l => `<li><a href="${href(l.href)}" ${newTab(l.href)}>${esc(l.label)}</a></li>`)}
      </ul>
    </div>`;
  const n = f.newsletter;
  return `
    <footer class="site-footer ${n ? 'has-newsletter' : ''} mt-5">
      ${n ? `<div class="footer-nl"><div class="container">
        <div class="newsletter">
          <span class="newsletter-icon"><i class="fa-regular fa-envelope-open"></i></span>
          <div class="newsletter-copy">
            <h2 class="newsletter-title">${esc(n.heading)}</h2>
            <p class="mb-0">${esc(n.text)}</p>
          </div>
          <form class="newsletter-form" id="newsletterForm" novalidate data-thanks="${esc(n.thanks)}">
            <i class="fa-regular fa-envelope newsletter-form-icon"></i>
            <input type="email" name="email" required placeholder="${esc(n.placeholder)}" aria-label="${esc(n.placeholder)}">
            <button class="btn">${esc(n.button)}<i class="fa-solid fa-paper-plane ms-2"></i></button>
          </form>
        </div>
      </div></div>` : ''}
      <div class="footer-main">
      <div class="container py-4 py-lg-5">
        <div class="row g-4 g-lg-5">
          <div class="col-lg-4">
            <a href="index.html" class="brand brand-footer">${esc(site.brand)}</a>
            <p class="footer-tagline">${esc(site.tagline)}</p>
            <a class="footer-contact" href="tel:${esc(f.contact.phone.replace(/\D/g, ''))}">
              <span class="footer-contact-icon"><i class="fa-solid fa-phone"></i></span>
              <span>
                <strong>${esc(f.contact.phone)}</strong>
                <small>${esc(f.contact.note)}</small>
              </span>
            </a>
            <div class="social">
              ${each(f.social, s => `<a href="${href(s.href)}" ${newTab(s.href)} aria-label="${esc(s.network)}" title="${esc(s.network)}"><i class="fa-brands fa-${esc(s.network)}"></i></a>`)}
            </div>
          </div>
          <div class="col-lg-8"><div class="row g-0 g-lg-4">${each(f.groups, group)}</div></div>
        </div>
      </div>
      <div class="footer-signature" aria-hidden="true">${esc(site.brand)}</div>
      </div>
      <div class="footer-bottom">
        <div class="container d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2 py-3 small">
          <span>${esc(f.copyright)}</span>
          <ul class="footer-legal">${each(f.legal, l => `<li>${esc(l)}</li>`)}</ul>
        </div>
      </div>
    </footer>
    <button class="btn back-to-top" id="backToTop" aria-label="Back to top"><i class="fa-solid fa-arrow-up"></i></button>`;
}

// ---------- products ----------
const priceTag = p => `${p.oldPrice ? `<del>${money(p.oldPrice)}</del>` : ''}${money(p.price)}`;
const offBadge = (p, cls = '') => (percentOff(p) ? `<span class="badge text-bg-danger ${cls}">${percentOff(p)}% OFF</span>` : '');
const wishButton = (p, cls = '') => `<button class="btn btn-wish ${cls} ${Store.isWished(p.id) ? 'active' : ''}" data-wish="${esc(p.id)}" aria-label="${t('wishlist')}" title="${t('wishlist')}"><i class="fa-solid fa-heart"></i></button>`;

function productCard(p) {
  const url = productUrl(p.id);
  return `
    <div class="col reveal">
      <div class="card product-card h-100">
        <div class="img-wrap">
          <a href="${esc(url)}"><img src="${href(p.image)}" alt="${esc(p.name)}" loading="lazy"></a>
          ${offBadge(p, 'badge-off')}
          <div class="card-actions">
            ${wishButton(p)}
            <button class="btn" data-quick="${esc(p.id)}" aria-label="${t('quickView')}" title="${t('quickView')}"><i class="fa-solid fa-eye"></i></button>
            <button class="btn" data-share="${esc(url)}" data-name="${esc(p.name)}" aria-label="${t('share')}" title="${t('share')}"><i class="fa-solid fa-share-nodes"></i></button>
          </div>
        </div>
        <div class="card-body px-1 pt-3 pb-2">
          <h3 class="card-title"><a href="${esc(url)}">${esc(p.name)}</a></h3>
          <p class="card-desc text-truncate">${esc(p.description)}</p>
        </div>
        <div class="card-foot px-1 pb-1 mt-auto">
          <div class="card-price">
            <span class="price-now">${money(p.price)}</span>
            ${p.oldPrice ? `<del>${money(p.oldPrice)}</del>` : ''}
            ${p.oldPrice > p.price ? `<span class="price-save">${t('save', { amount: money(p.oldPrice - p.price) })}</span>` : ''}
          </div>
          <button class="btn btn-add w-100" data-add="${esc(p.id)}"><span class="btn-add-icon"><i class="fa-solid fa-bag-shopping"></i></span><span>${t('addToCart')}</span></button>
        </div>
      </div>
    </div>`;
}

const productGrid = products =>
  `<div class="row row-cols-2 row-cols-md-3 row-cols-lg-4 g-2 g-sm-3 g-md-4">${each(products, productCard)}</div>`;

// Size choices + quantity stepper, used by the product page AND the quick-view popup.
// Sizes are 3 equal cards: name on top, extra cost (or "Included") underneath.
function sizePicker(sizes, prefix) {
  return `<div class="size-grid" role="radiogroup" aria-label="Size">
    ${each(sizes, (s, i) => `
      <input type="radio" class="btn-check" name="${prefix}size" id="${prefix}size${i}" value="${i}" ${i === 0 ? 'checked' : ''}>
      <label class="size-card" for="${prefix}size${i}">
        <span class="size-name">${esc(s.label)}</span>
        <span class="size-extra">${s.extra ? `+${money(s.extra)}` : t('included')}</span>
      </label>`)}
  </div>`;
}
function qtyStepper(id, value = 1) {
  return `<div class="qty-stepper" data-stepper>
    <button type="button" data-step="-1" aria-label="Less"><i class="fa-solid fa-minus"></i></button>
    <input type="number" class="qty-input" id="${id}" value="${value}" min="1" max="20" aria-label="Quantity">
    <button type="button" data-step="1" aria-label="More"><i class="fa-solid fa-plus"></i></button>
  </div>`;
}

// ---------- cart lines (used by the cart page AND the slide-in drawer) ----------
// summary = cartSummary() from pages.js
function cartLines(summary, compact = false) {
  return `<ul class="list-group ${compact ? 'list-group-flush' : ''}">
    ${each(summary.lines, l => `
      <li class="list-group-item cart-line py-3">
        <a href="${esc(productUrl(l.id))}"><img class="cart-thumb" src="${href(l.product.image)}" alt=""></a>
        <div class="min-w-0">
          <a class="fw-semibold d-block text-truncate" href="${esc(productUrl(l.id))}">${esc(l.product.name)}</a>
          <div class="small text-secondary">${esc(l.size)} &middot; ${money(l.unit)} ${t('each')}</div>
          <div class="input-group input-group-sm mt-2 qty-mini">
            <button class="btn btn-outline-dark" data-line="${l.index}" data-change="-1" aria-label="Less">-</button>
            <span class="form-control text-center">${l.qty}</span>
            <button class="btn btn-outline-dark" data-line="${l.index}" data-change="1" aria-label="More">+</button>
          </div>
        </div>
        <div class="text-end">
          <div class="price">${money(l.unit * l.qty)}</div>
          <button class="btn btn-sm btn-link text-danger px-0" data-remove="${l.index}" aria-label="${t('remove')}"><i class="fa-solid fa-trash"></i><span class="d-none d-sm-inline"> ${t('remove')}</span></button>
        </div>
      </li>`)}
  </ul>`;
}
function cartTotals(summary) {
  const row = (label, value, cls = '') => `<div class="d-flex justify-content-between ${cls}"><span>${label}</span><span>${value}</span></div>`;
  const toFree = SITE.freeDeliveryOver - summary.subtotal;
  const pct = Math.min(100, Math.round(summary.subtotal / SITE.freeDeliveryOver * 100));
  return `
    ${row(t('subtotal'), money(summary.subtotal))}
    ${summary.savings ? row(t('youSave'), money(summary.savings), 'text-success') : ''}
    ${row(t('delivery'), summary.delivery ? money(summary.delivery) : t('free'))}
    <div class="small text-secondary mt-2">${toFree > 0 ? t('freeDeliveryLeft', { amount: money(toFree) }) : t('freeDeliveryDone')}</div>
    <div class="progress my-2" style="height: 6px" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><div class="progress-bar bg-success" style="width: ${pct}%"></div></div>
    <hr>
    ${row(t('total'), money(summary.total), 'fw-bold fs-5 cart-total')}`;
}

// Empty containers for the drawer and the quick-view popup; app.js fills them.
function renderOverlays() {
  return `
    <div class="offcanvas offcanvas-end" tabindex="-1" id="cartDrawer" aria-labelledby="cartDrawerTitle">
      <div class="offcanvas-header border-bottom">
        <h2 class="offcanvas-title h5" id="cartDrawerTitle"><i class="fa-solid fa-bag-shopping me-2"></i>${t('cartTitle')}</h2>
        <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button>
      </div>
      <div class="offcanvas-body p-0 d-flex flex-column" id="cartDrawerBody"></div>
    </div>
    <div class="modal fade" id="quickView" tabindex="-1" aria-label="Quick view" aria-hidden="true">
      <div class="modal-dialog modal-lg modal-dialog-centered modal-fullscreen-sm-down"><div class="modal-content" id="quickViewBody"></div></div>
    </div>`;
}

// ---------- content blocks (headings, paragraphs, banners, ...) ----------

// Questions (and short titles) followed by their answers become a Bootstrap accordion.
function groupFaq(blocks) {
  const out = [];
  const isText = b => ['paragraph', 'list'].includes(b?.type);
  blocks.forEach((b, i) => {
    const prev = out[out.length - 1];
    // a question, OR any short title that has an answer right after it
    if (b.type === 'subheading' && (b.text.endsWith('?') || isText(blocks[i + 1]))) {
      const item = { q: b.text, blocks: [] };
      if (prev?.type === 'faq') prev.items.push(item); else out.push({ type: 'faq', items: [item] });
    } else if (prev?.type === 'faq' && ['paragraph', 'list'].includes(b.type)) {
      prev.items[prev.items.length - 1].blocks.push(b);
    } else out.push(b);
  });
  return out;
}

// A small heading followed by a list of links (e.g. the Sitemap) becomes one card;
// several of those in a row become a grid of cards.
function groupLinkCards(blocks) {
  const out = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i], next = blocks[i + 1];
    if (b.type === 'heading' && b.level >= 3 && next?.type === 'links' && next.items.length > 3) {
      const card = { title: b.text, items: next.items };
      const prev = out[out.length - 1];
      if (prev?.type === 'linkCards') prev.groups.push(card); else out.push({ type: 'linkCards', groups: [card] });
      i++; // the links block is used up
    } else out.push(b);
  }
  return out;
}

let faqCounter = 0;
let bannerCounter = 0; // every second banner puts its photo on the right
const renderBlocks = blocks => each(groupFaq(groupLinkCards(blocks || [])), renderBlock);

// The 4 promises (same-day, fresh, hand-arranged, support) from site.json "trust".
// Used on the home page (a strip of cards) and the product page (compact grid).
const trustStrip = (compact = false) => `
  <div class="trust ${compact ? 'trust-compact' : 'reveal'}">
    ${each(SITE.trust, x => `<div class="trust-item">
      <span class="trust-icon"><i class="fa-solid ${esc(x.icon)}"></i></span>
      <span><strong>${esc(x.title)}</strong><small>${esc(x.text)}</small></span>
    </div>`)}
  </div>`;

let slidesCounter = 0;

// One function per block type. Add a new type = add one line here.
const BLOCKS = {
  // Full-width photo slider (Bootstrap carousel): { items: [{ image, kicker, heading, text, button, link }] }
  slides: b => {
    const id = 'slides' + (++slidesCounter);
    const many = b.items.length > 1;
    return `<section class="slides full-bleed carousel slide carousel-fade" id="${id}" ${many ? 'data-bs-ride="carousel" data-bs-interval="6000"' : ''}>
      ${many ? `<div class="carousel-indicators">${each(b.items, (s, i) => `<button type="button" data-bs-target="#${id}" data-bs-slide-to="${i}" ${i ? '' : 'class="active" aria-current="true"'} aria-label="${esc(s.heading)}"></button>`)}</div>` : ''}
      <div class="carousel-inner">
        ${each(b.items, (s, i) => `<div class="carousel-item ${i ? '' : 'active'}">
          <img src="${href(s.image)}" alt="" class="slide-img" ${i ? 'loading="lazy"' : 'fetchpriority="high"'}>
          <div class="slide-caption"><div class="container"><div class="slide-text">
            ${s.kicker ? `<span class="slide-kicker">${esc(s.kicker)}</span>` : ''}
            ${i ? `<h2 class="slide-title">${esc(s.heading)}</h2>` : `<h1 class="slide-title">${esc(s.heading)}</h1>`}
            ${s.text ? `<p class="slide-lead">${esc(s.text)}</p>` : ''}
            <div class="d-flex flex-wrap gap-2">
              ${s.button ? `<a class="btn btn-light btn-lg px-4" href="${href(s.button.href)}">${esc(s.button.text)}</a>` : ''}
              ${s.link ? `<a class="btn btn-outline-light btn-lg px-4" href="${href(s.link.href)}">${esc(s.link.text)}</a>` : ''}
            </div>
          </div></div></div>
        </div>`)}
      </div>
      ${many ? `<button class="carousel-control-prev" type="button" data-bs-target="#${id}" data-bs-slide="prev"><span class="carousel-control-prev-icon" aria-hidden="true"></span><span class="visually-hidden">Previous</span></button>
      <button class="carousel-control-next" type="button" data-bs-target="#${id}" data-bs-slide="next"><span class="carousel-control-next-icon" aria-hidden="true"></span><span class="visually-hidden">Next</span></button>` : ''}
    </section>`;
  },
  trust: () => trustStrip(),
  heading: b => (b.level <= 2 ? `<h2 class="section-title reveal">${esc(b.text)}</h2>` : `<h3 class="content-heading">${esc(b.text)}</h3>`),
  subheading: b => `<h4 class="h6 fw-bold mt-4 mb-2">${esc(b.text)}</h4>`,
  paragraph: b => `<p class="${b.lead ? 'lead text-center text-secondary mx-auto readable-narrow' : ''}">${esc(b.text)}</p>`,
  list: b => `<ul>${each(b.items, i => `<li class="mb-1">${esc(i)}</li>`)}</ul>`,
  image: b => `<img src="${href(b.src)}" alt="${esc(b.alt)}" class="content-img reveal" loading="lazy">`,
  // "Shop Summer" style link under a product row: a pill with an arrow circle, thin lines either side
  button: b => `<div class="section-cta"><a class="btn-cta" href="${href(b.href)}"><span>${esc(b.text)}</span><span class="btn-cta-arrow"><i class="fa-solid fa-arrow-right"></i></span></a></div>`,
  links: b => `<ul class="link-columns mb-4">${each(b.items, l => `<li><a href="${href(l.href)}" ${newTab(l.href)}>${esc(l.label)}</a></li>`)}</ul>`,
  linkCards: b => `<div class="link-cards mb-4">${each(b.groups, g => `
    <div class="card border-0 bg-body-tertiary reveal"><div class="card-body">
      <h3 class="h6 text-uppercase fw-bold mb-3">${esc(g.title)}</h3>
      <ul class="list-unstyled link-list mb-0">${each(g.items, l => `<li><a href="${href(l.href)}">${esc(l.label)}</a></li>`)}</ul>
    </div></div>`)}</div>`,
  // Icon cards: { items: [{ icon, title, text, href? }] } - help options, benefits ...
  actions: b => `<div class="row row-cols-1 row-cols-sm-2 row-cols-lg-${Math.min(b.items.length, 4)} g-3 my-3">${each(b.items, a => `
    <div class="col reveal"><div class="card action-card h-100 ${a.href ? 'clickable' : ''}"><div class="card-body">
      <span class="action-icon"><i class="fa-solid ${esc(a.icon)}"></i></span>
      <h3 class="h6 fw-bold mt-3 mb-1">${a.href ? `<a class="stretched-link" href="${href(a.href)}" ${newTab(a.href)}>${esc(a.title)}</a>` : esc(a.title)}</h3>
      ${a.text ? `<p class="small text-secondary mb-0">${esc(a.text)}</p>` : ''}
    </div></div></div>`)}</div>`,
  products: b => productGrid(b.productIds.map(id => PRODUCTS_BY_ID[id]).filter(Boolean)),
  tiles: b => `<div class="row row-cols-2 row-cols-md-4 g-2 g-md-3 my-3">
    ${each(b.items, t => `<div class="col reveal"><a class="tile" href="${href(t.href)}"><img src="${href(t.image)}" alt="${esc(t.label)}" loading="lazy"><span>${esc(t.label)}</span></a></div>`)}
  </div>`,
  banner: b => `<section class="banner row g-0 align-items-center my-4 my-md-5 reveal ${bannerCounter++ % 2 ? 'flex-md-row-reverse' : ''}">
    <div class="col-md-6"><img src="${href(b.image)}" alt="${esc(b.heading)}" loading="lazy"></div>
    <div class="col-md-6 p-4 p-lg-5 text-center">
      <h2 class="banner-title mb-3">${esc(b.heading)}</h2>
      ${b.text ? `<p class="lead">${esc(b.text)}</p>` : ''}
      ${b.button ? `<a class="btn-cta btn-cta-dark" href="${href(b.button.href)}"><span>${esc(b.button.text)}</span><span class="btn-cta-arrow"><i class="fa-solid fa-arrow-right"></i></span></a>` : ''}
    </div>
  </section>`,
  cards: b => `<div class="row row-cols-1 row-cols-sm-2 row-cols-lg-${Math.min(b.items.length, 3)} g-4 mb-4">
    ${each(b.items, c => `<div class="col reveal"><div class="card h-100 lift">
      <img src="${href(c.image)}" class="card-img-top object-fit-cover" style="height: 240px" alt="${esc(c.title)}" loading="lazy">
      <div class="card-body">
        <h5 class="card-title">${esc(c.title)}</h5>
        ${c.text ? `<p class="card-text">${esc(c.text)}</p>` : ''}
        ${c.button ? `<a class="btn btn-outline-dark" href="${href(c.button.href)}">${esc(c.button.text)}</a>` : ''}
      </div></div></div>`)}
  </div>`,
  faq: b => {
    const id = 'faq' + (++faqCounter);
    return `<div class="accordion mb-4" id="${id}">
      ${each(b.items, (item, i) => `
        <div class="accordion-item">
          <h4 class="accordion-header">
            <button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#${id}-${i}">${esc(item.q)}</button>
          </h4>
          <div id="${id}-${i}" class="accordion-collapse collapse" data-bs-parent="#${id}">
            <div class="accordion-body">${each(item.blocks, renderBlock)}</div>
          </div>
        </div>`)}
    </div>`;
  },
  // "Start Here": one joined search bar (where + when + button), quick date chips and a same-day countdown
  hero: b => `<section class="hero p-4 p-md-5 mb-4">
    <div class="hero-head">
      <div>
        ${b.kicker ? `<span class="hero-kicker"><span class="hero-dot"></span>${esc(b.kicker)}</span>` : ''}
        <h2 class="h3 mb-1 page-title">${esc(b.heading)}</h2>
        <p class="text-secondary mb-0">${esc(b.text)}</p>
      </div>
      ${b.cutoffText ? `<div class="hero-cutoff" id="heroCutoff"><i class="fa-regular fa-clock"></i><span></span></div>` : ''}
    </div>
    <form id="heroForm" class="hero-bar" novalidate>
      <div class="hero-field">
        <span class="hero-field-icon"><i class="fa-solid fa-location-dot"></i></span>
        <div class="hero-field-body">
          <label for="heroZip">${esc(b.zipLabel)}</label>
          <input class="hero-input" id="heroZip" name="zip" placeholder="${esc(b.zipPlaceholder)}" inputmode="numeric" maxlength="6" autocomplete="postal-code" pattern="[0-9]{5,6}" title="5 or 6 digits">
          <div class="invalid-feedback">${t('zipError')}</div>
        </div>
      </div>
      <div class="hero-field hero-date" id="heroDate">
        <span class="hero-field-icon"><i class="fa-regular fa-calendar"></i></span>
        <div class="hero-field-body">
          <label for="heroDateBtn">${esc(b.dateLabel)}</label>
          <button type="button" class="hero-input hero-date-btn" id="heroDateBtn" aria-haspopup="dialog" aria-expanded="false"><span></span><i class="fa-solid fa-chevron-down"></i></button>
          <input type="hidden" name="date">
        </div>
        <div class="hero-cal" role="dialog" aria-label="${esc(b.dateLabel)}" hidden></div>
      </div>
      <button class="btn hero-btn">${esc(b.button.text)}<i class="fa-solid fa-arrow-right"></i></button>
    </form>
    ${b.quickDates ? `<div class="hero-quick">
      <span class="hero-quick-label">${esc(b.quickLabel)}</span>
      ${each(b.quickDates, q => `<button type="button" class="hero-chip" data-days="${esc(String(q.days))}">${esc(q.text)}</button>`)}
    </div>` : ''}
  </section>`
};
const renderBlock = b => (BLOCKS[b.type] ? BLOCKS[b.type](b) : '');

// The soft box shown when there is nothing to list (empty cart, product not found, empty page).
// title / text / buttons are HTML (already escaped by the caller).
const emptyState = ({ icon, title, text = '', buttons = '', cls = 'my-4' }) => `
  <div class="empty-state text-center p-4 p-md-5 ${cls} fade-in">
    <span class="action-icon mx-auto"><i class="fa-solid ${icon}"></i></span>
    <h2 class="h4 mt-3 page-title">${title}</h2>
    ${text ? `<p class="text-secondary">${text}</p>` : ''}
    ${buttons ? `<div class="d-flex flex-wrap justify-content-center gap-2 mt-3">${buttons}</div>` : ''}
  </div>`;

// Breadcrumb from [{label, href}]
function renderBreadcrumb(items) {
  if (!items || !items.length) return '';
  return `<nav aria-label="breadcrumb"><ol class="breadcrumb small">
    ${each(items, c => (c.href
      ? `<li class="breadcrumb-item"><a href="${href(c.href)}">${esc(c.label)}</a></li>`
      : `<li class="breadcrumb-item active" aria-current="page">${esc(c.label)}</li>`))}
  </ol></nav>`;
}

// One Bootstrap form field from JSON: { name, label, type, required, pattern, help, autocomplete }
// inRow = true when the fields sit in a Bootstrap .row: fields marked "half" then share a line on wider screens.
function formField(f, value = '', inRow = false) {
  const attrs = [
    `class="form-control" id="f_${esc(f.name)}" name="${esc(f.name)}"`,
    f.autocomplete && `autocomplete="${esc(f.autocomplete)}"`,
    f.required && 'required',
    f.pattern && `pattern="${esc(f.pattern)}"`,
    f.maxlength && `maxlength="${esc(f.maxlength)}"`,
    f.placeholder && `placeholder="${esc(f.placeholder)}"`
  ].filter(Boolean).join(' ');
  const input = f.type === 'textarea'
    ? `<textarea ${attrs} rows="2">${esc(value)}</textarea>`
    : `<input type="${esc(f.type)}" ${attrs} value="${esc(value)}">`;
  const feedback = `<div class="invalid-feedback">${f.help ? esc(f.help) : `${t('fillIn')} ${esc(f.label.toLowerCase())}.`}</div>`;
  // Password fields get an "eye" button to show / hide what you typed.
  const field = f.type === 'password'
    ? `<div class="input-group has-validation">${input}<button class="btn btn-outline-secondary" type="button" data-toggle-password="f_${esc(f.name)}" aria-label="Show password"><i class="fa-solid fa-eye"></i></button>${feedback}</div>`
    : input + feedback;
  return `<div class="mb-3${inRow ? (f.half ? ' col-6' : ' col-12') : ''}">
    <label class="form-label" for="f_${esc(f.name)}">${esc(f.label)}</label>
    ${field}
    ${f.help ? `<div class="form-text">${esc(f.help)}</div>` : ''}
  </div>`;
}
