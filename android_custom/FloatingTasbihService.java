package com.hisn.muslim.app;

import android.animation.ValueAnimator;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.RectF;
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
import android.view.animation.DecelerateInterpolator;
import android.view.animation.OvershootInterpolator;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.TextView;

public class FloatingTasbihService extends Service {
    private WindowManager wm;
    private FrameLayout root, orbWrapper;
    private LinearLayout expandedPanel;
    private TasbihOrbView orbView;
    private TextView panelDhikrLabel, panelCounterLabel;
    private int count = 0, target = 0, screenWidth = 1080;
    private String currentDhikr = "تسبيح حر مفتوح";
    private boolean visible = true;
    private SharedPreferences prefs;

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        startForegroundNotif();
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        screenWidth = getResources().getDisplayMetrics().widthPixels;
        float d = getResources().getDisplayMetrics().density;
        int type = Build.VERSION.SDK_INT >= 26
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;

        prefs = getSharedPreferences("hisn_floating_prefs", MODE_PRIVATE);
        count = prefs.getInt("floating_count", 0);
        target = prefs.getInt("floating_target", 0);
        currentDhikr = prefs.getString("floating_dhikr", "تسبيح حر مفتوح");

        final WindowManager.LayoutParams p = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED,
                PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.TOP | Gravity.START;
        p.x = (int) (16 * d);
        p.y = (int) (240 * d);

        root = new FrameLayout(this);

        // 1. Exact Matching Orb Wrapper (Main Circle + Overlapping Top-Left Settings Badge)
        orbWrapper = new FrameLayout(this);
        int orbSize = (int) (82 * d);
        int badgeSize = (int) (30 * d);

        orbView = new TasbihOrbView(this, d);
        FrameLayout.LayoutParams orbP = new FrameLayout.LayoutParams(orbSize, orbSize);
        orbP.setMargins((int) (8 * d), (int) (8 * d), (int) (4 * d), (int) (4 * d));
        orbWrapper.addView(orbView, orbP);

        SlidersBadgeView settingsBadge = new SlidersBadgeView(this, d);
        FrameLayout.LayoutParams badgeP = new FrameLayout.LayoutParams(badgeSize, badgeSize);
        badgeP.gravity = Gravity.TOP | Gravity.START;
        orbWrapper.addView(settingsBadge, badgeP);

        root.addView(orbWrapper);
        // 2. Expanded Control Panel (Dhikr + Targets + Reset + Hide)
        expandedPanel = new LinearLayout(this);
        expandedPanel.setOrientation(LinearLayout.VERTICAL);
        expandedPanel.setPadding((int) (14 * d), (int) (12 * d), (int) (14 * d), (int) (12 * d));
        expandedPanel.setVisibility(View.GONE);
        GradientDrawable panelBg = new GradientDrawable();
        panelBg.setCornerRadius(24 * d);
        panelBg.setColor(Color.parseColor("#FA14120F"));
        panelBg.setStroke((int) (1.5f * d), Color.parseColor("#F59E0B"));
        expandedPanel.setBackground(panelBg);

