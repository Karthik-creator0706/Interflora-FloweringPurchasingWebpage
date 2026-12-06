// pages.js - one function per page TEMPLATE.
// Each page JSON has a "template" field (home, category, content, product, cart,
// signin, signup, search, track). app.js calls the matching function below.
// `main` is the empty <main id="page"> element; `page` is the page's JSON.

const PAGE_SIZE = 12; // products shown before "Load more"

const Templates = {

  // ---------- Home page ----------
  home(main, page) {
    main.innerHTML = renderBlocks(page.blocks) + recentlyViewed(page.recentHeading);

    // Remember the zip + date typed into the "Start Here" box, then go shopping.
    const form = document.getElementById('heroForm');
    if (!form) return;
    const hero = page.blocks.find(b => b.type === 'hero');
    const saved = Store.delivery();
    const today = localISO(new Date());
    form.zip.value = saved.zip || '';
    // An old saved date in the past is no use: start on the first day we can still deliver.
    const firstDay = () => localISO(addDays(new Date(), pastCutoff(hero) ? 1 : 0));
    // Our own calendar (the browser's built-in one can't be styled)
    const picker = datePicker(document.getElementById('heroDate'), form.date, { min: firstDay(), note: hero.calendarNote, onPick: () => markChip() });
    picker.set(saved.date && saved.date >= firstDay() ? saved.date : firstDay());

    // Only digits in the pin / zip box
    form.zip.addEventListener('input', () => { form.zip.value = form.zip.value.replace(/\D/g, '').slice(0, 6); });

    // Quick pick chips (Today / Tomorrow / This weekend) fill the date; the matching chip lights up.
    const chips = [...document.querySelectorAll('.hero-chip')];
    const chipDate = days => {
      if (days !== 'weekend') return localISO(addDays(new Date(), Number(days)));
      // first Saturday or Sunday we can still deliver on
      let d = new Date(firstDay() + 'T00:00');
      while (d.getDay() !== 6 && d.getDay() !== 0) d = addDays(d, 1);
      return localISO(d);
    };
    const markChip = () => chips.forEach(c => c.classList.toggle('active', chipDate(c.dataset.days) === form.date.value));
    chips.forEach(c => c.addEventListener('click', () => { picker.set(chipDate(c.dataset.days)); markChip(); }));
    markChip();

    // Same-day countdown, updated every 30 seconds
    const cutoff = document.querySelector('#heroCutoff span');
    if (cutoff) {
      const tick = () => {
        const end = new Date(); end.setHours(hero.cutoffHour, 0, 0, 0);
        const mins = Math.ceil((end - new Date()) / 60000);
        const todayChip = chips.find(c => c.dataset.days === '0');
        if (todayChip) todayChip.disabled = mins <= 0;
        if (mins <= 0) { cutoff.textContent = hero.cutoffPassedText; return; }
        const time = (mins >= 60 ? `${Math.floor(mins / 60)}h ` : '') + `${mins % 60}m`;
        cutoff.innerHTML = esc(hero.cutoffText).replace('{time}', `<strong>${time}</strong>`);
      };
      tick();
      setInterval(tick, 30000);
    }

    onValidSubmit(form, () => {
      Store.setDelivery({ zip: form.zip.value, date: form.date.value });
      location.href = encodeURI(pagePath(hero.button.href));
    });
  },

  // ---------- Any page that is mostly text (About, Delivery, Sitemap, Help ...) ----------
  content(main, page) {
    main.innerHTML = `
      ${renderBreadcrumb(page.breadcrumb)}
      ${page.heading ? pageTitle(page.heading, 'text-center my-3') : ''}
      <div class="mx-auto readable">${renderBlocks(page.blocks)}</div>`;
  },

  // ---------- Product list pages (Roses, Birthday, All Gifts ...) ----------
  category(main, page) {
    const all = (page.productIds || []).map(id => PRODUCTS_BY_ID[id]).filter(Boolean);
    const filters = page.filters.filter(f => f.label !== 'Sort');
    const sortFilter = page.filters.find(f => f.label === 'Sort');
    const state = { chosen: {}, sort: 'Relevance', shown: PAGE_SIZE };

    main.innerHTML = `
      ${renderBreadcrumb(page.breadcrumb)}
      ${pageTitle(page.heading)}
      ${page.intro ? `<p class="text-secondary intro clamp" id="intro">${esc(page.intro)}</p>
        <button class="btn btn-link btn-sm p-0 mb-2" id="introToggle">${t('readMore')}</button>` : ''}

      ${all.length ? `
      <div class="filter-bar d-flex flex-wrap gap-2 align-items-center border-top border-bottom py-3 my-3">
        ${sortFilter ? `<select class="form-select form-select-sm w-auto" id="sortSelect" aria-label="Sort">
          ${each(sortFilter.options, o => `<option>${esc(o)}</option>`)}</select>` : ''}
        ${each(filters, (f, i) => `
          <div class="dropdown">
            <button class="btn btn-sm btn-outline-dark dropdown-toggle" data-bs-toggle="dropdown" data-bs-auto-close="outside">
              ${esc(f.label)} <span class="badge text-bg-dark d-none" data-fcount="${esc(f.label)}"></span>
            </button>
            <div class="dropdown-menu p-3 shadow-sm">
              ${each(f.options, (o, j) => {
                // how many products on this page match this option? 0 = greyed out
                const n = all.filter(p => matchesFilter(p, f.label, o)).length;
                return `
                <div class="form-check">
                  <input class="form-check-input" type="checkbox" id="f${i}_${j}" data-filter="${esc(f.label)}" value="${esc(o)}" ${n ? '' : 'disabled'}>
                  <label class="form-check-label text-nowrap d-flex justify-content-between gap-3" for="f${i}_${j}">${esc(o)} <span class="text-secondary small">${n}</span></label>
                </div>`;
              })}
            </div>
          </div>`)}
        <span class="ms-auto small text-secondary" id="resultCount"></span>
      </div>
      <div class="d-flex flex-wrap gap-2 mb-3" id="chips"></div>
      <div id="grid"></div>
      <div class="text-center mt-4" id="more"></div>` : `
      ${emptyState({ icon: 'fa-seedling', title: t('emptyCategoryTitle'), text: t('emptyCategoryText'),
        buttons: each(page.suggestions, s => `<a class="btn btn-outline-dark rounded-pill px-4" href="${href(s.href)}">${esc(s.label)}</a>`) })}
      <h2 class="section-title">${t('bestSellers')}</h2>
      ${productGrid(PRODUCTS.filter(x => x.category === 'all-best-sellers').slice(0, 4))}`}

      <div class="mt-5 mx-auto readable">${renderBlocks(page.blocks)}</div>`;

    // "Read more" for long intros
    document.getElementById('introToggle')?.addEventListener('click', e => {
      const open = document.getElementById('intro').classList.toggle('clamp');
      e.target.textContent = SITE.text[open ? 'readMore' : 'readLess'];
    });
    if (!all.length) return;

    const boxes = () => main.querySelectorAll('[data-filter]');
    const draw = () => {
      let list = all.filter(p => filters.every(f => {
        const picked = state.chosen[f.label] || [];
        return !picked.length || picked.some(option => matchesFilter(p, f.label, option));
      }));
      if (/low/i.test(state.sort)) list = [...list].sort((a, b) => a.price - b.price);
      if (/high/i.test(state.sort)) list = [...list].sort((a, b) => b.price - a.price);

      document.getElementById('grid').innerHTML = list.length
        ? productGrid(list.slice(0, state.shown))
        : `<p class="text-center text-secondary py-5">${t('noFilterMatch')}</p>`;
      document.getElementById('resultCount').innerHTML = t('productsCount', { shown: list.length, total: all.length });
      document.getElementById('more').innerHTML = list.length > state.shown
        ? `<button class="btn btn-outline-dark px-5" id="loadMore">${t('loadMore', { left: list.length - state.shown })}</button>` : '';

      // Little removable "chips" for every active filter
      const active = Object.entries(state.chosen).flatMap(([label, opts]) => opts.map(o => ({ label, o })));
      document.getElementById('chips').innerHTML = active.length ? each(active, c => `
        <button class="btn btn-sm btn-light border rounded-pill chip" data-chip="${esc(c.label)}" data-value="${esc(c.o)}">
          ${esc(c.o)} <i class="fa-solid fa-xmark ms-1"></i></button>`) + `<button class="btn btn-sm btn-link" data-chip="*">${t('clearAll')}</button>` : '';
      main.querySelectorAll('[data-fcount]').forEach(badge => {
        const n = (state.chosen[badge.dataset.fcount] || []).length;
        badge.textContent = n;
        badge.classList.toggle('d-none', !n);
      });
      revealOnScroll();
    };
    const readBoxes = () => {
      state.chosen = {};
      boxes().forEach(b => { if (b.checked) (state.chosen[b.dataset.filter] ||= []).push(b.value); });
      state.shown = PAGE_SIZE;
      draw();
    };

    boxes().forEach(b => b.addEventListener('change', readBoxes));
    document.getElementById('sortSelect')?.addEventListener('change', e => { state.sort = e.target.value; draw(); });
    main.addEventListener('click', e => {
      if (e.target.closest('#loadMore')) { state.shown += PAGE_SIZE; draw(); }
      const chip = e.target.closest('[data-chip]');
      if (chip) {
        boxes().forEach(b => {
          if (chip.dataset.chip === '*' || (b.dataset.filter === chip.dataset.chip && b.value === chip.dataset.value)) b.checked = false;
        });
        readBoxes();
      }
    });
    draw();
  },

  // ---------- ProductDetails.html?id=roses-3 ----------
  product(main, page) {
    const p = PRODUCTS_BY_ID[new URLSearchParams(location.search).get('id')];
    if (!p) {
      main.innerHTML = emptyState({ icon: 'fa-magnifying-glass', title: esc(page.notFound), cls: 'my-4',
        buttons: `<a class="btn btn-dark" href="pages/Shop%20All.html">${t('shopAll')}</a>` });
      return;
    }
    document.title = `${p.name} | ${SITE.brand}`;
    Store.addRecent(p.id);
    const category = PAGES.find(x => x.slug === p.category);
    const related = PRODUCTS.filter(x => x.category === p.category && x.id !== p.id).slice(0, 4);

    main.innerHTML = `
      ${renderBreadcrumb([{ label: 'Home', href: 'index.html' }, category && { label: category.title, href: category.file }, { label: p.name }].filter(Boolean))}
      <div class="row g-4 g-lg-5">
        <div class="col-md-6">
          <div class="zoom rounded-4" id="zoom"><img src="${href(p.image)}" alt="${esc(p.name)}"></div>
        </div>
        <div class="col-md-6">${productBuyBox(p, 'pd', true)}</div>
      </div>
      ${related.length ? `<h2 class="section-title">${esc(page.relatedHeading)}</h2>${productGrid(related)}` : ''}
      ${recentlyViewed(page.recentHeading, p.id)}`;

    setupBuyBox(main, p, 'pd');

    setupZoom(document.getElementById('zoom'));
  },

  // ---------- Cart + wishlist + checkout ----------
  cart(main, page) {
    const draw = () => {
      const summary = cartSummary();
      const wished = Store.wishlist().map(id => PRODUCTS_BY_ID[id]).filter(Boolean);
      main.innerHTML = `
        ${pageTitle(page.heading, 'mb-4')}
        ${summary.lines.length ? `
        <div class="row g-4">
          <div class="col-lg-8">${cartLines(summary)}</div>
          <div class="col-lg-4">
            <div class="card border-0 bg-body-tertiary sticky-lg-top summary-card"><div class="card-body">
              <h2 class="h5">${t('orderSummary')}</h2>
              ${cartTotals(summary)}
              <button class="btn btn-dark btn-lg w-100 mt-3" data-bs-toggle="modal" data-bs-target="#checkoutModal">${t('checkout')}</button>
              <a class="btn btn-link w-100" href="${href(page.emptyButton.href)}">${esc(page.emptyButton.text)}</a>
            </div></div>
          </div>
        </div>` : emptyCart(page)}

        <h2 class="section-title" id="wishlist">${esc(page.wishlistHeading)}</h2>
        ${wished.length ? productGrid(wished) : `<p class="text-center text-secondary">${esc(page.wishlistEmpty)}</p>`}
        ${checkoutModal(page.checkout, summary)}`;

      if (summary.lines.length) setupCheckout(page.checkout, summary);
      revealOnScroll();
    };

    // Redraw whenever the cart or wishlist changes (but not while the checkout window is open).
    document.addEventListener('store-changed', e => {
      if (document.querySelector('#checkoutModal.show')) return;
      if (e.detail === 'if_wishlist' || e.detail === 'if_cart') setTimeout(draw);
    });
    draw();
    if (location.hash === '#wishlist') document.getElementById('wishlist').scrollIntoView();
  },

  // ---------- Sign In ----------
  signin(main, page) {
    main.innerHTML = authCard(page, `
      ${each(page.fields, f => formField(f))}
      <div class="alert alert-danger d-none" id="authError"></div>
      <button class="btn btn-dark w-100 btn-lg">${esc(page.button)}</button>
      <div class="d-flex flex-wrap justify-content-between gap-2 mt-3 small">
        <a href="#" id="forgot">${esc(page.forgotText)}</a>
        <span>${esc(page.signupText)} <a href="${href(page.signupLink.href)}">${esc(page.signupLink.label)}</a></span>
      </div>`);
    const form = main.querySelector('form');
    document.getElementById('forgot').onclick = e => { e.preventDefault(); showError(page.forgotMessage); };
    onValidSubmit(form, () => {
      const user = Store.findUser(form.email.value.trim());
      if (!user || user.password !== form.password.value) return showError(page.wrongLogin);
      Store.signIn(user.email);
      showToast(`${page.welcome}, ${user.firstName}!`);
      setTimeout(() => { location.href = 'index.html'; }, 800);
    });
  },

  // ---------- Sign Up ----------
  signup(main, page) {
    const [first, last, ...rest] = page.fields;
    main.innerHTML = authCard(page, `
      <div class="row"><div class="col-sm-6">${formField(first)}</div><div class="col-sm-6">${formField(last)}</div></div>
      ${each(rest, f => formField(f))}
      <ul class="list-unstyled small mb-3 pw-rules" id="pwRules">
        ${each(SITE.passwordRules, r => `<li data-rule="${esc(r.rule)}">${esc(r.text)}</li>`)}
      </ul>
      <div class="form-check mb-3">
        <input class="form-check-input" type="checkbox" id="terms" required>
        <label class="form-check-label" for="terms"><a href="${href(page.terms.href)}" target="_blank">${esc(page.terms.label)}</a></label>
      </div>
      <div class="alert alert-danger d-none" id="authError"></div>
      <button class="btn btn-dark w-100 btn-lg">${esc(page.button)}</button>
      <p class="text-center mt-3 small">${esc(page.signinText)} <a href="${href(page.signinLink.href)}">${esc(page.signinLink.label)}</a></p>`);
    const form = main.querySelector('form');

    // Tick each password rule green while the user types.
    form.password.addEventListener('input', () => {
      main.querySelectorAll('[data-rule]').forEach(li => {
        const ok = new RegExp(li.dataset.rule).test(form.password.value) && (li.dataset.rule !== '.{8,18}' || form.password.value.length <= 18);
        li.classList.toggle('ok', ok);
      });
    });
    onValidSubmit(form, () => {
      const email = form.email.value.trim();
      if (Store.findUser(email)) return showError(page.emailTaken);
      Store.addUser({ firstName: form.firstName.value.trim(), lastName: form.lastName.value.trim(), email, password: form.password.value });
      showToast(page.created);
      setTimeout(() => { location.href = encodeURI(pagePath(page.signinLink.href)); }, 1200);
    });
  },

  // ---------- search.html?q=rose ----------
  search(main, page) {
    const q = new URLSearchParams(location.search).get('q') || '';
    main.innerHTML = `
      ${pageTitle(page.heading, 'mb-3')}
      <form class="input-group input-group-lg mb-4" action="pages/search.html">
        <input class="form-control" type="search" name="q" value="${esc(q)}" placeholder="${esc(page.placeholder)}" autofocus>
        <button class="btn btn-dark" aria-label="Search"><i class="fa-solid fa-magnifying-glass"></i></button>
      </form>
      <div id="results"></div>
      <div class="row mt-4">${each(page.groups, g => `
        <div class="col-md-6 mb-4"><h2 class="h5">${esc(g.title)}</h2>${linkButtons(g.links)}</div>`)}
      </div>`;
    if (!q.trim()) return;

    const { pages, products } = searchProducts(q);
    const shown = products.slice(0, 48);
    document.getElementById('results').innerHTML = `
      ${pages.length ? `<p class="mb-2">Collections: ${each(pages.slice(0, 10), p => `<a class="badge text-bg-light border text-decoration-none fs-6 fw-normal me-1 mb-1" href="${href(p.file)}">${esc(p.title)}</a>`)}</p>` : ''}
      <p class="text-secondary">${products.length ? `${products.length} products found for "<strong>${esc(q)}</strong>"${products.length > shown.length ? ` - showing the first ${shown.length}` : ''}` : esc(page.noResults)}</p>
      ${productGrid(shown)}`;
  },

  // ---------- Track Your Order ----------
  track(main, page) {
    const user = Store.currentUser();
    const mine = user ? Store.orders().filter(o => o.email === user.email).reverse() : [];
    main.innerHTML = `
      <div class="row g-4">
        <div class="col-lg-6">
          ${pageTitle(page.heading)}
          <p class="text-secondary">${esc(page.intro)}</p>
          <form novalidate>
            ${each(page.fields, f => formField(f))}
            <button class="btn btn-dark btn-lg w-100">${esc(page.button)}</button>
          </form>
          <div id="trackResult" class="mt-4"></div>
          ${user ? '' : `<p class="mt-3"><a href="${href(page.signInNote.href)}">${esc(page.signInNote.text)}</a></p>`}
        </div>
        <div class="col-lg-5 offset-lg-1">
          <div class="card border-0 bg-body-tertiary"><div class="card-body">
            <h2 class="h5">${esc(page.hoursHeading)}</h2>
            <dl class="mb-0">${each(page.hours, h => `<dt>${esc(h.label)}</dt><dd class="text-secondary">${esc(h.value)}</dd>`)}</dl>
          </div></div>
          ${mine.length ? `<h2 class="h5 mt-4">${t('yourOrders')}</h2><ul class="list-group">${each(mine, o => `
            <li class="list-group-item d-flex justify-content-between gap-2"><span><strong>${esc(o.id)}</strong><br><small>${esc(o.date)} &middot; ${o.items.length} ${t('items')}</small></span>
            <button class="btn btn-sm btn-outline-dark align-self-center" data-track="${esc(o.id)}" data-last="${esc(o.lastName)}">${t('track')}</button></li>`)}</ul>` : ''}
        </div>
      </div>`;

    const form = main.querySelector('form');
    const icons = ['fa-receipt', 'fa-seedling', 'fa-truck', 'fa-house-circle-check'];
    const show = (id, last) => {
      const order = Store.orders().find(o => o.id.toLowerCase() === id.trim().toLowerCase() && o.lastName.toLowerCase() === last.trim().toLowerCase());
      const box = document.getElementById('trackResult');
      if (!order) { box.innerHTML = `<div class="alert alert-warning">${esc(page.notFound)}</div>`; return; }
      const step = orderStep(order);
      box.innerHTML = `<div class="card fade-in"><div class="card-body">
        <h3 class="h6">Order ${esc(order.id)} &middot; ${money(order.total)}</h3>
        <p class="small text-secondary mb-3">Delivery on ${esc(order.date)} to ${esc([order.name, order.lastName].filter(Boolean).join(' '))}</p>
        <div class="progress mb-3" style="height: 6px"><div class="progress-bar bg-success" style="width: ${(step / 3) * 100}%"></div></div>
        <div class="d-flex order-steps">${each(page.statuses, (s, i) => `<div class="step ${i <= step ? 'done' : ''}"><i class="fa-solid ${icons[i]}"></i>${esc(s)}</div>`)}</div>
      </div></div>`;
    };
    onValidSubmit(form, () => show(form.orderId.value, form.lastName.value));
    main.querySelectorAll('[data-track]').forEach(b => b.addEventListener('click', () => {
      form.orderId.value = b.dataset.track;
      form.lastName.value = b.dataset.last;
      show(b.dataset.track, b.dataset.last);
    }));
  }
};

