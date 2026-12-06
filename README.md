# Interflora – Flower & Gift Shop Website

A responsive online flower shop built with **HTML, CSS, Bootstrap 5 and plain JavaScript**.
All products, pages and on-screen text come from **JSON files**, and JavaScript builds each page
in the browser, so there is no hand-written HTML to repeat across 115 pages.

> This is a practice / portfolio project made for learning. It is not the official Interflora
> website, is not connected to the Interflora company, and does not take real orders or payments.

---

## Features

- **Home page** – photo slider, "Start Here" delivery box with a date picker, trust strip and newsletter sign-up
- **115 shop pages** – birthdays, sympathy, roses, plants, gifts, colours and more
- **1,700+ products**, each with its own name, price and discount
- **Product cards** – sale tag, savings, wishlist heart, Add To Cart
- **Quick view popup** and **product page** – full photo with hover-to-zoom, size choice (Standard / Deluxe / Premium), quantity
- **Filters and sorting** – occasion, flower type, colour, price range
- **Live search** – suggestions while you type, plus a full search results page
- **Cart & wishlist** – saved in the browser, so they stay after a refresh
- **Sign up / sign in**, checkout and order tracking (demo only, stored in the browser)
- **Fully responsive** – works on phones, tablets and desktops

## Built with

| Part | Used for |
|------|----------|
| HTML5 | One small "shell" file per page |
| CSS3 + Bootstrap 5.3 | Layout, grid, menus, popups and the custom look (`css/style.css`) |
| JavaScript (ES6) | Loads the JSON and draws every page |
| JSON | All products, pages and text |
| Font Awesome 6 | Icons |
| localStorage | Cart, wishlist, account and orders (no server needed) |

## Folder structure

```
├── index.html          Home page
├── pages/              All other pages (one small shell .html per page)
├── css/
│   └── style.css       All custom styles
├── js/
│   ├── boot.js         Loaded by every page: adds Bootstrap, icons, CSS and scripts
│   ├── app.js          Loads the JSON, draws header/footer, handles clicks
│   ├── pages.js        Page-specific screens (product, cart, search, sign-in …)
│   ├── render.js       Small functions that turn data into HTML
│   └── store.js        Cart, wishlist and account saved in the browser
├── data/
│   ├── site.json       Menus, footer, banners and all on-screen text
│   ├── pages.json      List of every page
│   ├── products.json   Every product (name, price, photo, category)
│   └── pages/          Content for each page
├── images/             Product and banner photos
└── tools/
    ├── serve.js        Small local web server
    └── make-pages.js   Re-creates the page shells from data/pages.json
```

## Run it on your computer

The pages load JSON files, and browsers block that when you just double-click an HTML file.
So run a small local server instead:

1. Install [Node.js](https://nodejs.org/) (any recent version).
2. Open a terminal in this folder and run:

   ```bash
   node tools/serve.js
   ```

3. Open **http://localhost:8080** in your browser.

(Any other static server works too, for example the VS Code **Live Server** extension.)

## Publish with GitHub Pages

1. Push this folder to a GitHub repository.
2. Go to **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, then **Save**.
3. After a minute the site is live at `https://<your-username>.github.io/<repository-name>/`.

## How to change things

| I want to… | Edit this |
|------------|-----------|
| Change a product's name, price or photo | `data/products.json` |
| Change menus, footer or any button text | `data/site.json` |
| Change what a page shows | `data/pages/<page-name>.json` |
| Change colours, spacing or fonts | `css/style.css` |
| Add a new page | Add it to `data/pages.json`, create `data/pages/<slug>.json`, then run `node tools/make-pages.js` |

## Screens

Works from small phones (360px) up to large desktop screens. Menus fold into a side panel on
phones, product grids go from 2 columns on phones to 3–4 on bigger screens, and popups become full-screen on small screens.

## Author

**Karthik** – [GitHub @Karthik-creator0706](https://github.com/Karthik-creator0706)
