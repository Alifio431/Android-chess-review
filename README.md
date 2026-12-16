# Android-chess-review

Client-side chess game review app. Paste a PGN, a raw move list, or a Chess.com link and evaluate every move with Stockfish 19 WASM (lite-single). Moves are classified as Best / Good / Inaccuracy / Mistake / Blunder, with accuracy percentages, a win-probability graph, coach text, and a clickable move list.

![ChessReview Local app screenshot](screenshots/desktop.png)

## Contents

| Path | What it is |
|---|---|
| chessreview_local.html | Standalone single-file web build (engine loaded from CDN) |
| chessreview-ui-source.html | Readable UI source in one file: HTML + CSS + app JS |
| dist/ChessReview-Local.apk | Debug-signed Android APK |
| android-apk/app/assets/ | Web app source of truth (index.html, css, js, vendor) |
| android-apk/src/ | Android WebView shell + native Chess.com link resolver |
| android-apk/ | Build scripts and browser/JVM tests |
| screenshots/ | Desktop and mobile UI captures |

## Features

- PGN import: paste, drop a file, or load a Chess.com game (share text / link / game id)
- Stockfish 19 Lite WASM evaluation with eval bar, win-probability graph, and move classification
- Interactive board with animated piece movement, arrows, badges, flip, autoplay, and keyboard shortcuts
- Coach card with an engine line and copyable LLM coach prompt
- Local-only: no server, preferences in localStorage

## Build

```powershell
cd android-apk
powershell -ExecutionPolicy Bypass -File .\build.ps1   # -> dist\ChessReview-Local.apk
node build-standalone.js                              # -> ..\chessreview_local.html
```

Requires Android SDK build-tools 34.0.0 and 36.1.0 (d8 from 36.1.0), platform android-34, and a JDK. See the paths at the top of build.ps1.

## Tests

```powershell
cd android-apk
npm install
node test-server.js            # :8731, serves app/assets (leave running)
node test-e2e.js               # 30 checks
node test-real-link.js         # 10 checks (live Chess.com link)
node test-share.js             # 12 checks
node test-delivered-html.js    # 12 checks (tests ../chessreview_local.html)
```