// =====================================================================
// Shared helpers - written once, used by several templates (and app.js)
// =====================================================================

const todayISO = () => new Date().toISOString().slice(0, 10);
// yyyy-mm-dd in the shopper's own time zone (toISOString uses UTC, which can be a day off)
const localISO = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const pastCutoff = hero => hero.cutoffHour != null && new Date().getHours() >= hero.cutoffHour;

// A small pop-up calendar in the site's own style.
// field = the box that holds the button + .hero-cal panel, input = hidden input that keeps yyyy-mm-dd.
function datePicker(field, input, { min, note = '', onPick = () => {} }) {
  const btn = field.querySelector('.hero-date-btn');
  const panel = field.querySelector('.hero-cal');
  const today = localISO(new Date());
  const minMonth = min.slice(0, 7);
  let view = new Date(min + 'T00:00'); view.setDate(1);   // the month being shown

  const nice = iso => new Date(iso + 'T00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const set = iso => {
    input.value = iso;
    btn.querySelector('span').textContent = nice(iso);
    view = new Date(iso + 'T00:00'); view.setDate(1);
  };

  const draw = () => {
    const y = view.getFullYear(), m = view.getMonth();
    const month = `${y}-${String(m + 1).padStart(2, '0')}`;
    const lead = (new Date(y, m, 1).getDay() + 6) % 7;       // Monday-first week
    const days = new Date(y, m + 1, 0).getDate();
    let cells = '<span></span>'.repeat(lead);
    for (let d = 1; d <= days; d++) {
      const iso = `${month}-${String(d).padStart(2, '0')}`;
      const cls = ['hero-cal-day', iso === input.value && 'selected', iso === today && 'today'].filter(Boolean).join(' ');
      cells += `<button type="button" class="${cls}" data-iso="${iso}" ${iso < min ? 'disabled' : ''} tabindex="-1" aria-label="${nice(iso)}">${d}</button>`;
    }
    panel.innerHTML = `
      <div class="hero-cal-head">
        <button type="button" class="hero-cal-nav" data-month="-1" aria-label="Previous month" ${month <= minMonth ? 'disabled' : ''}><i class="fa-solid fa-chevron-left"></i></button>
        <strong>${view.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</strong>
        <button type="button" class="hero-cal-nav" data-month="1" aria-label="Next month"><i class="fa-solid fa-chevron-right"></i></button>
      </div>
      <div class="hero-cal-week">${['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(w => `<span>${w}</span>`).join('')}</div>
      <div class="hero-cal-grid">${cells}</div>
      ${note ? `<div class="hero-cal-note"><i class="fa-solid fa-truck-fast"></i>${esc(note)}</div>` : ''}`;
    // one day is reachable with Tab: the selected one, or the first open day
    const focusDay = panel.querySelector('.hero-cal-day.selected:not(:disabled)') || panel.querySelector('.hero-cal-day:not(:disabled)');
    if (focusDay) focusDay.tabIndex = 0;
  };

  const open = () => { draw(); panel.hidden = false; field.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); };
  const close = () => { panel.hidden = true; field.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); };

  btn.addEventListener('click', () => {
    if (!panel.hidden) return close();
    open();
    (panel.querySelector('[tabindex="0"]') || panel).focus();
  });
  panel.addEventListener('click', e => {
    const nav = e.target.closest('.hero-cal-nav');
    if (nav) { view.setMonth(view.getMonth() + Number(nav.dataset.month)); draw(); return; }
    const day = e.target.closest('.hero-cal-day');
    if (day && !day.disabled) { set(day.dataset.iso); onPick(); close(); btn.focus(); }
  });
  // Arrow keys move around the days, Escape closes
  panel.addEventListener('keydown', e => {
    if (e.key === 'Escape') { close(); btn.focus(); return; }
    const day = e.target.closest('.hero-cal-day');
    const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!day || !move) return;
    e.preventDefault();
    const next = localISO(addDays(new Date(day.dataset.iso + 'T00:00'), move));
    if (next < min) return;
    if (next.slice(0, 7) !== day.dataset.iso.slice(0, 7)) { view = new Date(next + 'T00:00'); view.setDate(1); draw(); }
    panel.querySelector(`[data-iso="${next}"]`)?.focus();
  });
  // Clicking anywhere else closes it
  document.addEventListener('click', e => { if (!field.contains(e.target)) close(); });
  // Clicking the empty part of the field opens it too
  field.addEventListener('click', e => { if (panel.hidden && !e.target.closest('.hero-date-btn, .hero-cal')) btn.click(); });

  return { set };
}

