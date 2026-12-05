// migrate-html-to-json.js  (ONE-TIME migration tool - already run, kept for learning)
//
// Reads the ORIGINAL hand-written pages from ../_backup-original-site and writes
// structured JSON into ./data. After this ran, the JSON files are the source of truth:
// edit data/*.json directly - the HTML pages are just empty shells filled by js/app.js.
//
// Run (only if you want to redo the migration from the backup):
//     node tools/migrate-html-to-json.js
// WARNING: it overwrites data/pages/*.json, data/products.json and data/site.json.

const fs = require('fs');
const path = require('path');

const SITE = path.join(__dirname, '..');
const SRC = path.join(SITE, '..', '_backup-original-site');
const OUT = path.join(SITE, 'data');
const PAGES_OUT = path.join(OUT, 'pages');
fs.mkdirSync(PAGES_OUT, { recursive: true });

// ---------- small text helpers ----------
const decode = s => s
  .replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#39;|&apos;/g, "'")
  .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const text = html => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').replace(/\s+([,.:;!?)])/g, '$1').trim();
const attr = (tag, name) => { const m = tag.match(new RegExp(name + '="([^"]*)"')); return m ? m[1] : null; };
const slugify = file => file.replace(/\.html$/i, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const money = s => { const m = (s || '').match(/(Rs\.|\$)\s*([\d,]+(\.\d+)?)/); return m ? Number(m[2].replace(/,/g, '')) : null; };

// ---------- link + image checking ----------
const htmlFiles = fs.readdirSync(SRC).filter(f => f.endsWith('.html')).sort();
const norm = s => s.toLowerCase().replace(/\.html$/, '').replace(/^all /, '').replace(/[^a-z0-9]/g, '');
const byNorm = new Map();
for (const f of htmlFiles) { byNorm.set(norm(f), f); byNorm.set(norm(f).replace(/s$/, ''), byNorm.get(norm(f).replace(/s$/, '')) || f); }
const problems = [];

// Turn whatever href the old HTML had into a real file name (or null / external URL).
function resolveLink(href, label) {
  if (href && /^(https?:|mailto:|tel:)/.test(href)) return href;
  const tries = [href, label].filter(Boolean).map(h => decodeURI(h).replace(/^\.?\//, ''));
  for (const t of tries) {
    if (htmlFiles.includes(t)) return t;
    const n = norm(t);
    if (byNorm.has(n)) return byNorm.get(n);
    if (byNorm.has(n.replace(/s$/, ''))) return byNorm.get(n.replace(/s$/, ''));
  }
  if (href) problems.push(`link not found: "${href}" (${label})`);
  return null;
}
function resolveImage(src) {
  if (!src) return null;
  const p = src.replace(/^\.?\//, '');
  if (!fs.existsSync(path.join(SITE, p))) problems.push('missing image: ' + p);
  return p;
}

// Inner HTML of the balanced element starting at `start`.
function innerOf(html, start, tag) {
  const re = new RegExp(`<${tag}\\b|</${tag}>`, 'gi');
  re.lastIndex = start;
  let depth = 0, m;
  while ((m = re.exec(html))) {
    if (m[0][1] === '/') { if (--depth === 0) return html.slice(html.indexOf('>', start) + 1, m.index); }
    else depth++;
  }
  return html.slice(start);
}

// ---------- site-wide header/footer (from index.html) ----------
function parseSite(html) {
  const header = (html.match(/<header>([\s\S]*?)<\/header>/) || [, ''])[1];
  const footer = (html.match(/<footer>([\s\S]*?)<\/footer>/) || [, ''])[1];
  const menu = [];
  const navRe = /<div class="nav(\d+)">\s*([^<]+?)\s*<div class="child\d*">/g;
  let m;
  while ((m = navRe.exec(header))) {
    const body = innerOf(header, header.indexOf('<div class="child', m.index), 'div');
    const columns = [];
    for (const c of body.matchAll(/<div class="(nav[a-z]\d?)">([\s\S]*?)<\/div>/g)) {
      const title = (c[2].match(/<h3[^>]*>([\s\S]*?)<\/h3>/) || [, null])[1];
      const links = [...c[2].matchAll(/<a href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)]
        .map(a => ({ label: text(a[2]), href: resolveLink(a[1], text(a[2])) }));
      columns.push({ title: title ? text(title) : 'More', links });
    }
    menu.push({ label: text(m[2]).replace('Occassions', 'Occasions'), columns });
  }
  const groups = [];
  let cur = null;
  const fRe = /<h[34][^>]*>([\s\S]*?)<\/h[34]>|<a href="([^"]*)"[^>]*class="(f|footg|footj)"[^>]*>([\s\S]*?)<\/a>/g;
  while ((m = fRe.exec(footer))) {
    if (m[1] !== undefined) { cur = { title: text(m[1]), links: [] }; groups.push(cur); }
    else if (cur) cur.links.push({ label: text(m[4]).replace(/^customer/, 'Customer'), href: resolveLink(m[2], text(m[4])) });
  }
  const social = [...footer.matchAll(/<a href="([^"]*)" class="footh"[^>]*><i\s+class="fa-brands fa-([a-z-]+)/g)]
    .map(s => ({ network: s[2], href: s[1] }));
  return {
    brand: 'INTERFLORA',
    tagline: 'Fresh flowers, plants & gifts delivered',
    currency: 'Rs.',
    favicon: 'images/title1.jpg',
    phone: '1.800.580.2913',
    deliveryFee: 99,
    freeDeliveryOver: 1500,
    announcement: { text: '10% Off On All Items - Discount Applied!', link: { label: 'Fill Your Home With Bright, Summer Blooms', href: 'Summer Flowers.html' } },
    headerLinks: [
      { label: 'Search', href: 'search.html', icon: 'fa-magnifying-glass' },
      { label: 'Help', href: 'help.html', icon: 'fa-circle-question' },
      { label: 'ProPerks', href: 'properks.html', icon: 'fa-crown' },
      { label: 'Sign In', href: 'Sign In.html', icon: 'fa-user', id: 'account' },
      { label: 'Wishlist', href: 'Cart.html#wishlist', icon: 'fa-heart', id: 'wishlist' },
      { label: 'Cart', href: 'Cart.html', icon: 'fa-bag-shopping', id: 'cart' }
    ],
    menu,
    footer: {
      groups: groups.filter(g => g.links.length && g.title !== 'Contact'),
      contact: { note: 'We are here for you 24 hours a day, 7 days a week', phone: '1.800.580.2913' },
      social,
      legal: ['Website Accessibility', 'General Terms & Conditions', 'ProPerks Terms & Conditions', 'Privacy Policy'],
      copyright: '© 2025 Interflora (learning project) - Tamilnadu, India'
    }
  };
}

