package com.hisn.muslim.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.webkit.WebViewAssetLoader;

public class FloatingTasbihService extends Service {
    private WindowManager wm;
    private WebView webView;
    private WindowManager.LayoutParams p;
    private boolean visible = true;
    private float d;

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        startFgNotif();
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        d = getResources().getDisplayMetrics().density;
        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;

        p = new WindowManager.LayoutParams((int) (160 * d), (int) (160 * d), type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED,
                PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.TOP | Gravity.START;
        p.x = (int) (8 * d);
        p.y = (int) (250 * d);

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
            public void setExpanded(boolean expanded) {
                new Handler(Looper.getMainLooper()).post(() -> {
                    p.width = expanded ? (int) (330 * d) : (int) (160 * d);
                    p.height = expanded ? (int) (350 * d) : (int) (160 * d);
                    wm.updateViewLayout(webView, p);
                });
            }
            @JavascriptInterface
            public void hideTasbih() {
                new Handler(Looper.getMainLooper()).post(() -> { visible = false; webView.setVisibility(View.GONE); });
            }
        }, "HisnOverlayBridge");

        webView.loadUrl("https://" + host + "/public/index.html?overlay=tasbih");

        webView.setOnTouchListener(new View.OnTouchListener() {
            int ix, iy; float tx, ty; boolean drag;
            @Override
            public boolean onTouch(View v, MotionEvent e) {
                if (e.getAction() == MotionEvent.ACTION_DOWN) { ix = p.x; iy = p.y; tx = e.getRawX(); ty = e.getRawY(); drag = false; }
                else if (e.getAction() == MotionEvent.ACTION_MOVE) {
                    int dx = (int) (e.getRawX() - tx), dy = (int) (e.getRawY() - ty);
                    if (Math.abs(dx) > 12 || Math.abs(dy) > 12) { drag = true; p.x = ix + dx; p.y = iy + dy; wm.updateViewLayout(webView, p); return true; }
                }
                return drag;
            }
        });

        wm.addView(webView, p);
    }

    private void startFgNotif() {
        String chId = "hisn_tasbih_fg";
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(chId, "المسبحة العائمة", NotificationManager.IMPORTANCE_MIN);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
        Intent i = new Intent(this, FloatingTasbihService.class); i.setAction("TOGGLE_ORB");
        PendingIntent pi = PendingIntent.getService(this, 2, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder nb = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, chId) : new Notification.Builder(this);
        startForeground(7711, nb.setContentTitle("مسبحة حِصْنُ الْمُسْلِمِ").setSmallIcon(R.drawable.ic_tasbih_tile).setContentIntent(pi).setOngoing(true).build());
    }

    @Override
    public int onStartCommand(Intent i, int f, int id) {
        if (webView != null) { visible = (i != null && "TOGGLE_ORB".equals(i.getAction())) ? !visible : true; webView.setVisibility(visible ? View.VISIBLE : View.GONE); }
        return START_STICKY;
    }

    @Override
    public void onDestroy() { super.onDestroy(); if (webView != null) wm.removeView(webView); }
}