// Run `fn` only when every field of the form is valid; otherwise show Bootstrap's red messages.
function onValidSubmit(form, fn) {
  form.addEventListener('submit', e => {
    e.preventDefault();
    form.classList.add('was-validated');
    if (form.checkValidity()) fn();
  });
}

// Everything the cart page AND the cart drawer need, worked out in one place.
function cartSummary() {
  const lines = Store.cart()
    .map((l, index) => ({ ...l, index, product: PRODUCTS_BY_ID[l.id] }))
    .filter(l => l.product)
    .map(l => ({ ...l, unit: l.product.price + l.extra }));
  const subtotal = lines.reduce((s, l) => s + l.unit * l.qty, 0);
  const savings = lines.reduce((s, l) => s + (l.product.oldPrice ? (l.product.oldPrice - l.product.price) * l.qty : 0), 0);
  const delivery = subtotal === 0 || subtotal >= SITE.freeDeliveryOver ? 0 : SITE.deliveryFee;
  return { lines, subtotal, savings, delivery, total: subtotal + delivery };
}

const emptyCart = page => emptyState({ icon: 'fa-bag-shopping', title: esc(page.emptyText),
  buttons: `<a class="btn btn-dark" href="${href(page.emptyButton.href)}">${esc(page.emptyButton.text)}</a>` });