        LinearLayout header = new LinearLayout(this);
        header.setOrientation(LinearLayout.HORIZONTAL);
        header.setGravity(Gravity.CENTER_VERTICAL);
        TextView titleTv = new TextView(this);
        titleTv.setText("المسبحة العائمة");
        titleTv.setTextColor(Color.parseColor("#F59E0B"));
        titleTv.setTextSize(14);
        titleTv.setTypeface(Typeface.DEFAULT_BOLD);
        header.addView(titleTv, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        panelCounterLabel = new TextView(this);
        panelCounterLabel.setTextColor(Color.parseColor("#9CA3AF"));
        panelCounterLabel.setTextSize(12);
        panelCounterLabel.setPadding(0, 0, (int) (10 * d), 0);
        header.addView(panelCounterLabel);

        TextView collapseBtn = makeIconBtn("⤡", "#26231D", "#F59E0B", d);
        TextView hideBtn = makeIconBtn("✕", "#3F1515", "#F87171", d);
        LinearLayout.LayoutParams hBtnP = new LinearLayout.LayoutParams((int) (28 * d), (int) (28 * d));
        hBtnP.setMargins((int) (6 * d), 0, 0, 0);
        header.addView(collapseBtn, hBtnP);
        header.addView(hideBtn, hBtnP);
        expandedPanel.addView(header);

        panelDhikrLabel = new TextView(this);
        panelDhikrLabel.setText(currentDhikr);
        panelDhikrLabel.setTextColor(Color.WHITE);
        panelDhikrLabel.setTextSize(14);
        panelDhikrLabel.setTypeface(Typeface.DEFAULT_BOLD);
        panelDhikrLabel.setGravity(Gravity.CENTER);
        panelDhikrLabel.setPadding((int) (10 * d), (int) (8 * d), (int) (10 * d), (int) (8 * d));
        GradientDrawable dBg = new GradientDrawable();
        dBg.setCornerRadius(14 * d);
        dBg.setColor(Color.parseColor("#1F1C16"));
        dBg.setStroke((int) (1f * d), Color.parseColor("#4DF59E0B"));
        panelDhikrLabel.setBackground(dBg);
        LinearLayout.LayoutParams dLp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        dLp.setMargins(0, (int) (8 * d), 0, (int) (8 * d));
        expandedPanel.addView(panelDhikrLabel, dLp);

        HorizontalScrollView dhikrScroll = new HorizontalScrollView(this);
        dhikrScroll.setHorizontalScrollBarEnabled(false);
        LinearLayout dhikrRow = new LinearLayout(this);
        String[] dhikrs = {"تسبيح حر مفتوح", "سبحان الله", "الحمد لله", "الله أكبر", "لا إله إلا الله", "أستغفر الله", "اللهم صل على محمد"};
        for (String item : dhikrs) {
            TextView chip = makeChip(item, d);
            chip.setOnClickListener(v -> {
                currentDhikr = item;
                panelDhikrLabel.setText(item);
                prefs.edit().putString("floating_dhikr", item).apply();
                vibrate(15);
            });
            dhikrRow.addView(chip);
        }
        dhikrScroll.addView(dhikrRow);
        expandedPanel.addView(dhikrScroll);

        LinearLayout targetRow = new LinearLayout(this);
        targetRow.setOrientation(LinearLayout.HORIZONTAL);
        targetRow.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams tRowP = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        tRowP.setMargins(0, (int) (8 * d), 0, (int) (10 * d));
        int[] targets = {0, 33, 100, 1000};
        for (int tg : targets) {
            TextView tChip = makeChip(tg == 0 ? "∞" : String.valueOf(tg), d);
            tChip.setOnClickListener(v -> {
                target = tg;
                prefs.edit().putInt("floating_target", tg).apply();
                updateLabels();
                orbView.invalidate();
                vibrate(15);
            });
            targetRow.addView(tChip);
        }
        expandedPanel.addView(targetRow, tRowP);

        LinearLayout bottomRow = new LinearLayout(this);
        bottomRow.setOrientation(LinearLayout.HORIZONTAL);
        TextView tapBigBtn = new TextView(this);
        tapBigBtn.setText("سَبِّح الآن");
        tapBigBtn.setTextColor(Color.parseColor("#12110E"));
        tapBigBtn.setTextSize(14);
        tapBigBtn.setTypeface(Typeface.DEFAULT_BOLD);
        tapBigBtn.setGravity(Gravity.CENTER);
        tapBigBtn.setPadding((int) (16 * d), (int) (9 * d), (int) (16 * d), (int) (9 * d));
        GradientDrawable goldBg = new GradientDrawable();
        goldBg.setCornerRadius(14 * d);
        goldBg.setColor(Color.parseColor("#F59E0B"));
        tapBigBtn.setBackground(goldBg);

        TextView resetBtn = new TextView(this);
        resetBtn.setText("↺ تصفير");
        resetBtn.setTextColor(Color.WHITE);
        resetBtn.setTextSize(13);
        resetBtn.setTypeface(Typeface.DEFAULT_BOLD);
        resetBtn.setGravity(Gravity.CENTER);
        resetBtn.setPadding((int) (12 * d), (int) (9 * d), (int) (12 * d), (int) (9 * d));
        GradientDrawable rBg = new GradientDrawable();
        rBg.setCornerRadius(14 * d);
        rBg.setColor(Color.parseColor("#26231D"));
        resetBtn.setBackground(rBg);

        LinearLayout.LayoutParams bigP = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        bigP.setMargins(0, 0, (int) (8 * d), 0);
        bottomRow.addView(tapBigBtn, bigP);
        bottomRow.addView(resetBtn);
        expandedPanel.addView(bottomRow);

        root.addView(expandedPanel, new FrameLayout.LayoutParams((int) (315 * d), FrameLayout.LayoutParams.WRAP_CONTENT));
        updateLabels();
        settingsBadge.setOnClickListener(v -> {
            orbWrapper.setVisibility(View.GONE);
            expandedPanel.setVisibility(View.VISIBLE);
            p.x = (screenWidth - (int) (315 * d)) / 2;
            wm.updateViewLayout(root, p);
        });

        collapseBtn.setOnClickListener(v -> {
            expandedPanel.setVisibility(View.GONE);
            orbWrapper.setVisibility(View.VISIBLE);
            p.x = (int) (16 * d);
            wm.updateViewLayout(root, p);
        });

        hideBtn.setOnClickListener(v -> { visible = false; root.setVisibility(View.GONE); });
        tapBigBtn.setOnClickListener(v -> incrementTasbih());
        resetBtn.setOnClickListener(v -> {
            count = 0;
            prefs.edit().putInt("floating_count", 0).apply();
            updateLabels();
            orbView.triggerRipple();
            vibratePattern();
        });

        orbView.setOnTouchListener(new View.OnTouchListener() {
            int ix, iy; float tx, ty; boolean drag;
            @Override
            public boolean onTouch(View v, MotionEvent e) {
                if (e.getAction() == MotionEvent.ACTION_DOWN) {
                    ix = p.x; iy = p.y; tx = e.getRawX(); ty = e.getRawY(); drag = false;
                    orbWrapper.animate().scaleX(0.92f).scaleY(0.92f).setDuration(80).start();
                    return true;
                }
                if (e.getAction() == MotionEvent.ACTION_MOVE) {
                    int dx = (int) (e.getRawX() - tx), dy = (int) (e.getRawY() - ty);
                    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) {
                        drag = true; p.x = ix + dx; p.y = iy + dy; wm.updateViewLayout(root, p);
                    }
                    return true;
                }
                if (e.getAction() == MotionEvent.ACTION_UP) {
                    orbWrapper.animate().scaleX(1f).scaleY(1f).setDuration(240).setInterpolator(new OvershootInterpolator(1.7f)).start();
                    if (drag) {
                        p.x = (p.x + orbSize / 2 < screenWidth / 2) ? (int) (12 * d) : (screenWidth - orbSize - (int) (20 * d));
                        wm.updateViewLayout(root, p);
                    } else {
                        incrementTasbih();
                    }
                    return true;
                }
                return false;
            }
        });

