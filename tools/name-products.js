// name-products.js - gives every product a real name, description and price.
//
// THE PROBLEM: the original site copied the same 4 names ("Luckylily Bouquet",
// "Luminous Bouquet", "Picnic Tulips", "Freespirit Bouquet") onto ~1,670 products,
// all with the same description and price. A red rose photo was called "Picnic Tulips".
//
// THE FIX: tools/image-colours.json holds numbers measured from each photo
// (how much red, pink, green... and whether the background is see-through).
// From those numbers we guess what the photo shows and pick a name that fits it.
//
// Run once from the project folder:   node tools/name-products.js
// It only changes products that still have one of the 4 placeholder names, so
// running it again is safe. Product ids never change, so carts and links keep working.

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const productsFile = path.join(ROOT, 'data', 'products.json');
const products = JSON.parse(fs.readFileSync(productsFile, 'utf8'));
const colours = JSON.parse(fs.readFileSync(path.join(__dirname, 'image-colours.json'), 'utf8'));

const PLACEHOLDERS = ['Luckylily Bouquet', 'Luminous Bouquet', 'Picnic Tulips', 'Freespirit Bouquet'];

// ---------- 1. Word lists ----------
// First word of a bouquet name, chosen by the photo's main colour.
const COLOUR_WORDS = {
  red: ['Ruby', 'Crimson', 'Scarlet', 'Cherry', 'Velvet', 'Passion', 'Cardinal', 'Flame', 'Garnet', 'Rouge'],
  pink: ['Blush', 'Rosy', 'Petal', 'Peony', 'Candy', 'Sweetheart', 'Flamingo', 'Ballet', 'Pastel', 'Cupid'],
  orange: ['Sunset', 'Tangerine', 'Apricot', 'Marigold', 'Amber', 'Mango', 'Harvest', 'Coral', 'Saffron', 'Ember'],
  yellow: ['Sunshine', 'Golden', 'Lemon', 'Buttercup', 'Honey', 'Sunbeam', 'Daybreak', 'Citrus', 'Meadow', 'Sunny'],
  purple: ['Lavender', 'Violet', 'Plum', 'Amethyst', 'Lilac', 'Orchid', 'Twilight', 'Iris', 'Mulberry', 'Royal'],
  blue: ['Ocean', 'Azure', 'Sky', 'Bluebell', 'Sapphire', 'Coastal', 'Indigo', 'Misty', 'Harbor', 'Cornflower'],
  white: ['Pearl', 'Ivory', 'Snow', 'Moonlight', 'Cloud', 'Serene', 'Linen', 'Grace', 'Porcelain', 'Silver'],
  mixed: ['Garden', 'Rainbow', 'Confetti', 'Carnival', 'Wildflower', 'Festival', 'Joyful', 'Spring', 'Kaleido', 'Bright']
};
// Second word of a bouquet name (any colour).
const BOUQUET_WORDS = ['Charm', 'Delight', 'Dream', 'Bliss', 'Whisper', 'Glow', 'Splendor', 'Embrace',
  'Melody', 'Radiance', 'Sonnet', 'Garden', 'Wishes', 'Medley', 'Harmony', 'Promise', 'Treasure', 'Kiss',
  'Celebration', 'Elegance', 'Serenade', 'Smiles', 'Reverie', 'Romance'];
const BOUQUET_ENDINGS = ['Bouquet', 'Bouquet', 'Bouquet', 'Arrangement', 'Posy', 'Bunch'];

const PLANT_NAMES = {
  first: ['Leafy', 'Evergreen', 'Fern', 'Jade', 'Mossy', 'Emerald', 'Willow', 'Tropic', 'Forest', 'Sage', 'Palm', 'Ivy'],
  last: ['Haven', 'Retreat', 'Oasis', 'Corner', 'Sanctuary', 'Grove', 'Nook', 'Garden', 'Charm', 'Hideaway'],
  ending: ['Plant', 'Planter', 'Plant', 'Green Gift']
};
// Gifts and treats: the noun depends on the page the product sits on.
const GIFT_NOUNS = {
  'chocolates': ['Chocolate Box', 'Truffle Collection', 'Chocolate Gift Tin', 'Cocoa Hamper'],
  'chocolate-covered-strawberries': ['Dipped Strawberries', 'Strawberry Box', 'Berry Delights'],
  'cookies-baked-goods': ['Cookie Tin', 'Bakery Box', 'Baked Treats Box', 'Brownie Box'],
  'candy-sweets': ['Sweets Box', 'Candy Hamper', 'Treat Tin', 'Sweet Shop Box'],
  'fruitbasket': ['Fruit Basket', 'Orchard Hamper', 'Fresh Fruit Box'],
  'meat-and-cheese': ['Charcuterie Box', 'Cheese Board Hamper', 'Deli Hamper'],
  'teddybear': ['Teddy Gift Set', 'Cuddle Bundle']
};
const GIFT_DEFAULT = ['Gift Hamper', 'Gift Basket', 'Treat Box', 'Gourmet Hamper', 'Gift Box'];
const GIFT_FIRST = ['Classic', 'Grand', 'Deluxe', 'Signature', 'Festive', 'Little', 'Heritage', 'Golden',
  'Cozy', 'Hearty', 'Celebration', 'Thank-You', 'Sweet', 'Premium'];

