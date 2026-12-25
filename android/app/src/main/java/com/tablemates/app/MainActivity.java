package com.tablemates.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.webkit.WebViewAssetLoader;

import java.util.List;
import java.util.regex.Pattern;

/** Shows the bundled game pages and connects them to Android: sharing, invite links and Back. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/assets/index.html";
    private static final Pattern CODE = Pattern.compile("[A-Za-z0-9]{10}");

    private WebView web;
    private TextToSpeech voice;
    private boolean voiceReady;
    private String waiting = "";

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.ground));
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.ground));
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);

        // Keep the game clear of the status bar, camera cut-out, gesture bar and keyboard.
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets i = insets.getInsets(WindowInsetsCompat.Type.systemBars()
                    | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
            return WindowInsetsCompat.CONSUMED;
        });

        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.addJavascriptInterface(new Bridge(), "TablematesApp");

        WebViewAssetLoader assets = new WebViewAssetLoader.Builder()
                .setDomain(HOST)
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return assets.shouldInterceptRequest(r.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                // Only the bundled pages run in here. Anything else goes to the browser.
                if (HOST.equals(r.getUrl().getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl()));
                } catch (ActivityNotFoundException e) {
                    // Nothing on this phone opens it.
                }
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                // Android reclaimed the page's memory. Games are saved, so start it afresh.
                recreate();
                return true;
            }
        });

        String invited = invite(getIntent());
        if (saved != null && saved.getString("url") != null) web.loadUrl(saved.getString("url"));
        else web.loadUrl(invited != null ? invited : HOME);
    }

    private static String invite(Intent intent) {
        Uri uri = intent == null ? null : intent.getData();
        if (uri == null) return null;
        List<String> path = uri.getPathSegments();
        if (path.isEmpty() || !CODE.matcher(path.get(0)).matches()) return null;
        return HOME + "#/r/" + path.get(0);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        String url = invite(intent);
        if (url != null) web.loadUrl(url);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        out.putString("url", web.getUrl());
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.evaluateJavascript("window.tablematesWake && tablematesWake()", null);
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("!!(window.tablematesBack && tablematesBack())", handled -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }

    @Override
    protected void onDestroy() {
        ((ViewGroup) web.getParent()).removeView(web);
        web.destroy();
        if (voice != null) {
            voice.shutdown();
            voice = null;
        }
        super.onDestroy();
    }

    private void say(String text) {
        if (text.isEmpty()) {
            waiting = "";
            if (voice != null) voice.stop();
            return;
        }
        if (voice == null) {
            waiting = text;
            voice = new TextToSpeech(this, status -> runOnUiThread(() -> {
                voiceReady = status == TextToSpeech.SUCCESS && voice != null;
                if (!voiceReady) return;
                voice.setPitch(0.75f);
                voice.setSpeechRate(0.92f);
                if (!waiting.isEmpty()) say(waiting);
            }));
            return;
        }
        waiting = text;
        if (voiceReady) voice.speak(text, TextToSpeech.QUEUE_FLUSH, null, "host");
    }

    private class Bridge {
        @JavascriptInterface
        public void share(String text) {
            Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
            runOnUiThread(() -> startActivity(Intent.createChooser(send, getString(R.string.invite))));
        }

        /** Reads the host's lines aloud. Empty text stops the voice. */
        @JavascriptInterface
        public void speak(String text) {
            runOnUiThread(() -> say(text == null ? "" : text));
        }
    }
}
