package com.hisn.muslim.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.view.Gravity;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.webkit.WebViewAssetLoader;

public class FloatingCapsuleService extends Service {
    private WindowManager wm;
    private WebView webView;

    @Override
    public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel("hisn_popup_fg", "تذكيرات الأذكار", NotificationManager.IMPORTANCE_MIN);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
            startForeground(7722, new Notification.Builder(this, "hisn_popup_fg").setContentTitle("حِصْنُ الْمُسْلِمِ").setSmallIcon(R.drawable.ic_tasbih_tile).build());
        }
        if (webView != null) { try { wm.removeView(webView); } catch (Exception e) {} }
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        float d = getResources().getDisplayMetrics().density;

        String title = intent != null && intent.getStringExtra("title") != null ? intent.getStringExtra("title") : "الباقيات الصالحات";
        String body = intent != null && intent.getStringExtra("body") != null ? intent.getStringExtra("body") : "";
        int target = intent != null ? intent.getIntExtra("target", 5) : 5;

        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(
                (int) (360 * d), (int) (260 * d), type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED,
                PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        p.y = (int) (12 * d);

        String host = "appassets" + ".androidplatform.net";
        WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .setDomain(host)
                .addPathHandler("/public/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView = new WebView(this);
        webView.setBackgroundColor(Color.TRANSPARENT);
        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }
        });
        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void closePopup() {
                new Handler(Looper.getMainLooper()).post(() -> { stopForeground(true); stopSelf(); });
            }
        }, "HisnOverlayBridge");

        String url = "https://" + host + "/public/index.html?overlay=popup&title=" + Uri.encode(title) + "&body=" + Uri.encode(body) + "&target=" + target;
        webView.loadUrl(url);
        wm.addView(webView, p);

        new Handler(Looper.getMainLooper()).postDelayed(() -> { stopForeground(true); stopSelf(); }, 22000);
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() { super.onDestroy(); if (webView != null) { try { wm.removeView(webView); } catch (Exception e) {} } }
}
