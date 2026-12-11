package com.hisn.muslim.app;

import android.animation.ValueAnimator;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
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
import android.graphics.drawable.RippleDrawable;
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
    private static final int PROGRESS_PRECISION = 100;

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
    private String activeLang = "ar";
    private String activeTitle = "الباقيات الصالحات";
    private String activeBody = "سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.";

    // Localized labels resolved for activeLang
    private String labelTasbihNow = "سَبِّح الآن";
    private String labelClose = "إغلاق";
    private String labelTarget = "العدد المطلوب";
    private String labelCompleted = "تَمَّ بِحَمْدِ اللَّهِ ✓";
    private boolean isRtl = true;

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
        String savedLang = prefs.getString("popup_lang", "ar");

        String extraTemplate = intent != null ? intent.getStringExtra("template") : null;
        String extraAnim = intent != null ? intent.getStringExtra("animation") : null;
        String extraLang = intent != null ? intent.getStringExtra("lang") : null;
        String extraTitle = intent != null ? intent.getStringExtra("title") : null;
        String extraBody = intent != null ? intent.getStringExtra("body") : null;
        int extraTarget = intent != null ? intent.getIntExtra("target", 0) : 0;

        activeTemplate = normalizeTemplate(!TextUtils.isEmpty(extraTemplate) ? extraTemplate : savedTemplate);
        activeAnimation = normalizeAnimation(!TextUtils.isEmpty(extraAnim) ? extraAnim : savedAnim);
        activeLang = normalizeLang(!TextUtils.isEmpty(extraLang) ? extraLang : savedLang);
        resolveLocaleStrings(activeLang);

        if (!TextUtils.isEmpty(extraLang)) {
            prefs.edit().putString("popup_lang", activeLang).apply();
        }

        startFgNotif();

        activeTitle = !TextUtils.isEmpty(extraTitle) ? extraTitle : getDefaultTitle(activeLang);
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

    private String normalizeLang(String raw) {
        if (raw == null) return "ar";
        String clean = raw.trim().toLowerCase();
        if (clean.contains("-")) clean = clean.substring(0, clean.indexOf('-'));
        if (clean.contains("_")) clean = clean.substring(0, clean.indexOf('_'));
        switch (clean) {
            case "ar":
            case "en":
            case "fr":
            case "es":
            case "tr":
            case "ur":
            case "id":
                return clean;
            default:
                return "ar";
        }
    }

    private void resolveLocaleStrings(String lang) {
        switch (lang) {
            case "en":
                labelTasbihNow = "Tasbih Now";
                labelClose = "Close";
                labelTarget = "Target";
                labelCompleted = "Completed ✓";
                isRtl = false;
                break;
            case "fr":
                labelTasbihNow = "Tasbih";
                labelClose = "Fermer";
                labelTarget = "Objectif";
                labelCompleted = "Terminé ✓";
                isRtl = false;
                break;
            case "es":
                labelTasbihNow = "Tasbih";
                labelClose = "Cerrar";
                labelTarget = "Objetivo";
                labelCompleted = "Completado ✓";
                isRtl = false;
                break;
            case "tr":
                labelTasbihNow = "Zikret";
                labelClose = "Kapat";
                labelTarget = "Hedef";
                labelCompleted = "Tamamlandı ✓";
                isRtl = false;
                break;
            case "ur":
                labelTasbihNow = "تسبیح کریں";
                labelClose = "بند کریں";
                labelTarget = "ہدف";
                labelCompleted = "مکمل ہو گیا ✓";
                isRtl = true;
                break;
            case "id":
                labelTasbihNow = "Bertasbih";
                labelClose = "Tutup";
                labelTarget = "Target";
                labelCompleted = "Selesai ✓";
                isRtl = false;
                break;
            case "ar":
            default:
                labelTasbihNow = "سَبِّح الآن";
                labelClose = "إغلاق";
                labelTarget = "العدد المطلوب";
                labelCompleted = "تَمَّ بِحَمْدِ اللَّهِ ✓";
                isRtl = true;
                break;
        }
    }

    private String getDefaultTitle(String lang) {
        switch (lang) {
            case "en": return "Enduring Good Deeds";
            case "fr": return "Les Bonnes Œuvres";
            case "es": return "Buenas Obras";
            case "tr": return "Bâkiyât-ı Sâlihât";
            case "ur": return "باقیات صالحات";
            case "id": return "Al-Baqiyat As-Salihat";
            default: return "الباقيات الصالحات";
        }
    }

    private String normalizeTemplate(String raw) {
        if (raw == null) return "dynamic-island";
        switch (raw) {
            case "capsule":
            case "dynamic-island":
                return "dynamic-island";
            case "glass":
            case "glass-card":
                return "glass-card";
            case "side":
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
                overlayView = buildGlassCard();
                overlayParams = createBaseParams(
                        Math.min((int) (screenWidth * 0.92f), (int) (480 * d)),
                        Gravity.TOP | Gravity.CENTER_HORIZONTAL,
                        0,
                        (int) (18 * d)
                );
                break;

            case "side-ribbon":
                int dockWidth = Math.min((int) (screenWidth * 0.92f), (int) (368 * d));
                overlayView = buildSideRibbonDock();
                overlayParams = createBaseParams(
                        dockWidth,
                        Gravity.TOP | (isRtl ? Gravity.RIGHT : Gravity.LEFT),
                        (int) (12 * d),
                        (int) (64 * d)
                );
                break;

            case "dynamic-island":
            default:
                overlayView = buildSmartCapsule();
                overlayParams = createBaseParams(
                        maxCardWidth,
                        Gravity.TOP | Gravity.CENTER_HORIZONTAL,
                        0,
                        (int) (14 * d)
                );
                break;
        }

        applyLanguageDirection(overlayView);
        wm.addView(overlayView, overlayParams);
        animateEntry(overlayView);
    }

    // -------------------------------------------------------------------------
    // Shared Luxury Glassmorphism Surface Styling
    // -------------------------------------------------------------------------
    private Drawable createLuxuryGlassBackground(float cornerRadiusDp) {
        float d = density;
        GradientDrawable bg = new GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                new int[]{Color.parseColor("#F514120F"), Color.parseColor("#FA0B0A08")}
        );
        bg.setCornerRadius(cornerRadiusDp * d);
        bg.setStroke(Math.max(2, Math.round(1.2f * d)), Color.parseColor("#4DF59E0B"));
        return bg;
    }

    private Drawable wrapWithGoldRipple(Drawable contentBg) {
        if (Build.VERSION.SDK_INT >= 21) {
            return new RippleDrawable(
                    ColorStateList.valueOf(Color.parseColor("#55FDE047")),
                    contentBg,
                    null
            );
        }
        return contentBg;
    }

    private void attachTactileFeedback(View view) {
        view.setClickable(true);
        view.setOnTouchListener((v, event) -> {
            switch (event.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    v.animate()
                            .scaleX(0.95f)
                            .scaleY(0.95f)
                            .setDuration(80)
                            .setInterpolator(new DecelerateInterpolator())
                            .start();
                    break;
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL:
                    v.animate()
                            .scaleX(1f)
                            .scaleY(1f)
                            .setDuration(190)
                            .setInterpolator(new OvershootInterpolator(1.35f))
                            .start();
                    break;
            }
            return false; // Let RippleDrawable + OnClickListener fire normally
        });
    }

    // -------------------------------------------------------------------------
    // 1. Smart Floating Capsule (الكبسولة الذكية العائمة)
    // -------------------------------------------------------------------------
    private View buildSmartCapsule() {
        float d = density;
        LinearLayout capsule = new LinearLayout(this);
        capsule.setOrientation(LinearLayout.HORIZONTAL);
        capsule.setGravity(Gravity.CENTER_VERTICAL);
        capsule.setPadding((int) (12 * d), (int) (10 * d), (int) (12 * d), (int) (10 * d));
        if (Build.VERSION.SDK_INT >= 21) capsule.setElevation(24 * d);
        capsule.setBackground(createLuxuryGlassBackground(999f));

        // Start icon: Vector Bell with glowing notification dot
        VectorBellView bellBadge = new VectorBellView(d, true);
        LinearLayout.LayoutParams bellP = new LinearLayout.LayoutParams((int) (42 * d), (int) (42 * d));
        bellP.setMarginEnd((int) (10 * d));
        capsule.addView(bellBadge, bellP);

        // Center column: Title + Count, Dhikr text, Smooth Gold->Amber progress bar
        LinearLayout centerCol = new LinearLayout(this);
        centerCol.setOrientation(LinearLayout.VERTICAL);
        centerCol.setGravity(Gravity.START);

        TextView metaTv = new TextView(this);
        metaTv.setText(activeTitle + " · " + currentCount + " / " + targetCount);
        metaTv.setTextColor(Color.parseColor("#FBBF24"));
        metaTv.setTextSize(11);
        metaTv.setTypeface(Typeface.DEFAULT_BOLD);
        metaTv.setMaxLines(1);
        metaTv.setEllipsize(TextUtils.TruncateAt.END);
        metaTv.setTextDirection(getLocaleTextDirection());
        centerCol.addView(metaTv);

        TextView dhikrTv = new TextView(this);
        dhikrTv.setText(activeBody);
        dhikrTv.setTextColor(Color.parseColor("#FAFAFA"));
        dhikrTv.setTextSize(14);
        dhikrTv.setTypeface(Typeface.DEFAULT_BOLD);
        dhikrTv.setMaxLines(2);
        dhikrTv.setEllipsize(TextUtils.TruncateAt.END);
        dhikrTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        dhikrTv.setPadding(0, (int) (2 * d), 0, (int) (5 * d));
        centerCol.addView(dhikrTv);

        ProgressBar progBar = createSmoothProgressBar();
        progBar.setMax(targetCount * PROGRESS_PRECISION);
        progBar.setProgress(currentCount * PROGRESS_PRECISION);
        centerCol.addView(progBar, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, (int) (4.5f * d)));

        LinearLayout.LayoutParams centerP = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        centerP.setMarginEnd((int) (8 * d));
        capsule.addView(centerCol, centerP);

        // End controls: Tasbih action pill + Vector Close X button
        TextView tapBtn = createGradientPillButton(
                labelTasbihNow,
                999f,
                13f,
                8f,
                12f,
                Color.parseColor("#F59E0B"),
                Color.parseColor("#FBBF24"),
                Color.parseColor("#141008")
        );
        LinearLayout.LayoutParams tapP = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        tapP.setMarginEnd((int) (6 * d));
        capsule.addView(tapBtn, tapP);

        VectorCloseButtonView closeBtn = new VectorCloseButtonView(d, 34, true);
        capsule.addView(closeBtn, new LinearLayout.LayoutParams((int) (34 * d), (int) (34 * d)));

        closeBtn.setOnClickListener(v -> closeWithAnimation());
        tapBtn.setOnClickListener(v -> {
            if (currentCount >= targetCount) return;
            recordTapIncrement();
            animateProgressBar(progBar, currentCount);
            if (currentCount >= targetCount) {
                bellBadge.setCompleted(true);
                metaTv.setTextColor(Color.parseColor("#34D399"));
                metaTv.setText(activeTitle + " · " + currentCount + " / " + targetCount);
                dhikrTv.setText(labelCompleted);
                dhikrTv.setTextDirection(getLocaleTextDirection());
                dhikrTv.setTextColor(Color.parseColor("#FDE047"));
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
    private View buildGlassCard() {
        float d = density;
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding((int) (16 * d), (int) (14 * d), (int) (16 * d), (int) (14 * d));
        if (Build.VERSION.SDK_INT >= 21) card.setElevation(24 * d);
        card.setBackground(createLuxuryGlassBackground(24f));

        // Top Row: Vector Bell icon + Title on Start, Vector Close X on End
        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);

        VectorBellView bellBox = new VectorBellView(d, false);
        LinearLayout.LayoutParams bellP = new LinearLayout.LayoutParams((int) (38 * d), (int) (38 * d));
        bellP.setMarginEnd((int) (10 * d));
        topRow.addView(bellBox, bellP);

        LinearLayout titleCol = new LinearLayout(this);
        titleCol.setOrientation(LinearLayout.VERTICAL);
        titleCol.setGravity(Gravity.START);

        TextView titleTv = new TextView(this);
        titleTv.setText(activeTitle);
        titleTv.setTextColor(Color.parseColor("#FBBF24"));
        titleTv.setTextSize(13);
        titleTv.setTypeface(Typeface.DEFAULT_BOLD);
        titleTv.setTextDirection(getLocaleTextDirection());
        titleCol.addView(titleTv);

        TextView subTv = new TextView(this);
        subTv.setText(labelTarget + ": " + currentCount + " / " + targetCount);
        subTv.setTextColor(Color.parseColor("#CBD5E1"));
        subTv.setTextSize(11);
        subTv.setTextDirection(getLocaleTextDirection());
        titleCol.addView(subTv);

        topRow.addView(titleCol, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        VectorCloseButtonView closeX = new VectorCloseButtonView(d, 34, true);
        topRow.addView(closeX, new LinearLayout.LayoutParams((int) (34 * d), (int) (34 * d)));
        card.addView(topRow);

        // Centered Dhikr Body
        TextView dhikrTv = new TextView(this);
        dhikrTv.setText(activeBody);
        dhikrTv.setTextColor(Color.parseColor("#FAFAFA"));
        dhikrTv.setTextSize(17.5f);
        dhikrTv.setTypeface(Typeface.DEFAULT_BOLD);
        dhikrTv.setGravity(Gravity.CENTER);
        dhikrTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        dhikrTv.setLineSpacing(0, 1.25f);
        dhikrTv.setPadding((int) (4 * d), (int) (14 * d), (int) (4 * d), (int) (14 * d));
        card.addView(dhikrTv);

        // Smooth Gold->Amber Progress Bar
        ProgressBar progBar = createSmoothProgressBar();
        progBar.setMax(targetCount * PROGRESS_PRECISION);
        progBar.setProgress(currentCount * PROGRESS_PRECISION);
        LinearLayout.LayoutParams pbP = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, (int) (5.5f * d));
        pbP.setMargins(0, 0, 0, (int) (14 * d));
        card.addView(progBar, pbP);

        // Bottom Row: Tasbih Button on Start, Localized Close on End
        LinearLayout botRow = new LinearLayout(this);
        botRow.setOrientation(LinearLayout.HORIZONTAL);
        botRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView tapBtn = createGradientPillButton(
                labelTasbihNow + " (" + currentCount + " / " + targetCount + ")",
                14f,
                16f,
                9f,
                12.5f,
                Color.parseColor("#F59E0B"),
                Color.parseColor("#FDE047"),
                Color.parseColor("#141008")
        );
        botRow.addView(tapBtn);

        botRow.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1f));

        TextView closeTextBtn = createSecondaryDismissButton(labelClose);
        botRow.addView(closeTextBtn);

        card.addView(botRow);

        closeX.setOnClickListener(v -> closeWithAnimation());
        closeTextBtn.setOnClickListener(v -> closeWithAnimation());
        tapBtn.setOnClickListener(v -> {
            if (currentCount >= targetCount) return;
            recordTapIncrement();
            animateProgressBar(progBar, currentCount);
            subTv.setText(labelTarget + ": " + currentCount + " / " + targetCount);
            if (currentCount >= targetCount) {
                bellBox.setCompleted(true);
                dhikrTv.setText(labelCompleted);
                dhikrTv.setTextDirection(getLocaleTextDirection());
                dhikrTv.setTextColor(Color.parseColor("#FDE047"));
                botRow.setVisibility(View.GONE);
                scheduleCompletedDismiss();
            } else {
                tapBtn.setText(labelTasbihNow + " (" + currentCount + " / " + targetCount + ")");
                scheduleIdleDismiss(AUTO_DISMISS_IDLE_MS);
            }
        });

        return card;
    }

    // -------------------------------------------------------------------------
    // 3. Sleek Edge Dock (الشريط الجانبي المدمج)
    // -------------------------------------------------------------------------
    private View buildSideRibbonDock() {
        float d = density;
        LinearLayout dock = new LinearLayout(this);
        dock.setOrientation(LinearLayout.HORIZONTAL);
        dock.setGravity(Gravity.CENTER_VERTICAL);
        dock.setPadding((int) (13 * d), (int) (12 * d), (int) (13 * d), (int) (12 * d));
        if (Build.VERSION.SDK_INT >= 21) dock.setElevation(24 * d);
        dock.setBackground(createLuxuryGlassBackground(20f));

        // Start: Quick Circular Progress Ring Tasbih Button (56dp) with Ripple + Tactile Scale
        CircularRingTasbihView ringBtn = new CircularRingTasbihView(d);
        ringBtn.setState(currentCount, targetCount, false);
        GradientDrawable ringRippleMask = new GradientDrawable();
        ringRippleMask.setShape(GradientDrawable.OVAL);
        ringRippleMask.setColor(Color.TRANSPARENT);
        ringBtn.setBackground(wrapWithGoldRipple(ringRippleMask));
        attachTactileFeedback(ringBtn);

        LinearLayout.LayoutParams ringP = new LinearLayout.LayoutParams((int) (56 * d), (int) (56 * d));
        ringP.setMarginEnd((int) (12 * d));
        dock.addView(ringBtn, ringP);

        // End: Category + Vector Close X, Dhikr text, Smooth Progress Bar
        LinearLayout bodyCol = new LinearLayout(this);
        bodyCol.setOrientation(LinearLayout.VERTICAL);

        LinearLayout headerRow = new LinearLayout(this);
        headerRow.setOrientation(LinearLayout.HORIZONTAL);
        headerRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView catTv = new TextView(this);
        catTv.setText(activeTitle);
        catTv.setTextColor(Color.parseColor("#FBBF24"));
        catTv.setTextSize(12);
        catTv.setTypeface(Typeface.DEFAULT_BOLD);
        catTv.setMaxLines(1);
        catTv.setEllipsize(TextUtils.TruncateAt.END);
        catTv.setTextDirection(getLocaleTextDirection());
        headerRow.addView(catTv, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        VectorCloseButtonView closeX = new VectorCloseButtonView(d, 28, true);
        headerRow.addView(closeX, new LinearLayout.LayoutParams((int) (28 * d), (int) (28 * d)));
        bodyCol.addView(headerRow);

        TextView dhikrTv = new TextView(this);
        dhikrTv.setText(activeBody);
        dhikrTv.setTextColor(Color.parseColor("#FAFAFA"));
        dhikrTv.setTextSize(14.5f);
        dhikrTv.setTypeface(Typeface.DEFAULT_BOLD);
        dhikrTv.setMaxLines(3);
        dhikrTv.setEllipsize(TextUtils.TruncateAt.END);
        dhikrTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        dhikrTv.setGravity(Gravity.START);
        dhikrTv.setPadding(0, (int) (4 * d), 0, (int) (7 * d));
        bodyCol.addView(dhikrTv);

        ProgressBar progBar = createSmoothProgressBar();
        progBar.setMax(targetCount * PROGRESS_PRECISION);
        progBar.setProgress(currentCount * PROGRESS_PRECISION);
        bodyCol.addView(progBar, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, (int) (4.5f * d)));

        dock.addView(bodyCol, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        closeX.setOnClickListener(v -> closeWithAnimation());
        ringBtn.setOnClickListener(v -> {
            if (currentCount >= targetCount) return;
            recordTapIncrement();
            animateProgressBar(progBar, currentCount);
            if (currentCount >= targetCount) {
                ringBtn.setState(currentCount, targetCount, true);
                dhikrTv.setText(labelCompleted);
                dhikrTv.setTextDirection(getLocaleTextDirection());
                dhikrTv.setTextColor(Color.parseColor("#FDE047"));
                scheduleCompletedDismiss();
            } else {
                ringBtn.setState(currentCount, targetCount, false);
                scheduleIdleDismiss(AUTO_DISMISS_IDLE_MS);
            }
        });

        return dock;
    }

    // -------------------------------------------------------------------------
    // 4. Interactive Draggable Floating Gem (الجوهرة العائمة التفاعلية)
    // -------------------------------------------------------------------------
    private void showCollapsedGemOrb(boolean playEntryAnim) {
        removeOverlayImmediate();
        isGemExpanded = false;
        float d = density;
        int boxSize = (int) (74 * d);

        FrameLayout container = new FrameLayout(this);
        GemOrbView orbView = new GemOrbView(d);
        orbView.setProgress(currentCount, targetCount, currentCount >= targetCount);
        FrameLayout.LayoutParams orbP = new FrameLayout.LayoutParams((int) (64 * d), (int) (64 * d));
        orbP.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;
        container.addView(orbView, orbP);

        // Vector Close X chip on top-end corner
        VectorCloseButtonView dismissChip = new VectorCloseButtonView(d, 24, true);
        FrameLayout.LayoutParams chipP = new FrameLayout.LayoutParams((int) (24 * d), (int) (24 * d));
        chipP.gravity = Gravity.TOP | (isRtl ? Gravity.LEFT : Gravity.RIGHT);
        container.addView(dismissChip, chipP);

        dismissChip.setOnClickListener(v -> closeWithAnimation());

        int startX = isRtl
                ? (screenWidth - boxSize - (int) (14 * d))
                : (int) (14 * d);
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
                        v.animate().scaleX(0.94f).scaleY(0.94f).setDuration(80).start();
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
                        v.animate().scaleX(1f).scaleY(1f).setDuration(180)
                                .setInterpolator(new OvershootInterpolator(1.35f)).start();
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
        int cardW = Math.min((int) (screenWidth * 0.92f), (int) (368 * d));
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding((int) (15 * d), (int) (14 * d), (int) (15 * d), (int) (14 * d));
        if (Build.VERSION.SDK_INT >= 21) card.setElevation(24 * d);
        card.setBackground(createLuxuryGlassBackground(24f));

        // Top Row: Vector Gem Icon + Title on Start, Vector Minimize + Vector Close on End
        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);

        VectorGemIconView gemIcon = new VectorGemIconView(d);
        LinearLayout.LayoutParams gemP = new LinearLayout.LayoutParams((int) (30 * d), (int) (30 * d));
        gemP.setMarginEnd((int) (8 * d));
        topRow.addView(gemIcon, gemP);

        TextView titleTv = new TextView(this);
        titleTv.setText(activeTitle);
        titleTv.setTextColor(Color.parseColor("#FBBF24"));
        titleTv.setTextSize(12.5f);
        titleTv.setTypeface(Typeface.DEFAULT_BOLD);
        titleTv.setMaxLines(1);
        titleTv.setEllipsize(TextUtils.TruncateAt.END);
        titleTv.setTextDirection(getLocaleTextDirection());
        topRow.addView(titleTv, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        VectorMinimizeButtonView minimizeBtn = new VectorMinimizeButtonView(d, 30);
        LinearLayout.LayoutParams minP = new LinearLayout.LayoutParams((int) (30 * d), (int) (30 * d));
        minP.setMarginEnd((int) (6 * d));
        topRow.addView(minimizeBtn, minP);

        VectorCloseButtonView closeX = new VectorCloseButtonView(d, 30, true);
        topRow.addView(closeX, new LinearLayout.LayoutParams((int) (30 * d), (int) (30 * d)));
        card.addView(topRow);

        // Dhikr Body
        TextView dhikrTv = new TextView(this);
        dhikrTv.setText(activeBody);
        dhikrTv.setTextColor(Color.parseColor("#FAFAFA"));
        dhikrTv.setTextSize(16.5f);
        dhikrTv.setTypeface(Typeface.DEFAULT_BOLD);
        dhikrTv.setGravity(Gravity.CENTER);
        dhikrTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        dhikrTv.setPadding((int) (2 * d), (int) (12 * d), (int) (2 * d), (int) (12 * d));
        card.addView(dhikrTv);

        ProgressBar progBar = createSmoothProgressBar();
        progBar.setMax(targetCount * PROGRESS_PRECISION);
        progBar.setProgress(currentCount * PROGRESS_PRECISION);
        LinearLayout.LayoutParams pbP = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, (int) (5.5f * d));
        pbP.setMargins(0, 0, 0, (int) (12 * d));
        card.addView(progBar, pbP);

        // Bottom Row: Tasbih Pill on Start, Localized Close on End
        LinearLayout botRow = new LinearLayout(this);
        botRow.setOrientation(LinearLayout.HORIZONTAL);
        botRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView tapBtn = createGradientPillButton(
                labelTasbihNow + " (" + currentCount + " / " + targetCount + ")",
                14f,
                15f,
                8.5f,
                12f,
                Color.parseColor("#F59E0B"),
                Color.parseColor("#FDE047"),
                Color.parseColor("#141008")
        );
        botRow.addView(tapBtn);

        botRow.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1f));

        TextView closeTextBtn = createSecondaryDismissButton(labelClose);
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
            animateProgressBar(progBar, currentCount);
            if (currentCount >= targetCount) {
                dhikrTv.setText(labelCompleted);
                dhikrTv.setTextDirection(getLocaleTextDirection());
                dhikrTv.setTextColor(Color.parseColor("#FDE047"));
                botRow.setVisibility(View.GONE);
                scheduleCompletedDismiss();
            } else {
                tapBtn.setText(labelTasbihNow + " (" + currentCount + " / " + targetCount + ")");
                scheduleIdleDismiss(AUTO_DISMISS_IDLE_MS);
            }
        });

        int clampedY = Math.max((int) (56 * d), Math.min(savedOrbY - (int) (80 * d), screenHeight - (int) (320 * d)));
        overlayView = card;
        overlayParams = createBaseParams(cardW, Gravity.TOP | Gravity.CENTER_HORIZONTAL, 0, clampedY);
        applyLanguageDirection(overlayView);
        wm.addView(overlayView, overlayParams);

        overlayView.setAlpha(0f);
        overlayView.setScaleX(0.88f);
        overlayView.setScaleY(0.88f);
        overlayView.setTranslationY(12 * d);
        overlayView.animate().alpha(1f).scaleX(1f).scaleY(1f).translationY(0f)
                .setDuration(220).setInterpolator(new DecelerateInterpolator()).start();
    }

    // -------------------------------------------------------------------------
    // Helpers: Animations, RTL/LTR Direction, Tactile Buttons, Progress, Sync
    // -------------------------------------------------------------------------
    private void applyLanguageDirection(View view) {
        if (view != null) {
            view.setLayoutDirection(isRtl ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        }
    }

    private int getLocaleTextDirection() {
        return isRtl ? View.TEXT_DIRECTION_RTL : View.TEXT_DIRECTION_LTR;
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

    private ProgressBar createSmoothProgressBar() {
        float d = density;
        ProgressBar pb = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        GradientDrawable track = new GradientDrawable();
        track.setCornerRadius(10 * d);
        track.setColor(Color.parseColor("#24FFFFFF"));

        // Gold -> Luminous Amber progress fill
        GradientDrawable fill = new GradientDrawable(
                GradientDrawable.Orientation.LEFT_RIGHT,
                new int[]{Color.parseColor("#D97706"), Color.parseColor("#F59E0B"), Color.parseColor("#FDE047")}
        );
        fill.setCornerRadius(10 * d);

        LayerDrawable ld = new LayerDrawable(new Drawable[]{
                track, new ClipDrawable(fill, Gravity.START, ClipDrawable.HORIZONTAL)
        });
        ld.setId(0, android.R.id.background);
        ld.setId(1, android.R.id.progress);
        pb.setProgressDrawable(ld);
        return pb;
    }

    private void animateProgressBar(ProgressBar pb, int newCount) {
        int start = pb.getProgress();
        int end = Math.min(pb.getMax(), newCount * PROGRESS_PRECISION);
        ValueAnimator anim = ValueAnimator.ofInt(start, end);
        anim.setDuration(240);
        anim.setInterpolator(new DecelerateInterpolator());
        anim.addUpdateListener(a -> pb.setProgress((int) a.getAnimatedValue()));
        anim.start();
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
        btn.setTextDirection(getLocaleTextDirection());
        btn.setPadding((int) (padH * d), (int) (padV * d), (int) (padH * d), (int) (padV * d));

        GradientDrawable bg = new GradientDrawable(
                GradientDrawable.Orientation.TL_BR, new int[]{startColor, endColor});
        bg.setCornerRadius(cornerDp * d);
        btn.setBackground(wrapWithGoldRipple(bg));
        attachTactileFeedback(btn);
        return btn;
    }

    private TextView createSecondaryDismissButton(String label) {
        float d = density;
        TextView btn = new TextView(this);
        btn.setText(label);
        btn.setTextColor(Color.parseColor("#CBD5E1"));
        btn.setTextSize(12.5f);
        btn.setTypeface(Typeface.DEFAULT_BOLD);
        btn.setGravity(Gravity.CENTER);
        btn.setTextDirection(getLocaleTextDirection());
        btn.setPadding((int) (14 * d), (int) (8 * d), (int) (14 * d), (int) (8 * d));

        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(12 * d);
        bg.setColor(Color.parseColor("#1AFFFFFF"));
        bg.setStroke(Math.max(1, Math.round(d)), Color.parseColor("#29FFFFFF"));
        btn.setBackground(wrapWithGoldRipple(bg));
        attachTactileFeedback(btn);
        return btn;
    }

    // -------------------------------------------------------------------------
    // Custom Canvas Vector Views (Zero Text Emojis or Character Symbols)
    // -------------------------------------------------------------------------

    /**
     * Warm Gold Vector Bell inside a glass circle with glowing notification dot.
     * Switches smoothly to a luminous emerald/gold vector checkmark upon completion.
     */
    private class VectorBellView extends View {
        private final float d;
        private final boolean showDot;
        private final Paint glassBgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint glassStrokePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint bellPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint clapperPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint dotGlowPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint dotCorePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint checkPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path path = new Path();
        private boolean completed = false;

        VectorBellView(float density, boolean showDot) {
            super(FloatingCapsuleService.this);
            this.d = density;
            this.showDot = showDot;

            glassBgPaint.setStyle(Paint.Style.FILL);
            glassBgPaint.setColor(Color.parseColor("#24F59E0B"));

            glassStrokePaint.setStyle(Paint.Style.STROKE);
            glassStrokePaint.setStrokeWidth(1.1f * d);
            glassStrokePaint.setColor(Color.parseColor("#55F59E0B"));

            bellPaint.setStyle(Paint.Style.STROKE);
            bellPaint.setStrokeCap(Paint.Cap.ROUND);
            bellPaint.setStrokeJoin(Paint.Join.ROUND);
            bellPaint.setStrokeWidth(1.9f * d);
            bellPaint.setColor(Color.parseColor("#F59E0B"));

            clapperPaint.setStyle(Paint.Style.STROKE);
            clapperPaint.setStrokeCap(Paint.Cap.ROUND);
            clapperPaint.setStrokeWidth(1.8f * d);
            clapperPaint.setColor(Color.parseColor("#FDE047"));

            dotGlowPaint.setStyle(Paint.Style.FILL);
            dotGlowPaint.setColor(Color.parseColor("#66FBBF24"));

            dotCorePaint.setStyle(Paint.Style.FILL);
            dotCorePaint.setColor(Color.parseColor("#FBBF24"));

            checkPaint.setStyle(Paint.Style.STROKE);
            checkPaint.setStrokeCap(Paint.Cap.ROUND);
            checkPaint.setStrokeJoin(Paint.Join.ROUND);
            checkPaint.setStrokeWidth(2.4f * d);
            checkPaint.setColor(Color.parseColor("#34D399"));
        }

        void setCompleted(boolean done) {
            this.completed = done;
            glassBgPaint.setColor(Color.parseColor(done ? "#2E10B981" : "#24F59E0B"));
            glassStrokePaint.setColor(Color.parseColor(done ? "#8834D399" : "#55F59E0B"));
            invalidate();
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float w = getWidth();
            float h = getHeight();
            float cx = w / 2f;
            float cy = h / 2f;
            float r = Math.min(w, h) / 2f - 1.5f * d;

            canvas.drawCircle(cx, cy, r, glassBgPaint);
            canvas.drawCircle(cx, cy, r, glassStrokePaint);

            if (completed) {
                path.reset();
                path.moveTo(cx - 5.5f * d, cy + 0.5f * d);
                path.lineTo(cx - 1.5f * d, cy + 4.8f * d);
                path.lineTo(cx + 6.2f * d, cy - 4.2f * d);
                canvas.drawPath(path, checkPaint);
                return;
            }

            // Sculpted rounded Bell silhouette
            float u = r * 0.54f;
            path.reset();
            path.moveTo(cx - u * 0.92f, cy + u * 0.52f);
            path.lineTo(cx - u * 0.72f, cy + u * 0.25f);
            path.cubicTo(
                    cx - u * 0.72f, cy - u * 0.45f,
                    cx - u * 0.35f, cy - u * 0.85f,
                    cx, cy - u * 0.85f
            );
            path.cubicTo(
                    cx + u * 0.35f, cy - u * 0.85f,
                    cx + u * 0.72f, cy - u * 0.45f,
                    cx + u * 0.72f, cy + u * 0.25f
            );
            path.lineTo(cx + u * 0.92f, cy + u * 0.52f);
            path.close();
            canvas.drawPath(path, bellPaint);

            // Top loop & lower clapper arc
            canvas.drawCircle(cx, cy - u * 1.02f, 1.3f * d, bellPaint);
            path.reset();
            path.moveTo(cx - 2.3f * d, cy + u * 0.78f);
            path.quadTo(cx, cy + u * 1.06f, cx + 2.3f * d, cy + u * 0.78f);
            canvas.drawPath(path, clapperPaint);

            // Glowing notification dot at top-end corner
            if (showDot) {
                float dotX = isRtl ? (cx - r * 0.62f) : (cx + r * 0.62f);
                float dotY = cy - r * 0.62f;
                canvas.drawCircle(dotX, dotY, 4.4f * d, dotGlowPaint);
                canvas.drawCircle(dotX, dotY, 2.5f * d, dotCorePaint);
            }
        }
    }

    /**
     * Crisp Vector Close X icon inside a dark glass circle with gold hairline + Ripple + Scale.
     */
    private class VectorCloseButtonView extends View {
        private final float d;
        private final Paint crossPaint = new Paint(Paint.ANTI_ALIAS_FLAG);

        VectorCloseButtonView(float density, int sizeDp, boolean warmStroke) {
            super(FloatingCapsuleService.this);
            this.d = density;

            crossPaint.setStyle(Paint.Style.STROKE);
            crossPaint.setStrokeCap(Paint.Cap.ROUND);
            crossPaint.setStrokeWidth(1.9f * d);
            crossPaint.setColor(Color.parseColor("#E2E8F0"));

            GradientDrawable bg = new GradientDrawable();
            bg.setShape(GradientDrawable.OVAL);
            bg.setColor(Color.parseColor("#D9161411"));
            bg.setStroke(Math.max(1, Math.round(1.0f * d)),
                    Color.parseColor(warmStroke ? "#4AF59E0B" : "#33FFFFFF"));

            setBackground(wrapWithGoldRipple(bg));
            attachTactileFeedback(this);
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f;
            float cy = getHeight() / 2f;
            float half = Math.min(getWidth(), getHeight()) * 0.19f;
            canvas.drawLine(cx - half, cy - half, cx + half, cy + half, crossPaint);
            canvas.drawLine(cx + half, cy - half, cx - half, cy + half, crossPaint);
        }
    }

    /**
     * Crisp Vector Minimize horizontal bar button inside dark glass circle with Ripple + Scale.
     */
    private class VectorMinimizeButtonView extends View {
        private final Paint linePaint = new Paint(Paint.ANTI_ALIAS_FLAG);

        VectorMinimizeButtonView(float density, int sizeDp) {
            super(FloatingCapsuleService.this);
            linePaint.setStyle(Paint.Style.STROKE);
            linePaint.setStrokeCap(Paint.Cap.ROUND);
            linePaint.setStrokeWidth(2.0f * density);
            linePaint.setColor(Color.parseColor("#FBBF24"));

            GradientDrawable bg = new GradientDrawable();
            bg.setShape(GradientDrawable.OVAL);
            bg.setColor(Color.parseColor("#D9161411"));
            bg.setStroke(Math.max(1, Math.round(1.0f * density)), Color.parseColor("#4AF59E0B"));

            setBackground(wrapWithGoldRipple(bg));
            attachTactileFeedback(this);
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f;
            float cy = getHeight() / 2f;
            float half = Math.min(getWidth(), getHeight()) * 0.22f;
            canvas.drawLine(cx - half, cy, cx + half, cy, linePaint);
        }
    }

    /**
     * Sculpted Vector Gem / Tasbih Emblem for the Floating Gem header.
     */
    private class VectorGemIconView extends View {
        private final float d;
        private final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint strokePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint gemOuterPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint gemInnerPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path path = new Path();

        VectorGemIconView(float density) {
            super(FloatingCapsuleService.this);
            this.d = density;

            bgPaint.setStyle(Paint.Style.FILL);
            bgPaint.setColor(Color.parseColor("#24F59E0B"));

            strokePaint.setStyle(Paint.Style.STROKE);
            strokePaint.setStrokeWidth(1.1f * d);
            strokePaint.setColor(Color.parseColor("#55F59E0B"));

            gemOuterPaint.setStyle(Paint.Style.STROKE);
            gemOuterPaint.setStrokeCap(Paint.Cap.ROUND);
            gemOuterPaint.setStrokeJoin(Paint.Join.ROUND);
            gemOuterPaint.setStrokeWidth(1.7f * d);
            gemOuterPaint.setColor(Color.parseColor("#F59E0B"));

            gemInnerPaint.setStyle(Paint.Style.STROKE);
            gemInnerPaint.setStrokeCap(Paint.Cap.ROUND);
            gemInnerPaint.setStrokeWidth(1.2f * d);
            gemInnerPaint.setColor(Color.parseColor("#FDE047"));
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f;
            float cy = getHeight() / 2f;
            float r = Math.min(getWidth(), getHeight()) / 2f - 1.5f * d;

            canvas.drawCircle(cx, cy, r, bgPaint);
            canvas.drawCircle(cx, cy, r, strokePaint);

            float gr = r * 0.56f;
            path.reset();
            path.moveTo(cx, cy - gr);
            path.lineTo(cx + gr * 0.85f, cy);
            path.lineTo(cx, cy + gr);
            path.lineTo(cx - gr * 0.85f, cy);
            path.close();
            canvas.drawPath(path, gemOuterPaint);

            // Inner facet diamond
            float ir = gr * 0.42f;
            path.reset();
            path.moveTo(cx, cy - ir);
            path.lineTo(cx + ir * 0.85f, cy);
            path.lineTo(cx, cy + ir);
            path.lineTo(cx - ir * 0.85f, cy);
            path.close();
            canvas.drawPath(path, gemInnerPaint);
        }
    }

    private class CircularRingTasbihView extends View {
        private final float d;
        private final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint progressPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint textPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint checkPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path checkPath = new Path();
        private final RectF arcRect = new RectF();
        private int count = 0;
        private int total = 5;
        private boolean done = false;

        CircularRingTasbihView(float density) {
            super(FloatingCapsuleService.this);
            this.d = density;
            bgPaint.setStyle(Paint.Style.FILL);
            trackPaint.setStyle(Paint.Style.STROKE);
            trackPaint.setColor(Color.parseColor("#29F59E0B"));
            trackPaint.setStrokeWidth(3.2f * d);

            progressPaint.setStyle(Paint.Style.STROKE);
            progressPaint.setStrokeCap(Paint.Cap.ROUND);
            progressPaint.setColor(Color.parseColor("#F59E0B"));
            progressPaint.setStrokeWidth(3.6f * d);

            textPaint.setTextAlign(Paint.Align.CENTER);
            textPaint.setTypeface(Typeface.DEFAULT_BOLD);
            textPaint.setTextSize(11 * d);

            checkPaint.setStyle(Paint.Style.STROKE);
            checkPaint.setStrokeCap(Paint.Cap.ROUND);
            checkPaint.setStrokeJoin(Paint.Join.ROUND);
            checkPaint.setStrokeWidth(2.6f * d);
            checkPaint.setColor(Color.parseColor("#141008"));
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

            bgPaint.setColor(done ? Color.parseColor("#F59E0B") : Color.parseColor("#26F59E0B"));
            canvas.drawCircle(cx, cy, r - 3 * d, bgPaint);

            arcRect.set(cx - r, cy - r, cx + r, cy + r);
            canvas.drawCircle(cx, cy, r, trackPaint);

            float sweep = Math.min(360f, (360f * count) / total);
            progressPaint.setColor(done ? Color.parseColor("#FDE047") : Color.parseColor("#F59E0B"));
            canvas.drawArc(arcRect, -90f, sweep, false, progressPaint);

            if (done) {
                checkPath.reset();
                checkPath.moveTo(cx - 5.5f * d, cy + 0.5f * d);
                checkPath.lineTo(cx - 1.5f * d, cy + 4.8f * d);
                checkPath.lineTo(cx + 6.2f * d, cy - 4.2f * d);
                canvas.drawPath(checkPath, checkPaint);
            } else {
                textPaint.setColor(Color.parseColor("#FDE047"));
                Paint.FontMetrics fm = textPaint.getFontMetrics();
                float textY = cy - (fm.ascent + fm.descent) / 2f;
                canvas.drawText(count + "/" + total, cx, textY, textPaint);
            }
        }
    }

    private class GemOrbView extends View {
        private final float d;
        private final Paint orbPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint arcPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint gemPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint checkPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint textPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path gemPath = new Path();
        private final RectF arcRect = new RectF();
        private int count = 0;
        private int total = 5;
        private boolean done = false;

        GemOrbView(float density) {
            super(FloatingCapsuleService.this);
            this.d = density;

            borderPaint.setStyle(Paint.Style.STROKE);
            borderPaint.setStrokeWidth(1.2f * d);
            borderPaint.setColor(Color.parseColor("#4DF59E0B"));

            trackPaint.setStyle(Paint.Style.STROKE);
            trackPaint.setColor(Color.parseColor("#33F59E0B"));
            trackPaint.setStrokeWidth(3 * d);

            arcPaint.setStyle(Paint.Style.STROKE);
            arcPaint.setStrokeCap(Paint.Cap.ROUND);
            arcPaint.setColor(Color.parseColor("#F59E0B"));
            arcPaint.setStrokeWidth(3.5f * d);

            gemPaint.setStyle(Paint.Style.STROKE);
            gemPaint.setStrokeCap(Paint.Cap.ROUND);
            gemPaint.setStrokeJoin(Paint.Join.ROUND);
            gemPaint.setStrokeWidth(1.8f * d);
            gemPaint.setColor(Color.parseColor("#F59E0B"));

            checkPaint.setStyle(Paint.Style.STROKE);
            checkPaint.setStrokeCap(Paint.Cap.ROUND);
            checkPaint.setStrokeJoin(Paint.Join.ROUND);
            checkPaint.setStrokeWidth(2.4f * d);
            checkPaint.setColor(Color.parseColor("#34D399"));

            textPaint.setTextAlign(Paint.Align.CENTER);
            textPaint.setTypeface(Typeface.DEFAULT_BOLD);
            textPaint.setColor(Color.parseColor("#FAFAFA"));
            textPaint.setTextSize(10 * d);
        }

        void setProgress(int c, int t, boolean completed) {
            this.count = c;
            this.total = Math.max(1, t);
            this.done = completed;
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
                    Color.parseColor("#F514120F"), Color.parseColor("#FA0B0A08"), Shader.TileMode.CLAMP));
            canvas.drawCircle(cx, cy, r - 2 * d, orbPaint);
            canvas.drawCircle(cx, cy, r - 2 * d, borderPaint);

            arcRect.set(cx - r, cy - r, cx + r, cy + r);
            canvas.drawCircle(cx, cy, r, trackPaint);
            float sweep = Math.min(360f, (360f * count) / total);
            arcPaint.setColor(done ? Color.parseColor("#FDE047") : Color.parseColor("#F59E0B"));
            canvas.drawArc(arcRect, -90f, sweep, false, arcPaint);

            if (done) {
                gemPath.reset();
                gemPath.moveTo(cx - 6f * d, cy + 1f * d);
                gemPath.lineTo(cx - 1.5f * d, cy + 5.5f * d);
                gemPath.lineTo(cx + 6.5f * d, cy - 4.5f * d);
                canvas.drawPath(gemPath, checkPaint);
            } else {
                float gy = cy - 6 * d;
                float gr = 8 * d;
                gemPath.reset();
                gemPath.moveTo(cx, gy - gr);
                gemPath.lineTo(cx + gr * 0.85f, gy);
                gemPath.lineTo(cx, gy + gr);
                gemPath.lineTo(cx - gr * 0.85f, gy);
                gemPath.close();
                canvas.drawPath(gemPath, gemPaint);
                canvas.drawText(count + "/" + total, cx, cy + 14 * d, textPaint);
            }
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
