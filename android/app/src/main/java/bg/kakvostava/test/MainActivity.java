package bg.kakvostava.test;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(BookHapticsPlugin.class);
        super.onCreate(savedInstanceState);
        // The book has its own letter sizes; the pages are measured against them.
        getBridge().getWebView().getSettings().setTextZoom(100);

        // Back first closes a sheet, then turns a page, then returns to the cover. On the cover it leaves.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView page = getBridge().getWebView();
                page.evaluateJavascript("window.bookBack ? window.bookBack() : false", answered -> {
                    if (!"true".equals(answered)) moveTaskToBack(true);
                });
            }
        });
    }

    /** The page is told directly: music must stop the moment the reader leaves, on every screen of the book. */
    private void tellPage(boolean shown) {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        getBridge().getWebView().evaluateJavascript("window.bookShown && window.bookShown(" + shown + ")", null);
    }

    @Override
    public void onPause() {
        tellPage(false);
        super.onPause();
    }

    @Override
    public void onResume() {
        super.onResume();
        tellPage(true);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (!hasFocus) return;
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }
}