// ---------- one product card ----------
function parseCard(card) {
  const priceHtml = (card.match(/<div class="price">([\s\S]*?)<\/div>/) || [, ''])[1];
  const img = card.match(/<img[^>]*>/);
  const price = money(priceHtml.replace(/<del[\s\S]*?<\/del>/, ''));
  const oldPrice = money((priceHtml.match(/<del[^>]*>([\s\S]*?)<\/del>/) || [, ''])[1]);
  return {
    name: text((card.match(/<h3[^>]*>([\s\S]*?)<\/h3>/) || [, ''])[1]),
    description: text((card.match(/<p class="par">([\s\S]*?)<\/p>/) || [, ''])[1]).replace(/^\(|\)$/g, '').trim(),
    image: img ? resolveImage(attr(img[0], 'src')) : null,
    price,
    oldPrice: oldPrice && oldPrice > price ? oldPrice : null
  };
}

// ---------- the page body as an ordered list of blocks ----------
const isQuestion = s => /\?$/.test(s) || (s.length < 70 && !/[.!:]$/.test(s) && /^[A-Z0-9]/.test(s) && s.split(' ').length <= 10);

function parseBlocks(body, page, products) {
  const blocks = [];
  // Read the body one <section>/<main>/<div class="box"> piece at a time, in reading order.
  const tokenRe = /<div class="box">|<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>|<(p|blockquote|li)\b[^>]*>[\s\S]*?<\/\1>|<img[^>]*>|<a [^>]*href="[^"]*"[^>]*>[\s\S]*?<\/a>|<button[^>]*>[\s\S]*?<\/button>|<\/section>/g;
  let m, skipUntil = -1, pendingTileImg = null;
  const last = () => blocks[blocks.length - 1];
  while ((m = tokenRe.exec(body))) {
    if (m.index < skipUntil) continue;
    const t = m[0];
    if (t === '</section>') { blocks.push({ type: '_break' }); continue; }
    if (t === '<div class="box">') {
      const inner = innerOf(body, m.index, 'div');
      skipUntil = m.index + inner.length + 10;
      const p = parseCard(inner);
      p.id = `${page.slug}-${products.length + 1}`;
      p.category = page.slug;
      products.push(p);
      if (last()?.type !== 'products') blocks.push({ type: 'products', productIds: [] });
      last().productIds.push(p.id);
      continue;
    }
    if (/^<img/.test(t)) {
      const src = resolveImage(attr(t, 'src'));
      if (/class="occasion\d"/.test(t)) { pendingTileImg = src; continue; } // next <a> is its label
      blocks.push({ type: 'image', src, alt: attr(t, 'alt') || '' });
      continue;
    }
    if (/^<h(\d)/.test(t)) { const s = text(t); if (s) blocks.push({ type: 'heading', level: Number(t[2]), text: s }); continue; }
    if (/^<a /.test(t) || /^<button/.test(t)) {
      const label = text(t);
      if (!label) continue;
      const href = /^<a /.test(t) ? resolveLink(attr(t, 'href'), label) : resolveLink(null, label);
      if (pendingTileImg) {
        if (last()?.type !== 'tiles') blocks.push({ type: 'tiles', items: [] });
        last().items.push({ label, image: pendingTileImg, href });
        pendingTileImg = null;
      } else if (/<button/.test(t)) blocks.push({ type: 'button', text: label, href });
      else {
        if (last()?.type !== 'links') blocks.push({ type: 'links', items: [] });
        last().items.push({ label, href });
      }
      continue;
    }
    // p / blockquote / li
    const s = text(t);
    if (!s) continue;
    const onlyLink = t.match(/^<(p|li)[^>]*>\s*<a [^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>\s*<\/(p|li)>$/);
    if (onlyLink) {
      if (last()?.type !== 'links') blocks.push({ type: 'links', items: [] });
      last().items.push({ label: s, href: resolveLink(onlyLink[2], s) });
      // skip the inner <a> token we just consumed
      skipUntil = m.index + t.length;
      continue;
    }
    if (t.startsWith('<li')) {
      if (last()?.type !== 'list') blocks.push({ type: 'list', items: [] });
      last().items.push(s);
    } else blocks.push({ type: isQuestion(s) ? 'subheading' : 'paragraph', text: s });
    skipUntil = m.index + t.length; // don't re-read links inside this paragraph
  }
  return groupBanners(blocks);
}

