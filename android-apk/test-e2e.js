// End-to-end checks: engine boots, animation moves pieces, flip works.
const puppeteer = require('puppeteer-core');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const URL = 'http://127.0.0.1:8731/';

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail ? '  -> ' + detail : ''));
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--allow-file-access-from-files']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });

  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(URL, { waitUntil: 'networkidle2' });

  // ---- empty start: no template auto-loaded ----
  const emptyState = await page.evaluate(() => ({
    moves: state.positions.length,
    pgnText: state.pgnText,
    countLabel: document.getElementById('move-count').textContent,
    coachTitle: document.getElementById('coach-title').textContent,
    linkField: !!document.getElementById('cc-link'),
    presetsGone: document.querySelectorAll('.preset').length === 0
  }));
  check('Starts with no game loaded', emptyState.moves === 1 && emptyState.pgnText === '',
    emptyState.moves + ' positions, label "' + emptyState.countLabel + '"');
  check('Removed the sample presets', emptyState.presetsGone);
  check('Empty state explains how to load', emptyState.coachTitle === 'No game loaded', emptyState.coachTitle);
  check('chess.com link field present', emptyState.linkField);

  // Board still shows 32 pieces at start position
  const startPieces = await page.$$eval('.piece', e => e.length);
  check('Empty board shows start position', startPieces === 32, startPieces + ' pieces');

  // Analyze with no game must refuse
  await page.click('#btn-analyze');
  await new Promise(r => setTimeout(r, 250));
  const refused = await page.evaluate(() => document.getElementById('move-count').textContent);
  check('Analyze refuses with no game', refused === 'no game', refused);

  // ---- load a game through the PGN textarea path ----
  await page.click('#btn-pgn');
  await new Promise(r => setTimeout(r, 120));
  await page.$eval('#pgn-input', el => {
    el.value = '[White "Alpha"]\n[Black "Beta"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 1/2-1/2';
  });
  await page.click('#btn-load');
  await new Promise(r => setTimeout(r, 500));
  const loadedOk = await page.evaluate(() => ({
    plies: state.positions.length - 1,
    white: state.headers.White,
    moves: document.getElementById('move-count').textContent
  }));
  check('Loading a PGN works', loadedOk.plies === 6 && loadedOk.white === 'Alpha',
    loadedOk.plies + ' plies, ' + loadedOk.moves);

  // Now load a longer game for the rest of the checks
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
  });
  await new Promise(r => setTimeout(r, 200));
  check('Game loaded for analysis', await page.evaluate(() => state.positions.length > 30));

  // Kick off a review of the loaded game. Cancel first, because clicking
  // Analyze while a review is running means "stop" by design.
  await page.evaluate(() => { cancelAnalysis(); runAnalysis(); });

  // ---- engine boot ----
  let engineOk = false;
  try {
    await page.waitForFunction(
      () => document.getElementById('engine-text').textContent.indexOf('Stockfish 19') > -1,
      { timeout: 60000 }
    );
    engineOk = true;
  } catch (_) {}
  const engineLabel = await page.$eval('#engine-text', el => el.textContent);
  check('Stockfish 19 boots as real WASM engine', engineOk, engineLabel);

  // ---- analysis produces classifications ----
  let analyzed = false;
  try {
    await page.waitForFunction(
      () => document.querySelectorAll('.mv-chip').length > 3,
      { timeout: 180000, polling: 500 }
    );
    analyzed = true;
  } catch (_) {}
  const chipCount = await page.$$eval('.mv-chip', els => els.length);
  check('Analysis classifies moves', analyzed, chipCount + ' classified');

  const accW = await page.$eval('#sum-w-acc', el => el.textContent);
  check('Accuracy computed for White', /\d/.test(accW), accW);

  // ---- piece identity preserved across navigation ----
  await page.evaluate(() => goToPly(0));
  await new Promise(r => setTimeout(r, 150));
  const before = await page.evaluate(() => {
    const els = Array.from(document.querySelectorAll('.piece'));
    return els.map(e => ({ t: e.style.transform, node: e }));
  });
  const beforeCount = await page.$$eval('.piece', e => e.length);

  await page.click('#btn-next');
  await new Promise(r => setTimeout(r, 90));

  // During a single-step move the moving piece should carry .animating
  const animatingDuring = await page.$$eval('.piece.animating', e => e.length);
  check('Piece carries transition class during move', animatingDuring > 0, animatingDuring + ' pieces');

  await new Promise(r => setTimeout(r, 320));

  const distinctTransforms = await page.evaluate(() => {
    const s = new Set();
    document.querySelectorAll('.piece').forEach(e => s.add(e.style.transform));
    return s.size;
  });
  check('Pieces occupy distinct squares after move', distinctTransforms === beforeCount - 1 || distinctTransforms === beforeCount, distinctTransforms + ' positions');

  // pawn e2 -> e4 should have moved
  const e4HasPawn = await page.evaluate(() => {
    const target = document.querySelectorAll('#pieces .piece')[0];
    return Array.from(document.querySelectorAll('.piece')).some(e =>
      e.style.transform === 'translate(400%,400%)' &&
      e.querySelector('svg path') && e.innerHTML.indexOf('wP') > -1);
  });

  // ---- board matches FEN after animated move ----
  const boardOk = await page.evaluate(() => {
    const fen = state.positions[state.currentPly].fen;
    const chess = new Chess(fen);
    const m = chess.board();
    const expected = new Map();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = m[r][c];
        if (p) expected.set(FILES[c] + RANKS[r], p.color + p.type.toUpperCase());
      }
    }
    const actual = new Map();
    for (const rec of board.pieces.values()) actual.set(rec.sq, rec.color + rec.type);
    if (expected.size !== actual.size) return 'size ' + actual.size + ' vs ' + expected.size;
    for (const [sq, k] of expected) if (actual.get(sq) !== k) return 'mismatch at ' + sq;
    return 'ok';
  });
  check('Animated board matches FEN', boardOk === 'ok', boardOk);

  // ---- multi-step navigation stays correct ----
  const navOk = await page.evaluate(async () => {
    const bad = [];
    for (let i = 1; i <= 12; i++) {
      goToPly(i);
      await new Promise(r => setTimeout(r, 40));
      const fen = state.positions[state.currentPly].fen;
      const chess = new Chess(fen);
      const m = chess.board();
      const expected = new Map();
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const p = m[r][c];
        if (p) expected.set(FILES[c] + RANKS[r], p.color + p.type.toUpperCase());
      }
      const actual = new Map();
      for (const rec of board.pieces.values()) actual.set(rec.sq, rec.color + rec.type);
      if (expected.size !== actual.size) { bad.push(i + ':size'); continue; }
      for (const [sq, k] of expected) if (actual.get(sq) !== k) { bad.push(i + ':' + sq); break; }
    }
    return bad.length ? bad.join(',') : 'ok';
  });
  check('Forward navigation (1..12) keeps board in sync', navOk === 'ok', navOk);

  const backOk = await page.evaluate(async () => {
    const bad = [];
    for (let i = 11; i >= 0; i--) {
      goToPly(i);
      await new Promise(r => setTimeout(r, 40));
      const fen = state.positions[state.currentPly].fen;
      const chess = new Chess(fen);
      const m = chess.board();
      const expected = new Map();
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const p = m[r][c];
        if (p) expected.set(FILES[c] + RANKS[r], p.color + p.type.toUpperCase());
      }
      const actual = new Map();
      for (const rec of board.pieces.values()) actual.set(rec.sq, rec.color + rec.type);
      if (expected.size !== actual.size) { bad.push(i + ':size'); continue; }
      for (const [sq, k] of expected) if (actual.get(sq) !== k) { bad.push(i + ':' + sq); break; }
    }
    return bad.length ? bad.join(',') : 'ok';
  });
  check('Backward navigation (11..0) keeps board in sync', backOk === 'ok', backOk);

  // ---- capture + castling + promotion handling ----
  const captureOk = await page.evaluate(async () => {
    // Opera game: 4. dxe5 is a capture, 12. O-O-O is castling
    const bad = [];
    for (let i = 0; i < state.positions.length; i++) {
      goToPly(i);
      await new Promise(r => setTimeout(r, 25));
      const fen = state.positions[i].fen;
      const chess = new Chess(fen);
      const m = chess.board();
      const expected = new Map();
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const p = m[r][c];
        if (p) expected.set(FILES[c] + RANKS[r], p.color + p.type.toUpperCase());
      }
      const actual = new Map();
      for (const rec of board.pieces.values()) actual.set(rec.sq, rec.color + rec.type);
      if (expected.size !== actual.size) { bad.push(i + ':size' + actual.size + '/' + expected.size); continue; }
      for (const [sq, k] of expected) if (actual.get(sq) !== k) { bad.push(i + ':' + sq); break; }
    }
    return bad.length ? bad.slice(0, 5).join(',') : 'ok';
  });
  check('Full game incl. captures/castling stays in sync', captureOk === 'ok', captureOk);

  // ---- flip control ----
  const flipBefore = await page.evaluate(() => state.flipped);
  await page.click('#btn-flip');
  await new Promise(r => setTimeout(r, 120));
  const flipAfter = await page.evaluate(() => state.flipped);
  check('Flip button toggles board', flipBefore !== flipAfter, String(flipAfter));

  const flipVisible = await page.evaluate(() => {
    const b = document.getElementById('btn-flip');
    const r = b.getBoundingClientRect();
    return r.width > 30 && r.height > 24 && b.textContent.trim().length > 0;
  });
  check('Flip button is labeled and visible', flipVisible);

  const flipBoardOk = await page.evaluate(() => {
    // In flipped view, square a8 must sit at visual bottom-left
    const v = visualOf('a8', true);
    return v && v.c === 7 && v.r === 7;
  });
  check('Flip maps coordinates correctly', flipBoardOk);

  await page.click('#btn-flip');
  await new Promise(r => setTimeout(r, 120));

  // ---- autoplay ----
  await page.evaluate(() => { goToPly(0); startAutoplay(); });
  await new Promise(r => setTimeout(r, 1500));
  const autoPly = await page.evaluate(() => state.currentPly);
  check('Autoplay advances plies', autoPly > 0, 'ply ' + autoPly);
  await page.evaluate(() => stopAutoplay());

  // ---- graph scrub ----
  const gBox = await page.$eval('#graph', el => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  });
  await page.mouse.click(gBox.x + gBox.w * 0.5, gBox.y + gBox.h * 0.5);
  await new Promise(r => setTimeout(r, 150));
  const scrubPly = await page.evaluate(() => state.currentPly);
  const expectedMid = await page.evaluate(() => Math.round(0.5 * (state.positions.length - 1)));
  check('Clicking graph jumps to ply', Math.abs(scrubPly - expectedMid) <= 1, scrubPly + ' vs ' + expectedMid);

  // ---- chess.com link import (native bridge stubbed) ----
  await page.click('#btn-pgn');
  await new Promise(r => setTimeout(r, 150));
  const modalOpen = await page.$eval('#modal-pgn', el => !el.classList.contains('hidden'));
  check('PGN modal opens', modalOpen);

  // With no native bridge, the username row should be visible
  const userRowVisible = await page.$eval('#cc-user-row', el => !el.classList.contains('hidden'));
  check('Browser build asks for a username', userRowVisible);

  // Simulate the Java -> JS callback resolving a fetch
  const bridgeOk = await page.evaluate(async () => {
    // Stub the bridge so request() answers through __chessComResult.
    window.ChessCom = {
      request: (id) => {
        setTimeout(() => {
          window.__chessComResult(id, {
            ok: true,
            pgn: '[White "Native"]\n[Black "Bridge"]\n\n1. d4 d5 2. c4 e6 1/2-1/2',
            info: 'Native vs Bridge (1/2-1/2)'
          });
        }, 30);
      }
    };

    const send = window.fetchViaNative
      ? window.fetchViaNative('https://www.chess.com/game/live/1234567890')
      : Promise.reject(new Error('fetchViaNative missing'));

    const r = await send;
    return r && r.pgn ? r.pgn.length : 0;
  });
  check('Native bridge resolves a fetched game', bridgeOk > 0, bridgeOk + ' chars');

  // Error path surfaces the message
  const bridgeErr = await page.evaluate(async () => {
    window.ChessCom = {
      request: (id) => {
        setTimeout(() => window.__chessComResult(id, { ok: false, error: 'That game is still in progress.' }), 20);
      }
    };
    try {
      await window.fetchViaNative('https://www.chess.com/game/live/999');
      return 'no error thrown';
    } catch (e) {
      return e.message;
    }
  });
  check('Native bridge surfaces errors', /in progress/.test(bridgeErr), bridgeErr);

  // Link validation
  const linkParse = await page.evaluate(() => ({
    live: parseChessComLink('https://www.chess.com/game/live/1234567890'),
    daily: parseChessComLink('https://www.chess.com/game/daily/987654321'),
    bare: parseChessComLink('1234567890'),
    bad: parseChessComLink('https://lichess.org/abc123')
  }));
  check('Parses chess.com live links', linkParse.live && linkParse.live.id === '1234567890');
  check('Parses chess.com daily links', linkParse.daily && linkParse.daily.id === '987654321');
  check('Rejects non-chess.com links', linkParse.bad === null);

  // Clean up the stub so nothing lingers
  await page.evaluate(() => { delete window.ChessCom; });

  // ---- ESPN: no runtime errors ----
  check('No uncaught JS errors', errors.length === 0, errors.slice(0, 3).join(' | '));

  // ---- screenshots ----
  await page.evaluate(() => goToPly(8));
  await new Promise(r => setTimeout(r, 400));
  await page.screenshot({ path: 'shot-desktop.png' });

  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await new Promise(r => setTimeout(r, 500));
  await page.screenshot({ path: 'shot-mobile.png', fullPage: true });

  await browser.close();

  const failed = results.filter(r => !r.ok);
  console.log('\n' + (results.length - failed.length) + '/' + results.length + ' checks passed');
  if (failed.length) {
    console.log('FAILED: ' + failed.map(f => f.name).join(', '));
    process.exit(1);
  }
})().catch(e => { console.error('HARNESS ERROR', e); process.exit(2); });
