package com.lassofishgame.lassofish;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.games.GamesSignInClient;
import com.google.android.gms.games.LeaderboardsClient;
import com.google.android.gms.games.PlayGames;
import com.google.android.gms.games.PlayGamesSdk;
import com.google.android.gms.games.leaderboard.LeaderboardScore;
import com.google.android.gms.games.leaderboard.LeaderboardScoreBuffer;
import com.google.android.gms.games.leaderboard.LeaderboardVariant;

/** Endless scores on Google Play Games. js/board.js is the other half. The IDs are set with: npm run set-games */
@CapacitorPlugin(name = "Scores")
public class ScoresPlugin extends Plugin {

    private boolean set = false;
    private boolean awake = false;

    @Override
    public void load() {
        // without a Play Games project number the service cannot start, so the game simply shows no world board
        set = getContext().getString(R.string.games_app_id).length() > 4 && !board("score").isEmpty() && !board("time").isEmpty();
    }

    /** Google signs players in by itself as soon as its kit starts, so it is started only once the player asks for the world board. */
    private void wake() {
        if (awake) return;
        awake = true;
        PlayGamesSdk.initialize(getContext());
    }

    private String board(String name) {
        return getContext().getString("time".equals(name) ? R.string.games_board_time : R.string.games_board_score);
    }

    private LeaderboardsClient boards() {
        return PlayGames.getLeaderboardsClient(getActivity());
    }

    @PluginMethod
    public void ready(PluginCall call) {
        call.resolve(new JSObject().put("ready", set));
    }

    @PluginMethod
    public void signIn(PluginCall call) {
        if (!set) {
            call.reject("Not set up");
            return;
        }
        wake();
        GamesSignInClient door = PlayGames.getGamesSignInClient(getActivity());
        door
            .isAuthenticated()
            .addOnCompleteListener(first -> {
                if (first.isSuccessful() && first.getResult().isAuthenticated()) {
                    call.resolve(new JSObject().put("signedIn", true));
                    return;
                }
                door
                    .signIn()
                    .addOnCompleteListener(then ->
                        call.resolve(new JSObject().put("signedIn", then.isSuccessful() && then.getResult().isAuthenticated()))
                    );
            });
    }

    @PluginMethod
    public void submit(PluginCall call) {
        Integer score = call.getInt("score");
        Integer time = call.getInt("time");
        if (!awake || score == null || time == null || score <= 0 || time < 0) {
            call.reject("Bad score");
            return;
        }
        boards()
            .submitScoreImmediate(board("score"), score)
            .onSuccessTask(done -> boards().submitScoreImmediate(board("time"), time * 1000L)) // Google counts time in thousandths
            .addOnSuccessListener(done -> call.resolve())
            .addOnFailureListener(e -> call.reject(e.getMessage()));
    }

    private JSObject row(LeaderboardScore s, boolean time, String mine) {
        String id = s.getScoreHolder() == null ? "" : s.getScoreHolder().getPlayerId();
        return new JSObject()
            .put("rank", s.getRank())
            .put("name", s.getScoreHolderDisplayName())
            .put("value", time ? s.getRawScore() / 1000 : s.getRawScore())
            .put("me", mine.equals(id));
    }

    @PluginMethod
    public void top(PluginCall call) {
        if (!awake) {
            call.reject("Not set up");
            return;
        }
        String name = call.getString("board", "score");
        boolean time = "time".equals(name);
        int all = LeaderboardVariant.TIME_SPAN_ALL_TIME;
        int world = LeaderboardVariant.COLLECTION_PUBLIC;
        PlayGames
            .getPlayersClient(getActivity())
            .getCurrentPlayerId()
            .onSuccessTask(mine ->
                boards()
                    .loadTopScores(board(name), all, world, 25, true)
                    .onSuccessTask(top -> {
                        JSArray rows = new JSArray();
                        LeaderboardsClient.LeaderboardScores data = top.get();
                        if (data != null) {
                            LeaderboardScoreBuffer list = data.getScores();
                            for (int i = 0; i < list.getCount(); i++) rows.put(row(list.get(i), time, mine));
                            data.release();
                        }
                        JSObject out = new JSObject();
                        out.put("rows", rows);
                        return boards()
                            .loadCurrentPlayerLeaderboardScore(board(name), all, world)
                            .continueWith(own -> {
                                if (own.isSuccessful() && own.getResult().get() != null) out.put("me", row(own.getResult().get(), time, mine).put("me", true));
                                return out;
                            });
                    })
            )
            .addOnSuccessListener(call::resolve)
            .addOnFailureListener(e -> call.reject(e.getMessage()));
    }
}