// Name, price, size, quantity and buttons - used by the product page AND quick view.
function productBuyBox(p, prefix, full) {
  const { sizes } = SITE.productOptions;
  return `<div class="buy-box">
    <h1 class="page-title buy-title ${full ? '' : 'h3'}">${esc(p.name)}</h1>
    <p class="buy-desc">${esc(p.description)}</p>
    <div class="buy-price">
      <div class="buy-price-row">
        <span class="buy-price-now" data-price>${money(p.price)}</span>
        ${p.oldPrice ? `<del data-old>${money(p.oldPrice)}</del><span class="buy-off">${percentOff(p)}% OFF</span>` : ''}
      </div>
      <div class="buy-price-note">
        ${p.oldPrice > p.price ? `<span class="buy-save"><i class="fa-solid fa-tag"></i>${t('youSave')} ${money(p.oldPrice - p.price)}</span>` : ''}
        <span><i class="fa-solid fa-circle-check"></i>${t('taxes')}</span>
      </div>
    </div>
    <div class="buy-label">${t('chooseSize')}</div>
    ${sizePicker(sizes, prefix)}
    <div class="buy-label">${t('quantity')}</div>
    <div class="buy-qty">${qtyStepper(prefix + 'qty')}${wishButton(p, 'buy-wish')}</div>
    <div class="buy-actions">
      <button class="btn buy-add" data-buy="add"><i class="fa-solid fa-bag-shopping me-2"></i>${t('addToCart')}</button>
      <button class="btn buy-now" data-buy="now">${t('buyNow')}<i class="fa-solid fa-bolt ms-2"></i></button>
    </div>
    ${full
      ? trustStrip(true)
      : `<a class="buy-more" href="${esc(productUrl(p.id))}">${esc(SITE.text.fullDetails.replace(/\s*→$/, ''))}<i class="fa-solid fa-arrow-right"></i></a>`}
  </div>`;
}

