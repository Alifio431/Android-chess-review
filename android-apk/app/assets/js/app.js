/* ============================================================
   ChessReview Local — app logic
   Engine: Stockfish 19 (WASM) with offline alpha-beta fallback
   ============================================================ */

'use strict';

/* ------------------------------------------------------------
   Piece artwork (cburnett-inspired vectors)
   ------------------------------------------------------------ */
const PIECE_SVGS = {
  wP: '<svg viewBox="0 0 45 45"><path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#fff" stroke="#111827" stroke-width="1.6" stroke-linecap="round"/></svg>',
  wR: '<svg viewBox="0 0 45 45"><g fill="#fff" stroke="#111827" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" stroke-linecap="butt"/><path d="M34 14l-3 3H14l-3-3"/><path d="M31 17v12.5H14V17" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/><path d="M11 14h23" fill="none" stroke-linejoin="miter"/></g></svg>',
  wN: '<svg viewBox="0 0 45 45"><g fill="none" stroke="#111827" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18" fill="#fff"/><path d="M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10" fill="#fff"/><circle cx="14.5" cy="15.5" r="1.1" fill="#111827"/><path d="M 9.5,25.5 A 0.5,0.5 0 1 1 8.5,25.5 A 0.5,0.5 0 1 1 9.5,25.5 z" fill="#111827"/></g></svg>',
  wB: '<svg viewBox="0 0 45 45"><g fill="none" stroke="#111827" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><g fill="#fff" stroke-linecap="butt"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.46 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><circle cx="22.5" cy="8" r="2.5"/></g><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" stroke-linejoin="miter"/></g></svg>',
  wQ: '<svg viewBox="0 0 45 45"><g fill="#fff" stroke="#111827" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="12" r="2.2"/><circle cx="14" cy="9" r="2.2"/><circle cx="22.5" cy="8" r="2.2"/><circle cx="31" cy="9" r="2.2"/><circle cx="39" cy="12" r="2.2"/><path d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-14V25L7 14l2 12z" stroke-linecap="butt"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" stroke-linecap="butt"/><path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none"/></g></svg>',
  wK: '<svg viewBox="0 0 45 45"><g fill="none" stroke="#111827" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6M20 8h5" stroke-linejoin="miter"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="#fff" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="#fff"/><path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"/></g></svg>',
  bP: '<svg viewBox="0 0 45 45"><path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="#18181B" stroke="#F8FAFC" stroke-width="1.3" stroke-linecap="round"/></svg>',
  bR: '<svg viewBox="0 0 45 45"><g fill="#18181B" stroke="#F8FAFC" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M9 39h27v-3H9v3zM12.5 32l1.5-2.5h17l1.5 2.5h-20zM12 36v-4h21v4H12z" stroke-linecap="butt"/><path d="M14 29.5v-13h17v13H14z" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M14 16.5L11 14h23l-3 2.5H14zM11 14V9h4v2h5V9h5v2h5V9h4v5H11z" stroke-linecap="butt"/><path d="M12 35.5h21M13 31.5h19M14 29.5h17M14 16.5h17M11 14h23" fill="none" stroke="#F8FAFC" stroke-width="1" stroke-linejoin="miter"/></g></svg>',
  bN: '<svg viewBox="0 0 45 45"><g fill="none" stroke="#F8FAFC" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18" fill="#18181B"/><path d="M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10" fill="#18181B"/><circle cx="14.5" cy="15.5" r="1.1" fill="#F8FAFC"/><circle cx="9" cy="25.5" r="0.6" fill="#F8FAFC"/></g></svg>',
  bB: '<svg viewBox="0 0 45 45"><g fill="none" stroke="#F8FAFC" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><g fill="#18181B" stroke-linecap="butt"><path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.46 3-2 3-2z"/><path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/><circle cx="22.5" cy="8" r="2.5"/></g><path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" stroke="#F8FAFC" stroke-linejoin="miter"/></g></svg>',
  bQ: '<svg viewBox="0 0 45 45"><g fill="#18181B" stroke="#F8FAFC" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="12" r="2.2"/><circle cx="14" cy="9" r="2.2"/><circle cx="22.5" cy="8" r="2.2"/><circle cx="31" cy="9" r="2.2"/><circle cx="39" cy="12" r="2.2"/><path d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-14V25L7 14l2 12z" stroke-linecap="butt"/><path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" stroke-linecap="butt"/><path d="M11 38.5a35 35 0 0 0 23 0" fill="none" stroke-linecap="butt"/><path d="M11 29a35 35 0 0 1 23 0M12.5 31.5h20M11 31.5a35 35 0 0 0 22 0" fill="none" stroke="#F8FAFC" stroke-width="1"/></g></svg>',
  bK: '<svg viewBox="0 0 45 45"><g fill="none" stroke="#F8FAFC" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M22.5 11.63V6" stroke-linejoin="miter"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="#18181B" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="#18181B"/><path d="M20 8h5" stroke-linejoin="miter"/><path d="M32 29.5s8.5-4 6.03-9.65C34.15 14 25 18 22.5 24.5l.01 2.1-.01-2.1C20 18 9.906 14 6.997 19.85c-2.497 5.65 4.853 9 4.853 9" stroke="#F8FAFC" stroke-width="1"/><path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" stroke="#F8FAFC" stroke-width="1"/></g></svg>'
};

const CLASS_META = {
  Best:       { symbol: '★',  color: '#3d8056', css: 'cls-best',  lost: 0 },
  Good:       { symbol: '✓',  color: '#427fa1', css: 'cls-good',  lost: 0 },
  Inaccuracy: { symbol: '?!', color: '#b28b38', css: 'cls-inacc', lost: 0 },
  Mistake:    { symbol: '?',  color: '#c16d3e', css: 'cls-mist',  lost: 0 },
  Blunder:    { symbol: '??', color: '#b94f4f', css: 'cls-blun',  lost: 0 }
};

/* ------------------------------------------------------------
   State
   ------------------------------------------------------------ */
const state = {
  headers: { White: 'White', Black: 'Black', WhiteElo: '', BlackElo: '', Result: '*' },
  positions: [],
  currentPly: 0,
  flipped: false,
  isAnalyzing: false,
  abort: false,
  engine: { mode: 'loading', worker: null, name: '', resolver: null, ready: false },
  accuracy: { w: null, b: null },
  counts: {
    w: { Best: 0, Good: 0, Inaccuracy: 0, Mistake: 0, Blunder: 0 },
    b: { Best: 0, Good: 0, Inaccuracy: 0, Mistake: 0, Blunder: 0 }
  },
  pgnText: '',
  autoplay: { on: false, timer: null },
  evalCache: new Map(),
  lastDepth: 0,
  runId: 0
};

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];
const SLIDE_MS = 190;

const $ = (id) => document.getElementById(id);

/* ------------------------------------------------------------
   Math: win probability, accuracy, classification
   ------------------------------------------------------------ */
function winPercent(cp) {
  const clamped = Math.max(-1500, Math.min(1500, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

function moveAccuracy(winLoss) {
  return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * winLoss) - 3.1669));
}

function classify(winLoss, isBest) {
  if (isBest || winLoss <= 2) return 'Best';
  if (winLoss <= 5) return 'Good';
  if (winLoss <= 10) return 'Inaccuracy';
  if (winLoss <= 20) return 'Mistake';
  return 'Blunder';
}

function evalLabel(pos) {
  if (!pos || !pos.evaluated) return '0.0';
  if (pos.whiteMate !== null && pos.whiteMate !== undefined) {
    if (pos.whiteMate === 0) return pos.turn === 'w' ? '0-1' : '1-0';
    return pos.whiteMate > 0 ? 'M+' + pos.whiteMate : 'M-' + Math.abs(pos.whiteMate);
  }
  const pawns = pos.whiteCp / 100;
  if (Math.abs(pawns) < 0.05) return '0.0';
  return (pawns > 0 ? '+' : '') + pawns.toFixed(1);
}

/* ------------------------------------------------------------
   Engine: Stockfish 19 WASM
   The APK bundles the engine locally. The standalone HTML build
   swaps these two paths for hosted URLs (see build-standalone.js).
   ------------------------------------------------------------ */
const ENGINE_SOURCES = [
  { js: 'vendor/stockfish-19-lite-single.js', wasm: 'vendor/stockfish-19-lite-single.wasm' }
];

function setEngineBadge(text, kind, sub) {
  $('engine-text').textContent = text;
  const badge = $('engine-badge');
  badge.className = 'badge badge-' + kind;
  if (sub !== undefined) $('engine-depth').textContent = sub;
}

