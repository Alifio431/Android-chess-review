// Verifies the delivered standalone HTML: empty start, SF19 from CDN,
// game load, animation, flip. Runs against the file as shipped.
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const FILE = path.resolve(__dirname, '..', 'chessreview_local.html');
const PORT = 8734;

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok });
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail ? '  -> ' + detail : ''));
}

const server = http.createServer((req, res) => {
  fs.readFile(FILE, (err, data) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(data);
  });
});

(async () => {
  await new Promise(r => server.listen(PORT, r));

  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: 'new', args: ['--no-sandbox']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));

  await page.goto('http://127.0.0.1:' + PORT + '/', { waitUntil: 'networkidle2' });

  // 1. Fresh start, no template
  const empty = await page.evaluate(() => ({
    positions: state.positions.length,
    pgnText: state.pgnText,
    label: document.getElementById('move-count').textContent,
    coach: document.getElementById('coach-title').textContent,
    presets: document.querySelectorAll('.preset').length,
    pieces: document.querySelectorAll('.piece').length
  }));
  check('Opens with no game loaded', empty.positions === 1 && empty.pgnText === '',
    empty.label + ' / "' + empty.coach + '"');
  check('No sample presets', empty.presets === 0);
  check('Board shows start position', empty.pieces === 32, empty.pieces + ' pieces');

  // 2. Stockfish 19 from CDN
  let sf = false;
  try {
    await page.waitForFunction(
      () => document.getElementById('engine-text').textContent.indexOf('Stockfish 19') > -1,
      { timeout: 120000 });
    sf = true;
  } catch (_) {}
  check('Stockfish 19 loads from CDN', sf,
    await page.$eval('#engine-text', el => el.textContent));

  // 3. Share-text parsing
  const p = await page.evaluate(() => ({
    mobile: parseChessComLink('Check out this #chess game: A vs B - https://www.chess.com/live/game/123456789'),
    web: parseChessComLink('https://www.chess.com/game/live/123456789'),
    bad: parseChessComLink('https://lichess.org/abc')
  }));
  check('Parses mobile share text', p.mobile && p.mobile.id === '123456789');
  check('Parses web link', p.web && p.web.id === '123456789');
  check('Rejects non-chess.com', p.bad === null);

  // 4. Load a real game and analyse
  await page.evaluate(() => {
    const pgn = `[Event "Paris Opera Game"]
[White "Paul Morphy"]
[Black "Duke Karl"]
[WhiteElo "2600"]
[BlackElo "1950"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;
    document.getElementById('pgn-input').value = pgn;
    const r = parsePgn(pgn);
    if (r.ok) { state.currentPly = 0; renderPosition(null); renderAll(); }
    setTimeout(() => runAnalysis(), 50);
  });

  let analysed = false;
  try {
    await page.waitForFunction(() => document.querySelectorAll('.mv-chip').length > 8,
      { timeout: 180000, polling: 500 });
    analysed = true;
  } catch (_) {}
  check('Analyses a loaded game', analysed,
    (await page.$$eval('.mv-chip', e => e.length)) + ' classified');

  const acc = await page.evaluate(() => ({
    w: document.getElementById('sum-w-acc').textContent,
    b: document.getElementById('sum-b-acc').textContent
  }));
  check('Accuracies computed', /\d/.test(acc.w) && /\d/.test(acc.b), acc.w + ' / ' + acc.b);

  // 5. Animation on a single-step move
  const anim = await page.evaluate(async () => {
    goToPly(0);
    await new Promise(r => setTimeout(r, 120));
    document.getElementById('btn-next').click();
    await new Promise(r => setTimeout(r, 70));
    const n = document.querySelectorAll('.piece.animating').length;
    await new Promise(r => setTimeout(r, 300));
    return n;
  });
  check('Pieces animate on move', anim > 0, anim + ' animating');

  // 6. Flip
  await page.click('#btn-flip');
  await new Promise(r => setTimeout(r, 150));
  check('Flip works', await page.evaluate(() => state.flipped) === true);

  check('No JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));

  await browser.close();
  server.close();

  const failed = results.filter(r => !r.ok);
  console.log('\n' + (results.length - failed.length) + '/' + results.length + ' checks passed');
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error('HARNESS', e); process.exit(2); });