// Move the mouse over the photo to zoom into that spot (product page AND quick view).
function setupZoom(zoom) {
  const img = zoom.querySelector('img');
  zoom.addEventListener('mousemove', e => {
    const r = zoom.getBoundingClientRect();
    img.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
  });
}

// Wire up the buy box inside `root` (price follows the chosen size, buttons add to cart).
function setupBuyBox(root, p, prefix) {
  const { sizes } = SITE.productOptions;
  const size = () => sizes[root.querySelector(`[name=${prefix}size]:checked`).value];
  const qty = () => Math.min(20, Math.max(1, parseInt(root.querySelector(`#${prefix}qty`).value, 10) || 1));
  root.querySelectorAll(`[name=${prefix}size]`).forEach(r => r.addEventListener('change', () => {
    const price = root.querySelector('[data-price]');
    price.textContent = money(p.price + size().extra);
    const old = root.querySelector('[data-old]');
    if (old) old.textContent = money(p.oldPrice + size().extra);
    price.classList.remove('bump'); void price.offsetWidth; price.classList.add('bump');   // little pop when it changes
  }));
  root.querySelectorAll('[data-buy]').forEach(btn => btn.addEventListener('click', () => {
    Store.addToCart(p.id, qty(), size().label, size().extra);
    if (btn.dataset.buy === 'now') { location.href = 'pages/Cart.html'; return; }
    flashAdded(btn);
    showToast(`${p.name} ${SITE.text.addedToCart}`, 'Cart.html');
  }));
}

