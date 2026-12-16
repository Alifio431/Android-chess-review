// Fetches the real PGN for the sample link, then feeds it into the app exactly
// as the native bridge would, and checks it loads, renders and analyses.
const https = require('https');
const puppeteer = require('puppeteer-core');

const LINK = 'https://www.chess.com/game/live/188151671720?move=0';
const ID = '188151671720';

function get(url) {
  return new Promise((resolve) => {
    const req = https.get(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile Safari/537.36', 'Accept': 'application/json' }
    }, (res) => {
      let b = '';
      res.on('data', c => b += c);
      res.on('end', () => resolve({ status: res.statusCode, body: b }));
    });
    req.on('error', e => resolve({ status: 0, body: String(e) }));
    req.setTimeout(20000, () => { req.destroy(); resolve({ status: 0, body: 'timeout' }); });
  });
}

async function realChain() {
  const meta = JSON.parse((await get('https://www.chess.com/callback/live/game/' + ID)).body);
  const white = meta.players.bottom.username.toLowerCase();
  const d = new Date(meta.game.endTime * 1000);
  const url = 'https://api.chess.com/pub/player/' + encodeURIComponent(white) +
    '/games/' + d.getUTCFullYear() + '/' + String(d.getUTCMonth() + 1).padStart(2, '0');
  const games = JSON.parse((await get(url)).body).games;
  const match = games.find(g => g.url && g.url.endsWith('/' + ID));
  return { pgn: match.pgn, headers: meta.game.pgnHeaders };
}

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail ? '  -> ' + detail : ''));
}

(async () => {
  const { pgn, headers } = await realChain();
  console.log('fetched PGN:', pgn.length, 'chars,', headers.White, 'vs', headers.Black, '\n');

  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: 'new', args: ['--no-sandbox']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));

  await page.goto('http://127.0.0.1:8731/', { waitUntil: 'networkidle2' });

  // Wait for SF19
  await page.waitForFunction(
    () => document.getElementById('engine-text').textContent.indexOf('Stockfish 19') > -1,
    { timeout: 90000 }
  ).catch(() => {});

  // --- Drive the real UI: type the link, stub the native bridge to return this PGN ---
  const uiResult = await page.evaluate(async (realPgn, info) => {
    window.ChessCom = {
      request: (id) => {
        setTimeout(() => window.__chessComResult(id, { ok: true, pgn: realPgn, info: info }), 40);
      }
    };

    document.getElementById('cc-link').value = 'https://www.chess.com/game/live/188151671720?move=0';
    document.getElementById('btn-cc-import').click();

    // Wait for the game to load and analysis to begin
    for (let i = 0; i < 200; i++) {
      await new Promise(r => setTimeout(r, 150));
      if (state.positions.length > 40) break;
    }
    return {
      plies: state.positions.length - 1,
      white: state.headers.White,
      black: state.headers.Black,
      whiteElo: state.headers.WhiteElo,
      blackElo: state.headers.BlackElo,
      result: state.headers.Result,
      movesLabel: document.getElementById('move-count').textContent,
      modalClosed: document.getElementById('modal-pgn').classList.contains('hidden')
    };
  }, pgn, `${headers.White} vs ${headers.Black} (${headers.Result})`);

  check('Link import loads the real game', uiResult.plies > 40, uiResult.plies + ' plies');
  check('Player names parsed', uiResult.white === headers.White && uiResult.black === headers.Black,
    uiResult.white + ' vs ' + uiResult.black);
  check('Elo parsed despite clock comments', String(uiResult.whiteElo) === String(headers.WhiteElo),
    'WhiteElo ' + uiResult.whiteElo);
  check('Result parsed', uiResult.result === headers.Result, uiResult.result);
  check('Modal closes after import', uiResult.modalClosed);
  check('Move list populated', /moves/.test(uiResult.movesLabel), uiResult.movesLabel);

  // --- Board must match the final FEN of that PGN ---
  const boardOk = await page.evaluate(() => {
    const bad = [];
    for (let i = 0; i < state.positions.length; i++) {
      goToPly(i);
      const chess = new Chess(state.positions[i].fen);
      const m = chess.board();
      const exp = new Map();
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const p = m[r][c];
        if (p) exp.set(FILES[c] + RANKS[r], p.color + p.type.toUpperCase());
      }
      const act = new Map();
      for (const rec of board.pieces.values()) act.set(rec.sq, rec.color + rec.type);
      if (exp.size !== act.size) { bad.push(i + ':size'); continue; }
      for (const [sq, k] of exp) if (act.get(sq) !== k) { bad.push(i + ':' + sq); break; }
    }
    return bad.length ? bad.slice(0, 4).join(',') : 'ok';
  });
  check('Board in sync across the whole real game', boardOk === 'ok', boardOk);

  // --- Analysis results appear ---
  let classified = 0;
  try {
    await page.waitForFunction(() => document.querySelectorAll('.mv-chip').length > 10, { timeout: 180000, polling: 500 });
  } catch (_) {}
  classified = await page.$$eval('.mv-chip', e => e.length);
  check('Real game gets classified', classified > 10, classified + ' chips');

  const accs = await page.evaluate(() => ({
    w: document.getElementById('sum-w-acc').textContent,
    b: document.getElementById('sum-b-acc').textContent
  }));
  check('Both accuracies computed', /\d/.test(accs.w) && /\d/.test(accs.b), accs.w + ' / ' + accs.b);

  check('No JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));

  await page.screenshot({ path: 'shot-real-game.png' });
  await browser.close();

  const failed = results.filter(r => !r.ok);
  console.log('\n' + (results.length - failed.length) + '/' + results.length + ' checks passed');
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error('HARNESS', e); process.exit(2); });
