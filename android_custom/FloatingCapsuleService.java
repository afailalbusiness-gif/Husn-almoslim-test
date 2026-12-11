package com.hisn.muslim.app;

import android.app.*;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.*;
import android.os.*;
import android.view.*;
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
        closing = false;
        cur = 0;
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        float d = getResources().getDisplayMetrics().density;

        String title = intent != null && intent.getStringExtra("title") != null ? intent.getStringExtra("title") : "الباقيات الصالحات";
        String body = intent != null && intent.getStringExtra("body") != null && !intent.getStringExtra("body").isEmpty()
                ? intent.getStringExtra("body") : "سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.";
        int target = intent != null && intent.getIntExtra("target", 0) > 0 ? intent.getIntExtra("target", 5) : 5;

        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        WindowManager.LayoutParams p = new WindowManager.LayoutParams((int) (350 * d), -2, type, 40 | 524288, PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        p.y = (int) (16 * d);

        card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding((int) (16 * d), (int) (14 * d), (int) (16 * d), (int) (14 * d));
        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(24 * d);
        bg.setColor(Color.parseColor("#FA171512"));
        bg.setStroke((int) (1.2f * d), Color.parseColor("#4DF59E0B"));
        card.setBackground(bg);

        LinearLayout top = new LinearLayout(this);
        top.setGravity(Gravity.CENTER_VERTICAL);
        TextView cx = new TextView(this);
        cx.setText("✕");
        cx.setTextColor(Color.parseColor("#D1D5DB"));
        cx.setTextSize(13);
        cx.setGravity(Gravity.CENTER);
        GradientDrawable cbg = new GradientDrawable();
        cbg.setShape(GradientDrawable.OVAL);
        cbg.setColor(Color.parseColor("#262421"));
        cx.setBackground(cbg);
        top.addView(cx, new LinearLayout.LayoutParams((int) (32 * d), (int) (32 * d)));

        LinearLayout tb = new LinearLayout(this);
        tb.setOrientation(LinearLayout.VERTICAL);
        tb.setGravity(Gravity.END);
        tb.setPadding((int) (8 * d), 0, (int) (10 * d), 0);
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

        TextView bell = new TextView(this);
        bell.setText("🔔");
        bell.setTextSize(15);
        bell.setGravity(Gravity.CENTER);
        GradientDrawable bbg = new GradientDrawable();
        bbg.setShape(GradientDrawable.OVAL);
        bbg.setColor(Color.parseColor("#292115"));
        bbg.setStroke((int) d, Color.parseColor("#4DF59E0B"));
        bell.setBackground(bbg);
        top.addView(bell, new LinearLayout.LayoutParams((int) (38 * d), (int) (38 * d)));
        card.addView(top);

        TextView bd = new TextView(this);
        bd.setText(body);
        bd.setTextColor(Color.WHITE);
        bd.setTextSize(17.5f);
        bd.setTypeface(Typeface.DEFAULT_BOLD);
        bd.setGravity(Gravity.CENTER);
        bd.setPadding((int) (4 * d), (int) (14 * d), (int) (4 * d), (int) (14 * d));
        card.addView(bd);

        ProgressBar pb = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        pb.setMax(target);
        pb.setProgress(0);
        GradientDrawable tr = new GradientDrawable();
        tr.setCornerRadius(10 * d);
        tr.setColor(Color.parseColor("#262421"));
        GradientDrawable fl = new GradientDrawable();
        fl.setCornerRadius(10 * d);
        fl.setColor(Color.parseColor("#F59E0B"));
        LayerDrawable ld = new LayerDrawable(new Drawable[]{tr, new ClipDrawable(fl, Gravity.START, ClipDrawable.HORIZONTAL)});
        ld.setId(0, android.R.id.background);
        ld.setId(1, android.R.id.progress);
        pb.setProgressDrawable(ld);
        LinearLayout.LayoutParams pbp = new LinearLayout.LayoutParams(-1, (int) (4 * d));
        pbp.setMargins(0, 0, 0, (int) (14 * d));
        card.addView(pb, pbp);

        LinearLayout bot = new LinearLayout(this);
        bot.setGravity(Gravity.CENTER_VERTICAL);
        TextView cl = new TextView(this);
        cl.setText("إغلاق");
        cl.setTextColor(Color.parseColor("#9CA3AF"));
        cl.setTextSize(13.5f);
        cl.setPadding((int) (12 * d), (int) (8 * d), (int) (12 * d), (int) (8 * d));
        bot.addView(cl);
        bot.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1f));

        TextView pill = new TextView(this);
        pill.setText("سَبِّح الآن (" + target + " / 0)");
        pill.setTextColor(Color.parseColor("#14120F"));
        pill.setTextSize(13.5f);
        pill.setTypeface(Typeface.DEFAULT_BOLD);
        pill.setPadding((int) (22 * d), (int) (9 * d), (int) (22 * d), (int) (9 * d));
        GradientDrawable pbg = new GradientDrawable();
        pbg.setCornerRadius(50 * d);
        pbg.setColor(Color.parseColor("#F59E0B"));
        pill.setBackground(pbg);
        bot.addView(pill);
        card.addView(bot);

        Runnable close = () -> {
            if (closing || card == null) return;
            closing = true;
            card.animate().translationY(-60 * d).alpha(0f).setDuration(350).withEndAction(() -> {
                stopForeground(true);
                stopSelf();
            }).start();
        };

        cx.setOnClickListener(v -> close.run());
        cl.setOnClickListener(v -> close.run());
        pill.setOnClickListener(v -> {
            cur++;
            pb.setProgress(cur);
            SharedPreferences pr = getSharedPreferences("hisn_floating_prefs", MODE_PRIVATE);
            pr.edit().putInt("floating_count", pr.getInt("floating_count", 0) + 1)
                    .putInt("pending_sync_count", pr.getInt("pending_sync_count", 0) + 1).apply();
            if (cur >= target) {
                pill.setText("تَمَّ بِحَمْدِ اللَّهِ ✓");
                new Handler(Looper.getMainLooper()).postDelayed(close, 550);
            } else {
                pill.setText("سَبِّح الآن (" + target + " / " + cur + ")");
            }
        });

        card.setTranslationY(-60 * d);
        card.setAlpha(0f);
        wm.addView(card, p);
        card.animate().translationY(0f).alpha(1f).setDuration(400).start();
        new Handler(Looper.getMainLooper()).postDelayed(close, 20000);
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        if (card != null && wm != null) try { wm.removeView(card); } catch (Exception e) {}
    }
}