// A strip of the products this visitor looked at recently.
function recentlyViewed(heading, skipId) {
  const list = Store.recent().filter(id => id !== skipId).map(id => PRODUCTS_BY_ID[id]).filter(Boolean).slice(0, 4);
  return list.length ? `<h2 class="section-title">${heading ? esc(heading) : t('recentlyViewed')}</h2>${productGrid(list)}` : '';
}

// Search products + collections. Used by search.html AND the header suggestions.
function searchProducts(q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean).map(w => w.replace(/s$/, ''));
  // Each word must match the START of a word, so "red" finds "Red Roses" but not "covered".
  const safe = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // treat symbols like "&" as plain text
  const hits = text => words.every(w => new RegExp(`\\b${safe(w)}`).test(text.toLowerCase()));
  const pages = PAGES.filter(p => p.productCount && hits(`${p.title} ${p.file}`));
  const seen = new Set();
  const products = PRODUCTS.filter(p => {
    const key = `${p.name}|${p.price}`; // the same bouquet is listed on many pages - show it once
    if (seen.has(key) || !hits(`${p.name} ${p.description} ${p.category.replace(/-/g, ' ')}`)) return false;
    seen.add(key);
    return true;
  });
  return { pages, products };
}

// Does product p fit the filter option? (e.g. label "Color", option "Pink")
function matchesFilter(p, label, option) {
  if (label === 'Price Range') {
    const nums = option.match(/\d+/g).map(Number);
    return /above/i.test(option) ? p.price >= nums[0] : p.price >= nums[0] && p.price <= nums[1];
  }
  const text = `${p.name} ${p.description} ${p.category.replace(/-/g, ' ')}`.toLowerCase();
  // "Mixed" / "Multi-color" means a bouquet with many colours.
  if (/multi|mixed/i.test(option)) return /\b(mixed|multi|seasonal|rainbow)\b/.test(text);
  // Match whole words only, so "Red" does not match "covered" and "Lily" does not match "Lilac".
  // The ending is optional, so "Daisy" also finds "daisies" and "Rose" finds "roses".
  const stem = option.toLowerCase().replace(/(ies|y|s)$/, '');
  return new RegExp(`\\b${stem}(s|es|ies|y)?\\b`).test(text);
}

// Pretend progress for practice orders, based on the delivery date.
function orderStep(order) {
  const today = todayISO();
  if (order.date < today) return 3;
  if (order.date === today) return 2;
  return Date.now() - order.created > 60 * 60 * 1000 ? 1 : 0;
}

