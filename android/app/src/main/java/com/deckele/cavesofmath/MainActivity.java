package com.deckele.cavesofmath;

import android.os.Bundle;
import android.view.HapticFeedbackConstants;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (this.bridge != null && this.bridge.getWebView() != null) {
            final WebView webView = this.bridge.getWebView();
            webView.addJavascriptInterface(new MicroHapticsBridge(webView), "AndroidMicroHaptics");
        }
    }

    private static class MicroHapticsBridge {
        private final WebView webView;

        MicroHapticsBridge(WebView webView) {
            this.webView = webView;
        }

        @JavascriptInterface
        public void tick() {
            webView.post(() -> webView.performHapticFeedback(
                HapticFeedbackConstants.CLOCK_TICK,
                HapticFeedbackConstants.FLAG_IGNORE_GLOBAL_SETTING
            ));
        }

        @JavascriptInterface
        public void tap() {
            webView.post(() -> webView.performHapticFeedback(
                HapticFeedbackConstants.KEYBOARD_TAP,
                HapticFeedbackConstants.FLAG_IGNORE_GLOBAL_SETTING
            ));
        }
    }
}
