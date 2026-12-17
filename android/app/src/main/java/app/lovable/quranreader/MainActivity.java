package app.lovable.quranreader;

import com.getcapacitor.BridgeActivity;
import android.animation.ObjectAnimator;
import android.animation.ValueAnimator;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.ViewGroup;
import android.view.animation.LinearInterpolator;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.appcompat.app.AppCompatDelegate;
import androidx.activity.OnBackPressedCallback;

/**
 * Shows the same startup artwork as the web app (portrait art with its own dot ring spinning)
 * until the web page reports it is ready, so there is no blank screen or second loader.
 */
public class MainActivity extends BridgeActivity {
    // Artwork size and dot-ring position, identical to .startup-art in src/styles.css.
    private static final float ART_W = 1482f, ART_H = 3200f;
    private static final float RING_LEFT = .407557f, RING_TOP = .842188f, RING_SIZE = .183536f;
    private static final long MAX_WAIT_MS = 10000;

    private final Handler startupHandler = new Handler(Looper.getMainLooper());
    private FrameLayout startupOverlay;
    private ObjectAnimator ringSpin;
    private long startedAt;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        AppCompatDelegate.setDefaultNightMode(AppCompatDelegate.MODE_NIGHT_NO);
        registerPlugin(RecitationAssetsPlugin.class);
        registerPlugin(PrayerWidgetPlugin.class);
        super.onCreate(savedInstanceState);
        preserveWebColors();
        // Phone back button returns to the previous page; it closes the app only from the first page.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                if (wv != null && wv.canGoBack()) {
                    wv.goBack();
                } else {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                }
            }
        });
        startedAt = System.currentTimeMillis();

        startupOverlay = new FrameLayout(this);
        startupOverlay.setBackgroundColor(getColor(R.color.splash_background));
        startupOverlay.setClickable(true);
        // Arabic (right-to-left) layout would mirror the margins and move the dot ring off its spot.
        startupOverlay.setLayoutDirection(android.view.View.LAYOUT_DIRECTION_LTR);

        ImageView backdrop = new ImageView(this);
        backdrop.setImageResource(R.drawable.splash_backdrop);
        backdrop.setScaleType(ImageView.ScaleType.CENTER_CROP);
        startupOverlay.addView(backdrop, new FrameLayout.LayoutParams(-1, -1));

        ImageView artwork = new ImageView(this);
        artwork.setImageResource(R.drawable.splash);
        artwork.setScaleType(ImageView.ScaleType.FIT_XY);
        FrameLayout.LayoutParams artPos = new FrameLayout.LayoutParams(0, 0, Gravity.TOP | Gravity.LEFT);
        startupOverlay.addView(artwork, artPos);

        ImageView ring = new ImageView(this);
        ring.setImageResource(R.drawable.splash_loader);
        ring.setScaleType(ImageView.ScaleType.FIT_XY);
        FrameLayout.LayoutParams ringPos = new FrameLayout.LayoutParams(0, 0, Gravity.TOP | Gravity.LEFT);
        startupOverlay.addView(ring, ringPos);

        startupOverlay.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> {
            int w = v.getWidth(), h = v.getHeight();
            if (w == 0 || h == 0) return;
            float artH = Math.min(h, w * ART_H / ART_W);
            float artW = artH * ART_W / ART_H;
            int left = Math.round((w - artW) / 2f), top = Math.round((h - artH) / 2f);
            int ringSize = Math.round(artW * RING_SIZE);
            int ringLeft = left + Math.round(artW * RING_LEFT), ringTop = top + Math.round(artH * RING_TOP);
            if (artPos.width == Math.round(artW) && artPos.height == Math.round(artH)
                    && ringPos.leftMargin == ringLeft && ringPos.topMargin == ringTop) return;
            artPos.width = Math.round(artW); artPos.height = Math.round(artH);
            artPos.leftMargin = left; artPos.topMargin = top;
            ringPos.width = ringSize; ringPos.height = ringSize;
            ringPos.leftMargin = ringLeft; ringPos.topMargin = ringTop;
            v.post(() -> { artwork.setLayoutParams(artPos); ring.setLayoutParams(ringPos); });
        });

        ringSpin = ObjectAnimator.ofFloat(ring, "rotation", 0f, 360f);
        ringSpin.setDuration(1100);
        ringSpin.setInterpolator(new LinearInterpolator());
        ringSpin.setRepeatCount(ValueAnimator.INFINITE);
        ringSpin.start();

        addContentView(startupOverlay, new ViewGroup.LayoutParams(-1, -1));
        startupHandler.post(checkStartupReady);
    }

    /** Keep the bundled artwork unchanged by Android/WebView automatic darkening. */
    @SuppressWarnings("deprecation")
    private void preserveWebColors() {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        WebView webView = getBridge().getWebView();
        WebSettings settings = webView.getSettings();
        // Ignore Android's font-scale/display-size overrides so CSS keeps its authored dimensions.
        settings.setTextZoom(100);
        // Stop pinch/double-tap zoom so element sizes stay the same on every launch.
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            webView.setForceDarkAllowed(false);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                settings.setAlgorithmicDarkeningAllowed(false);
            } else {
                settings.setForceDark(WebSettings.FORCE_DARK_OFF);
            }
        }
    }

    private void hideStartup() {
        if (startupOverlay == null) return;
        if (ringSpin != null) ringSpin.cancel();
        ViewGroup parent = (ViewGroup) startupOverlay.getParent();
        if (parent != null) parent.removeView(startupOverlay);
        startupOverlay = null;
    }

    private final Runnable checkStartupReady = new Runnable() {
        @Override public void run() {
            if (isFinishing() || isDestroyed() || startupOverlay == null) return;
            // Never keep the user stuck on the startup screen.
            if (System.currentTimeMillis() - startedAt > MAX_WAIT_MS) { hideStartup(); return; }
            if (getBridge() == null || getBridge().getWebView() == null) { startupHandler.postDelayed(this, 100); return; }
            getBridge().getWebView().evaluateJavascript(
                "document.documentElement.dataset.appReady === 'true'",
                result -> {
                    if ("true".equals(result)) hideStartup();
                    else startupHandler.postDelayed(this, 100);
                });
        }
    };

    /**
     * Leaving the app (home, recents, back, switching apps) stops the recitation.
     * Locking the phone also stops the activity, but the screen is no longer interactive
     * then, so the recitation keeps playing.
     */
    @Override
    public void onStop() {
        PowerManager power = (PowerManager) getSystemService(POWER_SERVICE);
        boolean screenOn = power == null || power.isInteractive();
        if (screenOn && getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().evaluateJavascript(
                "window.dispatchEvent(new Event('quran:app-exit'));"
                    + "document.querySelectorAll('audio,video').forEach(function(m){m.pause();});",
                null);
        }
        super.onStop();
    }

    @Override public void onDestroy() {
        startupHandler.removeCallbacksAndMessages(null);
        if (ringSpin != null) ringSpin.cancel();
        super.onDestroy();
    }
}
