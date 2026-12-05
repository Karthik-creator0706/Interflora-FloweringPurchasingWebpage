// make-pages.js - writes one small "shell" .html file for every page in data/pages.json.
// Every shell is identical except for its <title> and data-page="...".
// The real content comes from data/pages/<slug>.json and is drawn by js/app.js.
//
// Run after adding a new page to data/pages.json:   node tools/make-pages.js

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const pages = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'pages.json'), 'utf8'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

for (const p of pages) {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${esc(p.title)} | Interflora</title>
    <link rel="icon" href="images/title1.jpg">
    <!-- Bootstrap 5 + Font Awesome icons + our own brand styles -->
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/all.min.css">
    <link rel="stylesheet" href="css/style.css">
</head>
<body data-page="${esc(p.slug)}">
    <!-- This page is empty on purpose: js/app.js fills it from data/pages/${esc(p.slug)}.json -->
    <div id="site-header"></div>
    <main id="page" class="container py-4" aria-busy="true">
        <div class="text-center py-5"><div class="spinner-border" role="status"><span class="visually-hidden">Loading...</span></div></div>
    </main>
    <div id="site-footer"></div>

    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
    <script src="js/store.js"></script>
    <script src="js/render.js"></script>
    <script src="js/pages.js"></script>
    <script src="js/app.js"></script>
</body>
</html>
`;
  fs.writeFileSync(path.join(ROOT, p.file), html);
}
console.log(`wrote ${pages.length} page shells`);
