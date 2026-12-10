package com.hisn.muslim.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.IBinder;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.animation.OvershootInterpolator;
import android.widget.FrameLayout;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.List;

public class FloatingTasbihService extends Service {
    private WindowManager wm;
    private FrameLayout root;
    private View edgeView;
    private TasbihOrbView orbView;
    private int count = 0;
    private boolean visible = true;
    private int screenWidth = 1080;

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        startForegroundServiceNotification();
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        screenWidth = getResources().getDisplayMetrics().widthPixels;
        float d = getResources().getDisplayMetrics().density;
        int type = Build.VERSION.SDK_INT >= 26
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;

        SharedPreferences prefs = getSharedPreferences("hisn_floating_prefs", MODE_PRIVATE);
        count = prefs.getInt("floating_count", 0);

        WindowManager.LayoutParams edgeP = new WindowManager.LayoutParams(
                (int) (32 * d), (int) (260 * d), type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED,
                PixelFormat.TRANSLUCENT);
        edgeP.gravity = Gravity.TOP | Gravity.END;
        edgeP.y = (int) (140 * d);
        edgeView = new View(this);
        edgeView.setBackgroundColor(Color.parseColor("#02FBBF24"));

        edgeView.setOnTouchListener(new View.OnTouchListener() {
            final List<float[]> pts = new ArrayList<>();
            @Override
            public boolean onTouch(View v, MotionEvent e) {
                if (e.getAction() == MotionEvent.ACTION_DOWN) { pts.clear(); pts.add(new float[]{e.getRawX(), e.getRawY()}); return true; }
                if (e.getAction() == MotionEvent.ACTION_MOVE) { pts.add(new float[]{e.getRawX(), e.getRawY()}); return true; }
                if (e.getAction() == MotionEvent.ACTION_UP) {
                    if (isCircle(pts, d)) { visible = !visible; root.setVisibility(visible ? View.VISIBLE : View.GONE); vibratePattern(); }
                    pts.clear(); return true;
                }
                return false;
            }
        });
        wm.addView(edgeView, edgeP);

        final WindowManager.LayoutParams p = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED,
                PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.TOP | Gravity.START;
        p.x = (int) (16 * d);
        p.y = (int) (260 * d);

        root = new FrameLayout(this);
        int orbSize = (int) (80 * d);
        int miniBtnSize = (int) (24 * d);

        orbView = new TasbihOrbView(this, d);
        FrameLayout.LayoutParams orbP = new FrameLayout.LayoutParams(orbSize, orbSize);
        orbP.setMargins((int) (6 * d), (int) (10 * d), (int) (6 * d), (int) (6 * d));
        root.addView(orbView, orbP);

        TextView closeBtn = makeMiniBadge("×", "#DC2626", d);
        FrameLayout.LayoutParams closeP = new FrameLayout.LayoutParams(miniBtnSize, miniBtnSize);
        closeP.gravity = Gravity.TOP | Gravity.END;
        root.addView(closeBtn, closeP);
        closeBtn.setOnClickListener(v -> { visible = false; root.setVisibility(View.GONE); });

        TextView resetBtn = makeMiniBadge("↺", "#0F172A", d);
        FrameLayout.LayoutParams resetP = new FrameLayout.LayoutParams(miniBtnSize, miniBtnSize);
        resetP.gravity = Gravity.TOP | Gravity.START;
        root.addView(resetBtn, resetP);
        resetBtn.setOnClickListener(v -> { count = 0; prefs.edit().putInt("floating_count", 0).apply(); orbView.invalidate(); vibratePattern(); });

