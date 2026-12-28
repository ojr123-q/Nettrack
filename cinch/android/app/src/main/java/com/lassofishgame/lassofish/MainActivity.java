package com.lassofishgame.lassofish;

import android.os.Bundle;
import android.webkit.WebSettings;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ScoresPlugin.class);
        super.onCreate(savedInstanceState);
        // very large system text would push buttons off the screen, so it grows only this far
        WebSettings set = getBridge().getWebView().getSettings();
        set.setTextZoom(Math.min(set.getTextZoom(), 115));
    }
}
