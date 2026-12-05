// store.js - everything the site remembers lives in the browser's localStorage.
// localStorage only stores text, so we turn objects into text with JSON.stringify
// and back into objects with JSON.parse.
//
// NOTE: this is a practice site with no server. Real websites must NEVER keep
// passwords in the browser - they send them to a server that stores a secure hash.

const Store = {
  read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  },
  write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
    // Tell the page something changed, so the cart badge etc. can update.
    document.dispatchEvent(new CustomEvent('store-changed', { detail: key }));
  },

  // ---------- cart: [{ id, size, extra, qty }] ----------
  cart() { return this.read('if_cart', []); },
  addToCart(id, qty = 1, size = 'Standard', extra = 0) {
    const cart = this.cart();
    const line = cart.find(l => l.id === id && l.size === size);
    if (line) line.qty += qty; else cart.push({ id, size, extra, qty });
    this.write('if_cart', cart);
  },
  setQty(index, qty) {
    const cart = this.cart();
    if (qty <= 0) cart.splice(index, 1); else cart[index].qty = qty;
    this.write('if_cart', cart);
  },
  clearCart() { this.write('if_cart', []); },
  cartCount() { return this.cart().reduce((sum, l) => sum + l.qty, 0); },

  // ---------- wishlist: [productId, ...] ----------
  wishlist() { return this.read('if_wishlist', []); },
  isWished(id) { return this.wishlist().includes(id); },
  toggleWish(id) {
    const list = this.wishlist();
    const i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1); else list.push(id);
    this.write('if_wishlist', list);
    return i < 0; // true = it was added
  },

  // ---------- accounts ----------
  users() { return this.read('if_users', []); },
  addUser(user) { const u = this.users(); u.push(user); this.write('if_users', u); },
  findUser(email) { return this.users().find(u => u.email.toLowerCase() === email.toLowerCase()); },
  currentUser() { const email = this.read('if_session', null); return email ? this.findUser(email) : null; },
  signIn(email) { this.write('if_session', email); },
  signOut() { localStorage.removeItem('if_session'); document.dispatchEvent(new CustomEvent('store-changed')); },

  // ---------- orders ----------
  orders() { return this.read('if_orders', []); },
  addOrder(order) { const o = this.orders(); o.push(order); this.write('if_orders', o); },

  // ---------- delivery details typed on the home page ----------
  delivery() { return this.read('if_delivery', {}); },
  setDelivery(d) { this.write('if_delivery', d); }
};

// ---------- recently viewed products (newest first, max 8) ----------
Store.recent = function () { return this.read('if_recent', []); };
Store.addRecent = function (id) {
  const list = [id, ...this.recent().filter(x => x !== id)].slice(0, 8);
  localStorage.setItem('if_recent', JSON.stringify(list)); // no 'store-changed' needed
};