// Pages about loss get gentle words instead.
const SYMPATHY_PAGES = /funeral|sympathy|memorial/;
const CALM_FIRST = ['Peaceful', 'Gentle', 'Tranquil', 'Eternal', 'Serene', 'Graceful', 'Tender', 'Heavenly', 'Quiet', 'Cherished', 'Everlasting', 'Loving'];
const CALM_SECOND = ['Remembrance', 'Comfort', 'Peace', 'Grace', 'Light', 'Memories', 'Serenity', 'Reflection', 'Embrace', 'Rest'];

const COLOUR_LABEL = { red: 'red', pink: 'pink', orange: 'orange', yellow: 'yellow', purple: 'purple', blue: 'blue', white: 'white' };

// ---------- 2. Small helpers ----------
// A "hash" turns text into a number. Same text = same number every time,
// so the same photo always gets the same name, even on different pages.
function hash(text) {
  let h = 2166136261;
  for (const ch of text) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const pick = (list, n) => list[n % list.length];
const roundTo50 = n => Math.round(n / 50) * 50;

// ---------- 3. What does the photo show? ----------
function describePhoto(c) {
  if (!c) return { kind: 'bouquet', main: 'mixed', second: null };
  const flowerColours = ['red', 'pink', 'orange', 'yellow', 'purple', 'blue', 'white'];
  const colourful = flowerColours.reduce((sum, k) => sum + (k === 'white' ? 0 : c[k]), 0);
  // Not a cut-out (solid background) => a styled photo: usually food or a hamper.
  if (c.whiteBorder < 0.6) return { kind: 'gift' };
  // Mostly brown with little green => chocolates, cookies or a teddy bear.
  if (c.brown > 0.3 && c.green < 0.15) return { kind: 'gift' };
  // Mostly green with few bright colours => a plant.
  if (c.green > 0.42 && colourful < 0.2) return { kind: 'plant' };
  // Otherwise a bouquet: find its two strongest colours.
  const ranked = flowerColours.map(k => [k, c[k]]).sort((a, b) => b[1] - a[1]);
  const [first, second] = ranked;
  const main = first[1] < 0.08 ? 'mixed' : first[0];
  // When three colours are all strong, it is a mixed bouquet.
  const mixed = ranked[2][1] > 0.09 && first[1] - ranked[2][1] < 0.08;
  return { kind: 'bouquet', main: mixed ? 'mixed' : main, second: second[1] > 0.1 && second[1] > first[1] * 0.4 ? second[0] : null };
}

// ---------- 4. Build name, description and price ----------
function makeProduct(p, photo, attempt) {
  const h = (hash(samePicture(p.image)) + attempt * 7919) >>> 0; // attempt > 0 when the name is already used on this page
  if (photo.kind === 'plant') {
    return {
      name: `${pick(PLANT_NAMES.first, h)} ${pick(PLANT_NAMES.last, h >>> 4)} ${pick(PLANT_NAMES.ending, h >>> 9)}`,
      description: pick(['Easy-Care Green Plant', 'Potted Plant, Ready To Gift', 'Leafy Indoor Plant', 'Living Green Gift'], h >>> 3),
      price: roundTo50(600 + (h % 14) * 50)
    };
  }
  if (photo.kind === 'gift') {
    const nouns = GIFT_NOUNS[p.category] || GIFT_DEFAULT;
    return {
      name: `${pick(GIFT_FIRST, h)} ${pick(nouns, h >>> 5)}`,
      description: pick(['Hand-Packed Gift, Delivered Fresh', 'Gourmet Treats To Share', 'Ready-To-Gift Hamper', 'Sweet And Savoury Treats'], h >>> 3),
      price: roundTo50(700 + (h % 22) * 50)
    };
  }
  // Funeral and sympathy pages need calm, respectful names - not "Candy Kiss Bunch".
  if (SYMPATHY_PAGES.test(p.category)) {
    const endings = p.category === 'funeral-wreaths-sprays' ? ['Wreath', 'Standing Spray', 'Tribute Spray'] : ['Arrangement', 'Bouquet', 'Tribute'];
    return {
      name: `${pick(CALM_FIRST, h)} ${pick(CALM_SECOND, h >>> 4)} ${pick(endings, h >>> 8)}`,
      description: photo.main === 'white' || photo.main === 'mixed' ? 'Soft Flowers In Gentle Tones'
        : `${cap(COLOUR_LABEL[photo.main])} Flowers, Arranged With Care`,
      price: roundTo50(650 + (h % 24) * 50)
    };
  }
  const first = pick(COLOUR_WORDS[photo.main], h);
  let second = pick(BOUQUET_WORDS, h >>> 4);
  if (second.toLowerCase() === first.toLowerCase()) second = pick(BOUQUET_WORDS, (h >>> 4) + 1);
  const description = photo.main === 'mixed'
    ? 'Mixture Of Bright Seasonal Flowers'
    : photo.second && photo.second !== photo.main
      ? `Mixture Of ${cap(COLOUR_LABEL[photo.main])} & ${cap(COLOUR_LABEL[photo.second])} Flowers`
      : `Mixture Of ${cap(COLOUR_LABEL[photo.main])} Flowers`;
  return {
    name: `${first} ${second} ${pick(BOUQUET_ENDINGS, h >>> 8)}`,
    description,
    price: roundTo50(450 + (h % 20) * 50)
  };
}
function cap(word) { return word[0].toUpperCase() + word.slice(1); }

// ---------- 5. Find copies of the same photo ----------
// The site saved the same bouquet under many file names (abs6.jpg = af4.jpg = an16.jpg ...).
// Copies have the same colour numbers, so we group them and treat each group as ONE picture.
const fingerprint = c => (c ? Object.values(c).map(x => Math.round(x * 50)).join(',') : '');
const firstFileWithPrint = {};
for (const [file, c] of Object.entries(colours)) firstFileWithPrint[fingerprint(c)] ??= file;
const samePicture = file => (colours[file] ? firstFileWithPrint[fingerprint(colours[file])] : file);

// ---------- 6. Apply to the products that need it ----------
// Group by page, so names can be kept unique on each page.
const usedOnPage = {};
for (const p of products) {
  (usedOnPage[p.category] = usedOnPage[p.category] || new Set());
  if (!PLACEHOLDERS.includes(p.name)) usedOnPage[p.category].add(p.name);
}
const pageHasOnlyPlaceholders = {};
for (const p of products) {
  const list = products.filter(x => x.category === p.category);
  pageHasOnlyPlaceholders[p.category] = new Set(list.map(x => x.name)).size <= 4;
}

// Some photos already have a real name on another page: reuse it, so one photo = one name.
const realName = {};
for (const p of products) {
  if (!PLACEHOLDERS.includes(p.name) || !pageHasOnlyPlaceholders[p.category]) realName[samePicture(p.image)] ??= p;
}

let changed = 0;
for (const p of products) {
  if (!PLACEHOLDERS.includes(p.name) || !pageHasOnlyPlaceholders[p.category]) continue;
  const photo = describePhoto(colours[p.image]);
  let made, attempt = 0;
  const known = SYMPATHY_PAGES.test(p.category) ? null : realName[samePicture(p.image)];
  if (known && !usedOnPage[p.category].has(known.name)) made = { name: known.name, description: known.description, price: known.price };
  else do { made = makeProduct(p, photo, attempt++); } while (usedOnPage[p.category].has(made.name) && attempt < 50);
  usedOnPage[p.category].add(made.name);
  p.name = made.name;
  p.description = made.description;
  p.price = made.price;
  // Old price is 15-40% higher, so the "% OFF" badges vary too.
  p.oldPrice = known && made.name === known.name ? known.oldPrice : roundTo50(made.price * (1.15 + (hash(p.id) % 6) * 0.05));
  if (p.oldPrice <= p.price) p.oldPrice = p.price + 100;
  changed++;
}

fs.writeFileSync(productsFile, JSON.stringify(products, null, 2) + '\n');
console.log(`Renamed ${changed} products.`);
