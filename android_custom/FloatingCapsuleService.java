package com.hisn.muslim.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.ClipDrawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.LayerDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.Gravity;
import android.view.WindowManager;
import android.view.animation.AccelerateInterpolator;
import android.view.animation.DecelerateInterpolator;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

public class FloatingCapsuleService extends Service {
    private WindowManager wm;
    private LinearLayout card;
    private boolean isClosing = false;
    private int currentCount = 0;

    public IBinder onBind(Intent i) { return null; }

    public int onStartCommand(Intent intent, int flags, int startId) {
        startFgNotif();
        if (card != null) { try { wm.removeView(card); } catch (Exception e) {} }
        isClosing = false;
        currentCount = 0;
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        float d = getResources().getDisplayMetrics().density;

        String title = (intent != null && intent.getStringExtra("title") != null)
                ? intent.getStringExtra("title") : "الباقيات الصالحات";
        String body = (intent != null && intent.getStringExtra("body") != null && !intent.getStringExtra("body").isEmpty())
                ? intent.getStringExtra("body") : "سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.";
        int target = (intent != null && intent.getIntExtra("target", 0) > 0) ? intent.getIntExtra("target", 5) : 5;

        int type = Build.VERSION.SDK_INT >= 26
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;

        WindowManager.LayoutParams p = new WindowManager.LayoutParams(
                (int) (350 * d), WindowManager.LayoutParams.WRAP_CONTENT, type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED,
                PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        p.y = (int) (16 * d);

        card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding((int) (16 * d), (int) (14 * d), (int) (16 * d), (int) (14 * d));
        if (Build.VERSION.SDK_INT >= 21) card.setElevation(22 * d);

        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(24 * d);
        bg.setColor(Color.parseColor("#FA171512"));
        bg.setStroke((int) (1.2f * d), Color.parseColor("#4DF59E0B"));
        card.setBackground(bg);

        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView closeCircle = new TextView(this);
        closeCircle.setText("✕");
        closeCircle.setTextColor(Color.parseColor("#D1D5DB"));
        closeCircle.setTextSize(13);
        closeCircle.setGravity(Gravity.CENTER);
        GradientDrawable cBg = new GradientDrawable();
        cBg.setShape(GradientDrawable.OVAL);
        cBg.setColor(Color.parseColor("#262421"));
        closeCircle.setBackground(cBg);
        topRow.addView(closeCircle, new LinearLayout.LayoutParams((int) (32 * d), (int) (32 * d)));

        LinearLayout titleBox = new LinearLayout(this);
        titleBox.setOrientation(LinearLayout.VERTICAL);
        titleBox.setGravity(Gravity.END);
        titleBox.setPadding((int) (8 * d), 0, (int) (10 * d), 0);

        TextView tvTitle = new TextView(this);
        tvTitle.setText(title);
        tvTitle.setTextColor(Color.parseColor("#F59E0B"));
        tvTitle.setTextSize(14);
        tvTitle.setTypeface(Typeface.DEFAULT_BOLD);
        titleBox.addView(tvTitle);

        TextView tvSub = new TextView(this);
        tvSub.setText("العدد المطلوب: " + target + " مرات");
        tvSub.setTextColor(Color.parseColor("#9CA3AF"));
        tvSub.setTextSize(11.5f);
        titleBox.addView(tvSub);
        topRow.addView(titleBox, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        TextView bellIcon = new TextView(this);
        bellIcon.setText("🔔");
        bellIcon.setTextSize(15);
        bellIcon.setGravity(Gravity.CENTER);
        GradientDrawable bBg = new GradientDrawable();
        bBg.setShape(GradientDrawable.OVAL);
        bBg.setColor(Color.parseColor("#292115"));
        bBg.setStroke((int) (1f * d), Color.parseColor("#4DF59E0B"));
        bellIcon.setBackground(bBg);
        topRow.addView(bellIcon, new LinearLayout.LayoutParams((int) (38 * d), (int) (38 * d)));

        card.addView(topRow);

        TextView tvBody = new TextView(this);
        tvBody.setText(body);
        tvBody.setTextColor(Color.WHITE);
        tvBody.setTextSize(17.5f);
        tvBody.setTypeface(Typeface.DEFAULT_BOLD);
        tvBody.setGravity(Gravity.CENTER);
        tvBody.setPadding((int) (4 * d), (int) (14 * d), (int) (4 * d), (int) (14 * d));
        card.addView(tvBody);

        ProgressBar progBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progBar.setMax(target);
        progBar.setProgress(0);
        GradientDrawable track = new GradientDrawable();
        track.setCornerRadius(10 * d);
        track.setColor(Color.parseColor("#262421"));
        GradientDrawable fill = new GradientDrawable();
        fill.setCornerRadius(10 * d);
        fill.setColor(Color.parseColor("#F59E0B"));
        LayerDrawable ld = new LayerDrawable(new android.graphics.drawable.Drawable[]{track, new ClipDrawable(fill, Gravity.START, ClipDrawable.HORIZONTAL)});
        ld.setId(0, android.R.id.background);
        ld.setId(1, android.R.id.progress);
        progBar.setProgressDrawable(ld);
        LinearLayout.LayoutParams pbP = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, (int) (4 * d));
        pbP.setMargins(0, 0, 0, (int) (14 * d));
        card.addView(progBar, pbP);

        LinearLayout botRow = new LinearLayout(this);
        botRow.setOrientation(LinearLayout.HORIZONTAL);
        botRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView closeTextBtn = new TextView(this);
        closeTextBtn.setText("إغلاق");
        closeTextBtn.setTextColor(Color.parseColor("#9CA3AF"));
        closeTextBtn.setTextSize(13.5f);
        closeTextBtn.setPadding((int) (12 * d), (int) (8 * d), (int) (12 * d), (int) (8 * d));
        botRow.addView(closeTextBtn);

        botRow.addView(new android.view.View(this), new LinearLayout.LayoutParams(0, 1, 1f));

        TextView tasbihPill = new TextView(this);
        tasbihPill.setText("سَبِّح الآن (" + target + " / 0)");
        tasbihPill.setTextColor(Color.parseColor("#14120F"));
        tasbihPill.setTextSize(13.5f);
        tasbihPill.setTypeface(Typeface.DEFAULT_BOLD);
        tasbihPill.setPadding((int) (22 * d), (int) (9 * d), (int) (22 * d), (int) (9 * d));
        GradientDrawable pillBg = new GradientDrawable();
        pillBg.setCornerRadius(50 * d);
        pillBg.setColor(Color.parseColor("#F59E0B"));
        tasbihPill.setBackground(pillBg);
        botRow.addView(tasbihPill);

        card.addView(botRow);

        Runnable closeAnim = () -> {
            if (isClosing || card == null) return;
            isClosing = true;
            card.animate().translationY(-60 * d).alpha(0f).setDuration(350)
                    .setInterpolator(new AccelerateInterpolator()).withEndAction(() -> {
                        stopForeground(true);
                        stopSelf();
                    }).start();
        };

        closeCircle.setOnClickListener(v -> closeAnim.run());
        closeTextBtn.setOnClickListener(v -> closeAnim.run());

        tasbihPill.setOnClickListener(v -> {
            currentCount++;
            vibrate(22);
            progBar.setProgress(currentCount);
            SharedPreferences prefs = getSharedPreferences("hisn_floating_prefs", MODE_PRIVATE);
            int pending = prefs.getInt("pending_sync_count", 0) + 1;
            prefs.edit().putInt("floating_count", prefs.getInt("floating_count", 0) + 1).putInt("pending_sync_count", pending).apply();
            if (currentCount >= target) {
                tasbihPill.setText("تَمَّ بِحَمْدِ اللَّهِ ✓");
                new Handler(Looper.getMainLooper()).postDelayed(closeAnim, 550);
            } else {
                tasbihPill.setText("سَبِّح الآن (" + target + " / " + currentCount + ")");
            }
        });

        card.setTranslationY(-60 * d);
        card.setAlpha(0f);
        wm.addView(card, p);
        card.animate().translationY(0f).alpha(1f).setDuration(400).setInterpolator(new DecelerateInterpolator()).start();

        new Handler(Looper.getMainLooper()).postDelayed(closeAnim, 20000);
        return START_NOT_STICKY;
    }

    private void startFgNotif() {
        String chId = "hisn_popup_fg";
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(chId, "تذكيرات الأذكار", NotificationManager.IMPORTANCE_MIN);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
            Notification n = new Notification.Builder(this, chId).setContentTitle("حِصْنُ الْمُسْلِمِ").setSmallIcon(R.drawable.ic_tasbih_tile).build();
            startForeground(7722, n);
        }
    }

    private void vibrate(int ms) {
        Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
        if (v != null) { if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(ms, -1)); else v.vibrate(ms); }
    }

    public void onDestroy() {
        super.onDestroy();
        if (card != null && wm != null) { try { wm.removeView(card); } catch (Exception e) {} }
    }
}