// A section that is just [image + heading + short text + button] becomes one "banner" block.
function groupBanners(blocks) {
  const out = [];
  let section = [];
  const flush = () => {
    const types = section.map(b => b.type).sort().join(',');
    const img = section.find(b => b.type === 'image');
    const h = section.find(b => b.type === 'heading');
    const onlyBannerParts = section.every(b => ['image', 'heading', 'paragraph', 'subheading', 'button'].includes(b.type));
    if (img && h && onlyBannerParts && section.filter(b => b.type === 'image').length === 1 && section.length <= 5) {
      const btn = section.find(b => b.type === 'button');
      out.push({
        type: 'banner', image: img.src, heading: h.text,
        text: section.filter(b => b.type === 'paragraph' || b.type === 'subheading').map(b => b.text).join(' ') || null,
        button: btn ? { text: btn.text, href: btn.href } : null
      });
    } else out.push(...section);
    section = [];
    return types;
  };
  for (const b of blocks) { if (b.type === '_break') flush(); else section.push(b); }
  flush();
  // merge consecutive tiles blocks (Shop By Color has two rows)
  const merged = [];
  for (const b of out) {
    const prev = merged[merged.length - 1];
    if (b.type === 'tiles' && prev?.type === 'tiles') prev.items.push(...b.items); else merged.push(b);
  }
  return merged;
}

const TEMPLATES = {
  'index': 'home', 'productdetails': 'product', 'cart': 'cart', 'sign-in': 'signin',
  'sign-up': 'signup', 'search': 'search', 'track-your-order': 'track'
};