        wm.addView(root, p);
    }

    private void incrementTasbih() {
        count++;
        int pending = prefs.getInt("pending_sync_count", 0) + 1;
        prefs.edit().putInt("floating_count", count).putInt("pending_sync_count", pending).apply();
        updateLabels();
        orbView.triggerRipple();
        if (target > 0 && count == target) vibratePattern();
        else if (target == 0 && count % 33 == 0) vibratePattern();
        else vibrate(20);
    }

    private void updateLabels() {
        if (panelCounterLabel != null) {
            panelCounterLabel.setText(target > 0 ? (count + " / " + target) : (count + " / ∞"));
        }
    }

    private TextView makeIconBtn(String txt, String bgHex, String strokeHex, float d) {
        GradientDrawable bg = new GradientDrawable();
        bg.setShape(GradientDrawable.OVAL);
        bg.setColor(Color.parseColor(bgHex));
        bg.setStroke((int) (1.2f * d), Color.parseColor(strokeHex));
        TextView b = new TextView(this);
        b.setText(txt);
        b.setTextColor(Color.parseColor(strokeHex));
        b.setTextSize(13);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setGravity(Gravity.CENTER);
        b.setBackground(bg);
        return b;
    }

    private TextView makeChip(String txt, float d) {
        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(12 * d);
        bg.setColor(Color.parseColor("#24211A"));
        bg.setStroke((int) (1f * d), Color.parseColor("#33F59E0B"));
        TextView c = new TextView(this);
        c.setText(txt);
        c.setTextColor(Color.WHITE);
        c.setTextSize(12);
        c.setPadding((int) (10 * d), (int) (5 * d), (int) (10 * d), (int) (5 * d));
        c.setBackground(bg);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMargins((int) (4 * d), 0, (int) (4 * d), 0);
        c.setLayoutParams(lp);
        return c;
    }
    private static class SlidersBadgeView extends View {
        private final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint linePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final float d;

        public SlidersBadgeView(android.content.Context ctx, float density) {
            super(ctx);
            this.d = density;
            bgPaint.setColor(Color.parseColor("#FA1C1B1A"));
            borderPaint.setStyle(Paint.Style.STROKE);
            borderPaint.setStrokeWidth(1.2f * d);
            borderPaint.setColor(Color.parseColor("#4DFFFFFF"));
            linePaint.setColor(Color.WHITE);
            linePaint.setStrokeWidth(1.6f * d);
            linePaint.setStrokeCap(Paint.Cap.ROUND);
        }

        @Override
        protected void onDraw(Canvas c) {
            float cx = getWidth() / 2f, cy = getHeight() / 2f, r = Math.min(cx, cy) - 1 * d;
            c.drawCircle(cx, cy, r, bgPaint);
            c.drawCircle(cx, cy, r, borderPaint);
            float w = 6.5f * d;
            c.drawLine(cx - w, cy - 4 * d, cx + w, cy - 4 * d, linePaint);
            c.drawCircle(cx + 2.5f * d, cy - 4 * d, 1.8f * d, linePaint);
            c.drawLine(cx - w, cy, cx + w, cy, linePaint);
            c.drawCircle(cx - 2.5f * d, cy, 1.8f * d, linePaint);
            c.drawLine(cx - w, cy + 4 * d, cx + w, cy + 4 * d, linePaint);
            c.drawCircle(cx + 2 * d, cy + 4 * d, 1.8f * d, linePaint);
        }
    }

    private class TasbihOrbView extends View {
        private final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint outerRimPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint ripplePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint progressPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint textPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint subPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF arcRect = new RectF();
        private final float d;
        private float rippleProgress = 1f;

        public TasbihOrbView(android.content.Context ctx, float density) {
            super(ctx);
            this.d = density;
            setLayerType(LAYER_TYPE_SOFTWARE, null);
            bgPaint.setColor(Color.parseColor("#F51E1810"));
            outerRimPaint.setStyle(Paint.Style.STROKE);
            outerRimPaint.setStrokeWidth(1.2f * d);
            outerRimPaint.setColor(Color.parseColor("#4DF59E0B"));
            trackPaint.setStyle(Paint.Style.STROKE);
            trackPaint.setStrokeWidth(5.2f * d);
            trackPaint.setColor(Color.parseColor("#33F59E0B"));
            progressPaint.setStyle(Paint.Style.STROKE);
            progressPaint.setStrokeWidth(5.2f * d);
            progressPaint.setStrokeCap(Paint.Cap.ROUND);
            progressPaint.setColor(Color.parseColor("#F59E0B"));
            textPaint.setColor(Color.WHITE);
            textPaint.setTextSize(22 * d);
            textPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            textPaint.setTextAlign(Paint.Align.CENTER);
            subPaint.setColor(Color.parseColor("#F59E0B"));
            subPaint.setTextSize(13 * d);
            subPaint.setTypeface(Typeface.DEFAULT_BOLD);
            subPaint.setTextAlign(Paint.Align.CENTER);
        }

        public void triggerRipple() {
            ValueAnimator anim = ValueAnimator.ofFloat(0f, 1f);
            anim.setDuration(420);
            anim.setInterpolator(new DecelerateInterpolator());
            anim.addUpdateListener(a -> { rippleProgress = (float) a.getAnimatedValue(); invalidate(); });
            anim.start();
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f, cy = getHeight() / 2f;
            float radius = Math.min(cx, cy) - 3 * d;
            bgPaint.setShadowLayer(6 * d, 0, 3 * d, Color.parseColor("#99000000"));
            canvas.drawCircle(cx, cy, radius, bgPaint);
            canvas.drawCircle(cx, cy, radius, outerRimPaint);

            if (rippleProgress < 1f) {
                float rRadius = radius * (0.25f + 0.72f * rippleProgress);
                int alpha = (int) ((1f - rippleProgress) * 160);
                ripplePaint.setStyle(Paint.Style.STROKE);
                ripplePaint.setStrokeWidth(2.5f * d);
                ripplePaint.setColor(Color.argb(alpha, 245, 158, 11));
                canvas.drawCircle(cx, cy, rRadius, ripplePaint);
            }

            float ringInset = radius - 6.5f * d;
            arcRect.set(cx - ringInset, cy - ringInset, cx + ringInset, cy + ringInset);
            canvas.drawCircle(cx, cy, ringInset, trackPaint);

            if (target == 0) {
                canvas.drawCircle(cx, cy, ringInset, progressPaint);
            } else {
                int mod = count % target;
                float sweep = (count > 0 && mod == 0) ? 360f : (mod / (float) target) * 360f;
                canvas.drawArc(arcRect, -90f, sweep, false, progressPaint);
            }

            canvas.drawText(String.valueOf(count), cx, cy + (4 * d), textPaint);
            canvas.drawText(target == 0 ? "∞" : ("/ " + target), cx, cy + (18 * d), subPaint);
        }
    }

    private void startForegroundNotif() {
        String channelId = "hisn_tasbih_fg";
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(channelId, "المسبحة العائمة", NotificationManager.IMPORTANCE_MIN);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
        Intent toggleIntent = new Intent(this, FloatingTasbihService.class);
        toggleIntent.setAction("TOGGLE_ORB");
        PendingIntent togglePi = PendingIntent.getService(this, 2, toggleIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder nb = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, channelId) : new Notification.Builder(this);
        Notification notif = nb.setContentTitle("مسبحة حِصْنُ الْمُسْلِمِ")
                .setContentText("اضغط لإظهار أو إخفاء المسبحة العائمة")
                .setSmallIcon(R.drawable.ic_tasbih_tile)
                .setContentIntent(togglePi)
                .setOngoing(true)
                .build();
        startForeground(7711, notif);
    }

    private void vibrate(int ms) {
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
        if (root != null) {
            visible = (i != null && "TOGGLE_ORB".equals(i.getAction())) ? !visible : true;
            root.setVisibility(visible ? View.VISIBLE : View.GONE);
        }
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        if (root != null) wm.removeView(root);
    }
}
