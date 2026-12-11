package com.hisn.muslim.app;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.webkit.*;

public class FloatingCapsuleService extends Service {
    private WindowManager wm;
    private WebView webView;

    @Override
    public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(new NotificationChannel("hisn_p", "تذكيرات", NotificationManager.IMPORTANCE_MIN));
            startForeground(7722, new Notification.Builder(this, "hisn_p").setContentTitle("حِصْنُ الْمُسْلِمِ").setSmallIcon(R.drawable.ic_tasbih_tile).build());
        }
        if (webView != null) { try { wm.removeView(webView); } catch (Exception e) {} }
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        float d = getResources().getDisplayMetrics().density;

        String tpl = intent != null && intent.getStringExtra("template") != null ? intent.getStringExtra("template") : "glass";
        String title = intent != null && intent.getStringExtra("title") != null ? intent.getStringExtra("title") : "الباقيات الصالحات";
        String body = intent != null && intent.getStringExtra("body") != null ? intent.getStringExtra("body") : "";
        int target = intent != null ? intent.getIntExtra("target", 15) : 15;

        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        WindowManager.LayoutParams p = new WindowManager.LayoutParams((int)(360*d), (int)(260*d), type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
                PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        p.y = (int)(10*d);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.TRANSPARENT);
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setAllowFileAccess(true);
        ws.setAllowFileAccessFromFileURLs(true);
        ws.setAllowUniversalAccessFromFileURLs(true);
        webView.setWebViewClient(new WebViewClient());

        webView.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void closePopup() {
                new Handler(Looper.getMainLooper()).post(() -> { stopForeground(true); stopSelf(); });
            }
        }, "HisnOverlayBridge");

        String url = "file:///android_asset/public/index.html?overlay=popup&style=" + Uri.encode(tpl) + "&title=" + Uri.encode(title) + "&body=" + Uri.encode(body) + "&target=" + target;
        webView.loadUrl(url);
        wm.addView(webView, p);

        new Handler(Looper.getMainLooper()).postDelayed(() -> { stopForeground(true); stopSelf(); }, 22000);
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() { super.onDestroy(); if (webView != null) { try { wm.removeView(webView); } catch (Exception e) {} } }
}
