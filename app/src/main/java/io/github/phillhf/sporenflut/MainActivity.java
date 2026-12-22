package io.github.phillhf.sporenflut;

import android.app.Activity;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

/** Zeigt das Spiel aus den mitgelieferten Dateien an. */
public class MainActivity extends Activity {
    private static final int GRUND = 0xFF1D7391;
    private WebView web;

    @Override
    protected void onCreate(Bundle stand) {
        super.onCreate(stand);
        FrameLayout rahmen = new FrameLayout(this);
        rahmen.setBackgroundColor(GRUND);
        web = new WebView(this);
        web.setBackgroundColor(GRUND);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setMediaPlaybackRequiresUserGesture(false);
        web.getSettings().setTextZoom(100);
        rahmen.addView(web);
        // Abstand zu Statusleiste, Navigationsleiste und Kameraloch
        rahmen.setOnApplyWindowInsetsListener((v, i) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets r = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                v.setPadding(r.left, r.top, r.right, r.bottom);
                return WindowInsets.CONSUMED;
            }
            v.setPadding(i.getSystemWindowInsetLeft(), i.getSystemWindowInsetTop(),
                    i.getSystemWindowInsetRight(), i.getSystemWindowInsetBottom());
            return i.consumeSystemWindowInsets();
        });
        setContentView(rahmen);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::zurueck);
        }
        web.loadUrl("file:///android_asset/index.html");
    }

    private void zurueck() {
        web.evaluateJavascript("window.zurueckTaste ? zurueckTaste() : false", erledigt -> {
            if (!"true".equals(erledigt)) finish();
        });
    }

    @Override
    @SuppressWarnings({"deprecation", "GestureBackNavigation"}) // nur bis Android 12, danach gilt der Rückruf oben
    public void onBackPressed() {
        zurueck();
    }

    @Override
    protected void onPause() {
        web.evaluateJavascript("window.pausieren && pausieren()", null);
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
