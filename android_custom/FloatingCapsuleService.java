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
        boolean isCapsule = tpl.contains("capsule");
        boolean isRoyal = tpl.contains("royal");

        WindowManager.LayoutParams p = new WindowManager.LayoutParams((int)(352*d), -2, type, 40 | 524288, PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        p.y = (int)(16*d);

        card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding((int)(16*d), (int)(14*d), (int)(16*d), (int)(14*d));

        GradientDrawable outerBg = new GradientDrawable();
        outerBg.setCornerRadius(isCapsule ? 44*d : 24*d);
        outerBg.setColor(Color.parseColor("#FA171512"));
        outerBg.setStroke((int)((isRoyal ? 2f : 1.2f) * d), Color.parseColor(isRoyal ? "#FBBF24" : "#4DF59E0B"));
        card.setBackground(outerBg);

        LinearLayout top = new LinearLayout(this);
        top.setGravity(Gravity.CENTER_VERTICAL);
        TextView cx = makeCircle("✕", "#262421", "#D1D5DB", 13, d);
        top.addView(cx, new LinearLayout.LayoutParams((int)(32*d), (int)(32*d)));

        LinearLayout tb = new LinearLayout(this);
        tb.setOrientation(LinearLayout.VERTICAL);
        tb.setGravity(Gravity.END);
        tb.setPadding((int)(8*d), 0, (int)(10*d), 0);
        TextView tt = new TextView(this);
        tt.setText(title);
        tt.setTextColor(Color.parseColor("#F59E0B"));
        tt.setTextSize(14);
        tt.setTypeface(Typeface.DEFAULT_BOLD);
        tb.addView(tt);

        TextView ts = new TextView(this);
        ts.setText("العدد المطلوب: " + target + " مرات");
        ts.setTextColor(Color.parseColor("#9CA3AF"));
        ts.setTextSize(11.5f);
        tb.addView(ts);
        top.addView(tb, new LinearLayout.LayoutParams(0, -2, 1f));

        TextView emblem = makeCircle(isRoyal ? "❖" : "🔔", "#292115", "#F59E0B", 15, d);
        top.addView(emblem, new LinearLayout.LayoutParams((int)(38*d), (int)(38*d)));
        card.addView(top);

        TextView bd = new TextView(this);
        bd.setText(body);
        bd.setTextColor(Color.WHITE);
        bd.setTextSize(17.5f);
        bd.setTypeface(Typeface.DEFAULT_BOLD);
        bd.setGravity(Gravity.CENTER);
        bd.setPadding((int)(4*d), (int)(14*d), (int)(4*d), (int)(14*d));
        card.addView(bd);

        ProgressBar pb = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        pb.setMax(target); pb.setProgress(0);
        GradientDrawable tr = new GradientDrawable(); tr.setCornerRadius(10*d); tr.setColor(Color.parseColor("#262421"));
        GradientDrawable fl = new GradientDrawable(); fl.setCornerRadius(10*d); fl.setColor(Color.parseColor("#F59E0B"));
        LayerDrawable ld = new LayerDrawable(new Drawable[]{tr, new ClipDrawable(fl, Gravity.START, ClipDrawable.HORIZONTAL)});
        ld.setId(0, android.R.id.background); ld.setId(1, android.R.id.progress); pb.setProgressDrawable(ld);
        LinearLayout.LayoutParams pbp = new LinearLayout.LayoutParams(-1, (int)(4*d)); pbp.setMargins(0, 0, 0, (int)(14*d));
        card.addView(pb, pbp);

        LinearLayout bot = new LinearLayout(this);
        bot.setGravity(Gravity.CENTER_VERTICAL);
        TextView cl = new TextView(this);
        cl.setText("إغلاق"); cl.setTextColor(Color.parseColor("#9CA3AF")); cl.setTextSize(13.5f);
        cl.setPadding((int)(12*d), (int)(8*d), (int)(12*d), (int)(8*d));
        bot.addView(cl);
        bot.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1f));
        TextView pill = makePill("سَبِّح الآن (" + target + " / 0)", "#F59E0B", "#14120F", d);
        bot.addView(pill);
        card.addView(bot);

        Runnable close = () -> {
            if (closing || card == null) return;
            closing = true;
            card.animate().alpha(0f).scaleX(0.92f).scaleY(0.92f).setDuration(280).withEndAction(() -> { stopForeground(true); stopSelf(); }).start();
        };

        cx.setOnClickListener(v -> close.run());
        cl.setOnClickListener(v -> close.run());
        pill.setOnClickListener(v -> {
            cur++; pb.setProgress(cur);
            SharedPreferences pr = getSharedPreferences("hisn_floating_prefs", MODE_PRIVATE);
            pr.edit().putInt("floating_count", pr.getInt("floating_count", 0) + 1)
                    .putInt("pending_sync_count", pr.getInt("pending_sync_count", 0) + 1).apply();
            if (cur >= target) { pill.setText("تَمَّ بِحَمْدِ اللَّهِ ✓"); new Handler(Looper.getMainLooper()).postDelayed(close, 550); }
            else { pill.setText("سَبِّح الآن (" + target + " / " + cur + ")"); }
        });

        card.setAlpha(0f); card.setScaleX(0.92f); card.setScaleY(0.92f);
        wm.addView(card, p);
        card.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(350).setInterpolator(new OvershootInterpolator(1.1f)).start();
        new Handler(Looper.getMainLooper()).postDelayed(close, 20000);
        return START_NOT_STICKY;
    }

    private TextView makeCircle(String t, String bg, String tc, float sz, float d) {
        GradientDrawable g = new GradientDrawable(); g.setShape(GradientDrawable.OVAL); g.setColor(Color.parseColor(bg));
        TextView v = new TextView(this); v.setText(t); v.setTextColor(Color.parseColor(tc)); v.setTextSize(sz); v.setGravity(Gravity.CENTER); v.setBackground(g); return v;
    }

    private TextView makePill(String t, String bg, String tc, float d) {
        GradientDrawable g = new GradientDrawable(); g.setCornerRadius(50*d); g.setColor(Color.parseColor(bg));
        TextView v = new TextView(this); v.setText(t); v.setTextColor(Color.parseColor(tc)); v.setTextSize(13.5f); v.setTypeface(Typeface.DEFAULT_BOLD);
        v.setPadding((int)(20*d), (int)(8*d), (int)(20*d), (int)(8*d)); v.setBackground(g); return v;
    }

    @Override
    public void onDestroy() { super.onDestroy(); if (card != null && wm != null) try { wm.removeView(card); } catch (Exception e) {} }
}
