package com.hisn.muslim.app;

import android.app.Service;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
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
import android.widget.TextView;

public class FloatingCapsuleService extends Service {
    private WindowManager wm;
    private LinearLayout card;
    private boolean isClosing = false;
    private int currentCount = 0;

    public IBinder onBind(Intent i) { return null; }

    public int onStartCommand(Intent intent, int flags, int startId) {
        if (card != null) { try { wm.removeView(card); } catch (Exception e) {} }
        isClosing = false;
        currentCount = 0;
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        float d = getResources().getDisplayMetrics().density;

        String title = (intent != null && intent.getStringExtra("title") != null)
                ? intent.getStringExtra("title") : "الباقيات الصالحات";
        String body = (intent != null && intent.getStringExtra("body") != null)
                ? intent.getStringExtra("body") : "";
        int target = (intent != null) ? intent.getIntExtra("target", 0) : 0;

        int type = Build.VERSION.SDK_INT >= 26
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;

        WindowManager.LayoutParams p = new WindowManager.LayoutParams(
                (int) (348 * d), WindowManager.LayoutParams.WRAP_CONTENT, type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
                PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        p.y = (int) (18 * d);

        card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding((int) (16 * d), (int) (12 * d), (int) (16 * d), (int) (12 * d));
        if (Build.VERSION.SDK_INT >= 21) card.setElevation(20 * d);

        GradientDrawable bg = new GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                new int[]{Color.parseColor("#FA131920"), Color.parseColor("#FA0B0F13"), Color.parseColor("#FA070A0D")}
        );
        bg.setCornerRadius(body.isEmpty() ? 80 * d : 26 * d);
        bg.setStroke((int) (1.5f * d), Color.parseColor("#F59E0B"));
        card.setBackground(bg);

        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView emblem = new TextView(this);
        emblem.setText("✦");
        emblem.setTextColor(Color.parseColor("#FBBF24"));
        emblem.setTextSize(14);
        emblem.setGravity(Gravity.CENTER);
        GradientDrawable embBg = new GradientDrawable();
        embBg.setShape(GradientDrawable.OVAL);
        embBg.setColor(Color.parseColor("#26F59E0B"));
        embBg.setStroke((int) (1f * d), Color.parseColor("#66F59E0B"));
        emblem.setBackground(embBg);
        LinearLayout.LayoutParams embP = new LinearLayout.LayoutParams((int) (26 * d), (int) (26 * d));
        embP.setMargins(0, 0, (int) (8 * d), 0);
        topRow.addView(emblem, embP);

        TextView tvTitle = new TextView(this);
        tvTitle.setText(title);
        tvTitle.setTextColor(body.isEmpty() ? Color.WHITE : Color.parseColor("#FDE68A"));
        tvTitle.setTextSize(body.isEmpty() ? 13.5f : 12.5f);
        tvTitle.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
        topRow.addView(tvTitle, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        Runnable closeAnim = () -> {
            if (isClosing || card == null) return;
            isClosing = true;
            card.animate().scaleX(0.05f).scaleY(0.85f).alpha(0f).setDuration(800)
                    .setInterpolator(new AccelerateInterpolator(1.2f)).withEndAction(this::stopSelf).start();
        };

        if (body.isEmpty()) {
            TextView yesBtn = makeGlassBtn("نعم ✓", "#F59E0B", "#D97706", d);
            TextView noBtn = makeGlassBtn("لا ✕", "#334155", "#1E293B", d);
            topRow.addView(yesBtn);
            topRow.addView(noBtn);
            yesBtn.setOnClickListener(v -> { vibrate(28); closeAnim.run(); });
            noBtn.setOnClickListener(v -> { vibrate(16); closeAnim.run(); });
            card.addView(topRow);
        } else {
            TextView closeX = makeGlassBtn("✕", "#334155", "#1E293B", d);
            topRow.addView(closeX);
            closeX.setOnClickListener(v -> closeAnim.run());
            card.addView(topRow);

            TextView tvBody = new TextView(this);
            tvBody.setText(body);
            tvBody.setTextColor(Color.WHITE);
            tvBody.setTextSize(15f);
            tvBody.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            tvBody.setPadding(0, (int) (8 * d), 0, (int) (10 * d));
            card.addView(tvBody);

            int goal = target > 0 ? target : 10;
            TextView tasbihBtn = makeGlassBtn("سَبِّح الآن (0 / " + goal + ")", "#F59E0B", "#D97706", d);
            tasbihBtn.setGravity(Gravity.CENTER);
            tasbihBtn.setPadding((int) (14 * d), (int) (8 * d), (int) (14 * d), (int) (8 * d));
            card.addView(tasbihBtn, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

            tasbihBtn.setOnClickListener(v -> {
                currentCount++;
                vibrate(25);
                SharedPreferences prefs = getSharedPreferences("hisn_floating_prefs", MODE_PRIVATE);
                prefs.edit().putInt("floating_count", prefs.getInt("floating_count", 0) + 1).apply();
                if (currentCount >= goal) {
                    tasbihBtn.setText("تَمَّ بِحَمْدِ اللَّهِ ✓");
                    new Handler(Looper.getMainLooper()).postDelayed(closeAnim, 500);
                } else {
                    tasbihBtn.setText("سَبِّح الآن (" + currentCount + " / " + goal + ")");
                }
            });
        }

        card.setScaleX(0.05f);
        card.setScaleY(0.85f);
        card.setAlpha(0f);
        wm.addView(card, p);
        card.animate().scaleX(1f).scaleY(1f).alpha(1f).setDuration(800)
                .setInterpolator(new DecelerateInterpolator(1.5f)).start();

        new Handler(Looper.getMainLooper()).postDelayed(closeAnim, 18000);
        return START_NOT_STICKY;
    }

    private TextView makeGlassBtn(String txt, String topHex, String botHex, float d) {
        TextView b = new TextView(this);
        b.setText(txt);
        b.setTextColor(Color.WHITE);
        b.setTextSize(12.5f);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setPadding((int) (12 * d), (int) (6 * d), (int) (12 * d), (int) (6 * d));
        GradientDrawable bg = new GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{Color.parseColor(topHex), Color.parseColor(botHex)}
        );
        bg.setCornerRadius(50 * d);
        bg.setStroke((int) (1f * d), Color.parseColor("#4DFFFFFF"));
        b.setBackground(bg);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        p.setMargins((int) (6 * d), 0, 0, 0);
        b.setLayoutParams(p);
        return b;
    }

    private void vibrate(int ms) {
        Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
        if (v != null) {
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(ms, -1));
            else v.vibrate(ms);
        }
    }

    public void onDestroy() {
        super.onDestroy();
        if (card != null && wm != null) { try { wm.removeView(card); } catch (Exception e) {} }
    }
}