async function bootStockfish() {
  let lastErr = null;

  for (const source of ENGINE_SOURCES) {
    try {
      return await startWorker(source);
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr || new Error('no engine source available');
}

async function startWorker(source) {
  const base = new URL('./', document.baseURI);
  const jsUrl = new URL(source.js, base).href;
  const wasmUrl = new URL(source.wasm, base).href;

  let code;
  try {
    const res = await fetch(jsUrl);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    code = await res.text();
  } catch (err) {
    throw new Error('engine script unavailable');
  }

  const MARKER = 'self.location.hash.substr(1).split(",")';
  if (code.indexOf(MARKER) === -1) throw new Error('engine loader signature mismatch');

  const patched = code.replace(MARKER, JSON.stringify([wasmUrl]));
  const workerUrl = URL.createObjectURL(new Blob([patched], { type: 'text/javascript' }));
  const worker = new Worker(workerUrl);

  return await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { cleanup(); try { worker.terminate(); } catch (_) {} reject(new Error('engine timeout')); }, 45000);

    function cleanup() {
      clearTimeout(timer);
      worker.onmessage = null;
      worker.onerror = null;
    }

    worker.onerror = (e) => {
      cleanup();
      try { worker.terminate(); } catch (_) {}
      reject(new Error((e && e.message) || 'worker error'));
    };

    worker.onmessage = (e) => {
      const line = typeof e.data === 'string' ? e.data : '';
      if (!line) return;

      if (/^id name /.test(line)) state.engine.name = line.replace(/^id name\s+/, '');

      if (line === 'uciok') {
        worker.postMessage('setoption name Hash value 16');
        worker.postMessage('setoption name Threads value 1');
        worker.postMessage('isready');
        return;
      }

      if (line === 'readyok') {
        cleanup();
        state.engine.worker = worker;
        state.engine.ready = true;
        state.engine.mode = 'stockfish';
        worker.onmessage = onEngineLine;
        worker.onerror = null;
        resolve(worker);
        return;
      }

      if (state.engine.resolver) state.engine.resolver(line);
    };

    worker.postMessage('uci');
  });
}

function onEngineLine(e) {
  const line = typeof e.data === 'string' ? e.data : '';
  if (!line) return;
  if (state.engine.resolver) state.engine.resolver(line);
}

function evaluateStockfish(fen, movetime) {
  return new Promise((resolve) => {
    const probe = new Chess(fen);
    const turn = probe.turn();

    if (probe.game_over()) {
      if (probe.in_checkmate()) resolve({ whiteCp: turn === 'w' ? -10000 : 10000, whiteMate: 0, bestMoveUci: null, pvUci: [] });
      else resolve({ whiteCp: 0, whiteMate: null, bestMoveUci: null, pvUci: [] });
      return;
    }

    let scoreType = 'cp';
    let rawScore = 0;
    let pv = [];
    let depth = -1;
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(guard);
      state.engine.resolver = null;
      resolve(result);
    };

    const guard = setTimeout(() => {
      finish(pack(scoreType, rawScore, pv, turn));
    }, movetime + 5000);

    state.engine.resolver = (line) => {
      if (line.startsWith('info ')) {
        const dm = line.match(/\bdepth\s+(\d+)/);
        const sm = line.match(/\bscore\s+(cp|mate)\s+(-?\d+)/);
        const pm = line.match(/\bpv\s+(.+)$/);
        const d = dm ? parseInt(dm[1], 10) : 0;
        if (sm && d >= depth) {
          depth = d;
          state.lastDepth = d;
          scoreType = sm[1];
          rawScore = parseInt(sm[2], 10);
          if (pm) pv = pm[1].trim().split(/\s+/);
        }
        return;
      }
      if (line.startsWith('bestmove')) {
        const parts = line.trim().split(/\s+/);
        const bm = parts[1] && parts[1] !== '(none)' ? parts[1] : (pv[0] || null);
        if (bm && pv.length === 0) pv = [bm];
        const out = pack(scoreType, rawScore, pv, turn);
        out.bestMoveUci = bm;
        finish(out);
      }
    };

    state.engine.worker.postMessage('position fen ' + fen);
    state.engine.worker.postMessage('go movetime ' + movetime);
  });
}

function pack(scoreType, rawScore, pv, turn) {
  let whiteCp, whiteMate = null;
  if (scoreType === 'mate') {
    const dist = Math.min(99, Math.abs(rawScore));
    const signed = (rawScore >= 0 ? 1 : -1) * (10000 - dist * 10);
    whiteCp = turn === 'w' ? signed : -signed;
    whiteMate = turn === 'w' ? rawScore : -rawScore;
  } else {
    whiteCp = turn === 'w' ? rawScore : -rawScore;
  }
  return { whiteCp, whiteMate, bestMoveUci: pv[0] || null, pvUci: pv.slice() };
}

/* ------------------------------------------------------------
   Fallback engine (material + PST alpha-beta)
   ------------------------------------------------------------ */
const PST_VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
const PST_TABLE = {
  p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5, 0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30, -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10, -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5, 0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20]
};

function staticEvalWhite(chess) {
  if (chess.in_checkmate()) return chess.turn() === 'w' ? -9990 : 9990;
  if (chess.in_draw() || chess.in_stalemate()) return 0;
  const board = chess.board();
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const idx = p.color === 'w' ? r * 8 + c : (7 - r) * 8 + c;
      const val = PST_VALUE[p.type] + (PST_TABLE[p.type][idx] || 0);
      score += p.color === 'w' ? val : -val;
    }
  }
  return score;
}

function evaluateFallback(fen) {
  return new Promise((resolve) => {
    setTimeout(() => {
      const chess = new Chess(fen);
      const turn = chess.turn();
      if (chess.game_over()) {
        const wc = chess.in_checkmate() ? (turn === 'w' ? -10000 : 10000) : 0;
        resolve({ whiteCp: wc, whiteMate: chess.in_checkmate() ? 0 : null, bestMoveUci: null, pvUci: [] });
        return;
      }

      function alphabeta(depth, alpha, beta, maximizing) {
        if (depth === 0 || chess.game_over()) return { score: staticEvalWhite(chess), line: [] };
        const moves = chess.moves({ verbose: true });
        moves.sort((a, b) => (b.captured ? 10 : 0) - (a.captured ? 10 : 0));
        let bestLine = [];

        if (maximizing) {
          let maxEval = -Infinity;
          for (const m of moves) {
            chess.move(m);
            const res = alphabeta(depth - 1, alpha, beta, false);
            chess.undo();
            if (res.score > maxEval) {
              maxEval = res.score;
              bestLine = [m.from + m.to + (m.promotion || '')].concat(res.line);
            }
            alpha = Math.max(alpha, res.score);
            if (beta <= alpha) break;
          }
          return { score: maxEval, line: bestLine };
        }
        let minEval = Infinity;
        for (const m of moves) {
          chess.move(m);
          const res = alphabeta(depth - 1, alpha, beta, true);
          chess.undo();
          if (res.score < minEval) {
            minEval = res.score;
            bestLine = [m.from + m.to + (m.promotion || '')].concat(res.line);
          }
          beta = Math.min(beta, res.score);
          if (beta <= alpha) break;
        }
        return { score: minEval, line: bestLine };
      }

      const res = alphabeta(2, -Infinity, Infinity, turn === 'w');
      const mate = Math.abs(res.score) >= 9900 ? (res.score > 0 ? 1 : -1) : null;
      resolve({ whiteCp: res.score, whiteMate: mate, bestMoveUci: res.line[0] || null, pvUci: res.line });
    }, 8);
  });
}

function evaluateFen(fen, movetime) {
  const key = fen + '|' + movetime;
  if (state.evalCache.has(key)) return Promise.resolve(state.evalCache.get(key));

  const run = (state.engine.mode === 'stockfish' && state.engine.worker)
    ? evaluateStockfish(fen, movetime)
    : evaluateFallback(fen);

  return run.then((res) => {
    state.evalCache.set(key, res);
    return res;
  });
}

/* ------------------------------------------------------------
   PGN parsing
   ------------------------------------------------------------ */
function uciToSan(fen, uciList, max) {
  if (!uciList || !uciList.length) return [];
  const tmp = new Chess(fen);
  const out = [];
  for (let i = 0; i < Math.min(uciList.length, max); i++) {
    const uci = uciList[i];
    if (!uci || uci.length < 4) break;
    const m = tmp.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.length > 4 ? uci[4] : undefined });
    if (!m) break;
    out.push(m.san);
  }
  return out;
}

/* chess.js only recognises tag pairs when they are followed by a blank line.
   PGNs copied off chess.com put the first move straight on the next line, so
   rebuild the header block with a guaranteed blank line before the moves. */
