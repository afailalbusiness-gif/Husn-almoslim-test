package com.hisn.muslim.app;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.os.*;
import android.view.*;
import android.webkit.*;

public class FloatingTasbihService extends Service {
    private WindowManager wm;
    private WebView webView;
    private WindowManager.LayoutParams p;
    private boolean visible = true;
    private float d;

    @Override
    public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(new NotificationChannel("hisn_t", "المسبحة", NotificationManager.IMPORTANCE_MIN));
            PendingIntent pi = PendingIntent.getService(this, 2, new Intent(this, FloatingTasbihService.class).setAction("TOGGLE"), PendingIntent.FLAG_IMMUTABLE);
            startForeground(7711, new Notification.Builder(this, "hisn_t").setContentTitle("مسبحة حِصْنُ الْمُسْلِمِ").setSmallIcon(R.drawable.ic_tasbih_tile).setContentIntent(pi).setOngoing(true).build());
        }
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        d = getResources().getDisplayMetrics().density;
        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;

        p = new WindowManager.LayoutParams((int)(150*d), (int)(150*d), type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED,
                PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.TOP | Gravity.START;
        p.x = (int)(10*d);
        p.y = (int)(260*d);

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
            public void setExpanded(boolean exp) {
                new Handler(Looper.getMainLooper()).post(() -> {
                    p.width = exp ? (int)(320*d) : (int)(150*d);
                    p.height = exp ? (int)(340*d) : (int)(150*d);
                    wm.updateViewLayout(webView, p);
                });
            }
            @JavascriptInterface
            public void hideTasbih() {
                new Handler(Looper.getMainLooper()).post(() -> { visible = false; webView.setVisibility(View.GONE); });
            }
        }, "HisnOverlayBridge");

        webView.loadUrl("file:///android_asset/public/index.html?overlay=tasbih");

        webView.setOnTouchListener(new View.OnTouchListener() {
            int ix, iy; float tx, ty; boolean drag;
            public boolean onTouch(View v, MotionEvent e) {
                if (e.getAction() == 0) { ix=p.x; iy=p.y; tx=e.getRawX(); ty=e.getRawY(); drag=false; }
                else if (e.getAction() == 2) {
                    int dx=(int)(e.getRawX()-tx), dy=(int)(e.getRawY()-ty);
                    if (Math.abs(dx)>12 || Math.abs(dy)>12) { drag=true; p.x=ix+dx; p.y=iy+dy; wm.updateViewLayout(webView, p); return true; }
                }
                return drag;
            }
        });
        wm.addView(webView, p);
    }

    @Override
    public int onStartCommand(Intent i, int f, int id) {
        if (webView != null) { visible = (i != null && "TOGGLE".equals(i.getAction())) ? !visible : true; webView.setVisibility(visible ? View.VISIBLE : View.GONE); }
        return START_STICKY;
    }

    @Override
    public void onDestroy() { super.onDestroy(); if (webView != null) wm.removeView(webView); }
}