function parsePage(file, html) {
  const slug = slugify(file);
  const body = html.split(/<\/header>/)[1]?.split(/<footer>/)[0] || '';
  const page = { slug, file, template: TEMPLATES[slug] || 'content', title: null, breadcrumb: [], heading: null, intro: null, filters: [], blocks: [] };
  const products = [];

  const bc = body.match(/<div class="absa">([\s\S]*?)<\/div>/);
  if (bc) {
    const parts = [...bc[1].matchAll(/<(a|span)[^>]*class="abs\d"[^>]*>([\s\S]*?)<\/\1>/g)].map(x => text(x[2])).filter(Boolean);
    page.breadcrumb = parts.map((label, i) => ({
      label,
      href: i === parts.length - 1 ? null : label === 'Home' ? 'index.html' : resolveLink(null, label)
    }));
  }
  const hd = body.match(/<div class="absb">([\s\S]*?)<\/div>/);
  if (hd) {
    page.heading = text((hd[1].match(/<h\d[^>]*>([\s\S]*?)<\/h\d>/) || [, ''])[1]) || null;
    page.intro = text((hd[1].match(/<p[^>]*>([\s\S]*?)<\/p>/) || [, ''])[1]) || null;
  }
  for (const d of body.matchAll(/<div class="dropdown\d+">\s*<button[^>]*>([\s\S]*?)<\/button>\s*<div class="dropdown-content\d*">([\s\S]*?)<\/div>/g)) {
    const label = text(d[1]).replace(/\(\)$/, '').replace(/^Sort:.*/, 'Sort');
    const options = [...d[2].matchAll(/<label[^>]*>([\s\S]*?)<\/label>/g)].map(o => text(o[1]).replace('Dairy', 'Daisy'));
    page.filters.push({ label, options });
  }
  if (page.filters.length) page.template = 'category';

  const cleaned = body
    .replace(/<div class="absa">[\s\S]*?<\/div>/, '')
    .replace(/<div class="absb">[\s\S]*?<\/div>/, '')
    .replace(/<div class="referencebox">[\s\S]*?(?=<section|$)/, '');
  page.blocks = parseBlocks(cleaned, page, products);

  // Category pages: pull the product grid(s) out into page.productIds, and turn the
  // old "no results ... Search Instead: [buttons]" into an emptyState object.
  if (page.template === 'category') {
    page.productIds = page.blocks.filter(b => b.type === 'products').flatMap(b => b.productIds);
    page.blocks = page.blocks.filter(b => b.type !== 'products');
    const i = page.blocks.findIndex(b => b.type === 'heading' && /sorry, there are no results/i.test(b.text));
    if (i >= 0) {
      const suggestions = [];
      let j = i + 1;
      if (page.blocks[j]?.type === 'paragraph' && /search instead/i.test(page.blocks[j].text)) j++;
      while (page.blocks[j]?.type === 'button') { suggestions.push({ label: page.blocks[j].text, href: page.blocks[j].href }); j++; }
      page.blocks.splice(i, j - i);
      page.suggestions = suggestions;
    }
  }
  page.title = page.heading || prettyName(file);
  return { page, products };
}
const prettyName = f => f.replace(/\.html$/i, '').replace(/^(.)/, c => c.toUpperCase());

// Old links that pointed nowhere (href="") get a sensible target, picked by their label.
const LINK_FIXES = {
  'Track an Order': 'Track Your Order.html', 'Track Order': 'Track Your Order.html',
  'I Have an Issue With My Order': 'help.html', 'Contact Us': 'Customer Care.html',
  'My Account': 'Sign In.html', 'I Forgot My Password': 'Sign In.html', 'Manage Email Preferences': 'Sign In.html',
  '1.800.580.2913': 'tel:18005802913'
};
function fixLinks(blocks) {
  for (const b of blocks) for (const it of b.items || []) if (it && typeof it === 'object' && !it.href && LINK_FIXES[it.label]) it.href = LINK_FIXES[it.label];
}

// ---------- run ----------
const site = parseSite(fs.readFileSync(path.join(SRC, 'index.html'), 'utf8'));
fs.writeFileSync(path.join(OUT, 'site.json'), JSON.stringify(site, null, 2));

const index = [], allProducts = [];
for (const f of htmlFiles) {
  if (f === 'json-demo.html') continue;
  const { page, products } = parsePage(f, fs.readFileSync(path.join(SRC, f), 'utf8'));
  fixLinks(page.blocks);
  // These pages were rewritten by hand after the first run - never overwrite them.
  const handWritten = ['index', 'interflora-blog', 'cart', 'productdetails', 'sign-in', 'sign-up', 'track-your-order', 'search'];
  const outFile = path.join(PAGES_OUT, page.slug + '.json');
  if (!(handWritten.includes(page.slug) && fs.existsSync(outFile))) fs.writeFileSync(outFile, JSON.stringify(page, null, 2));
  index.push({ slug: page.slug, file: f, title: page.title, template: page.template, productCount: products.length });
  allProducts.push(...products);
}
fs.writeFileSync(path.join(OUT, 'pages.json'), JSON.stringify(index, null, 2));
fs.writeFileSync(path.join(OUT, 'products.json'), JSON.stringify(allProducts, null, 2));

console.log(`pages: ${index.length}  products: ${allProducts.length}`);
console.log([...new Set(problems)].join('\n') || 'no broken links or images');