function normalizePgnSpacing(raw) {
  const text = (raw || '').replace(/\r\n?/g, '\n').trim();
  if (!text) return text;

  const tagLineRe = /^[ \t]*(\[[A-Za-z][A-Za-z0-9_]*\s+"[^"]*"\])(?:[ \t]+(.*))?$/;
  const lines = text.split('\n');
  const tags = [];
  let restStart = 0;
  let inlineMoves = '';
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const m = lines[i].match(tagLineRe);
    if (!m) break;
    tags.push(m[1]);
    restStart = i + 1;
    if (m[2] && m[2].trim()) { inlineMoves = m[2].trim(); break; }
  }
  if (!tags.length) return text;
  const rest = [inlineMoves].concat(lines.slice(restStart)).join('\n').trim();
  if (!rest) return text;
  return tags.join('\n') + '\n\n' + rest;
}

function parsePgn(raw) {
  const text = normalizePgnSpacing(raw);
  if (!text) return { ok: false, error: 'Paste a game or move list first.' };

  const parser = new Chess();
  let loaded = parser.load_pgn(text, { sloppy: true });

  if (!loaded) {
    const stripped = text.replace(/\{[^}]*\}/g, ' ').replace(/\$\d+/g, ' ').replace(/\d+\.\.\./g, ' ');
    loaded = parser.load_pgn(stripped, { sloppy: true });
  }

  if (!loaded) return { ok: false, error: 'Could not parse this PGN. Check the move syntax.' };

  const history = parser.history({ verbose: true });
  if (!history.length) return { ok: false, error: 'No playable moves found in that PGN.' };

  const rawHeaders = parser.header();
  state.headers = {
    White: rawHeaders.White || 'White',
    Black: rawHeaders.Black || 'Black',
    WhiteElo: rawHeaders.WhiteElo || '',
    BlackElo: rawHeaders.BlackElo || '',
    Result: rawHeaders.Result || '*'
  };

  const replay = new Chess();
  const positions = [{
    ply: 0, fen: replay.fen(), turn: 'w', move: null,
    whiteCp: 20, whiteMate: null, winPct: winPercent(20),
    bestMoveUci: null, pvUci: [], pvSan: [],
    classification: null, winLoss: 0, accuracy: 100, evaluated: false
  }];

  for (let i = 0; i < history.length; i++) {
    const m = history[i];
    replay.move(m);
    positions.push({
      ply: i + 1, fen: replay.fen(), turn: replay.turn(), move: m,
      whiteCp: 0, whiteMate: null, winPct: 50,
      bestMoveUci: null, pvUci: [], pvSan: [],
      classification: null, winLoss: 0, accuracy: 100, evaluated: false
    });
  }

  state.positions = positions;
  state.currentPly = 0;
  state.accuracy = { w: null, b: null };
  state.counts = {
    w: { Best: 0, Good: 0, Inaccuracy: 0, Mistake: 0, Blunder: 0 },
    b: { Best: 0, Good: 0, Inaccuracy: 0, Mistake: 0, Blunder: 0 }
  };
  state.pgnText = text;
  state.evalCache.clear();
  state.lastDepth = 0;

  return { ok: true };
}

/* ------------------------------------------------------------
   Board: persistent squares + identity-preserving pieces
   ------------------------------------------------------------ */
const board = {
  built: false,
  squaresEl: null,
  hlEl: null,
  piecesEl: null,
  arrowsEl: null,
  badgeEl: null,
  squareEls: {},
  pieces: new Map(),   // id -> { el, sq, color, type }
  nextId: 1
};

function buildBoard() {
  board.squaresEl = $('squares');
  board.hlEl = $('hl-layer');
  board.piecesEl = $('pieces');
  board.arrowsEl = $('arrows');
  board.badgeEl = $('badge-layer');

  const frag = document.createDocumentFragment();
  for (let vr = 0; vr < 8; vr++) {
    for (let vc = 0; vc < 8; vc++) {
      const el = document.createElement('div');
      el.className = 'sq ' + (((vr + vc) % 2 === 0) ? 'light' : 'dark');
      el.dataset.vr = String(vr);
      el.dataset.vc = String(vc);
      frag.appendChild(el);
    }
  }
  board.squaresEl.appendChild(frag);
  board.squareEls = Array.from(board.squaresEl.children);
  board.built = true;
}

/* visual coordinate (0..7) for a square name, honouring flip */
function visualOf(sq, flipped) {
  const f = FILES.indexOf(sq[0]);
  const r = RANKS.indexOf(sq[1]);
  if (f < 0 || r < 0) return null;
  return flipped ? { c: 7 - f, r: 7 - r } : { c: f, r: r };
}

function placePiece(el, sq) {
  const v = visualOf(sq, state.flipped);
  if (!v) return;
  el.style.transform = 'translate(' + (v.c * 100) + '%,' + (v.r * 100) + '%)';
}

/* Reconcile the piece DOM with a FEN. `animate` describes an optional move. */
function syncPieces(fen, animate) {
  const chess = new Chess(fen);
  const matrix = chess.board();

  const target = new Map(); // sq -> {color,type}
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = matrix[r][c];
      if (p) target.set(FILES[c] + RANKS[r], { color: p.color, type: p.type.toUpperCase() });
    }
  }

  if (!animate) {
    rebuildInstant(target);
    return;
  }

  // Left the transition class be in place BEFORE the transform changes,
  // so the browser interpolates between the old and new square.
  for (const rec of board.pieces.values()) {
    rec.el.style.setProperty('--slide-ms', SLIDE_MS + 'ms');
    rec.el.classList.add('animating');
  }
  void board.piecesEl.offsetWidth; // flush styles, anchor the transition start

  if (animate.dir > 0) applyForward(animate.move, target);
  else applyBackward(animate.move, target);

  // If the DOM drifted from the FEN, snap to a correct board
  if (!verify(target)) {
    rebuildInstant(target);
    return;
  }

  setTimeout(() => {
    for (const rec of board.pieces.values()) rec.el.classList.remove('animating');
  }, SLIDE_MS + 90);
}

function pieceElement(color, type) {
  const el = document.createElement('div');
  el.className = 'piece';
  el.innerHTML = PIECE_SVGS[color + type] || '';
  return el;
}

function findBySquare(sq) {
  for (const rec of board.pieces.values()) if (rec.sq === sq) return rec;
  return null;
}

function keyOf(color, type) { return color + type; }

function setGlyph(rec, color, type) {
  rec.color = color;
  rec.type = type;
  rec.el.innerHTML = PIECE_SVGS[color + type] || '';
}

function applyForward(move, target) {
  const from = move.from;
  const to = move.to;
  const mover = findBySquare(from);
  if (!mover) return;

  // castling rook
  if (move.flags && (move.flags.indexOf('k') > -1 || move.flags.indexOf('q') > -1)) {
    const rank = from[1];
    const kingSide = move.flags.indexOf('k') > -1;
    const rFrom = (kingSide ? 'h' : 'a') + rank;
    const rTo = (kingSide ? 'f' : 'd') + rank;
    const rook = findBySquare(rFrom);
    if (rook) { rook.sq = rTo; placePiece(rook.el, rTo); }
  }

  // captured piece
  let capSq = to;
  if (move.flags && move.flags.indexOf('e') > -1) capSq = to[0] + from[1];
  const victim = findBySquare(capSq);
  if (victim) {
    victim.el.classList.add('captured');
    const dead = victim;
    board.pieces.delete(dead.id);
    setTimeout(() => dead.el.remove(), SLIDE_MS + 40);
  }

  mover.sq = to;
  placePiece(mover.el, to);

  if (move.promotion) setGlyph(mover, move.color, move.promotion.toUpperCase());
}

function applyBackward(move, target) {
  const from = move.from;
  const to = move.to;

  const mover = findBySquare(to);
  if (!mover) return;

  // reverse castling rook
  if (move.flags && (move.flags.indexOf('k') > -1 || move.flags.indexOf('q') > -1)) {
    const rank = from[1];
    const kingSide = move.flags.indexOf('k') > -1;
    const rFrom = (kingSide ? 'h' : 'a') + rank;
    const rTo = (kingSide ? 'f' : 'd') + rank;
    const rook = findBySquare(rTo);
    if (rook) { rook.sq = rFrom; placePiece(rook.el, rFrom); }
  }

  if (move.promotion) setGlyph(mover, move.color, 'P');

  mover.sq = from;
  placePiece(mover.el, from);

  // restore captured piece
  if (move.captured) {
    const capColor = move.color === 'w' ? 'b' : 'w';
    let capSq = to;
    if (move.flags && move.flags.indexOf('e') > -1) capSq = to[0] + from[1];
    spawnAt(capSq, capColor, move.captured.toUpperCase(), true);
  }
}

