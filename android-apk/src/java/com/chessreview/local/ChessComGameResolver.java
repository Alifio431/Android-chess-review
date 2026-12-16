package com.chessreview.local;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.Calendar;
import java.util.TimeZone;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Resolves a chess.com shared game link to its PGN.
 *
 * Deliberately free of Android imports so it can be unit-tested on a desktop JVM.
 *
 * Why native at all: www.chess.com/callback sends no Access-Control-Allow-Origin
 * header, so a page fetch is blocked. Native HTTP has no such restriction.
 *
 * The chain (verified against the live API):
 *   1. link id -> www.chess.com/callback/{live|daily}/game/{id}
 *      -> usernames, endTime, pgnHeaders
 *   2. username + month -> api.chess.com/pub/player/{u}/games/{yyyy}/{mm}
 *      -> every game of that month, each carrying a full PGN
 *   3. pick the game whose url ends with the link id
 */
class ChessComGameResolver {

    static class Result {
        final String pgn;
        final String info;
        Result(String pgn, String info) { this.pgn = pgn; this.info = info; }
    }

    // chess.com's mobile share text is prose with the link inside, e.g.
    //   "Check out this #chess game: A vs B - https://www.chess.com/live/game/123"
    // so pull the first URL out of whatever the user pasted.
    private static final Pattern URL_IN_TEXT =
            Pattern.compile("https?://[^\\s\"'<>]+", Pattern.CASE_INSENSITIVE);

    // The path order differs between web and mobile shares:
    //   www.chess.com/game/live/{id}   (web)
    //   www.chess.com/live/game/{id}   (mobile share)
    // so only the id matters; the kind is discovered by trying both.
    private static final Pattern GAME_ID = Pattern.compile("(\\d{6,})");
    private static final Pattern BARE_ID = Pattern.compile("^\\d{6,}$");

    private static final String UA =
            "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36";

    Result resolve(String rawLink) throws Exception {
        String id = extractGameId(rawLink);

        // The share format no longer reveals live vs daily, so ask both.
        // A wrong kind answers 404; the right one answers 200.
        Exception lastError = null;
        for (String kind : new String[] { "live", "daily" }) {
            try {
                return resolveWithKind(id, kind);
            } catch (NoSuchGame e) {
                lastError = e;
            }
        }
        throw lastError != null ? lastError : new Exception("chess.com returned no game for " + id + ".");
    }

    /** Pulls the game id out of a bare id, a full link, or chess.com's share text. */
    static String extractGameId(String rawLink) throws Exception {
        String text = rawLink == null ? "" : rawLink.trim();
        if (text.isEmpty()) throw new Exception("Paste a chess.com game link first.");

        // A bare numeric id is accepted as-is.
        if (BARE_ID.matcher(text).matches()) return text;

        // Otherwise find the URL inside the pasted text, then the id inside that.
        Matcher url = URL_IN_TEXT.matcher(text);
        String candidate = url.find() ? url.group() : text;

        if (candidate.toLowerCase().contains("chess.com")) {
            Matcher m = GAME_ID.matcher(candidate);
            if (m.find()) return m.group(1);
        }

        throw new Exception("That does not contain a chess.com game link. "
                + "Paste the shared link, e.g. chess.com/live/game/1234567890");
    }

    /** Signals "this kind has no such game", so the caller can try the other kind. */
    private static class NoSuchGame extends Exception {
        NoSuchGame(String message) { super(message); }
    }

    private Result resolveWithKind(String id, String kind) throws Exception {
        // Step 1: who played, and when
        JSONObject meta = new JSONObject(http("https://www.chess.com/callback/" + kind + "/game/" + id));
        JSONObject game = meta.optJSONObject("game");
        JSONObject players = meta.optJSONObject("players");
        if (game == null || players == null) throw new NoSuchGame("chess.com has no game with that id.");

        if (!game.optBoolean("isFinished", true)) {
            throw new Exception("That game is still in progress. Try again once it finishes.");
        }

        long endTime = game.optLong("endTime", 0);
        if (endTime <= 0) throw new Exception("Could not read the game's date from chess.com.");

        JSONObject bottom = players.optJSONObject("bottom");
        JSONObject top = players.optJSONObject("top");
        if (bottom == null || top == null) throw new NoSuchGame("chess.com has no game with that id.");

        String white = bottom.optString("username", "");
        if (white.isEmpty()) throw new Exception("Could not read the White player's username.");

        // Step 2: that player's games for the month
        Calendar cal = Calendar.getInstance(TimeZone.getTimeZone("UTC"));
        cal.setTimeInMillis(endTime * 1000L);
        int year = cal.get(Calendar.YEAR);
        int month = cal.get(Calendar.MONTH) + 1;

        String monthUrl = "https://api.chess.com/pub/player/"
                + URLEncoder.encode(white.toLowerCase(), "UTF-8")
                + "/games/" + year + "/" + (month < 10 ? "0" + month : String.valueOf(month));

        JSONArray games = new JSONObject(http(monthUrl)).optJSONArray("games");
        if (games == null) throw new Exception("chess.com listed no games for that month.");

        // Step 3: the one whose url ends with our id
        JSONObject match = null;
        for (int i = 0; i < games.length(); i++) {
            JSONObject g = games.optJSONObject(i);
            if (g == null) continue;
            if (g.optString("url", "").endsWith("/" + id)) { match = g; break; }
        }

        if (match == null) {
            throw new Exception("That game is not in " + white + "'s public archive yet. "
                    + "Live games can take a few minutes to appear.");
        }

        String pgn = match.optString("pgn", "");
        if (pgn.trim().isEmpty()) throw new Exception("chess.com returned an empty PGN for that game.");

        JSONObject headers = game.optJSONObject("pgnHeaders");
        String w = headers != null ? headers.optString("White", white) : white;
        String b = headers != null ? headers.optString("Black", top.optString("username", "Black")) : "";
        String result = headers != null ? headers.optString("Result", "*") : "*";
        return new Result(pgn, w + " vs " + b + " (" + result + ")");
    }

    private String http(String url) throws Exception {
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(url).openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(20000);
            conn.setRequestProperty("User-Agent", UA);
            conn.setRequestProperty("Accept", "application/json");

            int code = conn.getResponseCode();
            // 404 on the callback means "wrong kind", so the caller can retry.
            if (code == 404) throw new NoSuchGame("chess.com has no game with that id.");
            if (code == 403) throw new Exception("chess.com refused the request (403).");
            if (code < 200 || code >= 300) throw new Exception("chess.com returned HTTP " + code + ".");

            InputStream in = conn.getInputStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            in.close();
            return out.toString("UTF-8");
        } finally {
            if (conn != null) conn.disconnect();
        }
    }
}
