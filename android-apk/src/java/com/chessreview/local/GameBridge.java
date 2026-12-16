package com.chessreview.local;

import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONObject;

import java.util.HashMap;
import java.util.Map;

/**
 * Glue between the JS app and {@link GameFetcher}.
 *
 * JS calls window.ChessCom.fetch(link) -> a promise. The fetcher delivers back
 * here on the main thread, and we resolve the promise by replaying a callback
 * name registered under the request id.
 */
class GameBridge {

    private static WebView webView;
    private static final Map<String, Boolean> pending = new HashMap<>();

    static void attach(WebView view) {
        webView = view;
    }

    /** JS -> native: kick off a fetch for this request id. */
    @JavascriptInterface
    public void request(String requestId, String link) {
        synchronized (pending) { pending.put(requestId, Boolean.TRUE); }
        if (MainActivity.fetcher() != null) {
            MainActivity.fetcher().fetchGame(link, requestId);
        } else {
            deliver(requestId, null, null, "Fetcher unavailable");
        }
    }

    @JavascriptInterface
    public void cancel(String requestId) {
        synchronized (pending) { pending.remove(requestId); }
    }

    @JavascriptInterface
    public boolean isNative() {
        return true;
    }

    /** native -> JS: resolve or reject the pending request. */
    static void deliver(String requestId, String pgn, String info, String error) {
        synchronized (pending) {
            if (!pending.containsKey(requestId)) return;
            pending.remove(requestId);
        }

        if (webView == null) return;

        JSONObject payload = new JSONObject();
        try {
            if (error != null) {
                payload.put("ok", false);
                payload.put("error", error);
            } else {
                payload.put("ok", true);
                payload.put("pgn", pgn == null ? "" : pgn);
                payload.put("info", info == null ? "" : info);
            }
        } catch (Exception e) {
            try {
                payload = new JSONObject();
                payload.put("ok", false);
                payload.put("error", "Could not build the response");
            } catch (Exception ignored) { }
        }

        final String js = "window.__chessComResult && window.__chessComResult("
                + jsString(requestId) + "," + payload.toString() + ");";
        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    private static String jsString(String s) {
        StringBuilder sb = new StringBuilder("\"");
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            switch (c) {
                case '"':  sb.append("\\\""); break;
                case '\\': sb.append("\\\\"); break;
                case '\n': sb.append("\\n"); break;
                case '\r': sb.append("\\r"); break;
                case '\t': sb.append("\\t"); break;
                default:
                    if (c < 0x20) sb.append(String.format("\\u%04x", (int) c));
                    else sb.append(c);
            }
        }
        return sb.append('"').toString();
    }
}