function spawnAt(sq, color, type, spawnAnim) {
  const existing = findBySquare(sq);
  if (existing) { board.pieces.delete(existing.id); existing.el.remove(); }
  const el = pieceElement(color, type);
  const id = board.nextId++;
  board.piecesEl.appendChild(el);
  placePiece(el, sq);
  if (spawnAnim) el.classList.add('spawning');
  board.pieces.set(id, { id, el, sq, color, type });
}

function rebuildInstant(target) {
  for (const rec of board.pieces.values()) rec.el.remove();
  board.pieces.clear();
  for (const [sq, p] of target) {
    const el = pieceElement(p.color, p.type);
    board.piecesEl.appendChild(el);
    placePiece(el, sq);
    const id = board.nextId++;
    board.pieces.set(id, { id, el, sq, color: p.color, type: p.type });
  }
}

function verify(target) {
  if (board.pieces.size !== target.size) return false;
  for (const rec of board.pieces.values()) {
    const t = target.get(rec.sq);
    if (!t || t.color !== rec.color || t.type !== rec.type) return false;
  }
  return true;
}

/* ------------------------------------------------------------
   Highlights, arrows, badges
   ------------------------------------------------------------ */
function renderHighlights(pos) {
  const hl = board.hlEl;
  hl.innerHTML = '';
  if (!pos) return;

  const addBox = (sq, cls) => {
    const v = visualOf(sq, state.flipped);
    if (!v) return;
    const d = document.createElement('div');
    d.className = 'hl ' + (cls || '');
    d.style.left = (v.c * 12.5) + '%';
    d.style.top = (v.r * 12.5) + '%';
    d.style.width = '12.5%';
    d.style.height = '12.5%';
    hl.appendChild(d);
  };

  if (pos.move) {
    addBox(pos.move.from);
    addBox(pos.move.to);
  }

  const chess = new Chess(pos.fen);
  if (chess.in_check()) {
    const turn = chess.turn();
    const m = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = m[r][c];
        if (p && p.type === 'k' && p.color === turn) addBox(FILES[c] + RANKS[r], 'hl-check');
      }
    }
  }
}

function renderArrow(pos) {
  const svg = board.arrowsEl;
  svg.innerHTML = '';
  if (!pos) return;

  let uci = null;
  if (pos.ply > 0 && pos.classification && pos.classification !== 'Best') {
    const prev = state.positions[pos.ply - 1];
    uci = prev ? prev.bestMoveUci : null;
    if (!uci) uci = pos.bestMoveUci;
  } else {
    uci = pos.bestMoveUci;
  }

  if (!uci || uci.length < 4) return;

  const a = visualOf(uci.slice(0, 2), state.flipped);
  const b = visualOf(uci.slice(2, 4), state.flipped);
  if (!a || !b) return;

  const x1 = a.c * 100 + 50, y1 = a.r * 100 + 50;
  const x2 = b.c * 100 + 50, y2 = b.r * 100 + 50;

  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;

  const ux = dx / len, uy = dy / len;
  const px = -uy, py = ux;

  const sx = x1 + ux * 17, sy = y1 + uy * 17;
  const tipX = x2 - ux * 11, tipY = y2 - uy * 11;
  const headLen = 32, headHalf = 23, shaftHalf = 8.5;

  const baseX = tipX - ux * headLen;
  const baseY = tipY - uy * headLen;

  const points = [
    (sx + px * shaftHalf) + ',' + (sy + py * shaftHalf),
    (baseX + px * shaftHalf) + ',' + (baseY + py * shaftHalf),
    (baseX + px * headHalf) + ',' + (baseY + py * headHalf),
    tipX + ',' + tipY,
    (baseX - px * headHalf) + ',' + (baseY - py * headHalf),
    (baseX - px * shaftHalf) + ',' + (baseY - py * shaftHalf),
    (sx - px * shaftHalf) + ',' + (sy - py * shaftHalf)
  ].join(' ');

  const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
  poly.setAttribute('points', points);
  poly.setAttribute('fill', 'rgba(21,128,61,0.82)');
  poly.setAttribute('stroke', 'rgba(255,255,255,0.7)');
  poly.setAttribute('stroke-width', '2.5');
  poly.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(poly);
}

function renderBadge(pos) {
  const layer = board.badgeEl;
  layer.innerHTML = '';
  if (!pos || !pos.move || !pos.classification) return;
  const meta = CLASS_META[pos.classification];
  if (!meta) return;

  const v = visualOf(pos.move.to, state.flipped);
  if (!v) return;

  const d = document.createElement('div');
  d.className = 'cbadge';
  // Anchor to the destination square's top-right corner
  d.style.left = (v.c * 12.5) + '%';
  d.style.top = (v.r * 12.5) + '%';
  d.style.transform = 'translate(calc(100% - 3px), -3px)';
  d.style.backgroundColor = meta.color;
  d.textContent = meta.symbol;
  d.title = meta.symbol + ' ' + pos.classification + (pos.winLoss > 0 ? ' (-' + pos.winLoss.toFixed(1) + '% win)' : '');
  layer.appendChild(d);
}

/* ------------------------------------------------------------
   Renderers
   ------------------------------------------------------------ */
function renderEvalBar(pos) {
  const white = $('eval-white');
  const label = $('eval-label');
  const bar = $('eval-bar');

  bar.style.justifyContent = state.flipped ? 'flex-start' : 'flex-end';

  let fill = pos && pos.evaluated ? pos.winPct : 50;
  if (pos && pos.evaluated) fill = Math.max(4, Math.min(96, fill));
  white.style.height = fill + '%';

  label.textContent = evalLabel(pos);

  const whiteWinning = !pos || !pos.evaluated || pos.whiteCp >= 0;
  label.style.top = '';
  label.style.bottom = '';

  if (whiteWinning) {
    if (state.flipped) label.style.top = '5px';
    else label.style.bottom = '5px';
    label.style.color = '#0f172a';
  } else {
    if (state.flipped) label.style.bottom = '5px';
    else label.style.top = '5px';
    label.style.color = '#f1f5f9';
  }
}

function renderPlayers() {
  const a = state.accuracy;
  const wAcc = a.w !== null ? a.w.toFixed(1) + '%' : null;
  const bAcc = a.b !== null ? a.b.toFixed(1) + '%' : null;

  if (!state.flipped) {
    $('top-name').textContent = state.headers.Black;
    $('top-elo').textContent = state.headers.BlackElo ? '(' + state.headers.BlackElo + ')' : '';
    $('top-swatch').className = 'swatch swatch-b';
    $('bot-name').textContent = state.headers.White;
    $('bot-elo').textContent = state.headers.WhiteElo ? '(' + state.headers.WhiteElo + ')' : '';
    $('bot-swatch').className = 'swatch swatch-w';
    setPill($('top-acc'), bAcc);
    setPill($('bot-acc'), wAcc);
  } else {
    $('top-name').textContent = state.headers.White;
    $('top-elo').textContent = state.headers.WhiteElo ? '(' + state.headers.WhiteElo + ')' : '';
    $('top-swatch').className = 'swatch swatch-w';
    $('bot-name').textContent = state.headers.Black;
    $('bot-elo').textContent = state.headers.BlackElo ? '(' + state.headers.BlackElo + ')' : '';
    $('bot-swatch').className = 'swatch swatch-b';
    setPill($('top-acc'), wAcc);
    setPill($('bot-acc'), bAcc);
  }
}

function setPill(el, val) {
  if (val) { el.textContent = val; el.classList.remove('hidden'); }
  else el.classList.add('hidden');
}

function renderSummary() {
  $('sum-w-name').textContent = state.headers.White;
  $('sum-b-name').textContent = state.headers.Black;
  $('sum-w-elo').textContent = state.headers.WhiteElo ? 'Rating ' + state.headers.WhiteElo : 'Accuracy';
  $('sum-b-elo').textContent = state.headers.BlackElo ? 'Rating ' + state.headers.BlackElo : 'Accuracy';
  $('sum-w-acc').textContent = state.accuracy.w !== null ? state.accuracy.w.toFixed(1) + '%' : '--.-%';
  $('sum-b-acc').textContent = state.accuracy.b !== null ? state.accuracy.b.toFixed(1) + '%' : '--.-%';

  for (const t of Object.keys(CLASS_META)) {
    $('cnt-w-' + t).textContent = state.counts.w[t];
    $('cnt-b-' + t).textContent = state.counts.b[t];
  }
}