// Sign In + Sign Up share this layout: a photo on the left (computers only), the form on the right.
const authCard = (page, inner) => `
  <div class="auth-card card border-0 shadow-sm my-2 my-md-4 fade-in"><div class="row g-0">
    ${page.image ? `<div class="col-lg-6 d-none d-lg-block auth-photo">
      <img src="${href(page.image)}" alt="">
      ${page.quote ? `<p class="auth-quote">${esc(page.quote)}</p>` : ''}
    </div>` : ''}
    <div class="col-lg-6"><div class="p-4 p-md-5">
      <h1 class="h3 text-center mb-1 auth-title">${esc(page.heading)}</h1>
      <p class="text-center text-secondary mb-4">${esc(page.subheading)}</p>
      <form novalidate>${inner}</form>
    </div></div>
  </div></div>`;

function showError(message) {
  const box = document.getElementById('authError');
  box.textContent = message;
  box.classList.remove('d-none');
  box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); // restart the animation
}

// ---------- Checkout popup ----------
// Left: the form in numbered sections (from data/pages/cart.json "sections").
// Right: the order summary with the Place Order button. On phones the summary folds up at the top.
function checkoutModal(c, summary) {
  const saved = Store.delivery();
  const user = Store.currentUser();
  const prefill = { zip: saved.zip, name: user?.firstName, lastName: user?.lastName };
  const fieldsByName = Object.fromEntries(c.fields.map(f => [f.name, f]));
  const count = summary.lines.reduce((n, l) => n + l.qty, 0);
  const placeBtn = extra => `<button class="btn co-place ${extra}"><span>${esc(c.button)}</span><span class="co-place-total">${money(summary.total)}</span></button>`;

  const sectionBody = sec => {
    if (sec.fields.includes('date')) return `
      <div class="co-dates" id="coDates" role="radiogroup" aria-label="${esc(sec.title)}"></div>
      <div class="co-other-date">
        <label class="form-label small mb-1" for="f_date">${esc(c.dateLabels.other)}</label>
        <input type="date" class="form-control" id="f_date" name="date" required>
        <div class="invalid-feedback">${t('fillIn')} ${esc(fieldsByName.date.label.toLowerCase())}.</div>
      </div>`;
    if (sec.fields.includes('message')) return `
      <div class="co-ideas">${each(c.messageIdeas, m => `<button type="button" class="co-idea" data-idea="${esc(m)}">${esc(m)}</button>`)}</div>
      ${formField(fieldsByName.message)}
      <div class="co-count" id="coCount">0 / ${fieldsByName.message.maxlength}</div>`;
    return `<div class="row gx-3">${each(sec.fields, n => formField(fieldsByName[n], prefill[n] || '', true))}</div>`;
  };

  return `
    <div class="modal fade" id="checkoutModal" tabindex="-1" aria-labelledby="checkoutTitle" aria-hidden="true">
      <div class="modal-dialog modal-dialog-scrollable modal-fullscreen-md-down co-dialog"><div class="modal-content">
        <form novalidate id="checkoutForm" class="checkout-form">
          <div class="modal-header co-header">
            <div class="co-head-text">
              <h2 class="modal-title" id="checkoutTitle"><i class="fa-solid fa-lock"></i>${esc(c.heading)}</h2>
              <p class="mb-0">${esc(c.subheading)}</p>
            </div>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
            <div class="co-progress" aria-hidden="true"><span id="coBar"></span></div>
          </div>
          <div class="modal-body p-0">
            <div class="co-grid">
              <aside class="co-side">
                <button class="co-toggle d-lg-none collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#coSummary" aria-expanded="false">
                  <span><i class="fa-solid fa-bag-shopping"></i>${esc(c.summaryToggle)} (${count})</span>
                  <span class="fw-bold">${money(summary.total)} <i class="fa-solid fa-chevron-down co-chev"></i></span>
                </button>
                <div class="collapse co-summary" id="coSummary">
                  <h3 class="co-side-title d-none d-lg-block">${t('orderSummary')} <span>${count} ${t('items')}</span></h3>
                  <ul class="co-items">${each(summary.lines, l => `
                    <li>
                      <span class="co-thumb"><img src="${href(l.product.image)}" alt=""><b>${l.qty}</b></span>
                      <span class="min-w-0"><span class="co-item-name">${esc(l.product.name)}</span><small>${esc(l.size)}</small></span>
                      <span class="co-item-price">${money(l.unit * l.qty)}</span>
                    </li>`)}</ul>
                  <div class="co-totals">${cartTotals(summary)}</div>
                </div>
                ${placeBtn('d-none d-lg-flex')}
                <p class="co-status small mb-0" id="coStatus"></p>
                <ul class="co-trust">${each(c.trust, x => `<li><i class="fa-solid ${esc(x.icon)}"></i>${esc(x.text)}</li>`)}</ul>
              </aside>
              <div class="co-main">
                ${each(c.sections, (sec, i) => `
                  <section class="co-section" data-section="${i}">
                    <h3 class="co-section-title"><span class="co-num">${i + 1}</span><i class="fa-solid ${esc(sec.icon)}"></i>${esc(sec.title)}</h3>
                    ${sectionBody(sec)}
                  </section>`)}
              </div>
            </div>
          </div>
          <div class="modal-footer co-footer d-lg-none">${placeBtn('w-100')}</div>
        </form>
      </div></div>
    </div>`;
}

