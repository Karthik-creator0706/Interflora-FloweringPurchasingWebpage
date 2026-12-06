// boot.js - the ONLY file every .html page links to.
// It adds the stylesheets, the page skeleton and the scripts, so this list lives
// in one place instead of being copied into 115 pages.
// To upgrade Bootstrap, change the version number here once.

(function () {
  // Our own files get "?v=<time>" so the browser always loads the newest copy (no old cached CSS/JS).
  const fresh = src => (src.startsWith('http') ? src : `${src}?v=${Date.now()}`);
  const STYLES = [
    'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css',
    'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/all.min.css',
    'css/style.css'
  ];
  const SCRIPTS = [
    'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js',
    'js/store.js',
    'js/render.js',
    'js/pages.js',
    'js/app.js'
  ];

  // 1. Stylesheets + favicon go into <head>.
  // window.STYLES_READY lets app.js wait for the CSS, so the page never shows unstyled.
  window.STYLES_READY = Promise.all(STYLES.map(src => new Promise(done => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = fresh(src);
    link.onload = link.onerror = done;
    document.head.appendChild(link);
  })));
  const icon = document.createElement('link');
  icon.rel = 'icon';
  icon.href = 'images/title1.jpg';
  document.head.appendChild(icon);

  // 2. When the <body> exists, give it the skeleton app.js fills in.
  document.addEventListener('DOMContentLoaded', () => {
    document.body.insertAdjacentHTML('afterbegin', `
      <div id="site-header"></div>
      <main id="page" class="container py-4" aria-busy="true">
        <div class="text-center py-5"><div class="spinner-border" role="status"><span class="visually-hidden">Loading...</span></div></div>
      </main>
      <div id="site-footer"></div>`);

    // 3. Scripts, run in this exact order (async = false keeps the order).
    for (const src of SCRIPTS) {
      const s = document.createElement('script');
      s.src = fresh(src);
      s.async = false;
      document.body.appendChild(s);
    }
  });
})();
