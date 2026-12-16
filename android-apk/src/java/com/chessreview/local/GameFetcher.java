package com.chessreview.local;

import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Android threading shell around {@link ChessComGameResolver}.
 * Runs the network work off the main thread and delivers back on it.
 *
 * The link -> PGN logic lives in ChessComGameResolver so it can be exercised on
 * a desktop JVM, without an emulator.
 */
class GameFetcher {

    private final ExecutorService pool = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ChessComGameResolver resolver = new ChessComGameResolver();

    @JavascriptInterface
    public void fetchGame(final String rawLink, final String requestId) {
        pool.execute(() -> {
            try {
                ChessComGameResolver.Result r = resolver.resolve(rawLink);
                main.post(() -> GameBridge.deliver(requestId, r.pgn, r.info, null));
            } catch (Throwable t) {
                String msg = t.getMessage() != null ? t.getMessage() : t.getClass().getSimpleName();
                main.post(() -> GameBridge.deliver(requestId, null, null, msg));
            }
        });
    }

    void shutdown() {
        pool.shutdownNow();
    }
}
