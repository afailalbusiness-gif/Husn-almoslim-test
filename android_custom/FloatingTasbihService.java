package com.hisn.muslim.app;

import android.app.Service;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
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
import android.widget.FrameLayout;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.List;

public class FloatingTasbihService extends Service {
    private WindowManager wm;
    private FrameLayout root;
    private View edgeView;
    private TextView counter;
    private int count = 0;
    private boolean visible = true;

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;
        float d = getResources().getDisplayMetrics().density;

        WindowManager.LayoutParams edgeP = new WindowManager.LayoutParams(
                (int) (22 * d), (int) (220 * d), type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED,
                PixelFormat.TRANSLUCENT);
        edgeP.gravity = Gravity.CENTER_VERTICAL | Gravity.END;
        edgeView = new View(this);
        edgeView.setBackgroundColor(Color.parseColor("#01000000"));
        edgeView.setOnTouchListener(new View.OnTouchListener() {
            final List<float[]> pts = new ArrayList<>();
            @Override
            public boolean onTouch(View v, MotionEvent e) {
                if (e.getAction() == MotionEvent.ACTION_DOWN) { pts.clear(); pts.add(new float[]{e.getRawX(), e.getRawY()}); return true; }
                if (e.getAction() == MotionEvent.ACTION_MOVE) { pts.add(new float[]{e.getRawX(), e.getRawY()}); return true; }
                if (e.getAction() == MotionEvent.ACTION_UP) {
                    if (isCircle(pts, d)) { visible = !visible; root.setVisibility(visible ? View.VISIBLE : View.GONE); vibe(35); }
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
        p.x = 60; p.y = 350;

        root = new FrameLayout(this);
        GradientDrawable bg = new GradientDrawable();
        bg.setShape(GradientDrawable.OVAL);
        bg.setColor(Color.parseColor("#E6064E3B"));
        bg.setStroke((int) (2.5f * d), Color.parseColor("#F59E0B"));

        counter = new TextView(this);
        counter.setText("0");
        counter.setTextColor(Color.WHITE);
        counter.setTextSize(20);
        counter.setTypeface(Typeface.DEFAULT_BOLD);
        counter.setGravity(Gravity.CENTER);
        counter.setBackground(bg);

        int sz = (int) (72 * d);
        FrameLayout.LayoutParams orbP = new FrameLayout.LayoutParams(sz, sz);
        orbP.setMargins(0, (int) (8 * d), (int) (8 * d), 0);
        root.addView(counter, orbP);

        GradientDrawable xBg = new GradientDrawable();
        xBg.setShape(GradientDrawable.OVAL);
        xBg.setColor(Color.parseColor("#DC2626"));
        xBg.setStroke((int) (1.5f * d), Color.WHITE);

        TextView close = new TextView(this);
        close.setText("×");
        close.setTextColor(Color.WHITE);
        close.setTextSize(14);
        close.setTypeface(Typeface.DEFAULT_BOLD);
        close.setGravity(Gravity.CENTER);
        close.setBackground(xBg);

        FrameLayout.LayoutParams closeP = new FrameLayout.LayoutParams((int) (24 * d), (int) (24 * d));
        closeP.gravity = Gravity.TOP | Gravity.END;
        root.addView(close, closeP);
        close.setOnClickListener(v -> { visible = false; root.setVisibility(View.GONE); });

        counter.setOnTouchListener(new View.OnTouchListener() {
            int ix, iy; float tx, ty; boolean drag;
            @Override
            public boolean onTouch(View v, MotionEvent e) {
                if (e.getAction() == MotionEvent.ACTION_DOWN) { ix = p.x; iy = p.y; tx = e.getRawX(); ty = e.getRawY(); drag = false; return true; }
                if (e.getAction() == MotionEvent.ACTION_MOVE) {
                    int dx = (int) (e.getRawX() - tx), dy = (int) (e.getRawY() - ty);
                    if (Math.abs(dx) > 12 || Math.abs(dy) > 12) { drag = true; p.x = ix + dx; p.y = iy + dy; wm.updateViewLayout(root, p); }
                    return true;
                }
                if (e.getAction() == MotionEvent.ACTION_UP && !drag) { count++; counter.setText(String.valueOf(count)); vibe(25); return true; }
                return false;
            }
        });
        wm.addView(root, p);
    }

    private boolean isCircle(List<float[]> pts, float d) {
        if (pts.size() < 8) return false;
        float minX = 9999, maxX = -9999, minY = 9999, maxY = -9999;
        for (float[] pt : pts) {
            if (pt[0] < minX) minX = pt[0]; if (pt[0] > maxX) maxX = pt[0];
            if (pt[1] < minY) minY = pt[1]; if (pt[1] > maxY) maxY = pt[1];
        }
        float dist = (float) Math.hypot(pts.get(pts.size() - 1)[0] - pts.get(0)[0], pts.get(pts.size() - 1)[1] - pts.get(0)[1]);
        return (maxX - minX) > 35 * d && (maxY - minY) > 35 * d && dist < 65 * d;
    }

    private void vibe(int ms) {
        Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
        if (v != null) { if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(ms, -1)); else v.vibrate(ms); }
    }

    @Override
    public int onStartCommand(Intent i, int f, int id) { if (root != null) { visible = true; root.setVisibility(View.VISIBLE); } return START_STICKY; }

    @Override
    public void onDestroy() { super.onDestroy(); if (root != null) wm.removeView(root); if (edgeView != null) wm.removeView(edgeView); }
}

