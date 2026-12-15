package com.hisn.muslim.app;

import android.animation.TimeInterpolator;
import android.animation.ValueAnimator;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ColorFilter;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.Rect;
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
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.text.TextUtils;
import android.util.DisplayMetrics;
import android.view.Choreographer;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewTreeObserver;
import android.view.WindowManager;
import android.view.animation.AccelerateInterpolator;
import android.view.animation.AnticipateInterpolator;
import android.view.animation.DecelerateInterpolator;
import android.view.animation.LinearInterpolator;
import android.view.animation.OvershootInterpolator;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

public class FloatingCapsuleService extends Service {
    private static final String PREFS_NAME = MainActivity.PREFS_NAME;
    private static final long AUTO_DISMISS_IDLE_MS = 25000L;
    private static final long AUTO_DISMISS_COMPLETED_MS = 2200L;
    private static final int PROGRESS_PRECISION = 100;
    private static final float HOST_PAD_SIDE_DP = 28f;
    private static final float HOST_PAD_TOP_DP = 56f;
    private static final float HOST_PAD_BOT_DP = 36f;
    private static final float ORB_HOST_PAD_H_DP = 26f;
    private static final float ORB_HOST_PAD_TOP_DP = 54f;
    private static final float ORB_HOST_PAD_BOT_DP = 26f;
    private static final float ORB_BOX_DP = 86f;

    private WindowManager wm;
    private View overlayView;
    private View overlayContentView;
    private WindowManager.LayoutParams overlayParams;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private Runnable autoDismissRunnable;
    private BroadcastReceiver themeReceiver;
    private Choreographer.FrameCallback activeFrameCallback;
    private int activeSessionId = 0;
    private boolean isForegroundStarted = false;
    private boolean isPreviewMode = false;
    private int orbWindowX = -1;
    private int orbWindowY = -1;

    private boolean isClosing = false;
    private boolean wasMissed = true;
    private int currentCount = 0;
    private int targetCount = 5;
    private String activeTemplate = "dynamic-island";
    private String activeAnimation = "slide-top";
    private String activeLang = "ar";
    private String activeTitle = "الباقيات الصالحات";
    private String activeBody = "سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.";
    private boolean vibrationEnabled = true;

    // Active theme colors synced from app
    private boolean themeIsLight = false;
    private int themeCanvasColor = Color.parseColor("#0B0F13");
    private int themeSurfaceColor = Color.parseColor("#121821");
    private int themeSurfaceStrongColor = Color.parseColor("#141B24");
    private int themeTextPrimaryColor = Color.parseColor("#FAFAFA");
    private int themeTextSecondaryColor = Color.parseColor("#D4D4D8");
    private int themeAccentColor = Color.parseColor("#F59E0B");
    private int themeGoldColor = Color.parseColor("#FBBF24");
    private int themeAccentContrastColor = Color.parseColor("#141008");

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
    public void onCreate() {
        super.onCreate();
        registerThemeReceiver();
    }

