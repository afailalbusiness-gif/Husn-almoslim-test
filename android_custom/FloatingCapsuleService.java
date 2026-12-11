package com.hisn.muslim.app;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.*;
import android.os.*;
import android.view.*;
import android.view.animation.*;
import android.widget.*;

public class FloatingCapsuleService extends Service {
    private WindowManager wm;
    private LinearLayout card;
    private boolean closing = false;
    private int cur = 0;

    @Override
    public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(new NotificationChannel("hisn_p", "تذكيرات", NotificationManager.IMPORTANCE_MIN));
            startForeground(7722, new Notification.Builder(this, "hisn_p").setContentTitle("حِصْنُ الْمُسْلِمِ").setSmallIcon(R.drawable.ic_tasbih_tile).build());
        }
        if (card != null) { try { wm.removeView(card); } catch (Exception e) {} }
        closing = false; cur = 0;
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        float d = getResources().getDisplayMetrics().density;

        String tpl = intent != null && intent.getStringExtra("template") != null ? intent.getStringExtra("template") : "glass";
        String title = intent != null && intent.getStringExtra("title") != null ? intent.getStringExtra("title") : "الباقيات الصالحات";
        String body = intent != null && intent.getStringExtra("body") != null && !intent.getStringExtra("body").isEmpty()
                ? intent.getStringExtra("body") : "سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.";
        int target = intent != null && intent.getIntExtra("target", 0) > 0 ? intent.getIntExtra("target", 15) : 15;

        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        boolean isCapsule = tpl.contains("capsule") || tpl.contains("الكبسولة");
        boolean isRoyal = tpl.contains("royal") || tpl.contains("الملكية");
        boolean isSide = tpl.contains("side") || tpl.contains("الجانبي");

        WindowManager.LayoutParams p = new WindowManager.LayoutParams(
                isSide ? (int)(325*d) : (int)(352*d), -2, type, 40 | 524288, PixelFormat.TRANSLUCENT);
        p.gravity = isSide ? (Gravity.CENTER_VERTICAL | Gravity.END) : (Gravity.TOP | Gravity.CENTER_HORIZONTAL);
        p.x = isSide ? (int)(8*d) : 0;
        p.y = isSide ? 0 : (int)(16*d);

        card = new LinearLayout(this);
        card.setOrientation(isCapsule || isSide ? LinearLayout.HORIZONTAL : LinearLayout.VERTICAL);
        card.setGravity(Gravity.CENTER_VERTICAL);
        card.setPadding((int)(14*d), (int)(12*d), (int)(14*d), (int)(12*d));

        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(isCapsule ? 100*d : 24*d);
        bg.setColor(Color.parseColor("#FA171512"));
        bg.setStroke((int)((isRoyal ? 2f : 1.3f) * d), Color.parseColor(isRoyal ? "#FBBF24" : "#66F59E0B"));
        card.setBackground(bg);

        TextView cx = makeCircle("✕", "#262421", "#D1D5DB", 12, d);
        TextView titleTv = new TextView(this);
        titleTv.setText(isRoyal ? ("❖ " + title + " • 0/" + target) : (title + " (" + target + ")"));
        titleTv.setTextColor(Color.parseColor("#F59E0B"));
        titleTv.setTextSize(13);
        titleTv.setTypeface(Typeface.DEFAULT_BOLD);
        titleTv.setGravity(Gravity.END);

        TextView bodyTv = new TextView(this);
        bodyTv.setText(body);
        bodyTv.setTextColor(Color.WHITE);
        bodyTv.setTextSize(isCapsule || isSide ? 13.5f : 16.5f);
        bodyTv.setTypeface(Typeface.DEFAULT_BOLD);
        bodyTv.setGravity(isCapsule || isSide ? Gravity.END : Gravity.CENTER);
        bodyTv.setPadding(0, (int)(6*d), 0, (int)(8*d));

        TextView btn = makePill(isSide ? ("0/" + target) : ("سَبِّح الآن (0/" + target + ")"), "#F59E0B", "#14120F", d);

        if (isCapsule || isSide) {
            card.addView(cx, new LinearLayout.LayoutParams((int)(28*d), (int)(28*d)));
            LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(-2, -2);
            bp.setMargins((int)(6*d), 0, (int)(8*d), 0);
            card.addView(btn, bp);
            LinearLayout col = new LinearLayout(this);
            col.setOrientation(LinearLayout.VERTICAL);
            col.addView(titleTv);
            col.addView(bodyTv);
            card.addView(col, new LinearLayout.LayoutParams(0, -2, 1f));
        } else {
            LinearLayout top = new LinearLayout(this);
            top.setGravity(Gravity.CENTER_VERTICAL);
            top.addView(cx, new LinearLayout.LayoutParams((int)(30*d), (int)(30*d)));
            top.addView(titleTv, new LinearLayout.LayoutParams(0, -2, 1f));
            card.addView(top);
            card.addView(bodyTv);
            card.addView(btn, new LinearLayout.LayoutParams(-1, -2));
        }

        Runnable close = () -> {
            if (closing || card == null) return;
            closing = true;
            card.animate().alpha(0f).scaleX(0.92f).scaleY(0.92f).setDuration(250).withEndAction(() -> {
                stopForeground(true); stopSelf();
            }).start();
        };

        cx.setOnClickListener(v -> close.run());
        btn.setOnClickListener(v -> {
            cur++;
            SharedPreferences pr = getSharedPreferences("hisn_floating_prefs", MODE_PRIVATE);
            pr.edit().putInt("floating_count", pr.getInt("floating_count", 0) + 1)
                    .putInt("pending_sync_count", pr.getInt("pending_sync_count", 0) + 1).apply();
            if (cur >= target) {
                btn.setText("تَمَّ بِحَمْدِ اللَّهِ ✓");
                new Handler(Looper.getMainLooper()).postDelayed(close, 500);
            } else {
                btn.setText(isSide ? (cur + "/" + target) : ("سَبِّح الآن (" + cur + "/" + target + ")"));
            }
        });

        card.setAlpha(0f); card.setScaleX(0.92f); card.setScaleY(0.92f);
        wm.addView(card, p);
        card.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(320).setInterpolator(new OvershootInterpolator(1.1f)).start();
        new Handler(Looper.getMainLooper()).postDelayed(close, 20000);
        return START_NOT_STICKY;
    }

    private TextView makeCircle(String t, String bg, String tc, float sz, float d) {
        GradientDrawable g = new GradientDrawable(); g.setShape(GradientDrawable.OVAL); g.setColor(Color.parseColor(bg));
        TextView v = new TextView(this); v.setText(t); v.setTextColor(Color.parseColor(tc)); v.setTextSize(sz); v.setGravity(Gravity.CENTER); v.setBackground(g); return v;
    }

    private TextView makePill(String t, String bg, String tc, float d) {
        GradientDrawable g = new GradientDrawable(); g.setCornerRadius(50*d); g.setColor(Color.parseColor(bg));
        TextView v = new TextView(this); v.setText(t); v.setTextColor(Color.parseColor(tc)); v.setTextSize(13f); v.setTypeface(Typeface.DEFAULT_BOLD);
        v.setGravity(Gravity.CENTER); v.setPadding((int)(16*d), (int)(8*d), (int)(16*d), (int)(8*d)); v.setBackground(g); return v;
    }

    @Override
    public void onDestroy() { super.onDestroy(); if (card != null && wm != null) try { wm.removeView(card); } catch (Exception e) {} }
}
