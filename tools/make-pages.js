// make-pages.js - writes one small "shell" .html file for every page in data/pages.json.
// index.html goes in the main folder; every other page goes in pages/ and gets
// <base href="../"> so its links, images and data still start from the main folder.
// Every shell is identical except for its <title> and data-page="...".
// They are tiny: js/boot.js adds everything else.
// The real content comes from data/pages/<slug>.json and is drawn by js/app.js.
//
// Run after adding a new page to data/pages.json:   node tools/make-pages.js

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const pages = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'pages.json'), 'utf8'));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

fs.mkdirSync(path.join(ROOT, 'pages'), { recursive: true });
for (const p of pages) {
  const isHome = p.file === 'index.html';
  const base = isHome ? '' : '\n    <base href="../">';
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${esc(p.title)} | Interflora</title>${base}
    <!-- boot.js adds Bootstrap, icons, our CSS and the scripts (one list for all pages) -->
    <script src="js/boot.js"></script>
</head>
<!-- The content comes from data/pages/${esc(p.slug)}.json, drawn by js/app.js -->
<body data-page="${esc(p.slug)}"></body>
</html>
`;
  fs.writeFileSync(path.join(ROOT, isHome ? '' : 'pages', p.file), html);
}
console.log(`wrote ${pages.length} page shells`);