    private void registerThemeReceiver() {
        if (themeReceiver != null) return;
        themeReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                boolean prevLight = themeIsLight;
                int prevCanvas = themeCanvasColor;
                int prevSurface = themeSurfaceColor;
                int prevSurfaceStrong = themeSurfaceStrongColor;
                int prevTextPrimary = themeTextPrimaryColor;
                int prevTextSecondary = themeTextSecondaryColor;
                int prevAccent = themeAccentColor;
                int prevGold = themeGoldColor;
                int prevContrast = themeAccentContrastColor;

                loadThemePalette();

                boolean paletteChanged = prevLight != themeIsLight
                        || prevCanvas != themeCanvasColor
                        || prevSurface != themeSurfaceColor
                        || prevSurfaceStrong != themeSurfaceStrongColor
                        || prevTextPrimary != themeTextPrimaryColor
                        || prevTextSecondary != themeTextSecondaryColor
                        || prevAccent != themeAccentColor
                        || prevGold != themeGoldColor
                        || prevContrast != themeAccentContrastColor;

                if (paletteChanged && !isPreviewMode && overlayView != null && !isClosing && currentCount < targetCount) {
                    if ("floating-bubble".equals(activeTemplate)) {
                        if (isGemExpanded) {
                            showExpandedGemCard(false);
                        } else {
                            showCollapsedGemOrb(false);
                        }
                    } else {
                        removeOverlayImmediate();
                        showStandardTemplate(false);
                    }
                }
            }
        };
        IntentFilter filter = new IntentFilter(MainActivity.ACTION_THEME_UPDATED);
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(themeReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(themeReceiver, filter);
        }
    }

    private int parseHexSafe(String hex, int fallback) {
        if (hex == null || hex.trim().isEmpty()) return fallback;
        try {
            return Color.parseColor(hex.trim());
        } catch (Exception ignored) {
            return fallback;
        }
    }

    private int withAlpha(int color, int alpha) {
        return Color.argb(
                Math.max(0, Math.min(255, alpha)),
                Color.red(color),
                Color.green(color),
                Color.blue(color)
        );
    }

    private int blendColor(int c1, int c2, float ratio) {
        float inv = 1f - ratio;
        int r = Math.round(Color.red(c1) * inv + Color.red(c2) * ratio);
        int g = Math.round(Color.green(c1) * inv + Color.green(c2) * ratio);
        int b = Math.round(Color.blue(c1) * inv + Color.blue(c2) * ratio);
        return Color.rgb(r, g, b);
    }

    private void loadThemePalette() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        themeIsLight = prefs.getBoolean("theme_is_light", false);
        themeCanvasColor = parseHexSafe(prefs.getString("theme_canvas", "#0B0F13"), Color.parseColor("#0B0F13"));
        themeSurfaceColor = parseHexSafe(prefs.getString("theme_surface", "#121821"), Color.parseColor("#121821"));
        themeSurfaceStrongColor = parseHexSafe(prefs.getString("theme_surface_strong", "#141B24"), Color.parseColor("#141B24"));
        themeTextPrimaryColor = parseHexSafe(prefs.getString("theme_text_primary", "#FAFAFA"), Color.parseColor("#FAFAFA"));
        themeTextSecondaryColor = parseHexSafe(prefs.getString("theme_text_secondary", "#D4D4D8"), Color.parseColor("#D4D4D8"));
        themeAccentColor = parseHexSafe(prefs.getString("theme_accent", "#F59E0B"), Color.parseColor("#F59E0B"));
        themeGoldColor = parseHexSafe(prefs.getString("theme_gold", "#FBBF24"), Color.parseColor("#FBBF24"));
        themeAccentContrastColor = parseHexSafe(prefs.getString("theme_accent_contrast", "#141008"), Color.parseColor("#141008"));
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        activeSessionId++;
        stopActiveMotionAnimation();
        handler.removeCallbacksAndMessages(null);
        removeOverlayImmediate();

        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        DisplayMetrics dm = getResources().getDisplayMetrics();
        density = dm.density;
        screenWidth = dm.widthPixels;
        screenHeight = dm.heightPixels;

        loadThemePalette();

        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        boolean showOnLock = prefs.getBoolean("hisn_show_on_lockscreen_v1", true);
        boolean isPreview = intent != null && intent.getBooleanExtra("isPreview", false);
        long previewAutoCloseMs = intent != null ? intent.getLongExtra("previewAutoCloseMs", 0L) : 0L;
        isPreviewMode = isPreview;

        if (!isPreview && showOnLock) {
            try {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null && !pm.isInteractive()) {
                    PowerManager.WakeLock wakeLock = pm.newWakeLock(
                            PowerManager.FULL_WAKE_LOCK |
                            PowerManager.ACQUIRE_CAUSES_WAKEUP |
                            PowerManager.ON_AFTER_RELEASE,
                            "HisnMuslim:CapsuleWakeLock"
                    );
                    wakeLock.acquire(10000L);
                }
            } catch (Exception ignored) {}
        }

        vibrationEnabled = prefs.getBoolean("vibration_enabled", true);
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

        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.cancel(9911);
        }

        boolean requireForeground = intent != null && intent.getBooleanExtra("requireForeground", false);
        if (requireForeground && !isForegroundStarted) {
            startFgNotif();
            isForegroundStarted = true;
        }

        activeTitle = !TextUtils.isEmpty(extraTitle) ? extraTitle : getDefaultTitle(activeLang);
        activeBody = !TextUtils.isEmpty(extraBody)
                ? extraBody
                : "سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.";
        targetCount = extraTarget > 0 ? extraTarget : 5;

        currentCount = 0;
        isClosing = false;
        wasMissed = !isPreview;
        isGemExpanded = false;
        orbWindowX = -1;
        orbWindowY = -1;

        autoDismissRunnable = this::closeWithAnimation;

        if ("floating-bubble".equals(activeTemplate)) {
            showCollapsedGemOrb(true);
        } else {
            showStandardTemplate(true);
        }

        vibrate(isPreview ? 14 : 24);
        boolean soundHandled = intent != null && intent.getBooleanExtra("soundHandled", false);
        String extraSoundId = intent != null ? intent.getStringExtra("soundId") : null;
        if (!soundHandled) {
            if (!TextUtils.isEmpty(extraSoundId)) {
                AlertSoundPlayer.playSound(this, extraSoundId);
            } else {
                AlertSoundPlayer.playConfigured(this);
            }
        }
        scheduleIdleDismiss(previewAutoCloseMs > 0L ? previewAutoCloseMs : AUTO_DISMISS_IDLE_MS);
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

    private int getStatusBarTopInsetPx() {
        int resId = getResources().getIdentifier("status_bar_height", "dimen", "android");
        int px = resId > 0 ? getResources().getDimensionPixelSize(resId) : Math.round(28 * density);
        return Math.max(0, Math.min(px, Math.round(56 * density)));
    }

    private WindowManager.LayoutParams createBaseParams(int widthPx, int gravity, int xPx, int yPx) {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        boolean showOnLock = prefs.getBoolean("hisn_show_on_lockscreen_v1", true);

        int flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS;
        if (showOnLock) {
            flags |= WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                    | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                    | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON;
        }

        WindowManager.LayoutParams p = new WindowManager.LayoutParams(
                widthPx,
                WindowManager.LayoutParams.WRAP_CONTENT,
                getWindowType(),
                flags,
                PixelFormat.TRANSLUCENT
        );
        if (Build.VERSION.SDK_INT >= 28) {
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        p.gravity = gravity;
        p.x = xPx;
        p.y = yPx;
        return p;
    }

    private FrameLayout wrapInAnimationHost(
            View content, int contentWidthPx, int padLeft, int padTop, int padRight, int padBottom) {
        FrameLayout host = new FrameLayout(this);
        host.setClipChildren(false);
        host.setClipToPadding(false);
        host.setPadding(padLeft, padTop, padRight, padBottom);
        host.addView(content, new FrameLayout.LayoutParams(
                contentWidthPx, FrameLayout.LayoutParams.WRAP_CONTENT));
        return host;
    }

    private void attachOverlayAndAnimateEntry(boolean playEntryAnim) {
        applyLanguageDirection(overlayView);
        final View animTarget = overlayContentView != null ? overlayContentView : overlayView;
        final int sessionId = activeSessionId;
        if (animTarget != null) {
            if (playEntryAnim) {
                animTarget.setAlpha(0f);
                animTarget.getViewTreeObserver().addOnPreDrawListener(new ViewTreeObserver.OnPreDrawListener() {
                    @Override
                    public boolean onPreDraw() {
                        animTarget.getViewTreeObserver().removeOnPreDrawListener(this);
                        if (sessionId != activeSessionId || isClosing) {
                            return true;
                        }
                        if (animTarget.getWidth() > 0 && animTarget.getHeight() > 0) {
                            animTarget.setPivotX(animTarget.getWidth() / 2f);
                            animTarget.setPivotY(animTarget.getHeight() / 2f);
                        }
                        animateEntry(animTarget, sessionId);
                        return true;
                    }
                });
            } else {
                animTarget.setAlpha(1f);
            }
        }
        wm.addView(overlayView, overlayParams);
    }

    private void showStandardTemplate(boolean playEntryAnim) {
        float d = density;
        int padSide = Math.round(HOST_PAD_SIDE_DP * d);
        int padTop = Math.round(HOST_PAD_TOP_DP * d);
        int padBot = Math.round(HOST_PAD_BOT_DP * d);
        int topInset = getStatusBarTopInsetPx();
        int maxCardWidth = Math.min((int) (screenWidth * 0.92f), (int) (460 * d));
        View content;

        switch (activeTemplate) {
            case "glass-card":
                int glassWidth = Math.min((int) (screenWidth * 0.92f), (int) (480 * d));
                content = buildGlassCard();
                overlayContentView = content;
                overlayView = wrapInAnimationHost(content, glassWidth, padSide, padTop, padSide, padBot);
                overlayParams = createBaseParams(
                        glassWidth + padSide * 2,
                        Gravity.TOP | Gravity.CENTER_HORIZONTAL,
                        0,
                        topInset + (int) (14 * d) - padTop
                );
                break;

            case "side-ribbon":
                int dockWidth = Math.min((int) (screenWidth * 0.92f), (int) (368 * d));
                content = buildSideRibbonDock();
                overlayContentView = content;
                overlayView = wrapInAnimationHost(content, dockWidth, padSide, padTop, padSide, padBot);
                overlayParams = createBaseParams(
                        dockWidth + padSide * 2,
                        Gravity.TOP | (isRtl ? Gravity.RIGHT : Gravity.LEFT),
                        (int) (12 * d) - padSide,
                        Math.max((int) (64 * d), topInset + (int) (40 * d)) - padTop
                );
                break;

            case "dynamic-island":
            default:
                content = buildSmartCapsule();
                overlayContentView = content;
                overlayView = wrapInAnimationHost(content, maxCardWidth, padSide, padTop, padSide, padBot);
                overlayParams = createBaseParams(
                        maxCardWidth + padSide * 2,
                        Gravity.TOP | Gravity.CENTER_HORIZONTAL,
                        0,
                        topInset + (int) (10 * d) - padTop
                );
                break;
        }

        attachOverlayAndAnimateEntry(playEntryAnim);
    }

    // -------------------------------------------------------------------------
    // Shared Translucent Frosted Glass + Dynamic Theme + Islamic Pattern
    // -------------------------------------------------------------------------
    private Drawable createLuxuryGlassBackground(float cornerRadiusDp) {
        return new IslamicGeometricGlassDrawable(
                cornerRadiusDp,
                density,
                themeSurfaceStrongColor,
                themeCanvasColor,
                themeAccentColor,
                themeIsLight
        );
    }

    private Drawable wrapWithGoldRipple(Drawable contentBg) {
        return wrapWithRipple(contentBg, withAlpha(themeGoldColor, 0x66));
    }

    private Drawable wrapWithLightGoldRipple(Drawable contentBg) {
        return wrapWithRipple(contentBg, withAlpha(themeTextSecondaryColor, 0x44));
    }

    private Drawable wrapWithRipple(Drawable contentBg, int rippleColor) {
        if (Build.VERSION.SDK_INT >= 21) {
            return new RippleDrawable(
                    ColorStateList.valueOf(rippleColor),
                    contentBg,
                    null
            );
        }
        return contentBg;
    }

    /**
     * Translucent frosted glass surface synced to active theme colors with 1.2dp luminous border
     * and subtle Islamic Rub el Hizb + geometric arch filigree behind text.
     */
    private static class IslamicGeometricGlassDrawable extends Drawable {
        private final float cornerRadiusPx;
        private final float d;
        private final int topSurfaceColor;
        private final int bottomCanvasColor;
        private final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint patternPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint archPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path clipPath = new Path();
        private final RectF boundsF = new RectF();
        private final RectF arcF = new RectF();

        IslamicGeometricGlassDrawable(
                float cornerRadiusDp,
                float density,
                int surfaceColor,
                int canvasColor,
                int accentColor,
                boolean isLight
        ) {
            this.d = density;
            this.cornerRadiusPx = cornerRadiusDp * density;

            int bgAlphaTop = isLight ? 0xF5 : 0xEE;
            int bgAlphaBot = isLight ? 0xF0 : 0xEA;
            this.topSurfaceColor = Color.argb(bgAlphaTop, Color.red(surfaceColor), Color.green(surfaceColor), Color.blue(surfaceColor));
            this.bottomCanvasColor = Color.argb(bgAlphaBot, Color.red(canvasColor), Color.green(canvasColor), Color.blue(canvasColor));

            bgPaint.setStyle(Paint.Style.FILL);

            int patAlpha = isLight ? 24 : 19;
            int archAlpha = isLight ? 20 : 16;
            patternPaint.setStyle(Paint.Style.STROKE);
            patternPaint.setStrokeWidth(0.85f * density);
            patternPaint.setColor(Color.argb(patAlpha, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor)));

            archPaint.setStyle(Paint.Style.STROKE);
            archPaint.setStrokeWidth(0.75f * density);
            archPaint.setColor(Color.argb(archAlpha, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor)));

            borderPaint.setStyle(Paint.Style.STROKE);
            borderPaint.setStrokeWidth(1.2f * density);
            borderPaint.setColor(Color.argb(isLight ? 0x80 : 0x66, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor)));
        }

        @Override
        protected void onBoundsChange(Rect bounds) {
            super.onBoundsChange(bounds);
            boundsF.set(bounds);
            float inset = 0.6f * d;
            boundsF.inset(inset, inset);
            float radius = Math.min(cornerRadiusPx, Math.min(boundsF.width(), boundsF.height()) / 2f);
            clipPath.reset();
            clipPath.addRoundRect(boundsF, radius, radius, Path.Direction.CW);

            bgPaint.setShader(new LinearGradient(
                    boundsF.left, boundsF.top, boundsF.right, boundsF.bottom,
                    topSurfaceColor,
                    bottomCanvasColor,
                    Shader.TileMode.CLAMP
            ));
        }

        private void drawRubElHizb(Canvas canvas, float cx, float cy, float size) {
            float half = size * 0.5f;
            canvas.drawRect(cx - half, cy - half, cx + half, cy + half, patternPaint);

            canvas.save();
            canvas.rotate(45f, cx, cy);
            canvas.drawRect(cx - half, cy - half, cx + half, cy + half, patternPaint);
            canvas.restore();

            canvas.drawCircle(cx, cy, half * 0.42f, archPaint);
        }

        @Override
        public void draw(Canvas canvas) {
            if (boundsF.isEmpty()) return;

            canvas.drawPath(clipPath, bgPaint);

            canvas.save();
            canvas.clipPath(clipPath);

            float w = boundsF.width();
            float h = boundsF.height();
            float cx = boundsF.centerX();
            float cy = boundsF.centerY();

            float archStep = 58f * d;
            for (float x = boundsF.left - archStep * 0.5f; x <= boundsF.right + archStep; x += archStep) {
                arcF.set(x - archStep * 0.65f, boundsF.top - 10f * d, x + archStep * 0.65f, boundsF.bottom + 10f * d);
                canvas.drawArc(arcF, 0f, 360f, false, archPaint);
            }

            float starSize = Math.min(44f * d, Math.max(24f * d, h * 0.62f));
            drawRubElHizb(canvas, cx, cy, starSize);
            if (w > 180f * d) {
                drawRubElHizb(canvas, boundsF.left + 26f * d, cy, starSize * 0.78f);
                drawRubElHizb(canvas, boundsF.right - 26f * d, cy, starSize * 0.78f);
            }

            canvas.restore();
            canvas.drawPath(clipPath, borderPaint);
        }

        @Override
        public void setAlpha(int alpha) {
            bgPaint.setAlpha(alpha);
            borderPaint.setAlpha(alpha);
            invalidateSelf();
        }

        @Override
        public void setColorFilter(ColorFilter colorFilter) {
            bgPaint.setColorFilter(colorFilter);
            borderPaint.setColorFilter(colorFilter);
            invalidateSelf();
        }

        @Override
        public int getOpacity() {
            return PixelFormat.TRANSLUCENT;
        }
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
            return false;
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

        VectorBellView bellBadge = new VectorBellView(d, true);
        LinearLayout.LayoutParams bellP = new LinearLayout.LayoutParams((int) (44 * d), (int) (44 * d));
        bellP.setMarginEnd((int) (8 * d));
        capsule.addView(bellBadge, bellP);

        LinearLayout centerCol = new LinearLayout(this);
        centerCol.setOrientation(LinearLayout.VERTICAL);
        centerCol.setGravity(Gravity.START);

        TextView metaTv = new TextView(this);
        metaTv.setText(activeTitle + " · " + currentCount + " / " + targetCount);
        metaTv.setTextColor(themeGoldColor);
        metaTv.setTextSize(11);
        metaTv.setTypeface(Typeface.DEFAULT_BOLD);
        metaTv.setMaxLines(1);
        metaTv.setEllipsize(TextUtils.TruncateAt.END);
        metaTv.setTextDirection(getLocaleTextDirection());
        centerCol.addView(metaTv);

        TextView dhikrTv = new TextView(this);
        dhikrTv.setText(activeBody);
        dhikrTv.setTextColor(themeTextPrimaryColor);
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

        TextView tapBtn = createGradientPillButton(
                labelTasbihNow,
                999f,
                13f,
                8f,
                12f,
                themeAccentColor,
                themeGoldColor,
                themeAccentContrastColor
        );
        LinearLayout.LayoutParams tapP = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        tapP.setMarginEnd((int) (6 * d));
        capsule.addView(tapBtn, tapP);

        VectorCloseButtonView closeBtn = new VectorCloseButtonView(d, 34, true);
        capsule.addView(closeBtn, new LinearLayout.LayoutParams((int) (34 * d), (int) (34 * d)));

        closeBtn.setOnClickListener(v -> closeManually());
        tapBtn.setOnClickListener(v -> {
            if (currentCount >= targetCount) return;
            bellBadge.triggerTapPulse();
            recordTapIncrement();
            animateProgressBar(progBar, currentCount);
            if (currentCount >= targetCount) {
                wasMissed = false;
                bellBadge.setCompleted(true);
                metaTv.setTextColor(Color.parseColor("#34D399"));
                metaTv.setText(activeTitle + " · " + currentCount + " / " + targetCount);
                dhikrTv.setText(labelCompleted);
                dhikrTv.setTextDirection(getLocaleTextDirection());
                dhikrTv.setTextColor(themeGoldColor);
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

        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);

        VectorBellView bellBox = new VectorBellView(d, true);
        LinearLayout.LayoutParams bellP = new LinearLayout.LayoutParams((int) (42 * d), (int) (42 * d));
        bellP.setMarginEnd((int) (10 * d));
        topRow.addView(bellBox, bellP);

        LinearLayout titleCol = new LinearLayout(this);
        titleCol.setOrientation(LinearLayout.VERTICAL);
        titleCol.setGravity(Gravity.START);

        TextView titleTv = new TextView(this);
        titleTv.setText(activeTitle);
        titleTv.setTextColor(themeGoldColor);
        titleTv.setTextSize(13);
        titleTv.setTypeface(Typeface.DEFAULT_BOLD);
        titleTv.setTextDirection(getLocaleTextDirection());
        titleCol.addView(titleTv);

        TextView subTv = new TextView(this);
        subTv.setText(labelTarget + ": " + currentCount + " / " + targetCount);
        subTv.setTextColor(themeTextSecondaryColor);
        subTv.setTextSize(11);
        subTv.setTextDirection(getLocaleTextDirection());
        titleCol.addView(subTv);

        topRow.addView(titleCol, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        VectorCloseButtonView closeX = new VectorCloseButtonView(d, 34, true);
        topRow.addView(closeX, new LinearLayout.LayoutParams((int) (34 * d), (int) (34 * d)));
        card.addView(topRow);

        TextView dhikrTv = new TextView(this);
        dhikrTv.setText(activeBody);
        dhikrTv.setTextColor(themeTextPrimaryColor);
        dhikrTv.setTextSize(17.5f);
        dhikrTv.setTypeface(Typeface.DEFAULT_BOLD);
        dhikrTv.setGravity(Gravity.CENTER);
        dhikrTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        dhikrTv.setLineSpacing(0, 1.25f);
        dhikrTv.setPadding((int) (4 * d), (int) (14 * d), (int) (4 * d), (int) (14 * d));
        card.addView(dhikrTv);

        ProgressBar progBar = createSmoothProgressBar();
        progBar.setMax(targetCount * PROGRESS_PRECISION);
        progBar.setProgress(currentCount * PROGRESS_PRECISION);
        LinearLayout.LayoutParams pbP = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, (int) (5.5f * d));
        pbP.setMargins(0, 0, 0, (int) (14 * d));
        card.addView(progBar, pbP);

        LinearLayout botRow = new LinearLayout(this);
        botRow.setOrientation(LinearLayout.HORIZONTAL);
        botRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView tapBtn = createGradientPillButton(
                labelTasbihNow + " (" + currentCount + " / " + targetCount + ")",
                14f,
                16f,
                9f,
                12.5f,
                themeAccentColor,
                themeGoldColor,
                themeAccentContrastColor
        );
        botRow.addView(tapBtn);

        botRow.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1f));

        TextView closeTextBtn = createSecondaryDismissButton(labelClose);
        botRow.addView(closeTextBtn);

        card.addView(botRow);

        closeX.setOnClickListener(v -> closeManually());
        closeTextBtn.setOnClickListener(v -> closeManually());
        tapBtn.setOnClickListener(v -> {
            if (currentCount >= targetCount) return;
            bellBox.triggerTapPulse();
            recordTapIncrement();
            animateProgressBar(progBar, currentCount);
            subTv.setText(labelTarget + ": " + currentCount + " / " + targetCount);
            if (currentCount >= targetCount) {
                wasMissed = false;
                bellBox.setCompleted(true);
                dhikrTv.setText(labelCompleted);
                dhikrTv.setTextDirection(getLocaleTextDirection());
                dhikrTv.setTextColor(themeGoldColor);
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

        LinearLayout bodyCol = new LinearLayout(this);
        bodyCol.setOrientation(LinearLayout.VERTICAL);

        LinearLayout headerRow = new LinearLayout(this);
        headerRow.setOrientation(LinearLayout.HORIZONTAL);
        headerRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView catTv = new TextView(this);
        catTv.setText(activeTitle);
        catTv.setTextColor(themeGoldColor);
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
        dhikrTv.setTextColor(themeTextPrimaryColor);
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

        closeX.setOnClickListener(v -> closeManually());
        ringBtn.setOnClickListener(v -> {
            if (currentCount >= targetCount) return;
            ringBtn.triggerTapPulse();
            recordTapIncrement();
            animateProgressBar(progBar, currentCount);
            if (currentCount >= targetCount) {
                wasMissed = false;
                ringBtn.setState(currentCount, targetCount, true);
                dhikrTv.setText(labelCompleted);
                dhikrTv.setTextDirection(getLocaleTextDirection());
                dhikrTv.setTextColor(themeGoldColor);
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
        int boxSize = (int) (ORB_BOX_DP * d);
        int orbPadH = Math.round(ORB_HOST_PAD_H_DP * d);
        int orbPadTop = Math.round(ORB_HOST_PAD_TOP_DP * d);
        int orbPadBot = Math.round(ORB_HOST_PAD_BOT_DP * d);

        FrameLayout container = new FrameLayout(this);
        container.setClipChildren(false);
        container.setClipToPadding(false);
        GemOrbView orbView = new GemOrbView(d);
        orbView.setProgress(currentCount, targetCount, currentCount >= targetCount);
        GradientDrawable orbMask = new GradientDrawable();
        orbMask.setShape(GradientDrawable.OVAL);
        orbMask.setColor(Color.TRANSPARENT);
        orbView.setBackground(wrapWithGoldRipple(orbMask));

        FrameLayout.LayoutParams orbP = new FrameLayout.LayoutParams((int) (76 * d), (int) (76 * d));
        orbP.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;
        container.addView(orbView, orbP);

        VectorCloseButtonView dismissChip = new VectorCloseButtonView(d, 24, true);
        FrameLayout.LayoutParams chipP = new FrameLayout.LayoutParams((int) (24 * d), (int) (24 * d));
        chipP.gravity = Gravity.TOP | (isRtl ? Gravity.LEFT : Gravity.RIGHT);
        container.addView(dismissChip, chipP);

        dismissChip.setOnClickListener(v -> closeManually());

        if (orbWindowX < 0 || orbWindowY < 0) {
            orbWindowX = isRtl
                    ? (screenWidth - boxSize - (int) (14 * d))
                    : (int) (14 * d);
            orbWindowY = Math.max((int) (120 * d), screenHeight - (int) (185 * d));
        }

        FrameLayout host = new FrameLayout(this);
        host.setClipChildren(false);
        host.setClipToPadding(false);
        host.setPadding(orbPadH, orbPadTop, orbPadH, orbPadBot);
        host.addView(container, new FrameLayout.LayoutParams(boxSize, boxSize));

        overlayContentView = container;
        overlayView = host;
        overlayParams = createBaseParams(
                boxSize + orbPadH * 2,
                Gravity.TOP | Gravity.LEFT,
                orbWindowX - orbPadH,
                orbWindowY - orbPadTop
        );
        overlayParams.height = boxSize + orbPadTop + orbPadBot;

        if (playEntryAnim) {
            attachOverlayAndAnimateEntry(true);
        } else {
            final int sessionId = activeSessionId;
            applyLanguageDirection(overlayView);
            container.setAlpha(0f);
            container.getViewTreeObserver().addOnPreDrawListener(new ViewTreeObserver.OnPreDrawListener() {
                @Override
                public boolean onPreDraw() {
                    container.getViewTreeObserver().removeOnPreDrawListener(this);
                    if (sessionId != activeSessionId || isClosing) {
                        return true;
                    }
                    container.setPivotX(container.getWidth() / 2f);
                    container.setPivotY(container.getHeight() / 2f);
                    runFrameAnimation(
                            container,
                            sessionId,
                            220L,
                            new DecelerateInterpolator(),
                            (rawT, easedT) -> {
                                float scale = 0.86f + 0.14f * easedT;
                                container.setAlpha(Math.max(0f, Math.min(1f, easedT)));
                                container.setTranslationY(0f);
                                container.setScaleX(scale);
                                container.setScaleY(scale);
                            },
                            true,
                            null
                    );
                    return true;
                }
            });
            wm.addView(overlayView, overlayParams);
        }

        final int touchSlop = ViewConfiguration.get(this).getScaledTouchSlop();
        orbView.setOnTouchListener(new View.OnTouchListener() {
            private float downRawX, downRawY;
            private int startOrbX, startOrbY;
            private boolean dragging = false;

            @Override
            public boolean onTouch(View v, MotionEvent event) {
                switch (event.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        downRawX = event.getRawX();
                        downRawY = event.getRawY();
                        startOrbX = orbWindowX;
                        startOrbY = orbWindowY;
                        dragging = false;
                        orbView.triggerTapBurst();
                        v.animate().scaleX(0.95f).scaleY(0.95f).setDuration(80)
                                .setInterpolator(new DecelerateInterpolator()).start();
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        float dx = event.getRawX() - downRawX;
                        float dy = event.getRawY() - downRawY;
                        if (!dragging && (Math.abs(dx) > touchSlop || Math.abs(dy) > touchSlop)) {
                            dragging = true;
                        }
                        if (dragging) {
                            orbWindowX = Math.max(0, Math.min(screenWidth - boxSize, (int) (startOrbX + dx)));
                            orbWindowY = Math.max((int) (24 * d), Math.min(screenHeight - boxSize - (int) (24 * d), (int) (startOrbY + dy)));
                            overlayParams.x = orbWindowX - orbPadH;
                            overlayParams.y = orbWindowY - orbPadTop;
                            try {
                                wm.updateViewLayout(overlayView, overlayParams);
                            } catch (Exception ignored) {
                            }
                        }
                        return true;
                    case MotionEvent.ACTION_UP:
                    case MotionEvent.ACTION_CANCEL:
                        v.animate().scaleX(1f).scaleY(1f).setDuration(190)
                                .setInterpolator(new OvershootInterpolator(1.35f)).start();
                        if (!dragging && event.getActionMasked() == MotionEvent.ACTION_UP) {
                            orbView.triggerTapBurst();
                            showExpandedGemCard(true);
                        } else if (dragging) {
                            int targetOrbX = (orbWindowX + boxSize / 2 < screenWidth / 2)
                                    ? (int) (14 * d)
                                    : (screenWidth - boxSize - (int) (14 * d));
                            ValueAnimator snap = ValueAnimator.ofInt(orbWindowX, targetOrbX);
                            snap.setDuration(260);
                            snap.setInterpolator(new DecelerateInterpolator());
                            snap.addUpdateListener(anim -> {
                                if (overlayView == null || isClosing) return;
                                orbWindowX = (int) anim.getAnimatedValue();
                                overlayParams.x = orbWindowX - orbPadH;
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

    private void showExpandedGemCard(boolean playEntryAnim) {
        removeOverlayImmediate();
        isGemExpanded = true;

        float d = density;
        int padSide = Math.round(HOST_PAD_SIDE_DP * d);
        int padTop = Math.round(HOST_PAD_TOP_DP * d);
        int padBot = Math.round(HOST_PAD_BOT_DP * d);
        int cardW = Math.min((int) (screenWidth * 0.92f), (int) (368 * d));
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setPadding((int) (15 * d), (int) (14 * d), (int) (15 * d), (int) (14 * d));
        if (Build.VERSION.SDK_INT >= 21) card.setElevation(24 * d);
        card.setBackground(createLuxuryGlassBackground(24f));

        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);

        VectorGemIconView gemIcon = new VectorGemIconView(d);
        LinearLayout.LayoutParams gemP = new LinearLayout.LayoutParams((int) (36 * d), (int) (36 * d));
        gemP.setMarginEnd((int) (8 * d));
        topRow.addView(gemIcon, gemP);

        TextView titleTv = new TextView(this);
        titleTv.setText(activeTitle);
        titleTv.setTextColor(themeGoldColor);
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

        TextView dhikrTv = new TextView(this);
        dhikrTv.setText(activeBody);
        dhikrTv.setTextColor(themeTextPrimaryColor);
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

        LinearLayout botRow = new LinearLayout(this);
        botRow.setOrientation(LinearLayout.HORIZONTAL);
        botRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView tapBtn = createGradientPillButton(
                labelTasbihNow + " (" + currentCount + " / " + targetCount + ")",
                14f,
                15f,
                8.5f,
                12f,
                themeAccentColor,
                themeGoldColor,
                themeAccentContrastColor
        );
        botRow.addView(tapBtn);

        botRow.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1f));

        TextView closeTextBtn = createSecondaryDismissButton(labelClose);
        botRow.addView(closeTextBtn);

        card.addView(botRow);

        minimizeBtn.setOnClickListener(v -> showCollapsedGemOrb(false));
        closeX.setOnClickListener(v -> closeManually());
        closeTextBtn.setOnClickListener(v -> closeManually());
        tapBtn.setOnClickListener(v -> {
            if (currentCount >= targetCount) return;
            gemIcon.triggerTapBurst();
            recordTapIncrement();
            animateProgressBar(progBar, currentCount);
            if (currentCount >= targetCount) {
                wasMissed = false;
                dhikrTv.setText(labelCompleted);
                dhikrTv.setTextDirection(getLocaleTextDirection());
                dhikrTv.setTextColor(themeGoldColor);
                botRow.setVisibility(View.GONE);
                scheduleCompletedDismiss();
            } else {
                tapBtn.setText(labelTasbihNow + " (" + currentCount + " / " + targetCount + ")");
                scheduleIdleDismiss(AUTO_DISMISS_IDLE_MS);
            }
        });

        int refOrbY = orbWindowY >= 0 ? orbWindowY : (int) (screenHeight * 0.45f);
        int clampedY = Math.max((int) (56 * d), Math.min(refOrbY - (int) (80 * d), screenHeight - (int) (320 * d)));
        overlayContentView = card;
        overlayView = wrapInAnimationHost(card, cardW, padSide, padTop, padSide, padBot);
        overlayParams = createBaseParams(cardW + padSide * 2, Gravity.TOP | Gravity.CENTER_HORIZONTAL, 0, clampedY - padTop);
        attachOverlayAndAnimateEntry(playEntryAnim);
        scheduleIdleDismiss(AUTO_DISMISS_IDLE_MS);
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

    private interface MotionStep {
        void onFrame(float rawT, float easedT);
    }

    private void stopActiveMotionAnimation() {
        if (activeFrameCallback != null) {
            Choreographer.getInstance().removeFrameCallback(activeFrameCallback);
            activeFrameCallback = null;
        }
    }

    private void runFrameAnimation(
            final View target,
            final int sessionId,
            final long durationMs,
            final TimeInterpolator interpolator,
            final MotionStep step,
            final boolean resetLayerOnEnd,
            final Runnable onFinish
    ) {
        stopActiveMotionAnimation();
        if (target == null) return;
        target.animate().cancel();
        target.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        step.onFrame(0f, interpolator.getInterpolation(0f));

        final long startNanos = System.nanoTime();
        final float durationNanos = Math.max(1L, durationMs) * 1_000_000f;

        activeFrameCallback = new Choreographer.FrameCallback() {
            @Override
            public void doFrame(long frameTimeNanos) {
                if (sessionId != activeSessionId || overlayView == null) {
                    activeFrameCallback = null;
                    return;
                }
                float rawT = Math.max(0f, Math.min(1f, (frameTimeNanos - startNanos) / durationNanos));
                float easedT = interpolator.getInterpolation(rawT);
                step.onFrame(rawT, easedT);

                if (rawT < 1f) {
                    Choreographer.getInstance().postFrameCallback(this);
                } else {
                    activeFrameCallback = null;
                    if (resetLayerOnEnd && target.isAttachedToWindow()) {
                        target.setLayerType(View.LAYER_TYPE_NONE, null);
                    }
                    if (onFinish != null) {
                        onFinish.run();
                    }
                }
            }
        };
        Choreographer.getInstance().postFrameCallback(activeFrameCallback);
    }

    private void animateEntry(final View v, final int sessionId) {
        if (v == null) return;
        final float d = density;
        if (v.getWidth() > 0 && v.getHeight() > 0) {
            v.setPivotX(v.getWidth() / 2f);
            v.setPivotY(v.getHeight() / 2f);
        }

        switch (activeAnimation) {
            case "glow-fade":
                runFrameAnimation(
                        v,
                        sessionId,
                        360L,
                        new DecelerateInterpolator(1.7f),
                        (rawT, easedT) -> {
                            float alpha = Math.max(0f, Math.min(1f, easedT * 1.12f));
                            float scale = rawT < 0.65f
                                    ? 0.88f + (1.035f - 0.88f) * Math.min(1f, rawT / 0.65f)
                                    : 1.035f - (1.035f - 1.0f) * ((rawT - 0.65f) / 0.35f);
                            v.setAlpha(alpha);
                            v.setTranslationY(0f);
                            v.setScaleX(scale);
                            v.setScaleY(scale);
                        },
                        true,
                        null
                );
                break;

            case "elastic-bounce":
                runFrameAnimation(
                        v,
                        sessionId,
                        460L,
                        new OvershootInterpolator(1.6f),
                        (rawT, easedT) -> {
                            float alpha = Math.max(0f, Math.min(1f, rawT * 2.2f));
                            float scale = 0.80f + 0.20f * easedT;
                            v.setAlpha(alpha);
                            v.setTranslationY((-44f * d) * (1f - easedT));
                            v.setScaleX(scale);
                            v.setScaleY(scale);
                        },
                        true,
                        null
                );
                break;

            case "center-expand":
                runFrameAnimation(
                        v,
                        sessionId,
                        300L,
                        new DecelerateInterpolator(2.1f),
                        (rawT, easedT) -> {
                            float alpha = Math.max(0f, Math.min(1f, easedT));
                            float scale = 0.66f + 0.34f * easedT;
                            v.setAlpha(alpha);
                            v.setTranslationY(0f);
                            v.setScaleX(scale);
                            v.setScaleY(scale);
                        },
                        true,
                        null
                );
                break;

            case "slide-top":
            default:
                runFrameAnimation(
                        v,
                        sessionId,
                        300L,
                        new DecelerateInterpolator(2.1f),
                        (rawT, easedT) -> {
                            float alpha = Math.max(0f, Math.min(1f, easedT));
                            float scale = 0.96f + 0.04f * easedT;
                            v.setAlpha(alpha);
                            v.setTranslationY((-42f * d) * (1f - easedT));
                            v.setScaleX(scale);
                            v.setScaleY(scale);
                        },
                        true,
                        null
                );
                break;
        }
    }

    private void closeManually() {
        wasMissed = false;
        closeWithAnimation();
    }

    private void postMissedNotification() {
        try {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (nm == null) return;

            String channelId = "hisn_missed_reminders";
            if (Build.VERSION.SDK_INT >= 26) {
                NotificationChannel channel = new NotificationChannel(
                        channelId,
                        "تذكيرات فائتة (حِصْنُ الْمُسْلِمِ)",
                        NotificationManager.IMPORTANCE_HIGH
                );
                channel.setDescription("التذكيرات التي لم يتم التفاعل معها");
                nm.createNotificationChannel(channel);
            }

            Intent intent = new Intent(this, FloatingCapsuleService.class);
            intent.setPackage(getPackageName());
            intent.putExtra("template", activeTemplate);
            intent.putExtra("animation", activeAnimation);
            intent.putExtra("title", activeTitle);
            intent.putExtra("body", activeBody);
            intent.putExtra("target", targetCount);
            intent.putExtra("lang", activeLang);

            int requestCode = (int) (System.currentTimeMillis() & 0x7fffffff);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 23) {
                flags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent pi;
            if (Build.VERSION.SDK_INT >= 26) {
                pi = PendingIntent.getForegroundService(this, requestCode, intent, flags);
            } else {
                pi = PendingIntent.getService(this, requestCode, intent, flags);
            }

            Notification.Builder builder;
            if (Build.VERSION.SDK_INT >= 26) {
                builder = new Notification.Builder(this, channelId);
            } else {
                builder = new Notification.Builder(this);
                builder.setPriority(Notification.PRIORITY_HIGH);
            }
            if (Build.VERSION.SDK_INT >= 21) {
                builder.setCategory(Notification.CATEGORY_REMINDER);
            }

            builder.setContentTitle(activeTitle)
                    .setContentText(activeBody)
                    .setStyle(new Notification.BigTextStyle().bigText(activeBody))
                    .setSmallIcon(R.drawable.ic_tasbih_tile)
                    .setAutoCancel(true)
                    .setContentIntent(pi);

            nm.notify(9911, builder.build());
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    private void closeWithAnimation() {
        if (isClosing) return;
        isClosing = true;
        final int sessionId = activeSessionId;
        handler.removeCallbacks(autoDismissRunnable);
        if (wasMissed) {
            postMissedNotification();
        }
        final View animTarget = overlayContentView != null ? overlayContentView : overlayView;
        if (animTarget == null) {
            stopServiceCleanly();
            return;
        }

        if (animTarget.getWidth() > 0 && animTarget.getHeight() > 0) {
            animTarget.setPivotX(animTarget.getWidth() / 2f);
            animTarget.setPivotY(animTarget.getHeight() / 2f);
        }

        final float d = density;
        final Runnable finishClose = () -> {
            if (sessionId == activeSessionId) {
                stopServiceCleanly();
            }
        };

        switch (activeAnimation) {
            case "glow-fade":
                runFrameAnimation(
                        animTarget,
                        sessionId,
                        270L,
                        new AccelerateInterpolator(1.3f),
                        (rawT, easedT) -> {
                            float alpha = Math.max(0f, Math.min(1f, 1f - easedT));
                            float scale = 1f - 0.10f * easedT;
                            animTarget.setAlpha(alpha);
                            animTarget.setTranslationY(0f);
                            animTarget.setScaleX(scale);
                            animTarget.setScaleY(scale);
                        },
                        false,
                        finishClose
                );
                break;
            case "elastic-bounce":
                runFrameAnimation(
                        animTarget,
                        sessionId,
                        280L,
                        new AnticipateInterpolator(1.3f),
                        (rawT, easedT) -> {
                            float alpha = Math.max(0f, Math.min(1f, 1f - rawT * 1.15f));
                            float scale = 1f - 0.18f * easedT;
                            animTarget.setAlpha(alpha);
                            animTarget.setTranslationY((-36f * d) * easedT);
                            animTarget.setScaleX(scale);
                            animTarget.setScaleY(scale);
                        },
                        false,
                        finishClose
                );
                break;
            case "center-expand":
                runFrameAnimation(
                        animTarget,
                        sessionId,
                        240L,
                        new AccelerateInterpolator(1.4f),
                        (rawT, easedT) -> {
                            float alpha = Math.max(0f, Math.min(1f, 1f - easedT));
                            float scale = 1f - 0.32f * easedT;
                            animTarget.setAlpha(alpha);
                            animTarget.setTranslationY(0f);
                            animTarget.setScaleX(scale);
                            animTarget.setScaleY(scale);
                        },
                        false,
                        finishClose
                );
                break;
            case "slide-top":
            default:
                runFrameAnimation(
                        animTarget,
                        sessionId,
                        250L,
                        new AccelerateInterpolator(1.35f),
                        (rawT, easedT) -> {
                            float alpha = Math.max(0f, Math.min(1f, 1f - easedT));
                            float scale = 1f - 0.04f * easedT;
                            animTarget.setAlpha(alpha);
                            animTarget.setTranslationY((-36f * d) * easedT);
                            animTarget.setScaleX(scale);
                            animTarget.setScaleY(scale);
                        },
                        false,
                        finishClose
                );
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
        wasMissed = false;
        currentCount++;
        boolean completedNow = (currentCount >= targetCount);
        vibrate(completedNow ? 34 : 18);
        synchronized (MainActivity.SYNC_LOCK) {
            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
            int pending = prefs.getInt("pending_sync_count", 0) + 1;
            int pendingSessions = prefs.getInt("pending_completed_sessions", 0);
            if (completedNow) {
                pendingSessions++;
            }
            prefs.edit()
                    .putInt("floating_count", prefs.getInt("floating_count", 0) + 1)
                    .putInt("pending_sync_count", pending)
                    .putInt("pending_completed_sessions", pendingSessions)
                    .commit();
        }
        Intent syncIntent = new Intent(MainActivity.ACTION_TASBIH_SYNC);
        syncIntent.setPackage(getPackageName());
        sendBroadcast(syncIntent);
    }

    private ProgressBar createSmoothProgressBar() {
        float d = density;
        ProgressBar pb = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        GradientDrawable track = new GradientDrawable();
        track.setCornerRadius(10 * d);
        track.setColor(withAlpha(themeTextSecondaryColor, themeIsLight ? 0x33 : 0x26));

        GradientDrawable fill = new GradientDrawable(
                GradientDrawable.Orientation.LEFT_RIGHT,
                new int[]{themeAccentColor, blendColor(themeAccentColor, themeGoldColor, 0.5f), themeGoldColor}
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
        btn.setTextColor(themeTextSecondaryColor);
        btn.setTextSize(12.5f);
        btn.setTypeface(Typeface.DEFAULT_BOLD);
        btn.setGravity(Gravity.CENTER);
        btn.setTextDirection(getLocaleTextDirection());
        btn.setPadding((int) (14 * d), (int) (8 * d), (int) (14 * d), (int) (8 * d));

        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(12 * d);
        bg.setColor(withAlpha(themeCanvasColor, themeIsLight ? 0xD9 : 0x59));
        bg.setStroke(Math.max(1, Math.round(d)), withAlpha(themeTextSecondaryColor, 0x3D));
        btn.setBackground(wrapWithLightGoldRipple(bg));
        attachTactileFeedback(btn);
        return btn;
    }

    // -------------------------------------------------------------------------
    // Custom Canvas Vector Views (Zero Text Emojis or Character Symbols)
    // -------------------------------------------------------------------------

    private class VectorBellView extends View {
        private final float d;
        private final boolean showDot;
        private final Paint glassBgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint glassStrokePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint bellPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint clapperPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint dotGlowPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint dotCorePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint dotRipplePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint tapWavePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint checkPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path path = new Path();
        private boolean completed = false;
        private float dotPulsePhase = 0f;
        private float tapWavePhase = -1f;
        private ValueAnimator pulseAnimator;
        private ValueAnimator tapWaveAnimator;

        VectorBellView(float density, boolean showDot) {
            super(FloatingCapsuleService.this);
            this.d = density;
            this.showDot = showDot;

            glassBgPaint.setStyle(Paint.Style.FILL);
            glassBgPaint.setColor(withAlpha(themeAccentColor, 0x26));

            glassStrokePaint.setStyle(Paint.Style.STROKE);
            glassStrokePaint.setStrokeWidth(1.1f * d);
            glassStrokePaint.setColor(withAlpha(themeAccentColor, 0x66));

            bellPaint.setStyle(Paint.Style.STROKE);
            bellPaint.setStrokeCap(Paint.Cap.ROUND);
            bellPaint.setStrokeJoin(Paint.Join.ROUND);
            bellPaint.setStrokeWidth(1.9f * d);
            bellPaint.setColor(themeAccentColor);

            clapperPaint.setStyle(Paint.Style.STROKE);
            clapperPaint.setStrokeCap(Paint.Cap.ROUND);
            clapperPaint.setStrokeWidth(1.8f * d);
            clapperPaint.setColor(themeGoldColor);

            dotGlowPaint.setStyle(Paint.Style.FILL);
            dotGlowPaint.setColor(withAlpha(themeAccentColor, 0x77));

            dotCorePaint.setStyle(Paint.Style.FILL);
            dotCorePaint.setColor(themeGoldColor);

            dotRipplePaint.setStyle(Paint.Style.STROKE);
            dotRipplePaint.setStrokeWidth(1.3f * d);

            tapWavePaint.setStyle(Paint.Style.STROKE);
            tapWavePaint.setStrokeWidth(2.1f * d);

            checkPaint.setStyle(Paint.Style.STROKE);
            checkPaint.setStrokeCap(Paint.Cap.ROUND);
            checkPaint.setStrokeJoin(Paint.Join.ROUND);
            checkPaint.setStrokeWidth(2.4f * d);
            checkPaint.setColor(Color.parseColor("#34D399"));
        }

        @Override
        protected void onAttachedToWindow() {
            super.onAttachedToWindow();
            if (showDot && pulseAnimator == null) {
                pulseAnimator = ValueAnimator.ofFloat(0f, 1f);
                pulseAnimator.setDuration(1550L);
                pulseAnimator.setRepeatCount(ValueAnimator.INFINITE);
                pulseAnimator.setInterpolator(new LinearInterpolator());
                pulseAnimator.addUpdateListener(anim -> {
                    dotPulsePhase = (float) anim.getAnimatedValue();
                    invalidate();
                });
                pulseAnimator.start();
            }
        }

        @Override
        protected void onDetachedFromWindow() {
            if (pulseAnimator != null) {
                pulseAnimator.cancel();
                pulseAnimator = null;
            }
            if (tapWaveAnimator != null) {
                tapWaveAnimator.cancel();
                tapWaveAnimator = null;
            }
            super.onDetachedFromWindow();
        }

        void triggerTapPulse() {
            if (tapWaveAnimator != null) tapWaveAnimator.cancel();
            tapWaveAnimator = ValueAnimator.ofFloat(0f, 1f);
            tapWaveAnimator.setDuration(460L);
            tapWaveAnimator.setInterpolator(new DecelerateInterpolator());
            tapWaveAnimator.addUpdateListener(anim -> {
                tapWavePhase = (float) anim.getAnimatedValue();
                if (tapWavePhase >= 0.99f) tapWavePhase = -1f;
                invalidate();
            });
            tapWaveAnimator.start();
        }

        void setCompleted(boolean done) {
            this.completed = done;
            glassBgPaint.setColor(done ? Color.parseColor("#2E10B981") : withAlpha(themeAccentColor, 0x26));
            glassStrokePaint.setColor(done ? Color.parseColor("#8834D399") : withAlpha(themeAccentColor, 0x66));
            invalidate();
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float w = getWidth();
            float h = getHeight();
            float cx = w / 2f;
            float cy = h / 2f;
            float r = Math.min(w, h) / 2f - 4.2f * d;

            canvas.drawCircle(cx, cy, r, glassBgPaint);
            canvas.drawCircle(cx, cy, r, glassStrokePaint);

            if (tapWavePhase >= 0f && tapWavePhase < 1f) {
                float waveRadius = r * (0.75f + tapWavePhase * 0.48f);
                int alpha = Math.max(0, Math.round((1f - tapWavePhase) * 210f));
                tapWavePaint.setColor(withAlpha(themeGoldColor, alpha));
                canvas.drawCircle(cx, cy, waveRadius, tapWavePaint);
            }

            if (completed) {
                path.reset();
                path.moveTo(cx - 5.5f * d, cy + 0.5f * d);
                path.lineTo(cx - 1.5f * d, cy + 4.8f * d);
                path.lineTo(cx + 6.2f * d, cy - 4.2f * d);
                canvas.drawPath(path, checkPaint);
                return;
            }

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

            canvas.drawCircle(cx, cy - u * 1.02f, 1.3f * d, bellPaint);
            path.reset();
            path.moveTo(cx - 2.3f * d, cy + u * 0.78f);
            path.quadTo(cx, cy + u * 1.06f, cx + 2.3f * d, cy + u * 0.78f);
            canvas.drawPath(path, clapperPaint);

            if (showDot) {
                float dotX = isRtl ? (cx - r * 0.66f) : (cx + r * 0.66f);
                float dotY = cy - r * 0.66f;

                for (int wave = 0; wave < 2; wave++) {
                    float p = (dotPulsePhase + wave * 0.5f) % 1f;
                    float rippleR = (2.2f + p * 6.8f) * d;
                    int a = Math.max(0, Math.round((1f - p) * 175f));
                    dotRipplePaint.setColor(wave == 0
                            ? withAlpha(themeGoldColor, a)
                            : withAlpha(themeAccentColor, a));
                    canvas.drawCircle(dotX, dotY, rippleR, dotRipplePaint);
                }

                canvas.drawCircle(dotX, dotY, 4.2f * d, dotGlowPaint);
                canvas.drawCircle(dotX, dotY, 2.4f * d, dotCorePaint);
            }
        }
    }

    private class VectorCloseButtonView extends View {
        private final float d;
        private final Paint crossPaint = new Paint(Paint.ANTI_ALIAS_FLAG);

        VectorCloseButtonView(float density, int sizeDp, boolean warmStroke) {
            super(FloatingCapsuleService.this);
            this.d = density;

            crossPaint.setStyle(Paint.Style.STROKE);
            crossPaint.setStrokeCap(Paint.Cap.ROUND);
            crossPaint.setStrokeWidth(1.9f * d);
            crossPaint.setColor(themeTextPrimaryColor);

            GradientDrawable bg = new GradientDrawable();
            bg.setShape(GradientDrawable.OVAL);
            bg.setColor(withAlpha(themeSurfaceStrongColor, themeIsLight ? 0xEE : 0xD9));
            bg.setStroke(
                    Math.max(1, Math.round(1.1f * d)),
                    warmStroke ? withAlpha(themeAccentColor, 0x66) : withAlpha(themeTextSecondaryColor, 0x44)
            );

            setBackground(wrapWithLightGoldRipple(bg));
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

    private class VectorMinimizeButtonView extends View {
        private final Paint linePaint = new Paint(Paint.ANTI_ALIAS_FLAG);

        VectorMinimizeButtonView(float density, int sizeDp) {
            super(FloatingCapsuleService.this);
            linePaint.setStyle(Paint.Style.STROKE);
            linePaint.setStrokeCap(Paint.Cap.ROUND);
            linePaint.setStrokeWidth(2.0f * density);
            linePaint.setColor(themeGoldColor);

            GradientDrawable bg = new GradientDrawable();
            bg.setShape(GradientDrawable.OVAL);
            bg.setColor(withAlpha(themeSurfaceStrongColor, themeIsLight ? 0xEE : 0xD9));
            bg.setStroke(Math.max(1, Math.round(1.1f * density)), withAlpha(themeAccentColor, 0x66));

            setBackground(wrapWithLightGoldRipple(bg));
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

    private class VectorGemIconView extends View {
        private final float d;
        private final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint strokePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint ripplePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint gemFillPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint gemOuterPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint gemFacetPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path path = new Path();
        private float ambientPhase = 0f;
        private float burstPhase = -1f;
        private ValueAnimator ambientAnim;
        private ValueAnimator burstAnim;

        VectorGemIconView(float density) {
            super(FloatingCapsuleService.this);
            this.d = density;

            bgPaint.setStyle(Paint.Style.FILL);
            bgPaint.setColor(withAlpha(themeGoldColor, 0x24));

            strokePaint.setStyle(Paint.Style.STROKE);
            strokePaint.setStrokeWidth(1.1f * d);
            strokePaint.setColor(withAlpha(themeGoldColor, 0x66));

            ripplePaint.setStyle(Paint.Style.STROKE);
            ripplePaint.setStrokeWidth(1.3f * d);

            gemFillPaint.setStyle(Paint.Style.FILL);
            gemFillPaint.setColor(withAlpha(themeGoldColor, 0x3D));

            gemOuterPaint.setStyle(Paint.Style.STROKE);
            gemOuterPaint.setStrokeCap(Paint.Cap.ROUND);
            gemOuterPaint.setStrokeJoin(Paint.Join.ROUND);
            gemOuterPaint.setStrokeWidth(1.6f * d);
            gemOuterPaint.setColor(themeGoldColor);

            gemFacetPaint.setStyle(Paint.Style.STROKE);
            gemFacetPaint.setStrokeCap(Paint.Cap.ROUND);
            gemFacetPaint.setStrokeWidth(1.0f * d);
            gemFacetPaint.setColor(themeAccentColor);
        }

        @Override
        protected void onAttachedToWindow() {
            super.onAttachedToWindow();
            if (ambientAnim == null) {
                ambientAnim = ValueAnimator.ofFloat(0f, 1f);
                ambientAnim.setDuration(1750L);
                ambientAnim.setRepeatCount(ValueAnimator.INFINITE);
                ambientAnim.setInterpolator(new LinearInterpolator());
                ambientAnim.addUpdateListener(anim -> {
                    ambientPhase = (float) anim.getAnimatedValue();
                    invalidate();
                });
                ambientAnim.start();
            }
        }

        @Override
        protected void onDetachedFromWindow() {
            if (ambientAnim != null) {
                ambientAnim.cancel();
                ambientAnim = null;
            }
            if (burstAnim != null) {
                burstAnim.cancel();
                burstAnim = null;
            }
            super.onDetachedFromWindow();
        }

        void triggerTapBurst() {
            if (burstAnim != null) burstAnim.cancel();
            burstAnim = ValueAnimator.ofFloat(0f, 1f);
            burstAnim.setDuration(420L);
            burstAnim.setInterpolator(new DecelerateInterpolator());
            burstAnim.addUpdateListener(anim -> {
                burstPhase = (float) anim.getAnimatedValue();
                if (burstPhase >= 0.99f) burstPhase = -1f;
                invalidate();
            });
            burstAnim.start();
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f;
            float cy = getHeight() / 2f;
            float r = Math.min(getWidth(), getHeight()) / 2f - 4.2f * d;

            for (int i = 0; i < 2; i++) {
                float p = (ambientPhase + i * 0.5f) % 1f;
                float rr = r * (0.72f + p * 0.45f);
                int a = Math.max(0, Math.round((1f - p) * 145f));
                ripplePaint.setColor(withAlpha(themeGoldColor, a));
                canvas.drawCircle(cx, cy, rr, ripplePaint);
            }

            if (burstPhase >= 0f && burstPhase < 1f) {
                float rr = r * (0.8f + burstPhase * 0.55f);
                int a = Math.max(0, Math.round((1f - burstPhase) * 230f));
                ripplePaint.setColor(withAlpha(themeAccentColor, a));
                canvas.drawCircle(cx, cy, rr, ripplePaint);
            }

            canvas.drawCircle(cx, cy, r, bgPaint);
            canvas.drawCircle(cx, cy, r, strokePaint);

            float halfW = r * 0.62f;
            float crownW = halfW * 0.58f;
            float topY = cy - r * 0.46f;
            float girdleY = cy - r * 0.14f;
            float botY = cy + r * 0.56f;

            path.reset();
            path.moveTo(cx - crownW, topY);
            path.lineTo(cx + crownW, topY);
            path.lineTo(cx + halfW, girdleY);
            path.lineTo(cx, botY);
            path.lineTo(cx - halfW, girdleY);
            path.close();

            canvas.drawPath(path, gemFillPaint);
            canvas.drawPath(path, gemOuterPaint);

            canvas.drawLine(cx - halfW, girdleY, cx + halfW, girdleY, gemFacetPaint);
            canvas.drawLine(cx - crownW, topY, cx - halfW * 0.34f, girdleY, gemFacetPaint);
            canvas.drawLine(cx + crownW, topY, cx + halfW * 0.34f, girdleY, gemFacetPaint);
            canvas.drawLine(cx - halfW * 0.34f, girdleY, cx, botY, gemFacetPaint);
            canvas.drawLine(cx + halfW * 0.34f, girdleY, cx, botY, gemFacetPaint);
        }
    }

    private class CircularRingTasbihView extends View {
        private final float d;
        private final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint progressPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint tapWavePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint textPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint checkPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path checkPath = new Path();
        private final RectF arcRect = new RectF();
        private int count = 0;
        private int total = 5;
        private boolean done = false;
        private float tapWavePhase = -1f;
        private ValueAnimator tapWaveAnim;

        CircularRingTasbihView(float density) {
            super(FloatingCapsuleService.this);
            this.d = density;
            bgPaint.setStyle(Paint.Style.FILL);
            trackPaint.setStyle(Paint.Style.STROKE);
            trackPaint.setColor(withAlpha(themeAccentColor, 0x29));
            trackPaint.setStrokeWidth(3.2f * d);

            progressPaint.setStyle(Paint.Style.STROKE);
            progressPaint.setStrokeCap(Paint.Cap.ROUND);
            progressPaint.setColor(themeAccentColor);
            progressPaint.setStrokeWidth(3.6f * d);

            tapWavePaint.setStyle(Paint.Style.STROKE);
            tapWavePaint.setStrokeWidth(2.0f * d);

            textPaint.setTextAlign(Paint.Align.CENTER);
            textPaint.setTypeface(Typeface.DEFAULT_BOLD);
            textPaint.setTextSize(11 * d);

            checkPaint.setStyle(Paint.Style.STROKE);
            checkPaint.setStrokeCap(Paint.Cap.ROUND);
            checkPaint.setStrokeJoin(Paint.Join.ROUND);
            checkPaint.setStrokeWidth(2.6f * d);
            checkPaint.setColor(themeAccentContrastColor);
        }

        @Override
        protected void onDetachedFromWindow() {
            if (tapWaveAnim != null) {
                tapWaveAnim.cancel();
                tapWaveAnim = null;
            }
            super.onDetachedFromWindow();
        }

        void triggerTapPulse() {
            if (tapWaveAnim != null) tapWaveAnim.cancel();
            tapWaveAnim = ValueAnimator.ofFloat(0f, 1f);
            tapWaveAnim.setDuration(420L);
            tapWaveAnim.setInterpolator(new DecelerateInterpolator());
            tapWaveAnim.addUpdateListener(anim -> {
                tapWavePhase = (float) anim.getAnimatedValue();
                if (tapWavePhase >= 0.99f) tapWavePhase = -1f;
                invalidate();
            });
            tapWaveAnim.start();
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

            bgPaint.setColor(done ? themeAccentColor : withAlpha(themeAccentColor, 0x26));
            canvas.drawCircle(cx, cy, r - 3 * d, bgPaint);

            arcRect.set(cx - r, cy - r, cx + r, cy + r);
            canvas.drawCircle(cx, cy, r, trackPaint);

            if (tapWavePhase >= 0f && tapWavePhase < 1f) {
                float waveR = r * (0.85f + tapWavePhase * 0.28f);
                int alpha = Math.max(0, Math.round((1f - tapWavePhase) * 220f));
                tapWavePaint.setColor(withAlpha(themeGoldColor, alpha));
                canvas.drawCircle(cx, cy, waveR, tapWavePaint);
            }

            float sweep = Math.min(360f, (360f * count) / total);
            progressPaint.setColor(done ? themeGoldColor : themeAccentColor);
            canvas.drawArc(arcRect, -90f, sweep, false, progressPaint);

            if (done) {
                checkPath.reset();
                checkPath.moveTo(cx - 5.5f * d, cy + 0.5f * d);
                checkPath.lineTo(cx - 1.5f * d, cy + 4.8f * d);
                checkPath.lineTo(cx + 6.2f * d, cy - 4.2f * d);
                canvas.drawPath(checkPath, checkPaint);
            } else {
                textPaint.setColor(themeGoldColor);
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
        private final Paint ambientRipplePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint tapBurstPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint arcPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint gemFillPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint gemPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint gemFacetPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint checkPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint textPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path gemPath = new Path();
        private final RectF arcRect = new RectF();
        private int count = 0;
        private int total = 5;
        private boolean done = false;
        private float ambientPhase = 0f;
        private float tapBurstPhase = -1f;
        private ValueAnimator ambientAnimator;
        private ValueAnimator tapBurstAnimator;

        GemOrbView(float density) {
            super(FloatingCapsuleService.this);
            this.d = density;

            borderPaint.setStyle(Paint.Style.STROKE);
            borderPaint.setStrokeWidth(1.2f * d);
            borderPaint.setColor(withAlpha(themeAccentColor, 0x66));

            ambientRipplePaint.setStyle(Paint.Style.STROKE);
            ambientRipplePaint.setStrokeWidth(1.5f * d);

            tapBurstPaint.setStyle(Paint.Style.STROKE);
            tapBurstPaint.setStrokeWidth(2.4f * d);

            trackPaint.setStyle(Paint.Style.STROKE);
            trackPaint.setColor(withAlpha(themeAccentColor, 0x33));
            trackPaint.setStrokeWidth(3 * d);

            arcPaint.setStyle(Paint.Style.STROKE);
            arcPaint.setStrokeCap(Paint.Cap.ROUND);
            arcPaint.setColor(themeAccentColor);
            arcPaint.setStrokeWidth(3.5f * d);

            gemFillPaint.setStyle(Paint.Style.FILL);
            gemFillPaint.setColor(withAlpha(themeGoldColor, 0x3D));

            gemPaint.setStyle(Paint.Style.STROKE);
            gemPaint.setStrokeCap(Paint.Cap.ROUND);
            gemPaint.setStrokeJoin(Paint.Join.ROUND);
            gemPaint.setStrokeWidth(1.7f * d);
            gemPaint.setColor(themeGoldColor);

            gemFacetPaint.setStyle(Paint.Style.STROKE);
            gemFacetPaint.setStrokeCap(Paint.Cap.ROUND);
            gemFacetPaint.setStrokeWidth(1.0f * d);
            gemFacetPaint.setColor(themeAccentColor);

            checkPaint.setStyle(Paint.Style.STROKE);
            checkPaint.setStrokeCap(Paint.Cap.ROUND);
            checkPaint.setStrokeJoin(Paint.Join.ROUND);
            checkPaint.setStrokeWidth(2.4f * d);
            checkPaint.setColor(Color.parseColor("#34D399"));

            textPaint.setTextAlign(Paint.Align.CENTER);
            textPaint.setTypeface(Typeface.DEFAULT_BOLD);
            textPaint.setColor(themeTextPrimaryColor);
            textPaint.setTextSize(10 * d);
        }

        @Override
        protected void onAttachedToWindow() {
            super.onAttachedToWindow();
            if (ambientAnimator == null) {
                ambientAnimator = ValueAnimator.ofFloat(0f, 1f);
                ambientAnimator.setDuration(1800L);
                ambientAnimator.setRepeatCount(ValueAnimator.INFINITE);
                ambientAnimator.setInterpolator(new LinearInterpolator());
                ambientAnimator.addUpdateListener(anim -> {
                    ambientPhase = (float) anim.getAnimatedValue();
                    invalidate();
                });
                ambientAnimator.start();
            }
        }

        @Override
        protected void onDetachedFromWindow() {
            if (ambientAnimator != null) {
                ambientAnimator.cancel();
                ambientAnimator = null;
            }
            if (tapBurstAnimator != null) {
                tapBurstAnimator.cancel();
                tapBurstAnimator = null;
            }
            super.onDetachedFromWindow();
        }

        void triggerTapBurst() {
            if (tapBurstAnimator != null) tapBurstAnimator.cancel();
            tapBurstAnimator = ValueAnimator.ofFloat(0f, 1f);
            tapBurstAnimator.setDuration(420L);
            tapBurstAnimator.setInterpolator(new DecelerateInterpolator());
            tapBurstAnimator.addUpdateListener(anim -> {
                tapBurstPhase = (float) anim.getAnimatedValue();
                if (tapBurstPhase >= 0.99f) tapBurstPhase = -1f;
                invalidate();
            });
            tapBurstAnimator.start();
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
            float r = Math.min(w, h) / 2f - 10.5f * d;

            for (int wave = 0; wave < 2; wave++) {
                float phase = (ambientPhase + wave * 0.5f) % 1f;
                float rippleR = r + phase * 9.5f * d;
                int alpha = Math.max(0, Math.round((1f - phase) * 165f));
                ambientRipplePaint.setColor(withAlpha(themeGoldColor, alpha));
                canvas.drawCircle(cx, cy, rippleR, ambientRipplePaint);
            }

            if (tapBurstPhase >= 0f && tapBurstPhase < 1f) {
                float burstR = r + tapBurstPhase * 10.2f * d;
                int alpha = Math.max(0, Math.round((1f - tapBurstPhase) * 235f));
                tapBurstPaint.setColor(withAlpha(themeAccentColor, alpha));
                canvas.drawCircle(cx, cy, burstR, tapBurstPaint);
            }

            orbPaint.setShader(new LinearGradient(
                    0,
                    0,
                    w,
                    h,
                    withAlpha(themeSurfaceStrongColor, themeIsLight ? 0xEE : 0xD9),
                    withAlpha(themeCanvasColor, themeIsLight ? 0xEB : 0xD9),
                    Shader.TileMode.CLAMP
            ));
            canvas.drawCircle(cx, cy, r - 2 * d, orbPaint);
            canvas.drawCircle(cx, cy, r - 2 * d, borderPaint);

            arcRect.set(cx - r, cy - r, cx + r, cy + r);
            canvas.drawCircle(cx, cy, r, trackPaint);
            float sweep = Math.min(360f, (360f * count) / total);
            arcPaint.setColor(done ? themeGoldColor : themeAccentColor);
            canvas.drawArc(arcRect, -90f, sweep, false, arcPaint);

            if (done) {
                gemPath.reset();
                gemPath.moveTo(cx - 6f * d, cy + 1f * d);
                gemPath.lineTo(cx - 1.5f * d, cy + 5.5f * d);
                gemPath.lineTo(cx + 6.5f * d, cy - 4.5f * d);
                canvas.drawPath(gemPath, checkPaint);
            } else {
                float gy = cy - 6.5f * d;
                float halfW = 8.4f * d;
                float crownW = halfW * 0.58f;
                float topY = gy - 6.2f * d;
                float girdleY = gy - 1.6f * d;
                float botY = gy + 7.2f * d;

                gemPath.reset();
                gemPath.moveTo(cx - crownW, topY);
                gemPath.lineTo(cx + crownW, topY);
                gemPath.lineTo(cx + halfW, girdleY);
                gemPath.lineTo(cx, botY);
                gemPath.lineTo(cx - halfW, girdleY);
                gemPath.close();

                canvas.drawPath(gemPath, gemFillPaint);
                canvas.drawPath(gemPath, gemPaint);
                canvas.drawLine(cx - halfW, girdleY, cx + halfW, girdleY, gemFacetPaint);
                canvas.drawLine(cx - crownW, topY, cx - halfW * 0.34f, girdleY, gemFacetPaint);
                canvas.drawLine(cx + crownW, topY, cx + halfW * 0.34f, girdleY, gemFacetPaint);
                canvas.drawLine(cx - halfW * 0.34f, girdleY, cx, botY, gemFacetPaint);
                canvas.drawLine(cx + halfW * 0.34f, girdleY, cx, botY, gemFacetPaint);

                canvas.drawText(count + "/" + total, cx, cy + 15 * d, textPaint);
            }
        }
    }

    private void removeOverlayImmediate() {
        stopActiveMotionAnimation();
        if (overlayContentView != null) {
            overlayContentView.animate().cancel();
            overlayContentView.setLayerType(View.LAYER_TYPE_NONE, null);
            overlayContentView = null;
        }
        if (overlayView != null && wm != null) {
            overlayView.animate().cancel();
            try {
                wm.removeView(overlayView);
            } catch (Exception ignored) {
            }
            overlayView = null;
        }
    }

    private void stopServiceCleanly() {
        AlertSoundPlayer.stop();
        removeOverlayImmediate();
        isForegroundStarted = false;
        isPreviewMode = false;
        if (Build.VERSION.SDK_INT >= 24) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
        stopSelf();
    }

    private void startFgNotif() {
        String chId = "hisn_popup_fg_silent";
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(chId, "الخدمة العائمة", NotificationManager.IMPORTANCE_MIN);
            ch.setShowBadge(false);
            ch.setSound(null, null);
            ch.enableVibration(false);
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
        if (!vibrationEnabled) return;
        Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
        if (v != null) {
            if (Build.VERSION.SDK_INT >= 26) {
                v.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
            } else {
                v.vibrate(ms);
            }
        }
    }

    @Override
    public void onDestroy() {
        stopActiveMotionAnimation();
        isForegroundStarted = false;
        isPreviewMode = false;
        AlertSoundPlayer.stop();
        if (themeReceiver != null) {
            try {
                unregisterReceiver(themeReceiver);
            } catch (Exception ignored) {
            }
            themeReceiver = null;
        }
        super.onDestroy();
        handler.removeCallbacksAndMessages(null);
        removeOverlayImmediate();
    }
}