function renderGraph() {
  const svg = $('graph');
  svg.innerHTML = '';
  const n = state.positions.length;
  if (n <= 1) return;

  const W = 600, H = 100;

  const mid = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  mid.setAttribute('x1', '0'); mid.setAttribute('y1', '50');
  mid.setAttribute('x2', String(W)); mid.setAttribute('y2', '50');
  mid.setAttribute('stroke', '#d5dbd0');
  mid.setAttribute('stroke-width', '1');
  mid.setAttribute('stroke-dasharray', '4 4');
  svg.appendChild(mid);

  const pts = state.positions.map((p, i) => {
    const x = (i / (n - 1)) * W;
    const win = p.evaluated ? p.winPct : 50;
    return { x, y: H - (win / 100) * H, pos: p };
  });

  const area = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
  area.setAttribute('points', ['0,' + H].concat(pts.map(c => c.x.toFixed(1) + ',' + c.y.toFixed(1))).concat([W + ',' + H]).join(' '));
  area.setAttribute('fill', 'rgba(61,128,86,0.13)');
  svg.appendChild(area);

  const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  line.setAttribute('points', pts.map(c => c.x.toFixed(1) + ',' + c.y.toFixed(1)).join(' '));
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', '#3d8056');
  line.setAttribute('stroke-width', '2');
  line.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(line);

  for (const c of pts) {
    if (c.pos.classification === 'Blunder' || c.pos.classification === 'Mistake') {
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('cx', c.x.toFixed(1));
      dot.setAttribute('cy', c.y.toFixed(1));
      dot.setAttribute('r', c.pos.classification === 'Blunder' ? '3.4' : '2.6');
      dot.setAttribute('fill', CLASS_META[c.pos.classification].color);
      svg.appendChild(dot);
    }
  }

  const cur = pts[state.currentPly] || pts[0];

  const vline = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  vline.setAttribute('x1', cur.x.toFixed(1)); vline.setAttribute('y1', '0');
  vline.setAttribute('x2', cur.x.toFixed(1)); vline.setAttribute('y2', String(H));
  vline.setAttribute('stroke', '#b97834');
  vline.setAttribute('stroke-width', '2');
  svg.appendChild(vline);

  const cd = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  cd.setAttribute('cx', cur.x.toFixed(1));
  cd.setAttribute('cy', cur.y.toFixed(1));
  cd.setAttribute('r', '4.2');
  cd.setAttribute('fill', '#b97834');
  cd.setAttribute('stroke', '#fffefa');
  cd.setAttribute('stroke-width', '1.5');
  svg.appendChild(cd);

  const win = cur.pos.evaluated ? cur.pos.winPct.toFixed(0) + '%' : '50%';
  $('graph-readout').textContent = cur.pos.ply === 0 ? 'Start · ' + win : 'Ply ' + cur.pos.ply + ' · ' + win;
}

function renderCoach() {
  const pos = state.positions[state.currentPly];
  if (!pos) return;

  const badge = $('coach-badge');
  const title = $('coach-title');
  const text = $('coach-text');
  const pv = $('coach-pv');
  const pill = $('coach-eval');

  pill.textContent = 'Eval ' + evalLabel(pos);

  if (pos.ply === 0) {
    badge.textContent = 'i';
    badge.style.backgroundColor = '#334155';
    badge.style.color = '#cbd5e1';

    const noGame = !state.pgnText;
    title.textContent = noGame ? 'No game loaded' : 'Starting position';

    if (noGame) {
      text.innerHTML = 'Paste a chess.com link, drop a PGN file, or open the <strong>PGN</strong> button to start a review.';
      pv.textContent = '--';
    } else if (pos.evaluated && pos.pvSan.length) {
      text.innerHTML = 'Engine\'s first choice for White is <strong style="color:#34d399" class="mono">' + pos.pvSan[0] + '</strong>.';
      pv.textContent = pos.pvSan.join(' ');
    } else {
      text.innerHTML = 'Run <strong>Analyze</strong> to review every move.';
      pv.textContent = '--';
    }
    return;
  }

  const prev = state.positions[pos.ply - 1];
  const num = Math.ceil(pos.ply / 2);
  const isWhite = pos.ply % 2 === 1;
  const label = (isWhite ? num + '.' : num + '...') + ' ' + pos.move.san;

  if (!pos.evaluated) {
    badge.textContent = '·';
    badge.style.backgroundColor = '#334155';
    badge.style.color = '#cbd5e1';
    title.textContent = label;
    text.textContent = 'Not evaluated yet. Run Analyze to get accuracy and engine lines.';
    pv.textContent = '--';
    return;
  }

  const cls = pos.classification || 'Best';
  const meta = CLASS_META[cls];
  badge.textContent = meta.symbol;
  badge.style.backgroundColor = meta.color;
  badge.style.color = '#0f172a';
  title.innerHTML = '<span class="mono">' + esc(label) + '</span> <span style="color:' + meta.color + '">— ' + meta.label() + '</span>';

  const mover = isWhite ? 'White' : 'Black';
  const before = isWhite ? prev.winPct : 100 - prev.winPct;
  const after = isWhite ? pos.winPct : 100 - pos.winPct;
  const bestSan = prev.bestMoveSan;

  if (cls === 'Best') {
    text.innerHTML = '<strong style="color:#34d399">' + esc(label) + '</strong> is the engine\'s top choice, keeping ' + mover + ' at <strong>' + after.toFixed(1) + '%</strong>.';
  } else if (cls === 'Good') {
    text.innerHTML = '<strong style="color:#38bdf8">' + esc(label) + '</strong> is solid (' + mover + ' ' + before.toFixed(1) + '% → ' + after.toFixed(1) + '%).' +
      (bestSan && bestSan !== pos.move.san ? ' Engine slightly preferred <strong style="color:#34d399" class="mono">' + esc(bestSan) + '</strong>.' : '');
  } else {
    const rec = bestSan ? ' Best was <strong style="color:#34d399" class="mono">' + esc(bestSan) + '</strong>.' : '';
    text.innerHTML = '<strong style="color:' + meta.color + '">' + esc(label) + '</strong> costs ' + mover + ' <strong>' + pos.winLoss.toFixed(1) + '%</strong> (' +
      before.toFixed(1) + '% → ' + after.toFixed(1) + '%).' + rec;
  }

  const line = prev.pvSan.length ? prev.pvSan : pos.pvSan;
  pv.textContent = line.join(' ') || '--';
}

function renderMoveList() {
  const wrap = $('movelist');
  const total = state.positions.length - 1;

  if (total <= 0) {
    wrap.innerHTML = '';
    $('move-count').textContent = 'no game';
    return;
  }

  $('move-count').textContent = Math.ceil(total / 2) + ' moves';

  const frag = document.createDocumentFragment();

  for (let ply = 1; ply <= total; ply += 2) {
    const row = document.createElement('div');
    row.className = 'mv-row';

    const num = document.createElement('span');
    num.className = 'mv-num';
    num.textContent = Math.ceil(ply / 2) + '.';
    row.appendChild(num);

    row.appendChild(moveCell(state.positions[ply]));
    const bPos = ply + 1 <= total ? state.positions[ply + 1] : null;
    if (bPos) row.appendChild(moveCell(bPos));
    else { const empty = document.createElement('span'); empty.className = 'mv-empty'; row.appendChild(empty); }

    frag.appendChild(row);
  }

  wrap.innerHTML = '';
  wrap.appendChild(frag);

  const active = wrap.querySelector('.mv.active');
  if (active) {
    const wr = wrap.getBoundingClientRect();
    const ar = active.getBoundingClientRect();
    if (ar.top < wr.top || ar.bottom > wr.bottom) {
      wrap.scrollTop += (ar.top - wr.top) - (wr.height / 2) + (ar.height / 2);
    }
  }
}

function moveCell(pos) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mv' + (state.currentPly === pos.ply ? ' active' : '');
  btn.dataset.ply = String(pos.ply);

  const san = document.createElement('span');
  san.className = 'san';
  san.textContent = pos.move.san;
  btn.appendChild(san);

  if (pos.evaluated && pos.classification) {
    const meta = CLASS_META[pos.classification];
    const chip = document.createElement('span');
    chip.className = 'mv-chip';
    chip.style.backgroundColor = meta.color;
    chip.textContent = meta.symbol;
    btn.appendChild(chip);
  }

  btn.addEventListener('click', () => {
    stopAutoplay();
    goToPly(pos.ply);
  });
  return btn;
}

function renderAll() {
  const pos = state.positions[state.currentPly];
  renderHighlights(pos);
  renderArrow(pos);
  renderBadge(pos);
  renderEvalBar(pos);
  renderPlayers();
  renderSummary();
  renderGraph();
  renderCoach();
  renderMoveList();
}

/* ------------------------------------------------------------
   Navigation
   ------------------------------------------------------------ */
