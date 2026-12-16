package com.chessreview.local;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * Hosts the ChessReview web app.
 *
 * Assets are served from a virtual https origin rather than file://, because
 * WebView blocks fetch() and Worker() on file:// URLs. Stockfish 19 needs both
 * (a worker that streams its .wasm), so a real origin is required.
 */
public class MainActivity extends Activity {

    private static final String ORIGIN = "appassets.local";
    private static final String BASE_URL = "https://" + ORIGIN + "/";
    private static final String START_URL = BASE_URL + "index.html";

    private WebView webView;
    private String pendingPgn;
    private static GameFetcher gameFetcher;

    static GameFetcher fetcher() {
        return gameFetcher;
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        int bg = Color.parseColor("#0F172A");
        getWindow().setBackgroundDrawable(new ColorDrawable(bg));

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(bg);

        webView = new WebView(this);
        webView.setBackgroundColor(bg);
        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));

        setContentView(root);

        gameFetcher = new GameFetcher();
        GameBridge.attach(webView);

        configureWebView();
        applyInsets(root);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            getWindow().getAttributes().layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }

        handleIntent(getIntent());

        webView.loadUrl(START_URL);
    }

    private void configureWebView() {
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(false);
        s.setTextZoom(100);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);

        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);
        webView.setLongClickable(false);
        webView.setHapticFeedbackEnabled(false);

        // JS bridge for chess.com link import (native fetch, no CORS restriction)
        webView.addJavascriptInterface(new GameBridge(), "ChessCom");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (url == null) return null;
                if (!"https".equals(url.getScheme())) return null;
                if (!ORIGIN.equals(url.getHost())) return null;

                String path = url.getPath();
                if (path == null) path = "/";
                if (path.startsWith("/")) path = path.substring(1);
                if (path.isEmpty()) path = "index.html";

                // Assets are packaged at the asset root (aapt2 flattens -A),
                // and Windows stores sub-paths with backslashes, so try both.
                byte[] data = readAsset(path);
                if (data == null) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                            new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
                }

                Map<String, String> headers = new HashMap<>();
                headers.put("Cache-Control", "no-store");

                return new WebResourceResponse(mimeOf(path), null, 200, "OK", headers,
                        new ByteArrayInputStream(data));
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                return url == null || !ORIGIN.equals(url.getHost());
            }
        });
    }

    private static String mimeOf(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html") || p.endsWith(".htm")) return "text/html";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".wasm")) return "application/wasm";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".woff2")) return "font/woff2";
        return "application/octet-stream";
    }

    private byte[] readAsset(String path) {
        // aapt2 on Windows can store asset entries with backslashes. AssetManager
        // resolves against the entry name, so try both separators.
        byte[] first = readAssetExact(path);
        if (first != null) return first;
        return readAssetExact(path.replace('/', '\\'));
    }

    private byte[] readAssetExact(String path) {
        InputStream in = null;
        ByteArrayOutputStream out = null;
        try {
            in = getAssets().open(path);
            out = new ByteArrayOutputStream(Math.max(8192, in.available()));
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toByteArray();
        } catch (IOException e) {
            return null;
        } finally {
            closeQuietly(in);
            closeQuietly(out);
        }
    }

    private String[] listAssets() {
        try {
            return getAssets().list("");
        } catch (IOException e) {
            return new String[0];
        }
    }

    private static void closeQuietly(java.io.Closeable c) {
        if (c == null) return;
        try { c.close(); } catch (IOException ignored) { }
    }

    private void applyInsets(View root) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets bars = insets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsets.CONSUMED;
            });
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.setSystemBarsAppearance(0, WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS);
            }
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            root.setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }

    /** .pgn files opened from a file manager arrive as content:// URIs. */
    private void handleIntent(Intent intent) {
        if (intent == null) return;
        if (!Intent.ACTION_VIEW.equals(intent.getAction())) return;
        Uri data = intent.getData();
        if (data == null) return;

        try {
            InputStream in = getContentResolver().openInputStream(data);
            if (in == null) return;
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            in.close();
            pendingPgn = out.toString("UTF-8");
        } catch (Exception ignored) {
        }
    }

    private void deliverPendingPgn() {
        if (pendingPgn == null || webView == null) return;
        final String pgn = pendingPgn;
        pendingPgn = null;
        webView.evaluateJavascript(
                "window.__loadPgnFromIntent && window.__loadPgnFromIntent(" + jsString(pgn) + ");", null);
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

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntent(intent);
        deliverPendingPgn();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (gameFetcher != null) {
            gameFetcher.shutdown();
            gameFetcher = null;
        }
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (webView != null) webView.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
        deliverPendingPgn();
    }

    @Override
    public void onBackPressed() {
        if (webView == null) { finish(); return; }
        webView.evaluateJavascript(
            "(function(){var m=document.querySelector('.modal:not(.hidden)');" +
            "if(m){m.classList.add('hidden');return 'closed';}return 'none';})()",
            value -> {
                if (value == null || value.contains("none")) finish();
            });
    }
}
