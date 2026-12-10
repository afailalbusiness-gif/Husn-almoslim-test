package com.hisn.muslim.app;

import android.app.Service;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.view.Gravity;
import android.view.WindowManager;
import android.view.animation.OvershootInterpolator;
import android.widget.LinearLayout;
import android.widget.TextView;

public class FloatingCapsuleService extends Service {
    private WindowManager wm;
    private LinearLayout capsule;

    public IBinder onBind(Intent i) { return null; }

    public int onStartCommand(Intent intent, int flags, int startId) {
        if (capsule != null) { try { wm.removeView(capsule); } catch (Exception e) {} }
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        float d = getResources().getDisplayMetrics().density;
        String title = (intent != null && intent.getStringExtra("title") != null)
                ? intent.getStringExtra("title") : "تذكير حِصْنُ الْمُسْلِمِ";

        int type = Build.VERSION.SDK_INT >= 26
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;

        WindowManager.LayoutParams p = new WindowManager.LayoutParams(
                (int) (320 * d), WindowManager.LayoutParams.WRAP_CONTENT, type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED,
                PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        p.y = (int) (24 * d);

        capsule = new LinearLayout(this);
        capsule.setOrientation(LinearLayout.HORIZONTAL);
        capsule.setGravity(Gravity.CENTER_VERTICAL);
        capsule.setPadding((int) (14 * d), (int) (10 * d), (int) (14 * d), (int) (10 * d));

        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(50 * d);
        bg.setColor(Color.parseColor("#F2064E3B"));
        bg.setStroke((int) (1.5f * d), Color.parseColor("#F59E0B"));
        capsule.setBackground(bg);

        TextView tv = new TextView(this);
        tv.setText(title);
        tv.setTextColor(Color.WHITE);
        tv.setTextSize(13);
        tv.setTypeface(Typeface.DEFAULT_BOLD);
        capsule.addView(tv, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        TextView yesBtn = makeBtn("نعم ✓", "#10B981", d);
        TextView noBtn = makeBtn("لا ✕", "#EF4444", d);
        capsule.addView(yesBtn);
        capsule.addView(noBtn);

        Runnable closeAnim = () -> capsule.animate().scaleX(0.1f).alpha(0f).setDuration(260).withEndAction(this::stopSelf).start();
        yesBtn.setOnClickListener(v -> closeAnim.run());
        noBtn.setOnClickListener(v -> closeAnim.run());

        capsule.setScaleX(0.1f);
        capsule.setAlpha(0f);
        wm.addView(capsule, p);
        capsule.animate().scaleX(1f).alpha(1f).setDuration(350).setInterpolator(new OvershootInterpolator(1.1f)).start();
        new Handler(Looper.getMainLooper()).postDelayed(closeAnim, 15000);
        return START_NOT_STICKY;
    }

    private TextView makeBtn(String txt, String hex, float d) {
        TextView b = new TextView(this);
        b.setText(txt);
        b.setTextColor(Color.WHITE);
        b.setTextSize(12);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setPadding((int) (10 * d), (int) (5 * d), (int) (10 * d), (int) (5 * d));
        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(30 * d);
        bg.setColor(Color.parseColor(hex));
        b.setBackground(bg);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        p.setMargins((int) (6 * d), 0, 0, 0);
        b.setLayoutParams(p);
        return b;
    }

    public void onDestroy() {
        super.onDestroy();
        if (capsule != null && wm != null) { try { wm.removeView(capsule); } catch (Exception e) {} }
    }
}