function renderPosition(animate) {
  const pos = state.positions[state.currentPly];
  if (!pos) return;
  syncPieces(pos.fen, animate);
  renderHighlights(pos);
  renderArrow(pos);
  renderBadge(pos);
  renderEvalBar(pos);
  renderPlayers();
}

function goToPly(ply, opts) {
  const total = state.positions.length - 1;
  if (total < 0) return;
  const target = Math.max(0, Math.min(total, ply));
  if (target === state.currentPly && !(opts && opts.force)) return;

  const delta = target - state.currentPly;
  let animate = null;

  if (Math.abs(delta) === 1) {
    const move = delta > 0 ? state.positions[target].move : state.positions[state.currentPly].move;
    if (move) animate = { dir: delta, move };
  }

  state.currentPly = target;

  renderPosition(animate);
  renderGraph();
  renderCoach();
  renderMoveList();

  persist();
}

function jumpToMistake() {
  const total = state.positions.length - 1;
  const bad = { Inaccuracy: 1, Mistake: 1, Blunder: 1 };
  for (let p = state.currentPly + 1; p <= total; p++) {
    if (bad[state.positions[p].classification]) { goToPly(p); return; }
  }
  for (let p = 1; p <= state.currentPly; p++) {
    if (bad[state.positions[p].classification]) { goToPly(p); showToast('Wrapped to first mistake'); return; }
  }
  showToast('No mistakes found in this game');
}

/* auto-play */
function startAutoplay() {
  if (state.positions.length <= 1) return;
  if (state.currentPly >= state.positions.length - 1) goToPly(0);
  state.autoplay.on = true;
  $('btn-play').classList.add('is-playing');
  $('play-ico').innerHTML = '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>';
  tickAutoplay();
}

function tickAutoplay() {
  if (!state.autoplay.on) return;
  const delay = parseInt($('auto-speed').value, 10) || 600;
  state.autoplay.timer = setTimeout(() => {
    if (!state.autoplay.on) return;
    if (state.currentPly >= state.positions.length - 1) { stopAutoplay(); return; }
    goToPly(state.currentPly + 1);
    tickAutoplay();
  }, delay);
}

function stopAutoplay() {
  state.autoplay.on = false;
  clearTimeout(state.autoplay.timer);
  state.autoplay.timer = null;
  $('btn-play').classList.remove('is-playing');
  $('play-ico').innerHTML = '<path d="M8 5v14l11-7z"/>';
}

function toggleAutoplay() {
  if (state.autoplay.on) stopAutoplay();
  else startAutoplay();
}

/* flip */
function flipBoard() {
  state.flipped = !state.flipped;
  board.piecesEl.classList.add('no-anim');
  // transpose existing elements without sliding
  const saved = [];
  for (const rec of board.pieces.values()) saved.push(rec);
  for (const rec of saved) placePiece(rec.el, rec.sq);
  void board.piecesEl.offsetWidth;
  board.piecesEl.classList.remove('no-anim');

  renderPosition(null);
  renderMoveList();
  persist();
}

/* ------------------------------------------------------------
   Analysis
   ------------------------------------------------------------ */
async function runAnalysis() {
  if (state.isAnalyzing) { state.abort = true; return; }
  if (state.positions.length <= 1) { showToast('Load a game first'); return; }

  // Every run gets a token; a stale loop stops writing as soon as a new run starts.
  const runId = ++state.runId;
  state.isAnalyzing = true;
  state.abort = false;

  // Pin the array this run belongs to, so loading a new game mid-run cannot
  // make this loop read positions that no longer match its counters.
  const positions = state.positions;
  const movetime = parseInt($('speed').value, 10) || 200;
  const total = positions.length - 1;
  const live = () => runId === state.runId && !state.abort;

  const btn = $('btn-analyze');
  btn.classList.add('is-stop');
  $('btn-analyze-text').textContent = 'Stop analysis';
  $('progress').classList.remove('hidden');

  if (state.engine.mode === 'stockfish') {
    state.engine.worker.postMessage('ucinewgame');
    state.engine.worker.postMessage('isready');
  }

  state.counts = {
    w: { Best: 0, Good: 0, Inaccuracy: 0, Mistake: 0, Blunder: 0 },
    b: { Best: 0, Good: 0, Inaccuracy: 0, Mistake: 0, Blunder: 0 }
  };
  state.accuracy = { w: null, b: null };

  for (const p of positions) {
    p.evaluated = false;
    p.classification = null;
    p.winLoss = 0;
    p.accuracy = 100;
    p.pvSan = [];
    p.bestMoveSan = null;
  }

  const wAcc = [];
  const bAcc = [];

  for (let i = 0; i <= total; i++) {
    if (!live()) break;

    const pct = Math.round((i / total) * 100);
    $('progress-label').textContent = 'Ply ' + i + ' / ' + total;
    $('progress-pct').textContent = pct + '%';
    $('progress-fill').style.width = pct + '%';

    const pos = positions[i];
    const res = await evaluateFen(pos.fen, movetime);
    if (!live()) break;

    pos.whiteCp = res.whiteCp;
    pos.whiteMate = res.whiteMate;
    pos.winPct = winPercent(res.whiteCp);
    pos.bestMoveUci = res.bestMoveUci;
    pos.pvUci = res.pvUci || [];
    pos.pvSan = uciToSan(pos.fen, pos.pvUci, 6);
    pos.bestMoveSan = pos.pvSan[0] || null;
    pos.evaluated = true;

    if (i > 0) {
      const prev = positions[i - 1];
      const mover = prev.turn;
      const played = pos.move.from + pos.move.to + (pos.move.promotion || '');
      const isBest = prev.bestMoveUci && played === prev.bestMoveUci;

      const before = mover === 'w' ? prev.winPct : 100 - prev.winPct;
      const after = mover === 'w' ? pos.winPct : 100 - pos.winPct;
      const loss = Math.max(0, before - after);

      pos.winLoss = loss;
      pos.classification = classify(loss, isBest);
      pos.accuracy = moveAccuracy(loss);

      state.counts[mover][pos.classification]++;
      if (mover === 'w') wAcc.push(pos.accuracy);
      else bAcc.push(pos.accuracy);

      state.accuracy.w = wAcc.length ? wAcc.reduce((a, b) => a + b, 0) / wAcc.length : null;
      state.accuracy.b = bAcc.length ? bAcc.reduce((a, b) => a + b, 0) / bAcc.length : null;
    }

    if (state.currentPly === i || state.currentPly === i - 1) {
      renderPosition(null);
      renderCoach();
    }
    renderSummary();
    renderGraph();
    renderMoveList();
  }

  if (runId !== state.runId) return;

  state.isAnalyzing = false;
  btn.classList.remove('is-stop');
  $('btn-analyze-text').textContent = 'Analyze game';
  $('progress').classList.add('hidden');

  renderAll();

  if (!state.abort) {
    const label = state.engine.mode === 'stockfish'
      ? 'Review complete · Stockfish 19'
      : 'Review complete · fallback engine';
    showToast(label);
  } else {
    showToast('Analysis stopped');
  }
}

/* ------------------------------------------------------------
   Clipboard / toast
   ------------------------------------------------------------ */
let toastTimer = null;
function showToast(msg) {
  const el = $('toast');
  $('toast-text').textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

async function copyText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (_) {}

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, ta.value.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch (_) {
    return false;
  }
}

async function copyCoachPrompt() {
  const pos = state.positions[state.currentPly];
  if (!pos) return;

  let out;
  if (pos.ply === 0) {
    out = [
      'You are a grandmaster chess coach. Explain the strategic plans in this starting position.',
      'FEN: ' + pos.fen,
      'Engine: ' + evalLabel(pos),
      'Top line: ' + (pos.pvSan.join(' ') || 'N/A')
    ].join('\n');
  } else {
    const prev = state.positions[pos.ply - 1];
    const num = Math.ceil(pos.ply / 2);
    const side = pos.ply % 2 === 1 ? 'White' : 'Black';
    out = [
      'You are a grandmaster chess coach. Explain why this move got its classification, and why the engine move is stronger.',
      'FEN before: ' + prev.fen,
      'Side to move: ' + side,
      'Played: ' + (side === 'White' ? num + '.' : num + '...') + ' ' + pos.move.san +
        ' (' + (pos.classification || 'unreviewed') + ', win% drop ' + pos.winLoss.toFixed(1) + ')',
      'FEN after: ' + pos.fen,
      'Eval after: ' + evalLabel(pos) + ' (before: ' + evalLabel(prev) + ')',
      'Best move: ' + (prev.bestMoveSan || 'N/A'),
      'Principal variation: ' + (prev.pvSan.join(' ') || 'N/A')
    ].join('\n');
  }

  const ok = await copyText(out);
  showToast(ok ? 'Coach prompt copied' : 'Could not copy');
}

