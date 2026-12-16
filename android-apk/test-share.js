// Drives the real UI with chess.com's mobile share text pasted verbatim.
const https = require('https');
const puppeteer = require('puppeteer-core');

const SHARE = 'Check out this #chess game: Nasi-Magelangan vs xy777777777 - https://www.chess.com/live/game/188161350802';
const ID = '188161350802';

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

/* Real PGN through the same chain the Java resolver uses. */
async function realPgn() {
  const meta = JSON.parse((await get('https://www.chess.com/callback/live/game/' + ID)).body);
  const white = meta.players.bottom.username.toLowerCase();
  const d = new Date(meta.game.endTime * 1000);
  const url = 'https://api.chess.com/pub/player/' + encodeURIComponent(white) +
    '/games/' + d.getUTCFullYear() + '/' + String(d.getUTCMonth() + 1).padStart(2, '0');
  const games = JSON.parse((await get(url)).body).games;
  const match = games.find(g => g.url && g.url.endsWith('/' + ID));
  return match.pgn;
}

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok });
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail ? '  -> ' + detail : ''));
}

(async () => {
  const PGN = await realPgn();
  console.log('real PGN:', PGN.length, 'chars\n');

  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: 'new', args: ['--no-sandbox']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));

  await page.goto('http://127.0.0.1:8731/', { waitUntil: 'networkidle2' });
  await page.waitForFunction(
    () => document.getElementById('engine-text').textContent.indexOf('Stockfish 19') > -1,
    { timeout: 90000 }
  ).catch(() => {});

  // --- parser handles the share prose in the browser too ---
  const parsed = await page.evaluate((t) => parseChessComLink(t), SHARE);
  check('Parses the mobile share text', parsed && parsed.id === '188161350802', JSON.stringify(parsed));

  const parsedWeb = await page.evaluate(() =>
    parseChessComLink('https://www.chess.com/game/live/188151671720?move=0'));
  check('Still parses web link order', parsedWeb && parsedWeb.id === '188151671720');

  const parsedBad = await page.evaluate(() =>
    parseChessComLink('Check out this #chess game: A vs B - https://lichess.org/abc'));
  check('Rejects non-chess.com prose', parsedBad === null);

  // --- open the modal, paste the prose, stub the native bridge ---
  await page.click('#btn-pgn');
  await new Promise(r => setTimeout(r, 200));

  await page.evaluate((shareText, pgn) => {
    window.__pendingLink = null;
    window.ChessCom = {
      request: (id, link) => {
        window.__pendingLink = link;
        setTimeout(() => {
          window.__chessComResult(id, {
            ok: true,
            pgn: pgn,
            info: 'Nasi-Magelangan vs xy777777777 (1-0)'
          });
        }, 40);
      }
    };

    const input = document.getElementById('cc-link');
    input.focus();
    input.value = shareText;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true }));
  }, SHARE, PGN);

  // Paste handler should auto-fetch without extra clicks
  let loaded = false;
  try {
    await page.waitForFunction(() => state.positions.length > 40, { timeout: 60000, polling: 200 });
    loaded = true;
  } catch (_) {}
  const st = await page.evaluate(() => ({
    plies: state.positions.length - 1,
    white: state.headers.White,
    black: state.headers.Black,
    elo: state.headers.WhiteElo,
    result: state.headers.Result,
    modalClosed: document.getElementById('modal-pgn').classList.contains('hidden'),
    sentLink: window.__pendingLink
  }));
  check('Paste alone auto-loads the game', loaded, st.plies + ' plies');
  check('Raw share text reached the fetcher', typeof st.sentLink === 'string' && st.sentLink.includes('chess.com'), st.sentLink);
  check('Players parsed', st.white === 'Nasi-Magelangan' && st.black === 'xy777777777',
    st.white + ' vs ' + st.black);
  check('Elo parsed', st.elo === '533', 'WhiteElo ' + st.elo);
  check('Result parsed', st.result === '1-0', st.result);
  check('Modal closed after import', st.modalClosed);

  // Board must match the PGN across the game
  const boardOk = await page.evaluate(() => {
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
      if (exp.size !== act.size) return 'size@' + i;
      for (const [sq, k] of exp) if (act.get(sq) !== k) return 'mismatch@' + i + ':' + sq;
    }
    return 'ok';
  });
  check('Board in sync across the game', boardOk === 'ok', boardOk);

  let classified = 0;
  try {
    await page.waitForFunction(() => document.querySelectorAll('.mv-chip').length > 8, { timeout: 180000, polling: 500 });
  } catch (_) {}
  classified = await page.$$eval('.mv-chip', e => e.length);
  check('Game gets analysed', classified > 8, classified + ' chips');

  check('No JS errors', errors.length === 0, errors.slice(0, 2).join(' | '));

  await page.screenshot({ path: 'shot-share-loaded.png' });
  await browser.close();

  const failed = results.filter(r => !r.ok);
  console.log('\n' + (results.length - failed.length) + '/' + results.length + ' checks passed');
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error('HARNESS', e); process.exit(2); });
