package com.chessreview.local;

/**
 * Runs the real ChessComGameResolver (the class shipped in the APK) on a
 * desktop JVM against a live chess.com link. No emulator required, which also
 * avoids the AMD driver crash the Android emulator triggers on this machine.
 */
public class ResolverSmokeTest {

    static int pass = 0;
    static int fail = 0;

    static void check(String name, boolean ok) { check(name, ok, null); }

    static void check(String name, boolean ok, String detail) {
        if (ok) { pass++; System.out.println("PASS  " + name + (detail == null ? "" : "  -> " + detail)); }
        else { fail++; System.out.println("FAIL  " + name + (detail == null ? "" : "  -> " + detail)); }
    }

    public static void main(String[] args) {
        ChessComGameResolver resolver = new ChessComGameResolver();

        // 1. Real links, including chess.com's mobile share text verbatim
        String[] good = {
                "https://www.chess.com/live/game/188161350802",
                "Check out this #chess game: Nasi-Magelangan vs xy777777777 - https://www.chess.com/live/game/188161350802",
                "https://www.chess.com/game/live/188151671720?move=0",
                "  188161350802  "
        };

        for (String link : good) {
            String label = link.length() > 46 ? link.substring(0, 46) + "..." : link;
            try {
                ChessComGameResolver.Result r = resolver.resolve(link);
                check("Resolves: " + label,
                        r != null && r.pgn != null && r.pgn.length() > 200,
                        r == null ? "null" : r.pgn.length() + " chars");
                check("  has headers + result", r.pgn.contains("[White \"") &&
                        r.pgn.matches("(?s).*(1-0|0-1|1/2-1/2|\\*)\\s*$"));
            } catch (Exception e) {
                check("Resolves: " + label, false, "threw: " + e.getMessage());
            }
        }

        // 2. id extraction alone, across every share shape
        String[][] ids = {
                { "https://www.chess.com/live/game/188161350802", "188161350802" },
                { "https://www.chess.com/game/live/188151671720?move=0", "188151671720" },
                { "https://www.chess.com/game/daily/1067252730", "1067252730" },
                { "Check out this #chess game: A vs B - https://www.chess.com/live/game/123456789", "123456789" },
                { "1234567890", "1234567890" }
        };
        for (String[] pair : ids) {
            try {
                String got = ChessComGameResolver.extractGameId(pair[0]);
                check("Extracts id from: " + (pair[0].length() > 40 ? pair[0].substring(0, 40) + "..." : pair[0]),
                        pair[1].equals(got), got);
            } catch (Exception e) {
                check("Extracts id from: " + pair[0], false, "threw: " + e.getMessage());
            }
        }

        // 3. Rejections must be clear, not crashes
        String[] bad = { "", "   ", "https://lichess.org/abcd1234", "not a link at all",
                "https://www.chess.com/home", "https://www.chess.com/play/computer" };
        for (String b : bad) {
            try {
                resolver.resolve(b);
                check("Rejects '" + b + "'", false, "no exception");
            } catch (Exception e) {
                String m = e.getMessage() == null ? "" : e.getMessage();
                check("Rejects '" + b + "'", !m.isEmpty(), m);
            }
        }

        // 4. Well-formed but non-existent id
        try {
            resolver.resolve("https://www.chess.com/live/game/999999999999999");
            check("Handles an unknown game id", false, "no exception");
        } catch (Exception e) {
            String m = e.getMessage() == null ? "" : e.getMessage();
            check("Handles an unknown game id", !m.isEmpty(), m);
        }

        System.out.println("\n" + pass + "/" + (pass + fail) + " checks passed");
        if (fail > 0) System.exit(1);
    }
}