async function copyFen() {
  const pos = state.positions[state.currentPly];
  if (!pos) return;
  const ok = await copyText(pos.fen);
  showToast(ok ? 'FEN copied' : 'Could not copy');
}

async function copyPgn() {
  if (!state.pgnText) { showToast('No game loaded'); return; }
  const ok = await copyText(state.pgnText);
  showToast(ok ? 'PGN copied' : 'Could not copy');
}

/* ------------------------------------------------------------
   Helpers
   ------------------------------------------------------------ */
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

CLASS_META.Best.label = () => 'Best';
CLASS_META.Good.label = () => 'Good';
CLASS_META.Inaccuracy.label = () => 'Inaccuracy';
CLASS_META.Mistake.label = () => 'Mistake';
CLASS_META.Blunder.label = () => 'Blunder';

function vibrate(ms) {
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch (_) {}
}

function persist() {
  try {
    localStorage.setItem('cr_flipped', state.flipped ? '1' : '0');
    localStorage.setItem('cr_speed', $('speed').value);
    localStorage.setItem('cr_autospeed', $('auto-speed').value);
  } catch (_) {}
}

function restore() {
  try {
    state.flipped = localStorage.getItem('cr_flipped') === '1';
    const sp = localStorage.getItem('cr_speed');
    if (sp && $('speed').querySelector('option[value="' + sp + '"]')) $('speed').value = sp;
    const asp = localStorage.getItem('cr_autospeed');
    if (asp && $('auto-speed').querySelector('option[value="' + asp + '"]')) $('auto-speed').value = asp;
  } catch (_) {}
}

/* ------------------------------------------------------------
   chess.com link import

   In the APK the fetch is done in Java (window.ChessCom), because
   www.chess.com sends no CORS header and a page fetch is blocked.
   In the plain HTML build there is no native bridge, so we try the
   CORS-friendly API directly and fall back to asking for a username.
   ------------------------------------------------------------ */
const CHESSCOM = {
  requests: new Map(),
  seq: 0
};

/* Accepts a bare id, a full link, or chess.com's mobile share text:
   "Check out this #chess game: A vs B - https://www.chess.com/live/game/123"
   Path order differs between web (game/live) and mobile (live/game), so only
   the numeric id is used. */
function parseChessComLink(input) {
  const text = String(input || '').trim();
  if (!text) return null;

  if (/^\d{6,}$/.test(text)) return { id: text };

  const urlMatch = text.match(/https?:\/\/[^\s"'<>]+/i);
  const candidate = urlMatch ? urlMatch[0] : text;

  if (!/chess\.com/i.test(candidate)) return null;

  const idMatch = candidate.match(/(\d{6,})/);
  if (!idMatch) return null;

  return { id: idMatch[1] };
}

const hasNativeBridge = () =>
  typeof window.ChessCom !== 'undefined' &&
  typeof window.ChessCom.request === 'function';

/* Called from Java when the native fetch finishes. */
window.__chessComResult = function (requestId, payload) {
  const entry = CHESSCOM.requests.get(requestId);
  if (!entry) return;
  CHESSCOM.requests.delete(requestId);

  if (payload && payload.ok) entry.resolve({ pgn: payload.pgn, info: payload.info });
  else entry.reject(new Error((payload && payload.error) || 'Could not load that game.'));
};

function fetchViaNative(link) {
  return new Promise((resolve, reject) => {
    const id = 'cc' + (++CHESSCOM.seq);

    const timer = setTimeout(() => {
      if (!CHESSCOM.requests.has(id)) return;
      CHESSCOM.requests.delete(id);
      reject(new Error('chess.com did not answer in time. Check your connection.'));
    }, 45000);

    CHESSCOM.requests.set(id, {
      resolve: (v) => { clearTimeout(timer); resolve(v); },
      reject: (e) => { clearTimeout(timer); reject(e); }
    });

    try {
      window.ChessCom.request(id, link);
    } catch (e) {
      clearTimeout(timer);
      CHESSCOM.requests.delete(id);
      reject(new Error('Could not reach the Android fetcher.'));
    }
  });
}

/* Browser path: only the public archive API is CORS-enabled, so we need the
   username. This cannot resolve a bare link, and says so. */
async function fetchViaApi(username, year, month) {
  const u = String(username || '').trim().toLowerCase();
  if (!u) throw new Error('Enter the chess.com username of one of the players.');

  const url = 'https://api.chess.com/pub/player/' + encodeURIComponent(u) +
    '/games/' + year + '/' + String(month).padStart(2, '0');

  let res;
  try {
    res = await fetch(url);
  } catch (e) {
    throw new Error('Network blocked. Serve this page over http(s), not file://.');
  }

  if (res.status === 404) throw new Error('No chess.com player called "' + u + '".');
  if (!res.ok) throw new Error('chess.com returned HTTP ' + res.status + '.');

  const data = await res.json();
  const games = Array.isArray(data.games) ? data.games : [];
  return games.filter(g => g && g.pgn && g.rules === 'chess');
}

async function importChessComGame(input, username) {
  const parsed = parseChessComLink(input);
  if (!parsed) {
    throw new Error('That does not contain a chess.com game link. Paste the shared link, e.g. chess.com/live/game/1234567890');
  }

  if (hasNativeBridge()) {
    return await fetchViaNative(input);
  }

  // No native bridge: www.chess.com blocks browsers, so we cannot read the
  // link's players. Ask for a username and match the game in their archive.
  const now = new Date();
  const games = await fetchViaApi(username, now.getUTCFullYear(), now.getUTCMonth() + 1);
  const match = games.find(g => g.url && g.url.endsWith('/' + parsed.id));

  if (!match) {
    throw new Error(
      'This browser build cannot open a link by itself, because chess.com blocks it. ' +
      'Enter a username and try again, or use the Android app.'
    );
  }

  return {
    pgn: match.pgn,
    info: (match.white && match.white.username ? match.white.username : 'White') + ' vs ' +
          (match.black && match.black.username ? match.black.username : 'Black')
  };
}

async function importFromLink() {
  const link = $('cc-link').value;
  const user = $('cc-user').value;
  const err = $('pgn-error');
  const btn = $('btn-cc-import');
  const label = $('btn-cc-text');

  err.classList.add('hidden');

  if (!parseChessComLink(link)) {
    err.textContent = 'No chess.com game link found. Paste the shared text, e.g. "Check out this #chess game: A vs B - https://www.chess.com/live/game/123"';
    err.classList.remove('hidden');
    return;
  }

  btn.disabled = true;
  label.textContent = 'Fetching…';

  try {
    const { pgn, info } = await importChessComGame(link, user);

    if (!pgn || !pgn.trim()) throw new Error('chess.com returned no moves for that game.');

    // Parse before closing anything, so a bad PGN reports here in the modal.
    const parsed = parsePgn(pgn);
    if (!parsed.ok) throw new Error(parsed.error || 'Could not read the PGN from chess.com.');

    $('pgn-input').value = pgn;
    closeModal('modal-pgn');
    stopAutoplay();
    cancelAnalysis();

    state.currentPly = 0;
    renderPosition(null);
    renderAll();
    $('cc-link').value = '';

    showToast(info ? 'Loaded ' + info : 'Game loaded');
    setTimeout(() => runAnalysis(), 80);
  } catch (e) {
    err.textContent = e && e.message ? e.message : 'Could not load that game.';
    err.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    label.textContent = 'Fetch';
  }
}

/* ------------------------------------------------------------
   Modals
   ------------------------------------------------------------ */
function openModal(id) { $(id).classList.remove('hidden'); }
function closeModal(id) { $(id).classList.add('hidden'); }

function openPgnModal() {
  $('pgn-error').classList.add('hidden');
  openModal('modal-pgn');
  setTimeout(() => $('pgn-input').focus(), 120);
}

/* Cancels any in-flight review and leaves the analyze button idle.
   Also used when a new game is loaded, so a stale loop cannot keep writing. */
function cancelAnalysis() {
  state.runId++;
  state.abort = false;
  state.isAnalyzing = false;
  $('btn-analyze').classList.remove('is-stop');
  $('btn-analyze-text').textContent = 'Analyze game';
  $('progress').classList.add('hidden');
  state.engine.resolver = null;
}

function loadFromText(text, autoAnalyze) {
  const res = parsePgn(text);
  if (!res.ok) {
    $('pgn-error').textContent = res.error;
    $('pgn-error').classList.remove('hidden');
    return false;
  }
  closeModal('modal-pgn');
  stopAutoplay();
  cancelAnalysis();

  state.currentPly = 0;
  renderPosition(null);
  renderAll();
  if (autoAnalyze) setTimeout(() => runAnalysis(), 80);
  return true;
}

/* ------------------------------------------------------------
   Wiring
   ------------------------------------------------------------ */
function wire() {
  // playback
  $('btn-first').addEventListener('click', () => { stopAutoplay(); goToPly(0); });
  $('btn-prev').addEventListener('click', () => { stopAutoplay(); goToPly(state.currentPly - 1); });
  $('btn-next').addEventListener('click', () => { stopAutoplay(); goToPly(state.currentPly + 1); });
  $('btn-last').addEventListener('click', () => { stopAutoplay(); goToPly(state.positions.length - 1); });
  $('btn-play').addEventListener('click', toggleAutoplay);
  $('btn-flip').addEventListener('click', () => { flipBoard(); vibrate(12); });
  $('btn-mistake').addEventListener('click', () => { stopAutoplay(); jumpToMistake(); vibrate(18); });
  $('auto-speed').addEventListener('change', () => {
    persist();
    if (state.autoplay.on) { clearTimeout(state.autoplay.timer); tickAutoplay(); }
  });

  // analysis
  $('btn-analyze').addEventListener('click', runAnalysis);
  $('speed').addEventListener('change', persist);

  // clipboard
  $('btn-copy-prompt').addEventListener('click', copyCoachPrompt);
  $('btn-copy-fen').addEventListener('click', copyFen);
  $('btn-copy-pgn').addEventListener('click', copyPgn);

  // graph scrub
  wireGraphScrub();

  // pgn modal
  $('btn-pgn').addEventListener('click', openPgnModal);
  $('btn-close-pgn').addEventListener('click', () => closeModal('modal-pgn'));
  $('btn-cancel-pgn').addEventListener('click', () => closeModal('modal-pgn'));
  $('btn-load').addEventListener('click', () => {
    if (state.isAnalyzing) state.abort = true;
    loadFromText($('pgn-input').value, true);
  });

  // chess.com link import
  $('btn-cc-import').addEventListener('click', importFromLink);
  $('cc-link').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); importFromLink(); }
  });

  // Auto-detect: pasting the share text is enough, no button press needed.
  $('cc-link').addEventListener('paste', () => {
    setTimeout(() => {
      if (parseChessComLink($('cc-link').value)) importFromLink();
    }, 30);
  });
  $('cc-link').addEventListener('input', () => {
    const ok = !!parseChessComLink($('cc-link').value);
    $('btn-cc-import').classList.toggle('is-ready', ok);
    $('cc-link').classList.toggle('is-valid', ok);
  });

  // file browse / drop
  $('btn-browse').addEventListener('click', () => $('file-input').click());
  $('file-input').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    if (f) readFile(f);
    e.target.value = '';
  });

  const dz = $('drop-zone');
  ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('drag'); }));
  dz.addEventListener('drop', (e) => {
    const f = e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) readFile(f);
  });

  $('btn-paste-clip').addEventListener('click', async () => {
    try {
      const txt = await navigator.clipboard.readText();
      if (txt) $('pgn-input').value = txt;
      else showToast('Clipboard is empty');
    } catch (_) {
      showToast('Clipboard access denied');
    }
  });

  // help modal
  $('btn-help').addEventListener('click', () => openModal('modal-help'));
  $('btn-close-help').addEventListener('click', () => closeModal('modal-help'));

  // modal backdrop close
  ['modal-pgn', 'modal-help'].forEach((id) => {
    $(id).addEventListener('click', (e) => { if (e.target === $(id)) closeModal(id); });
  });

  // keyboard
  document.addEventListener('keydown', onKey);

  // pause autoplay when tab hidden
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopAutoplay(); });
}

function readFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    $('pgn-input').value = String(reader.result || '');
    showToast('Loaded ' + file.name);
  };
  reader.onerror = () => showToast('Could not read that file');
  reader.readAsText(file);
}

function wireGraphScrub() {
  const svg = $('graph');
  const box = svg.parentElement;
  let dragging = false;

  const scrub = (clientX) => {
    const rect = box.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    goToPly(Math.round(ratio * (state.positions.length - 1)));
  };

  box.addEventListener('pointerdown', (e) => {
    if (state.positions.length <= 1) return;
    dragging = true;
    stopAutoplay();
    box.setPointerCapture(e.pointerId);
    scrub(e.clientX);
  });
  box.addEventListener('pointermove', (e) => { if (dragging) scrub(e.clientX); });
  box.addEventListener('pointerup', (e) => {
    dragging = false;
    try { box.releasePointerCapture(e.pointerId); } catch (_) {}
  });
  box.addEventListener('pointercancel', () => { dragging = false; });
}

const isTyping = () => {
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
};

function onKey(e) {
  if (isTyping()) return;

  switch (e.key) {
    case 'ArrowLeft':  e.preventDefault(); stopAutoplay(); goToPly(state.currentPly - 1); break;
    case 'ArrowRight': e.preventDefault(); stopAutoplay(); goToPly(state.currentPly + 1); break;
    case 'ArrowUp':    e.preventDefault(); stopAutoplay(); goToPly(0); break;
    case 'ArrowDown':  e.preventDefault(); stopAutoplay(); goToPly(state.positions.length - 1); break;
    case 'Home':       e.preventDefault(); goToPly(0); break;
    case 'End':        e.preventDefault(); goToPly(state.positions.length - 1); break;
    case ' ':          e.preventDefault(); toggleAutoplay(); break;
    case 'f': case 'F': flipBoard(); break;
    case 'm': case 'M': stopAutoplay(); jumpToMistake(); break;
    case 'a': case 'A': runAnalysis(); break;
    case '?': openModal('modal-help'); break;
    case 'Escape':
      closeModal('modal-pgn');
      closeModal('modal-help');
      break;
  }
}

/* ------------------------------------------------------------
   Boot
   ------------------------------------------------------------ */
async function boot() {
  restore();
  buildBoard();
  wire();

  setEngineBadge('Starting engine…', 'warn', 'Stockfish 19 · offline WASM');

  // Start with no game loaded: the board shows the initial position only.
  showEmptyState();

  try {
    await bootStockfish();
    setEngineBadge(state.engine.name || 'Stockfish 19', 'ok', 'Stockfish 19 · offline WASM');
  } catch (err) {
    state.engine.mode = 'fallback';
    // Workers can't be created from file://, which is the usual cause here.
    const blocked = location.protocol === 'file:';
    setEngineBadge(
      blocked ? 'Fallback (file:// blocked)' : 'Fallback engine',
      'warn',
      blocked ? 'Serve over http:// to enable Stockfish 19' : 'Offline alpha-beta evaluator'
    );
  }

  updateLoadingHints();
}

/* A board with nothing loaded: standard start position, no fake game. */
function showEmptyState() {
  const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  state.headers = { White: 'White', Black: 'Black', WhiteElo: '', BlackElo: '', Result: '*' };
  state.positions = [{
    ply: 0, fen: startFen, turn: 'w', move: null,
    whiteCp: 20, whiteMate: null, winPct: winPercent(20),
    bestMoveUci: null, pvUci: [], pvSan: [],
    classification: null, winLoss: 0, accuracy: 100, evaluated: false
  }];
  state.currentPly = 0;
  state.accuracy = { w: null, b: null };
  state.counts = {
    w: { Best: 0, Good: 0, Inaccuracy: 0, Mistake: 0, Blunder: 0 },
    b: { Best: 0, Good: 0, Inaccuracy: 0, Mistake: 0, Blunder: 0 }
  };
  state.pgnText = '';

  $('pgn-input').value = '';
  renderPosition(null);
  renderAll();
}

/* Reflects whether the current build can resolve a bare link or needs a username. */
function updateLoadingHints() {
  const native = hasNativeBridge();
  $('cc-hint').textContent = native
    ? 'Paste a link to a finished game. Live games appear in the archive a few minutes after they end.'
    : 'Browser build: a link alone is not enough, because chess.com blocks it. Add a username below and we will match the game from that player\'s archive.';
  $('cc-user-row').classList.toggle('hidden', native);
}

/* Entry point for .pgn files opened from Android */
window.__loadPgnFromIntent = function (text) {
  if (!text) return;
  stopAutoplay();
  $('pgn-input').value = text;
  const res = parsePgn(text);
  if (!res.ok) { showToast(res.error); return; }
  state.currentPly = 0;
  renderPosition(null);
  renderAll();
  showToast('Opened from file');
  if (!state.isAnalyzing) setTimeout(() => runAnalysis(), 120);
};

document.addEventListener('DOMContentLoaded', boot);
