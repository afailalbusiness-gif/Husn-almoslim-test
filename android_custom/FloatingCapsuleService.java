package com.hisn.muslim.app;

import android.animation.ValueAnimator;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.ClipDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.LayerDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.text.TextUtils;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.animation.AccelerateInterpolator;
import android.view.animation.DecelerateInterpolator;
import android.view.animation.OvershootInterpolator;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

public class FloatingCapsuleService extends Service {
    private static final String PREFS_NAME = "hisn_floating_prefs";
    private static final long AUTO_DISMISS_IDLE_MS = 25000L;
    private static final long AUTO_DISMISS_COMPLETED_MS = 2200L;

    private WindowManager wm;
    private View overlayView;
    private WindowManager.LayoutParams overlayParams;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private Runnable autoDismissRunnable;

    private boolean isClosing = false;
    private int currentCount = 0;
    private int targetCount = 5;
    private String activeTemplate = "dynamic-island";
    private String activeAnimation = "slide-top";
    private String activeTitle = "الباقيات الصالحات";
    private String activeBody = "سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.";

    private boolean isGemExpanded = false;
    private float density = 1f;
    private int screenWidth = 1080;
    private int screenHeight = 1920;

    @Override
    public IBinder onBind(Intent i) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        startFgNotif();
        handler.removeCallbacksAndMessages(null);
        removeOverlayImmediate();

        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        DisplayMetrics dm = getResources().getDisplayMetrics();
        density = dm.density;
        screenWidth = dm.widthPixels;
        screenHeight = dm.heightPixels;

        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        String savedTemplate = prefs.getString("popup_template", "dynamic-island");
        String savedAnim = prefs.getString("popup_animation", "slide-top");

        String extraTemplate = intent != null ? intent.getStringExtra("template") : null;
        String extraAnim = intent != null ? intent.getStringExtra("animation") : null;
        String extraTitle = intent != null ? intent.getStringExtra("title") : null;
        String extraBody = intent != null ? intent.getStringExtra("body") : null;
        int extraTarget = intent != null ? intent.getIntExtra("target", 0) : 0;

        activeTemplate = normalizeTemplate(!TextUtils.isEmpty(extraTemplate) ? extraTemplate : savedTemplate);
        activeAnimation = normalizeAnimation(!TextUtils.isEmpty(extraAnim) ? extraAnim : savedAnim);
        activeTitle = !TextUtils.isEmpty(extraTitle) ? extraTitle : "الباقيات الصالحات";
        activeBody = !TextUtils.isEmpty(extraBody)
                ? extraBody
                : "سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.";
        targetCount = extraTarget > 0 ? extraTarget : 5;

        currentCount = 0;
        isClosing = false;
        isGemExpanded = false;

        autoDismissRunnable = this::closeWithAnimation;

        if ("floating-bubble".equals(activeTemplate)) {
            showCollapsedGemOrb(true);
        } else {
            showStandardTemplate();
        }