        orbView.setOnTouchListener(new View.OnTouchListener() {
            int ix, iy; float tx, ty; boolean drag;
            @Override
            public boolean onTouch(View v, MotionEvent e) {
                if (e.getAction() == MotionEvent.ACTION_DOWN) { ix = p.x; iy = p.y; tx = e.getRawX(); ty = e.getRawY(); drag = false; orbView.animate().scaleX(0.90f).scaleY(0.90f).setDuration(90).start(); return true; }
                if (e.getAction() == MotionEvent.ACTION_MOVE) {
                    int dx = (int) (e.getRawX() - tx), dy = (int) (e.getRawY() - ty);
                    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) { drag = true; p.x = ix + dx; p.y = iy + dy; wm.updateViewLayout(root, p); }
                    return true;
                }
                if (e.getAction() == MotionEvent.ACTION_UP) {
                    orbView.animate().scaleX(1f).scaleY(1f).setDuration(220).setInterpolator(new OvershootInterpolator(1.6f)).start();
                    if (drag) { p.x = (p.x + orbSize / 2 < screenWidth / 2) ? (int) (12 * d) : (screenWidth - orbSize - (int) (24 * d)); wm.updateViewLayout(root, p); }
                    else { count++; prefs.edit().putInt("floating_count", count).apply(); orbView.invalidate(); if (count % 33 == 0) vibratePattern(); else vibe(22); }
                    return true;
                }
                return false;
            }
        });
        wm.addView(root, p);
    }
    private void startForegroundServiceNotification() {
        String channelId = "hisn_tasbih_fg";
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(channelId, "المسبحة العائمة", NotificationManager.IMPORTANCE_LOW);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
        Intent openIntent = new Intent(this, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(this, 0, openIntent, PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder nb = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, channelId) : new Notification.Builder(this);
        Notification notif = nb.setContentTitle("مسبحة حِصْنُ الْمُسْلِمِ نشطة")
                .setContentText("ارسم دائرة من أعلى يمين الشاشة لإظهار/إخفاء المسبحة")
                .setSmallIcon(R.drawable.ic_tasbih_tile)
                .setContentIntent(pi)
                .setOngoing(true)
                .build();
        startForeground(7711, notif);
    }

    private TextView makeMiniBadge(String symbol, String bgHex, float d) {
        GradientDrawable bg = new GradientDrawable();
        bg.setShape(GradientDrawable.OVAL);
        bg.setColor(Color.parseColor(bgHex));
        bg.setStroke((int) (1.2f * d), Color.parseColor("#FBBF24"));
        TextView btn = new TextView(this);
        btn.setText(symbol);
        btn.setTextColor(Color.WHITE);
        btn.setTextSize(13);
        btn.setTypeface(Typeface.DEFAULT_BOLD);
        btn.setGravity(Gravity.CENTER);
        btn.setBackground(bg);
        return btn;
    }

    private class TasbihOrbView extends View {
        private final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint progressPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint textPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint subPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF arcRect = new RectF();
        private final float d;

        public TasbihOrbView(android.content.Context ctx, float density) {
            super(ctx);
            this.d = density;
            setLayerType(LAYER_TYPE_SOFTWARE, null);
            borderPaint.setStyle(Paint.Style.STROKE);
            borderPaint.setStrokeWidth(1.5f * d);
            borderPaint.setColor(Color.parseColor("#4DFFFFFF"));
            trackPaint.setStyle(Paint.Style.STROKE);
            trackPaint.setStrokeWidth(4.5f * d);
            trackPaint.setColor(Color.parseColor("#33FFFFFF"));
            progressPaint.setStyle(Paint.Style.STROKE);
            progressPaint.setStrokeWidth(4.5f * d);
            progressPaint.setStrokeCap(Paint.Cap.ROUND);
            progressPaint.setColor(Color.parseColor("#FBBF24"));
            textPaint.setColor(Color.WHITE);
            textPaint.setTextSize(21 * d);
            textPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            textPaint.setTextAlign(Paint.Align.CENTER);
            subPaint.setColor(Color.parseColor("#FDE68A"));
            subPaint.setTextSize(9.5f * d);
            subPaint.setTypeface(Typeface.DEFAULT_BOLD);
            subPaint.setTextAlign(Paint.Align.CENTER);
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f, cy = getHeight() / 2f;
            float radius = Math.min(cx, cy) - 4 * d;
            bgPaint.setShader(new LinearGradient(0, 0, getWidth(), getHeight(),
                    Color.parseColor("#F2065F46"), Color.parseColor("#F5022C22"), Shader.TileMode.CLAMP));
            bgPaint.setShadowLayer(6 * d, 0, 3 * d, Color.parseColor("#80000000"));
            canvas.drawCircle(cx, cy, radius, bgPaint);
            canvas.drawCircle(cx, cy, radius, borderPaint);
            float ringInset = radius - 6.5f * d;
            arcRect.set(cx - ringInset, cy - ringInset, cx + ringInset, cy + ringInset);
            canvas.drawCircle(cx, cy, ringInset, trackPaint);
            int mod = count % 33;
            float sweep = (count > 0 && mod == 0) ? 360f : (mod / 33f) * 360f;
            canvas.drawArc(arcRect, -90f, sweep, false, progressPaint);
            canvas.drawText(String.valueOf(count), cx, cy + (4 * d), textPaint);
            canvas.drawText("سَبِّح", cx, cy + (17 * d), subPaint);
        }
    }

    private boolean isCircle(List<float[]> pts, float d) {
        if (pts.size() < 6) return false;
        float minX = 9999, maxX = -9999, minY = 9999, maxY = -9999;
        for (float[] pt : pts) {
            if (pt[0] < minX) minX = pt[0]; if (pt[0] > maxX) maxX = pt[0];
            if (pt[1] < minY) minY = pt[1]; if (pt[1] > maxY) maxY = pt[1];
        }
        float dist = (float) Math.hypot(pts.get(pts.size() - 1)[0] - pts.get(0)[0], pts.get(pts.size() - 1)[1] - pts.get(0)[1]);
        return (maxX - minX) > 25 * d && (maxY - minY) > 25 * d && dist < 85 * d;
    }

    private void vibe(int ms) {
        Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
        if (v != null) { if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(ms, -1)); else v.vibrate(ms); }
    }

    private void vibratePattern() {
        Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
        if (v != null) {
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createWaveform(new long[]{0, 35, 50, 45}, -1));
            else v.vibrate(100);
        }
    }

    @Override
    public int onStartCommand(Intent i, int f, int id) {
        if (root != null) { visible = true; root.setVisibility(View.VISIBLE); }
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        if (root != null) wm.removeView(root);
        if (edgeView != null) wm.removeView(edgeView);
    }
}