function setupCheckout(c, summary) {
  const form = document.getElementById('checkoutForm');
  const dateInput = form.date;
  const today = new Date();
  dateInput.min = localISO(today);

  // Quick date cards: today (until the same-day cut-off), then the next days.
  const closedToday = c.sameDayCutoffHour != null && today.getHours() >= c.sameDayCutoffHour;
  const dayName = (d, i) => (i === 0 ? c.dateLabels.today : i === 1 ? c.dateLabels.tomorrow : d.toLocaleDateString('en-IN', { weekday: 'short' }));
  document.getElementById('coDates').innerHTML = each([0, 1, 2, 3, 4], i => {
    const d = addDays(today, i);
    const off = i === 0 && closedToday;
    return `<button type="button" class="co-date" role="radio" aria-checked="false" data-date="${localISO(d)}" ${off ? 'disabled' : ''}>
      <span class="co-date-day">${esc(dayName(d, i))}</span>
      <span class="co-date-num">${d.getDate()}</span>
      <span class="co-date-month">${off ? esc(c.dateLabels.closed) : d.toLocaleDateString('en-IN', { month: 'short' })}</span>
    </button>`;
  });
  const dateCards = [...form.querySelectorAll('.co-date')];
  const markDate = () => dateCards.forEach(b => {
    const on = b.dataset.date === dateInput.value;
    b.classList.toggle('active', on); b.setAttribute('aria-checked', on);
  });
  dateCards.forEach(b => b.addEventListener('click', () => { dateInput.value = b.dataset.date; markDate(); update(); }));
  dateInput.addEventListener('change', markDate);
  const savedDate = Store.delivery().date;
  dateInput.value = savedDate && savedDate >= dateInput.min ? savedDate : (dateCards.find(b => !b.disabled)?.dataset.date || '');
  markDate();

  // Gift message: one-tap ideas + a live character count.
  const msg = form.message, counter = document.getElementById('coCount');
  const countMsg = () => { counter.textContent = `${msg.value.length} / ${msg.maxLength}`; };
  form.querySelectorAll('[data-idea]').forEach(b => b.addEventListener('click', () => {
    msg.value = b.dataset.idea; countMsg(); msg.focus();
    form.querySelectorAll('[data-idea]').forEach(x => x.classList.toggle('active', x === b));
  }));
  msg.addEventListener('input', countMsg);

  // Progress bar in the header + a tick on each finished section.
  const required = [...form.querySelectorAll('[required]')];
  const bar = document.getElementById('coBar'), status = document.getElementById('coStatus');
  function update() {
    const done = required.filter(el => el.checkValidity()).length;
    bar.style.width = `${(done / required.length) * 100}%`;
    status.textContent = c.progressText.replace('{done}', done).replace('{total}', required.length);
    form.querySelectorAll('.co-section').forEach(sec => {
      const need = [...sec.querySelectorAll('[required]')];
      sec.classList.toggle('done', need.length > 0 && need.every(el => el.checkValidity()));
    });
  }
  form.addEventListener('input', update);
  update();

  // On a failed submit, scroll to the first field that still needs filling in.
  form.addEventListener('submit', () => {
    if (!form.checkValidity()) form.querySelector(':invalid')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  onValidSubmit(form, () => {
    const order = {
      id: 'IF' + String(Date.now()).slice(-7),
      ...Object.fromEntries(new FormData(form)),
      email: Store.currentUser()?.email || null,
      items: summary.lines.map(l => ({ id: l.id, name: l.product.name, size: l.size, qty: l.qty, price: l.unit })),
      total: summary.total,
      created: Date.now()
    };
    Store.addOrder(order);
    Store.clearCart();
    const s = c.success;
    const when = new Date(`${order.date}T00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
    form.closest('.modal-dialog').classList.add('co-done');
    form.innerHTML = `
      <button type="button" class="btn-close co-done-close" data-bs-dismiss="modal" aria-label="Close"></button>
      <div class="co-success">
        <div class="co-check"><i class="fa-solid fa-check"></i></div>
        <h2 class="co-success-title">${esc(s.title)}</h2>
        <p class="text-secondary mb-4">${esc(s.text)}</p>
        <div class="co-ticket">
          <span class="co-ticket-label">${esc(s.numberLabel)}</span>
          <span class="co-ticket-row"><strong id="coOrderId">${esc(order.id)}</strong>
            <button type="button" class="btn btn-sm co-copy" id="coCopy"><i class="fa-regular fa-copy"></i> ${esc(s.copy)}</button></span>
          <span class="co-ticket-meta"><i class="fa-solid fa-truck"></i>${esc(s.deliveryTo.replace('{name}', `${order.name} ${order.lastName}`).replace('{date}', when))}</span>
          <span class="co-ticket-meta"><i class="fa-solid fa-receipt"></i>${order.items.length} ${t('items')} &middot; ${money(order.total)}</span>
        </div>
        <div class="co-success-btns">
          <a class="btn btn-dark btn-lg" href="pages/Track%20Your%20Order.html">${esc(s.track)}</a>
          <a class="btn btn-outline-dark btn-lg" href="index.html">${esc(s.continue)}</a>
        </div>
      </div>`;
    document.getElementById('coCopy').addEventListener('click', e => {
      navigator.clipboard?.writeText(order.id);
      e.currentTarget.innerHTML = `<i class="fa-solid fa-check"></i> ${esc(s.copied)}`;
    });
    document.getElementById('checkoutModal').addEventListener('hidden.bs.modal', () => location.reload());
  });
}
