// Builds the single-file standalone HTML from the shared app sources.
// The only difference from the APK build is where Stockfish 19 comes from:
// the APK bundles it, this file fetches it from a CDN.
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const WWW = path.join(ROOT, 'app', 'assets');

const read = (p) => fs.readFileSync(path.join(WWW, p), 'utf8');

const CDN_SOURCES = `const ENGINE_SOURCES = [
  {
    js: 'https://unpkg.com/stockfish@19.0.1/bin/stockfish-19-lite-single.js',
    wasm: 'https://unpkg.com/stockfish@19.0.1/bin/stockfish-19-lite-single.wasm'
  },
  {
    js: 'https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/stockfish-19-lite-single.js',
    wasm: 'https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/stockfish-19-lite-single.wasm'
  }
];`;

const BUNDLED_SOURCES = `const ENGINE_SOURCES = [
  { js: 'vendor/stockfish-19-lite-single.js', wasm: 'vendor/stockfish-19-lite-single.wasm' }
];`;

let html = read('index.html');
let css = read('css/app.css');
let js = read('js/app.js');
const chessJs = read('vendor/chess.min.js');

// Point the engine at the CDN instead of bundled files.
if (js.indexOf(BUNDLED_SOURCES) === -1) {
  console.error('FAIL: could not find the bundled engine block to replace');
  process.exit(1);
}
js = js.replace(BUNDLED_SOURCES, CDN_SOURCES);

// Inline everything: no external requests except the engine.
html = html.replace(
  '<link rel="stylesheet" href="css/app.css">',
  '<style>\n' + css + '\n</style>'
);

html = html.replace(
  '<script src="vendor/chess.min.js"></script>',
  '<script>\n' + chessJs + '\n</script>'
);

html = html.replace(
  '<script src="js/app.js"></script>',
  '<script>\n' + js + '\n</script>'
);

if (html.indexOf('src="js/app.js"') > -1 || html.indexOf('href="css/app.css"') > -1) {
  console.error('FAIL: an external reference survived inlining');
  process.exit(1);
}

const out = path.join(ROOT, '..', 'chessreview_local.html');
fs.writeFileSync(out, html, 'utf8');

const kb = Math.round(Buffer.byteLength(html) / 1024);
console.log('standalone -> ' + out + ' (' + kb + ' KB)');