        scheduleIdleDismiss(AUTO_DISMISS_IDLE_MS);
        return START_NOT_STICKY;
    }

    private String normalizeTemplate(String raw) {
        if (raw == null) return "dynamic-island";
        switch (raw) {
            case "capsule":
            case "dynamic-island":
                return "dynamic-island";
            case "glass-card":
                return "glass-card";
            case "islamic-frame":
                return "islamic-frame";
            case "side-ribbon":
                return "side-ribbon";
            case "floating-bubble":
                return "floating-bubble";
            default:
                return "dynamic-island";
        }
    }

    private String normalizeAnimation(String raw) {
        if (raw == null) return "slide-top";
        switch (raw) {
            case "slide-top":
            case "glow-fade":
            case "elastic-bounce":
            case "center-expand":
                return raw;
            default:
                return "slide-top";
        }
    }

    private int getWindowType() {
        return Build.VERSION.SDK_INT >= 26
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;
    }

    private WindowManager.LayoutParams createBaseParams(int widthPx, int gravity, int xPx, int yPx) {
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(
                widthPx,
                WindowManager.LayoutParams.WRAP_CONTENT,
                getWindowType(),
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                        | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                        | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT
        );
        p.gravity = gravity;
        p.x = xPx;
        p.y = yPx;
        return p;
    }

    private void showStandardTemplate() {
        float d = density;
        int maxCardWidth = Math.min((int) (screenWidth * 0.92f), (int) (460 * d));

        switch (activeTemplate) {
            case "glass-card":
                overlayView = buildGlassCard(Math.min((int) (screenWidth * 0.92f), (int) (480 * d)));
                overlayParams = createBaseParams(
                        Math.min((int) (screenWidth * 0.92f), (int) (480 * d)),
                        Gravity.TOP | Gravity.CENTER_HORIZONTAL,
                        0,
                        (int) (18 * d)
                );
                break;

            case "islamic-frame":
                overlayView = buildRoyalArabesqueCard(Math.min((int) (screenWidth * 0.92f), (int) (480 * d)));
                overlayParams = createBaseParams(
                        Math.min((int) (screenWidth * 0.92f), (int) (480 * d)),
                        Gravity.TOP | Gravity.CENTER_HORIZONTAL,
                        0,
                        (int) (18 * d)
                );
                break;

            case "side-ribbon":
                int dockWidth = Math.min((int) (screenWidth * 0.92f), (int) (368 * d));
                overlayView = buildSideRibbonDock(dockWidth);
                overlayParams = createBaseParams(
                        dockWidth,
                        Gravity.TOP | Gravity.RIGHT,
                        (int) (12 * d),
                        (int) (64 * d)
                );
                break;

            case "dynamic-island":
            default:
                overlayView = buildSmartCapsule(maxCardWidth);
                overlayParams = createBaseParams(
                        maxCardWidth,
                        Gravity.TOP | Gravity.CENTER_HORIZONTAL,
                        0,
                        (int) (14 * d)
                );
                break;
        }

        applyRtlDirection(overlayView);
        wm.addView(overlayView, overlayParams);
        animateEntry(overlayView);
    }

    // -------------------------------------------------------------------------
    // 1. Smart Floating Capsule (الكبسولة الذكية العائمة)
    // -------------------------------------------------------------------------
    private View buildSmartCapsule(int widthPx) {
        float d = density;
        LinearLayout capsule = new LinearLayout(this);
        capsule.setOrientation(LinearLayout.HORIZONTAL);
        capsule.setGravity(Gravity.CENTER_VERTICAL);
        capsule.setPadding((int) (12 * d), (int) (10 * d), (int) (12 * d), (int) (10 * d));
        if (Build.VERSION.SDK_INT >= 21) capsule.setElevation(24 * d);

        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(999 * d);
        bg.setColor(Color.parseColor("#F50F172A"));
        bg.setStroke((int) Math.max(2f, 2f * d), Color.parseColor("#F59E0B"));
        capsule.setBackground(bg);

        // RTL RIGHT: Bell / Check badge with emerald-gold halo
        TextView bellBadge = new TextView(this);
        bellBadge.setText("🔔");
        bellBadge.setTextSize(15);
        bellBadge.setGravity(Gravity.CENTER);
        GradientDrawable bellBg = new GradientDrawable();
        bellBg.setShape(GradientDrawable.OVAL);
        bellBg.setColor(Color.parseColor("#3310B981"));
        bellBg.setStroke((int) d, Color.parseColor("#55F59E0B"));
        bellBadge.setBackground(bellBg);
        LinearLayout.LayoutParams bellP = new LinearLayout.LayoutParams((int) (40 * d), (int) (40 * d));
        bellP.setMarginEnd((int) (10 * d));
        capsule.addView(bellBadge, bellP);

        // CENTER: Category + count, concise dhikr text, slim progress bar
        LinearLayout centerCol = new LinearLayout(this);
        centerCol.setOrientation(LinearLayout.VERTICAL);
        centerCol.setGravity(Gravity.START);

        TextView metaTv = new TextView(this);
        metaTv.setText(activeTitle + " · " + currentCount + " / " + targetCount);
        metaTv.setTextColor(Color.parseColor("#34D399"));
        metaTv.setTextSize(11);
        metaTv.setTypeface(Typeface.DEFAULT_BOLD);
        metaTv.setMaxLines(1);
        metaTv.setEllipsize(TextUtils.TruncateAt.END);
        metaTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        centerCol.addView(metaTv);

        TextView dhikrTv = new TextView(this);
        dhikrTv.setText(activeBody);
        dhikrTv.setTextColor(Color.parseColor("#F8FAFC"));
        dhikrTv.setTextSize(14);
        dhikrTv.setTypeface(Typeface.DEFAULT_BOLD);
        dhikrTv.setMaxLines(2);
        dhikrTv.setEllipsize(TextUtils.TruncateAt.END);
        dhikrTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        dhikrTv.setPadding(0, (int) (2 * d), 0, (int) (5 * d));
        centerCol.addView(dhikrTv);

        ProgressBar progBar = createSlimProgressBar(Color.parseColor("#29FFFFFF"),
                Color.parseColor("#10B981"), Color.parseColor("#F59E0B"));
        progBar.setMax(targetCount);
        progBar.setProgress(currentCount);
        centerCol.addView(progBar, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, (int) (4 * d)));

        LinearLayout.LayoutParams centerP = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        centerP.setMarginEnd((int) (8 * d));
        capsule.addView(centerCol, centerP);

        // RTL LEFT: Tasbih action pill + Close X button
        TextView tapBtn = createGradientPillButton("سَبِّح الآن", 999f, 12f, 7f, 12f,
                Color.parseColor("#10B981"), Color.parseColor("#F59E0B"), Color.parseColor("#0A1410"));
        LinearLayout.LayoutParams tapP = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        tapP.setMarginEnd((int) (6 * d));
        capsule.addView(tapBtn, tapP);

        TextView closeBtn = createCircleCloseButton(32, "#24FFFFFF", "#E2E8F0", 0);
        capsule.addView(closeBtn, new LinearLayout.LayoutParams((int) (32 * d), (int) (32 * d)));

        closeBtn.setOnClickListener(v -> closeWithAnimation());
        tapBtn.setOnClickListener(v -> {
            if (currentCount >= targetCount) return;
            recordTapIncrement();
            progBar.setProgress(currentCount);
            if (currentCount >= targetCount) {
                bellBadge.setText("✓");
                bellBg.setColor(Color.parseColor("#3DF59E0B"));
                metaTv.setTextColor(Color.parseColor("#FBBF24"));
                metaTv.setText(activeTitle + " · " + currentCount + " / " + targetCount);
                dhikrTv.setText("تَقَبَّلَ اللَّهُ طَاعَتَكُمْ");
                dhikrTv.setTextColor(Color.parseColor("#FBBF24"));
                tapBtn.setVisibility(View.GONE);
                scheduleCompletedDismiss();
            } else {
                metaTv.setText(activeTitle + " · " + currentCount + " / " + targetCount);
                scheduleIdleDismiss(AUTO_DISMISS_IDLE_MS);
            }
        });

        return capsule;
    }

    // -------------------------------------------------------------------------
    // 2. Luminous Glass Card (اللوحة الزجاجية المضيئة)
    // -------------------------------------------------------------------------
    private View buildGlassCard(int widthPx) {
        float d = density;
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding((int) (16 * d), (int) (14 * d), (int) (16 * d), (int) (14 * d));
        if (Build.VERSION.SDK_INT >= 21) card.setElevation(24 * d);

        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(24 * d);
        bg.setColor(Color.parseColor("#ED0B1119"));
        bg.setStroke((int) Math.max(1.5f, 1.4f * d), Color.parseColor("#7A10B981"));
        card.setBackground(bg);

        // Top Row (RTL): Bell icon + Title on RIGHT, Close X on LEFT
        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView bellBox = new TextView(this);
        bellBox.setText("🔔");
        bellBox.setTextSize(15);
        bellBox.setGravity(Gravity.CENTER);
        GradientDrawable bellBg = new GradientDrawable();
        bellBg.setCornerRadius(14 * d);
        bellBg.setColor(Color.parseColor("#2910B981"));
        bellBox.setBackground(bellBg);
        LinearLayout.LayoutParams bellP = new LinearLayout.LayoutParams((int) (36 * d), (int) (36 * d));
        bellP.setMarginEnd((int) (10 * d));
        topRow.addView(bellBox, bellP);

        LinearLayout titleCol = new LinearLayout(this);
        titleCol.setOrientation(LinearLayout.VERTICAL);
        titleCol.setGravity(Gravity.START);

        TextView titleTv = new TextView(this);
        titleTv.setText(activeTitle);
        titleTv.setTextColor(Color.parseColor("#34D399"));
        titleTv.setTextSize(13);
        titleTv.setTypeface(Typeface.DEFAULT_BOLD);
        titleTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        titleCol.addView(titleTv);

        TextView subTv = new TextView(this);
        subTv.setText("العدد المطلوب: " + targetCount + " مرات");
        subTv.setTextColor(Color.parseColor("#94A3B8"));
        subTv.setTextSize(11);
        subTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        titleCol.addView(subTv);

        topRow.addView(titleCol, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        TextView closeX = createCircleCloseButton(32, "#1E293B", "#CBD5E1", 10);
        topRow.addView(closeX, new LinearLayout.LayoutParams((int) (32 * d), (int) (32 * d)));
        card.addView(topRow);

        // Centered Arabic Dhikr Body
        TextView dhikrTv = new TextView(this);
        dhikrTv.setText(activeBody);
        dhikrTv.setTextColor(Color.parseColor("#F8FAFC"));
        dhikrTv.setTextSize(17.5f);
        dhikrTv.setTypeface(Typeface.DEFAULT_BOLD);
        dhikrTv.setGravity(Gravity.CENTER);
        dhikrTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        dhikrTv.setLineSpacing(0, 1.25f);
        dhikrTv.setPadding((int) (4 * d), (int) (14 * d), (int) (4 * d), (int) (14 * d));
        card.addView(dhikrTv);

        // Slim Gradient Progress Bar
        ProgressBar progBar = createSlimProgressBar(Color.parseColor("#24FFFFFF"),
                Color.parseColor("#10B981"), Color.parseColor("#F59E0B"));
        progBar.setMax(targetCount);
        progBar.setProgress(currentCount);
        LinearLayout.LayoutParams pbP = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, (int) (5 * d));
        pbP.setMargins(0, 0, 0, (int) (14 * d));
        card.addView(progBar, pbP);

        // Bottom Row (RTL): Tasbih Button on RIGHT, Dismiss Text on LEFT
        LinearLayout botRow = new LinearLayout(this);
        botRow.setOrientation(LinearLayout.HORIZONTAL);
        botRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView tapBtn = createGradientPillButton("سَبِّح الآن (" + currentCount + " / " + targetCount + ")",
                12f, 15f, 8f, 12.5f, Color.parseColor("#10B981"), Color.parseColor("#F59E0B"), Color.parseColor("#0A1410"));
        botRow.addView(tapBtn);

        botRow.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1f));

        TextView closeTextBtn = new TextView(this);
        closeTextBtn.setText("إغلاق");
        closeTextBtn.setTextColor(Color.parseColor("#94A3B8"));
        closeTextBtn.setTextSize(12.5f);
        closeTextBtn.setPadding((int) (12 * d), (int) (8 * d), (int) (12 * d), (int) (8 * d));
        botRow.addView(closeTextBtn);

        card.addView(botRow);

        closeX.setOnClickListener(v -> closeWithAnimation());
        closeTextBtn.setOnClickListener(v -> closeWithAnimation());
        tapBtn.setOnClickListener(v -> {
            if (currentCount >= targetCount) return;
            recordTapIncrement();
            progBar.setProgress(currentCount);
            if (currentCount >= targetCount) {
                bellBox.setText("✓");
                dhikrTv.setText("تَقَبَّلَ اللَّهُ طَاعَتَكُمْ");
                dhikrTv.setTextColor(Color.parseColor("#34D399"));
                botRow.setVisibility(View.GONE);
                scheduleCompletedDismiss();
            } else {
                tapBtn.setText("سَبِّح الآن (" + currentCount + " / " + targetCount + ")");
                scheduleIdleDismiss(AUTO_DISMISS_IDLE_MS);
            }
        });

        return card;
    }

    // -------------------------------------------------------------------------
    // 3. Royal Arabesque Card (البطاقة الملكية المزخرفة)
    // -------------------------------------------------------------------------
    private View buildRoyalArabesqueCard(int widthPx) {
        float d = density;
        FrameLayout wrapper = new FrameLayout(this);
        if (Build.VERSION.SDK_INT >= 21) wrapper.setElevation(24 * d);

        GradientDrawable outerBg = new GradientDrawable();
        outerBg.setCornerRadius(24 * d);
        outerBg.setColor(Color.parseColor("#F70D131C"));
        outerBg.setStroke((int) Math.max(2f, 2f * d), Color.parseColor("#F59E0B"));
        wrapper.setBackground(outerBg);

        // Background Inner Double Gold Hairline + Islamic Octagram Motif View
        ArabesqueOverlayView motifView = new ArabesqueOverlayView(d);
        wrapper.addView(motifView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding((int) (18 * d), (int) (16 * d), (int) (18 * d), (int) (16 * d));

        // Top Row (RTL): Gold Gem Badge + Category on RIGHT, Close X on LEFT
        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView gemBadge = new TextView(this);
        gemBadge.setText("◈");
        gemBadge.setTextColor(Color.parseColor("#FBBF24"));
        gemBadge.setTextSize(17);
        gemBadge.setGravity(Gravity.CENTER);
        GradientDrawable gBg = new GradientDrawable();
        gBg.setCornerRadius(12 * d);
        gBg.setColor(Color.parseColor("#29F59E0B"));
        gBg.setStroke((int) d, Color.parseColor("#66F59E0B"));
        gemBadge.setBackground(gBg);
        LinearLayout.LayoutParams gemP = new LinearLayout.LayoutParams((int) (36 * d), (int) (36 * d));
        gemP.setMarginEnd((int) (10 * d));
        topRow.addView(gemBadge, gemP);

        LinearLayout titleCol = new LinearLayout(this);
        titleCol.setOrientation(LinearLayout.VERTICAL);
        titleCol.setGravity(Gravity.START);

        TextView titleTv = new TextView(this);
        titleTv.setText(activeTitle);
        titleTv.setTextColor(Color.parseColor("#FBBF24"));
        titleTv.setTextSize(13);
        titleTv.setTypeface(Typeface.DEFAULT_BOLD);
        titleTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        titleCol.addView(titleTv);

        TextView countTv = new TextView(this);
        countTv.setText(currentCount + " / " + targetCount);
        countTv.setTextColor(Color.parseColor("#CBD5E1"));
        countTv.setTextSize(11);
        titleCol.addView(countTv);

        topRow.addView(titleCol, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        TextView closeX = createCircleCloseButton(32, "#1AF59E0B", "#FBBF24", 10);
        topRow.addView(closeX, new LinearLayout.LayoutParams((int) (32 * d), (int) (32 * d)));
        content.addView(topRow);

        // Bold Arabic Dhikr
        TextView dhikrTv = new TextView(this);
        dhikrTv.setText(activeBody);
        dhikrTv.setTextColor(Color.parseColor("#F8FAFC"));
        dhikrTv.setTextSize(18);
        dhikrTv.setTypeface(Typeface.DEFAULT_BOLD);
        dhikrTv.setGravity(Gravity.CENTER);
        dhikrTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        dhikrTv.setLineSpacing(0, 1.25f);
        dhikrTv.setPadding((int) (4 * d), (int) (14 * d), (int) (4 * d), (int) (14 * d));
        content.addView(dhikrTv);

        // Gold -> Emerald Progress Bar
        ProgressBar progBar = createSlimProgressBar(Color.parseColor("#29F59E0B"),
                Color.parseColor("#F59E0B"), Color.parseColor("#10B981"));
        progBar.setMax(targetCount);
        progBar.setProgress(currentCount);
        LinearLayout.LayoutParams pbP = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, (int) (5 * d));
        pbP.setMargins(0, 0, 0, (int) (14 * d));
        content.addView(progBar, pbP);

        // Bottom Row (RTL): Gold Tasbih Button on RIGHT, Dismiss Text on LEFT
        LinearLayout botRow = new LinearLayout(this);
        botRow.setOrientation(LinearLayout.HORIZONTAL);
        botRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView tapBtn = createGradientPillButton("سَبِّح الآن (" + currentCount + " / " + targetCount + ")",
                12f, 15f, 8f, 12.5f, Color.parseColor("#F59E0B"), Color.parseColor("#FDE047"), Color.parseColor("#14120E"));
        botRow.addView(tapBtn);

        botRow.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1f));

        TextView closeTextBtn = new TextView(this);
        closeTextBtn.setText("إغلاق");
        closeTextBtn.setTextColor(Color.parseColor("#94A3B8"));
        closeTextBtn.setTextSize(12.5f);
        closeTextBtn.setPadding((int) (12 * d), (int) (8 * d), (int) (12 * d), (int) (8 * d));
        botRow.addView(closeTextBtn);

        content.addView(botRow);
        wrapper.addView(content, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT));

        closeX.setOnClickListener(v -> closeWithAnimation());
        closeTextBtn.setOnClickListener(v -> closeWithAnimation());
        tapBtn.setOnClickListener(v -> {
            if (currentCount >= targetCount) return;
            recordTapIncrement();
            progBar.setProgress(currentCount);
            countTv.setText(currentCount + " / " + targetCount);
            if (currentCount >= targetCount) {
                dhikrTv.setText("تَقَبَّلَ اللَّهُ طَاعَتَكُمْ");
                dhikrTv.setTextColor(Color.parseColor("#FBBF24"));
                botRow.setVisibility(View.GONE);
                scheduleCompletedDismiss();
            } else {
                tapBtn.setText("سَبِّح الآن (" + currentCount + " / " + targetCount + ")");
                scheduleIdleDismiss(AUTO_DISMISS_IDLE_MS);
            }
        });

        return wrapper;
    }

    // -------------------------------------------------------------------------
    // 4. Sleek Edge Dock (الشريط الجانبي المدمج)
    // -------------------------------------------------------------------------
    private View buildSideRibbonDock(int widthPx) {
        float d = density;
        LinearLayout dock = new LinearLayout(this);
        dock.setOrientation(LinearLayout.HORIZONTAL);
        dock.setGravity(Gravity.CENTER_VERTICAL);
        dock.setPadding((int) (13 * d), (int) (12 * d), (int) (13 * d), (int) (12 * d));
        if (Build.VERSION.SDK_INT >= 21) dock.setElevation(22 * d);

        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(18 * d);
        bg.setColor(Color.parseColor("#F20E141E"));
        bg.setStroke((int) Math.max(1.2f, 1.3f * d), Color.parseColor("#5910B981"));
        dock.setBackground(bg);

        // RTL RIGHT: Quick Circular Progress Ring Tasbih Button (54dp)
        CircularRingTasbihView ringBtn = new CircularRingTasbihView(d);
        ringBtn.setState(currentCount, targetCount, false);
        LinearLayout.LayoutParams ringP = new LinearLayout.LayoutParams((int) (56 * d), (int) (56 * d));
        ringP.setMarginEnd((int) (12 * d));
        dock.addView(ringBtn, ringP);

        // CENTER & LEFT: Category, Dhikr, Progress Bar, Close X on FAR LEFT
        LinearLayout bodyCol = new LinearLayout(this);
        bodyCol.setOrientation(LinearLayout.VERTICAL);

        LinearLayout headerRow = new LinearLayout(this);
        headerRow.setOrientation(LinearLayout.HORIZONTAL);
        headerRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView catTv = new TextView(this);
        catTv.setText(activeTitle);
        catTv.setTextColor(Color.parseColor("#34D399"));
        catTv.setTextSize(12);
        catTv.setTypeface(Typeface.DEFAULT_BOLD);
        catTv.setMaxLines(1);
        catTv.setEllipsize(TextUtils.TruncateAt.END);
        catTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        headerRow.addView(catTv, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        TextView closeX = createCircleCloseButton(26, "#1E293B", "#94A3B8", 8);
        headerRow.addView(closeX, new LinearLayout.LayoutParams((int) (26 * d), (int) (26 * d)));
        bodyCol.addView(headerRow);

        TextView dhikrTv = new TextView(this);
        dhikrTv.setText(activeBody);
        dhikrTv.setTextColor(Color.parseColor("#F8FAFC"));
        dhikrTv.setTextSize(15);
        dhikrTv.setTypeface(Typeface.DEFAULT_BOLD);
        dhikrTv.setMaxLines(3);
        dhikrTv.setEllipsize(TextUtils.TruncateAt.END);
        dhikrTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        dhikrTv.setGravity(Gravity.START);
        dhikrTv.setPadding(0, (int) (4 * d), 0, (int) (7 * d));
        bodyCol.addView(dhikrTv);

        ProgressBar progBar = createSlimProgressBar(Color.parseColor("#24FFFFFF"),
                Color.parseColor("#10B981"), Color.parseColor("#F59E0B"));
        progBar.setMax(targetCount);
        progBar.setProgress(currentCount);
        bodyCol.addView(progBar, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, (int) (4 * d)));

        dock.addView(bodyCol, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        closeX.setOnClickListener(v -> closeWithAnimation());
        ringBtn.setOnClickListener(v -> {
            if (currentCount >= targetCount) return;
            recordTapIncrement();
            progBar.setProgress(currentCount);
            if (currentCount >= targetCount) {
                ringBtn.setState(currentCount, targetCount, true);
                dhikrTv.setText("تَقَبَّلَ اللَّهُ طَاعَتَكُمْ");
                dhikrTv.setTextColor(Color.parseColor("#FBBF24"));
                scheduleCompletedDismiss();
            } else {
                ringBtn.setState(currentCount, targetCount, false);
                scheduleIdleDismiss(AUTO_DISMISS_IDLE_MS);
            }
        });

        return dock;
    }

    // -------------------------------------------------------------------------
    // 5. Interactive Draggable Floating Gem (الجوهرة العائمة التفاعلية)
    // -------------------------------------------------------------------------
    private void showCollapsedGemOrb(boolean playEntryAnim) {
        removeOverlayImmediate();
        isGemExpanded = false;
        float d = density;
        int boxSize = (int) (72 * d);

        FrameLayout container = new FrameLayout(this);
        GemOrbView orbView = new GemOrbView(d);
        orbView.setProgress(currentCount, targetCount);
        FrameLayout.LayoutParams orbP = new FrameLayout.LayoutParams((int) (64 * d), (int) (64 * d));
        orbP.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;
        container.addView(orbView, orbP);

        // Close X chip on top-left corner
        TextView dismissChip = createCircleCloseButton(24, "#F0111827", "#CBD5E1", 999);
        GradientDrawable chipBg = (GradientDrawable) dismissChip.getBackground();
        chipBg.setStroke((int) d, Color.parseColor("#6610B981"));
        dismissChip.setTextSize(10.5f);
        FrameLayout.LayoutParams chipP = new FrameLayout.LayoutParams((int) (24 * d), (int) (24 * d));
        chipP.gravity = Gravity.TOP | Gravity.LEFT;
        container.addView(dismissChip, chipP);

        dismissChip.setOnClickListener(v -> closeWithAnimation());

        int startX = screenWidth - boxSize - (int) (14 * d);
        int startY = Math.max((int) (120 * d), screenHeight - (int) (180 * d));
        if (overlayParams != null) {
            startX = overlayParams.x;
            startY = overlayParams.y;
        }

        overlayView = container;
        overlayParams = createBaseParams(boxSize, Gravity.TOP | Gravity.LEFT, startX, startY);
        overlayParams.height = boxSize;
        wm.addView(overlayView, overlayParams);

        if (playEntryAnim) {
            animateEntry(overlayView);
        } else {
            overlayView.setScaleX(0.86f);
            overlayView.setScaleY(0.86f);
            overlayView.setAlpha(0f);
            overlayView.animate().scaleX(1f).scaleY(1f).alpha(1f).setDuration(220)
                    .setInterpolator(new DecelerateInterpolator()).start();
        }

        // Smooth edge-snapping drag listener on the gem orb
        final int touchSlop = ViewConfiguration.get(this).getScaledTouchSlop();
        orbView.setOnTouchListener(new View.OnTouchListener() {
            private float downRawX, downRawY;
            private int startParamX, startParamY;
            private boolean dragging = false;

            @Override
            public boolean onTouch(View v, MotionEvent event) {
                switch (event.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        downRawX = event.getRawX();
                        downRawY = event.getRawY();
                        startParamX = overlayParams.x;
                        startParamY = overlayParams.y;
                        dragging = false;
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        float dx = event.getRawX() - downRawX;
                        float dy = event.getRawY() - downRawY;
                        if (!dragging && (Math.abs(dx) > touchSlop || Math.abs(dy) > touchSlop)) {
                            dragging = true;
                        }
                        if (dragging) {
                            overlayParams.x = Math.max(0, Math.min(screenWidth - boxSize, (int) (startParamX + dx)));
                            overlayParams.y = Math.max((int) (24 * d), Math.min(screenHeight - boxSize - (int) (24 * d), (int) (startParamY + dy)));
                            try {
                                wm.updateViewLayout(overlayView, overlayParams);
                            } catch (Exception ignored) {
                            }
                        }
                        return true;
                    case MotionEvent.ACTION_UP:
                    case MotionEvent.ACTION_CANCEL:
                        if (!dragging) {
                            showExpandedGemCard();
                        } else {
                            int targetX = (overlayParams.x + boxSize / 2 < screenWidth / 2)
                                    ? (int) (14 * d)
                                    : (screenWidth - boxSize - (int) (14 * d));
                            ValueAnimator snap = ValueAnimator.ofInt(overlayParams.x, targetX);
                            snap.setDuration(260);
                            snap.setInterpolator(new DecelerateInterpolator());
                            snap.addUpdateListener(anim -> {
                                if (overlayView == null || isClosing) return;
                                overlayParams.x = (int) anim.getAnimatedValue();
                                try {
                                    wm.updateViewLayout(overlayView, overlayParams);
                                } catch (Exception ignored) {
                                }
                            });
                            snap.start();
                        }
                        return true;
                }
                return false;
            }
        });
    }

    private void showExpandedGemCard() {
        int savedOrbX = overlayParams != null ? overlayParams.x : (screenWidth - (int) (80 * density));
        int savedOrbY = overlayParams != null ? overlayParams.y : (int) (screenHeight * 0.45f);
        removeOverlayImmediate();
        isGemExpanded = true;

        float d = density;
        int cardW = Math.min((int) (screenWidth * 0.92f), (int) (360 * d));
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding((int) (15 * d), (int) (14 * d), (int) (15 * d), (int) (14 * d));
        if (Build.VERSION.SDK_INT >= 21) card.setElevation(24 * d);

        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(24 * d);
        bg.setColor(Color.parseColor("#F50B121D"));
        bg.setStroke((int) Math.max(1.6f, 1.5f * d), Color.parseColor("#10B981"));
        card.setBackground(bg);

        // Top Row (RTL): Gem Icon + Category on RIGHT, Minimize + Close on LEFT
        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView gemIcon = new TextView(this);
        gemIcon.setText("◈");
        gemIcon.setTextColor(Color.parseColor("#34D399"));
        gemIcon.setTextSize(16);
        LinearLayout.LayoutParams gemP = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        gemP.setMarginEnd((int) (8 * d));
        topRow.addView(gemIcon, gemP);

        TextView titleTv = new TextView(this);
        titleTv.setText(activeTitle);
        titleTv.setTextColor(Color.parseColor("#34D399"));
        titleTv.setTextSize(12.5f);
        titleTv.setTypeface(Typeface.DEFAULT_BOLD);
        titleTv.setMaxLines(1);
        titleTv.setEllipsize(TextUtils.TruncateAt.END);
        titleTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        topRow.addView(titleTv, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        TextView minimizeBtn = createCircleCloseButton(28, "#1E293B", "#CBD5E1", 8);
        minimizeBtn.setText("—");
        LinearLayout.LayoutParams minP = new LinearLayout.LayoutParams((int) (28 * d), (int) (28 * d));
        minP.setMarginEnd((int) (6 * d));
        topRow.addView(minimizeBtn, minP);

        TextView closeX = createCircleCloseButton(28, "#1E293B", "#94A3B8", 8);
        topRow.addView(closeX, new LinearLayout.LayoutParams((int) (28 * d), (int) (28 * d)));
        card.addView(topRow);

        // Arabic Dhikr Body
        TextView dhikrTv = new TextView(this);
        dhikrTv.setText(activeBody);
        dhikrTv.setTextColor(Color.parseColor("#F8FAFC"));
        dhikrTv.setTextSize(16.5f);
        dhikrTv.setTypeface(Typeface.DEFAULT_BOLD);
        dhikrTv.setGravity(Gravity.CENTER);
        dhikrTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        dhikrTv.setPadding((int) (2 * d), (int) (12 * d), (int) (2 * d), (int) (12 * d));
        card.addView(dhikrTv);

        ProgressBar progBar = createSlimProgressBar(Color.parseColor("#24FFFFFF"),
                Color.parseColor("#10B981"), Color.parseColor("#F59E0B"));
        progBar.setMax(targetCount);
        progBar.setProgress(currentCount);
        LinearLayout.LayoutParams pbP = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, (int) (5 * d));
        pbP.setMargins(0, 0, 0, (int) (12 * d));
        card.addView(progBar, pbP);

        // Bottom Row (RTL): Tasbih Button on RIGHT, Dismiss Text on LEFT
        LinearLayout botRow = new LinearLayout(this);
        botRow.setOrientation(LinearLayout.HORIZONTAL);
        botRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView tapBtn = createGradientPillButton("سَبِّح الآن (" + currentCount + " / " + targetCount + ")",
                12f, 14f, 8f, 12f, Color.parseColor("#10B981"), Color.parseColor("#F59E0B"), Color.parseColor("#0A1410"));
        botRow.addView(tapBtn);

        botRow.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1f));

        TextView closeTextBtn = new TextView(this);
        closeTextBtn.setText("إغلاق");
        closeTextBtn.setTextColor(Color.parseColor("#94A3B8"));
        closeTextBtn.setTextSize(12);
        closeTextBtn.setPadding((int) (10 * d), (int) (6 * d), (int) (10 * d), (int) (6 * d));
        botRow.addView(closeTextBtn);

        card.addView(botRow);

        minimizeBtn.setOnClickListener(v -> {
            overlayParams.x = savedOrbX;
            overlayParams.y = savedOrbY;
            showCollapsedGemOrb(false);
        });
        closeX.setOnClickListener(v -> closeWithAnimation());
        closeTextBtn.setOnClickListener(v -> closeWithAnimation());
        tapBtn.setOnClickListener(v -> {
            if (currentCount >= targetCount) return;
            recordTapIncrement();
            progBar.setProgress(currentCount);
            if (currentCount >= targetCount) {
                dhikrTv.setText("تَقَبَّلَ اللَّهُ طَاعَتَكُمْ");
                dhikrTv.setTextColor(Color.parseColor("#FBBF24"));
                botRow.setVisibility(View.GONE);
                scheduleCompletedDismiss();
            } else {
                tapBtn.setText("سَبِّح الآن (" + currentCount + " / " + targetCount + ")");
                scheduleIdleDismiss(AUTO_DISMISS_IDLE_MS);
            }
        });

        int clampedY = Math.max((int) (56 * d), Math.min(savedOrbY - (int) (80 * d), screenHeight - (int) (320 * d)));
        overlayView = card;
        overlayParams = createBaseParams(cardW, Gravity.TOP | Gravity.CENTER_HORIZONTAL, 0, clampedY);
        applyRtlDirection(overlayView);
        wm.addView(overlayView, overlayParams);

        overlayView.setAlpha(0f);
        overlayView.setScaleX(0.88f);
        overlayView.setScaleY(0.88f);
        overlayView.setTranslationY(12 * d);
        overlayView.animate().alpha(1f).scaleX(1f).scaleY(1f).translationY(0f)
                .setDuration(220).setInterpolator(new DecelerateInterpolator()).start();
    }

    // -------------------------------------------------------------------------
    // Helpers: Animations, RTL, Shared UI Builders, Tasbih Sync
    // -------------------------------------------------------------------------
    private void applyRtlDirection(View view) {
        if (view != null) {
            view.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        }
    }

    private void animateEntry(View v) {
        if (v == null) return;
        float d = density;
        switch (activeAnimation) {
            case "glow-fade":
                v.setAlpha(0f);
                v.setScaleX(0.94f);
                v.setScaleY(0.94f);
                v.animate().alpha(1f).scaleX(1f).scaleY(1f)
                        .setDuration(280).setInterpolator(new DecelerateInterpolator()).start();
                break;
            case "elastic-bounce":
                v.setAlpha(0f);
                v.setTranslationY(-38 * d);
                v.setScaleX(0.84f);
                v.setScaleY(0.84f);
                v.animate().alpha(1f).translationY(0f).scaleX(1f).scaleY(1f)
                        .setDuration(360).setInterpolator(new OvershootInterpolator(1.35f)).start();
                break;
            case "center-expand":
                v.setAlpha(0f);
                v.setScaleX(0.78f);
                v.setScaleY(0.78f);
                v.animate().alpha(1f).scaleX(1f).scaleY(1f)
                        .setDuration(240).setInterpolator(new DecelerateInterpolator()).start();
                break;
            case "slide-top":
            default:
                v.setAlpha(0f);
                v.setTranslationY(-32 * d);
                v.setScaleX(0.96f);
                v.setScaleY(0.96f);
                v.animate().alpha(1f).translationY(0f).scaleX(1f).scaleY(1f)
                        .setDuration(240).setInterpolator(new DecelerateInterpolator()).start();
                break;
        }
    }

    private void closeWithAnimation() {
        if (isClosing) return;
        isClosing = true;
        handler.removeCallbacks(autoDismissRunnable);
        if (overlayView == null) {
            stopServiceCleanly();
            return;
        }

        float d = density;
        long duration = "glow-fade".equals(activeAnimation) ? 280L : 240L;
        switch (activeAnimation) {
            case "glow-fade":
                overlayView.animate().alpha(0f).scaleX(0.94f).scaleY(0.94f)
                        .setDuration(duration).setInterpolator(new AccelerateInterpolator())
                        .withEndAction(this::stopServiceCleanly).start();
                break;
            case "elastic-bounce":
                overlayView.animate().alpha(0f).translationY(-24 * d).scaleX(0.88f).scaleY(0.88f)
                        .setDuration(duration).setInterpolator(new AccelerateInterpolator())
                        .withEndAction(this::stopServiceCleanly).start();
                break;
            case "center-expand":
                overlayView.animate().alpha(0f).scaleX(0.82f).scaleY(0.82f)
                        .setDuration(duration).setInterpolator(new AccelerateInterpolator())
                        .withEndAction(this::stopServiceCleanly).start();
                break;
            case "slide-top":
            default:
                overlayView.animate().alpha(0f).translationY(-24 * d).scaleX(0.96f).scaleY(0.96f)
                        .setDuration(duration).setInterpolator(new AccelerateInterpolator())
                        .withEndAction(this::stopServiceCleanly).start();
                break;
        }
    }

    private void scheduleIdleDismiss(long delayMs) {
        handler.removeCallbacks(autoDismissRunnable);
        handler.postDelayed(autoDismissRunnable, delayMs);
    }

    private void scheduleCompletedDismiss() {
        handler.removeCallbacks(autoDismissRunnable);
        handler.postDelayed(autoDismissRunnable, AUTO_DISMISS_COMPLETED_MS);
    }

    private void recordTapIncrement() {
        currentCount++;
        vibrate(currentCount >= targetCount ? 34 : 18);
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        int pending = prefs.getInt("pending_sync_count", 0) + 1;
        prefs.edit()
                .putInt("floating_count", prefs.getInt("floating_count", 0) + 1)
                .putInt("pending_sync_count", pending)
                .apply();
    }

    private ProgressBar createSlimProgressBar(int trackColor, int startColor, int endColor) {
        float d = density;
        ProgressBar pb = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        GradientDrawable track = new GradientDrawable();
        track.setCornerRadius(10 * d);
        track.setColor(trackColor);

        GradientDrawable fill = new GradientDrawable(
                GradientDrawable.Orientation.LEFT_RIGHT, new int[]{startColor, endColor});
        fill.setCornerRadius(10 * d);

        LayerDrawable ld = new LayerDrawable(new Drawable[]{
                track, new ClipDrawable(fill, Gravity.START, ClipDrawable.HORIZONTAL)
        });
        ld.setId(0, android.R.id.background);
        ld.setId(1, android.R.id.progress);
        pb.setProgressDrawable(ld);
        return pb;
    }

    private TextView createGradientPillButton(
            String label, float cornerDp, float padH, float padV, float textSp,
            int startColor, int endColor, int textColor) {
        float d = density;
        TextView btn = new TextView(this);
        btn.setText(label);
        btn.setTextColor(textColor);
        btn.setTextSize(textSp);
        btn.setTypeface(Typeface.DEFAULT_BOLD);
        btn.setGravity(Gravity.CENTER);
        btn.setPadding((int) (padH * d), (int) (padV * d), (int) (padH * d), (int) (padV * d));

        GradientDrawable bg = new GradientDrawable(
                GradientDrawable.Orientation.TL_BR, new int[]{startColor, endColor});
        bg.setCornerRadius(cornerDp * d);
        btn.setBackground(bg);
        return btn;
    }

    private TextView createCircleCloseButton(int sizeDp, String bgHex, String textHex, float cornerRadiusDp) {
        float d = density;
        TextView tv = new TextView(this);
        tv.setText("✕");
        tv.setTextColor(Color.parseColor(textHex));
        tv.setTextSize(12);
        tv.setGravity(Gravity.CENTER);
        GradientDrawable bg = new GradientDrawable();
        if (cornerRadiusDp <= 0 || cornerRadiusDp >= sizeDp) {
            bg.setShape(GradientDrawable.OVAL);
        } else {
            bg.setCornerRadius(cornerRadiusDp * d);
        }
        bg.setColor(Color.parseColor(bgHex));
        tv.setBackground(bg);
        return tv;
    }

    // -------------------------------------------------------------------------
    // Custom Canvas Views for Royal Arabesque Motif, Side Ring, & Gem Orb
    // -------------------------------------------------------------------------
    private class ArabesqueOverlayView extends View {
        private final float d;
        private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint octagramPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF innerRect = new RectF();

        ArabesqueOverlayView(float density) {
            super(FloatingCapsuleService.this);
            this.d = density;
            borderPaint.setStyle(Paint.Style.STROKE);
            borderPaint.setColor(Color.parseColor("#57F59E0B"));
            borderPaint.setStrokeWidth(1.1f * d);

            octagramPaint.setStyle(Paint.Style.STROKE);
            octagramPaint.setColor(Color.parseColor("#18F59E0B"));
            octagramPaint.setStrokeWidth(1.2f * d);
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float inset = 6 * d;
            innerRect.set(inset, inset, getWidth() - inset, getHeight() - inset);
            canvas.drawRoundRect(innerRect, 18 * d, 18 * d, borderPaint);

            // Subtle Islamic Octagram corner accent without any cross shape
            drawOctagram(canvas, 28 * d, 28 * d, 13 * d);
            drawOctagram(canvas, getWidth() - 28 * d, getHeight() - 28 * d, 13 * d);
        }

        private void drawOctagram(Canvas c, float cx, float cy, float half) {
            c.save();
            c.translate(cx, cy);
            c.rotate(45f);
            c.drawRect(-half, -half, half, half, octagramPaint);
            c.rotate(22.5f);
            c.drawRect(-half, -half, half, half, octagramPaint);
            c.restore();
            c.drawCircle(cx, cy, half * 0.65f, octagramPaint);
        }
    }

    private class CircularRingTasbihView extends View {
        private final float d;
        private final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint progressPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint textPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF arcRect = new RectF();
        private int count = 0;
        private int total = 5;
        private boolean done = false;

        CircularRingTasbihView(float density) {
            super(FloatingCapsuleService.this);
            this.d = density;
            bgPaint.setStyle(Paint.Style.FILL);
            trackPaint.setStyle(Paint.Style.STROKE);
            trackPaint.setColor(Color.parseColor("#26FFFFFF"));
            trackPaint.setStrokeWidth(3.2f * d);

            progressPaint.setStyle(Paint.Style.STROKE);
            progressPaint.setStrokeCap(Paint.Cap.ROUND);
            progressPaint.setColor(Color.parseColor("#10B981"));
            progressPaint.setStrokeWidth(3.6f * d);

            textPaint.setTextAlign(Paint.Align.CENTER);
            textPaint.setTypeface(Typeface.DEFAULT_BOLD);
            textPaint.setTextSize(11 * d);
        }

        void setState(int count, int total, boolean done) {
            this.count = count;
            this.total = Math.max(1, total);
            this.done = done;
            invalidate();
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float w = getWidth();
            float h = getHeight();
            float cx = w / 2f;
            float cy = h / 2f;
            float r = Math.min(w, h) / 2f - 4 * d;

            bgPaint.setColor(done ? Color.parseColor("#F59E0B") : Color.parseColor("#2910B981"));
            canvas.drawCircle(cx, cy, r - 3 * d, bgPaint);

            arcRect.set(cx - r, cy - r, cx + r, cy + r);
            canvas.drawCircle(cx, cy, r, trackPaint);

            float sweep = Math.min(360f, (360f * count) / total);
            progressPaint.setColor(done ? Color.parseColor("#FDE047") : Color.parseColor("#10B981"));
            canvas.drawArc(arcRect, -90f, sweep, false, progressPaint);

            textPaint.setColor(done ? Color.parseColor("#0A1410") : Color.parseColor("#34D399"));
            Paint.FontMetrics fm = textPaint.getFontMetrics();
            float textY = cy - (fm.ascent + fm.descent) / 2f;
            String label = done ? "✓" : (count + "/" + total);
            canvas.drawText(label, cx, textY, textPaint);
        }
    }

    private class GemOrbView extends View {
        private final float d;
        private final Paint orbPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint arcPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint gemPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint textPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path gemPath = new Path();
        private final RectF arcRect = new RectF();
        private int count = 0;
        private int total = 5;

        GemOrbView(float density) {
            super(FloatingCapsuleService.this);
            this.d = density;

            trackPaint.setStyle(Paint.Style.STROKE);
            trackPaint.setColor(Color.parseColor("#4010B981"));
            trackPaint.setStrokeWidth(3 * d);

            arcPaint.setStyle(Paint.Style.STROKE);
            arcPaint.setStrokeCap(Paint.Cap.ROUND);
            arcPaint.setColor(Color.parseColor("#F59E0B"));
            arcPaint.setStrokeWidth(3.5f * d);

            gemPaint.setStyle(Paint.Style.STROKE);
            gemPaint.setStrokeWidth(1.8f * d);
            gemPaint.setColor(Color.parseColor("#34D399"));

            textPaint.setTextAlign(Paint.Align.CENTER);
            textPaint.setTypeface(Typeface.DEFAULT_BOLD);
            textPaint.setColor(Color.WHITE);
            textPaint.setTextSize(10 * d);
        }

        void setProgress(int c, int t) {
            this.count = c;
            this.total = Math.max(1, t);
            invalidate();
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float w = getWidth();
            float h = getHeight();
            float cx = w / 2f;
            float cy = h / 2f;
            float r = Math.min(w, h) / 2f - 4 * d;

            orbPaint.setShader(new LinearGradient(0, 0, w, h,
                    Color.parseColor("#0F2D27"), Color.parseColor("#090F17"), Shader.TileMode.CLAMP));
            canvas.drawCircle(cx, cy, r - 2 * d, orbPaint);

            arcRect.set(cx - r, cy - r, cx + r, cy + r);
            canvas.drawCircle(cx, cy, r, trackPaint);
            float sweep = Math.min(360f, (360f * count) / total);
            canvas.drawArc(arcRect, -90f, sweep, false, arcPaint);

            // Crisp octagon/diamond gem vector
            float gy = cy - 6 * d;
            float gr = 8 * d;
            gemPath.reset();
            gemPath.moveTo(cx, gy - gr);
            gemPath.lineTo(cx + gr, gy);
            gemPath.lineTo(cx, gy + gr);
            gemPath.lineTo(cx - gr, gy);
            gemPath.close();
            canvas.drawPath(gemPath, gemPaint);

            canvas.drawText(count + "/" + total, cx, cy + 14 * d, textPaint);
        }
    }

    private void removeOverlayImmediate() {
        if (overlayView != null && wm != null) {
            try {
                wm.removeView(overlayView);
            } catch (Exception ignored) {
            }
            overlayView = null;
        }
    }

    private void stopServiceCleanly() {
        removeOverlayImmediate();
        if (Build.VERSION.SDK_INT >= 24) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
        stopSelf();
    }

    private void startFgNotif() {
        String chId = "hisn_popup_fg";
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(chId, "تذكيرات الأذكار", NotificationManager.IMPORTANCE_MIN);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
            Notification n = new Notification.Builder(this, chId)
                    .setContentTitle("حِصْنُ الْمُسْلِمِ")
                    .setSmallIcon(R.drawable.ic_tasbih_tile)
                    .build();
            startForeground(7722, n);
        }
    }

    private void vibrate(int ms) {
        Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
        if (v != null) {
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(ms, -1));
            else v.vibrate(ms);
        }
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        handler.removeCallbacksAndMessages(null);
        removeOverlayImmediate();
    }
}
