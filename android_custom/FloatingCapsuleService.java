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
import android.graphics.RadialGradient;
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
import android.os.SystemClock;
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
    private static final int[] POPUP_TARGET_CHOICES = new int[]{3, 5, 10, 15, 20, 30, 33, 50, 100, 1000};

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

    private static volatile boolean sIsOverlayShowing = false;
    private static volatile boolean sHasStartedTasbih = false;
    private static volatile boolean sIsPreviewSession = false;
    private static volatile long sLastNonPreviewStartMs = 0L;

    public static boolean isInteractiveSessionActive() {
        return sIsOverlayShowing && !sIsPreviewSession && sHasStartedTasbih;
    }

    private boolean isClosing = false;
    private boolean hasStartedTasbih = false;
    private boolean wasMissed = true;
    private int currentCount = 0;
    private int targetCount = 5;
    private String activeTemplate = "frosted-mist";
    private String activeAnimation = "slide-top";
    private String activeColorTheme = "theme";
    private String activeIconStyle = "bell";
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
    private boolean isMinimizedForLater = false;
    private String popupPositionPreset = "top";
    private int popupCustomTopPx = -1;
    private ValueAnimator minimizedBobAnimator;
    private String labelHideForLater = "إخفاء لوقت لاحق";
    private String labelRestore = "عرض التذكير";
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
                    if (isMinimizedForLater) {
                        showMinimizedFloatingIcon(false);
                    } else if ("floating-bubble".equals(activeTemplate)) {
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
        applyPopupColorThemeOverride(activeColorTheme);
    }

    private void applyPopupColorThemeOverride(String colorThemeId) {
        if ("emerald-gold".equals(colorThemeId)) {
            themeIsLight = false;
            themeCanvasColor = Color.parseColor("#081C17");
            themeSurfaceColor = Color.parseColor("#0D2A22");
            themeSurfaceStrongColor = Color.parseColor("#0B241E");
            themeTextPrimaryColor = Color.parseColor("#ECFDF5");
            themeTextSecondaryColor = Color.parseColor("#A7F3D0");
            themeAccentColor = Color.parseColor("#10B981");
            themeGoldColor = Color.parseColor("#F59E0B");
            themeAccentContrastColor = Color.parseColor("#031711");
        } else if ("midnight-sapphire".equals(colorThemeId)) {
            themeIsLight = false;
            themeCanvasColor = Color.parseColor("#0B1329");
            themeSurfaceColor = Color.parseColor("#111D3A");
            themeSurfaceStrongColor = Color.parseColor("#0E172E");
            themeTextPrimaryColor = Color.parseColor("#F0F9FF");
            themeTextSecondaryColor = Color.parseColor("#BAE6FD");
            themeAccentColor = Color.parseColor("#38BDF8");
            themeGoldColor = Color.parseColor("#FBBF24");
            themeAccentContrastColor = Color.parseColor("#061524");
        } else if ("desert-amber".equals(colorThemeId)) {
            themeIsLight = false;
            themeCanvasColor = Color.parseColor("#1E1309");
            themeSurfaceColor = Color.parseColor("#2E1E10");
            themeSurfaceStrongColor = Color.parseColor("#25190E");
            themeTextPrimaryColor = Color.parseColor("#FFFBEB");
            themeTextSecondaryColor = Color.parseColor("#FDE68A");
            themeAccentColor = Color.parseColor("#F59E0B");
            themeGoldColor = Color.parseColor("#FDE68A");
            themeAccentContrastColor = Color.parseColor("#241404");
        } else if ("rose-pearl".equals(colorThemeId)) {
            themeIsLight = false;
            themeCanvasColor = Color.parseColor("#200C17");
            themeSurfaceColor = Color.parseColor("#301524");
            themeSurfaceStrongColor = Color.parseColor("#27121E");
            themeTextPrimaryColor = Color.parseColor("#FDF2F8");
            themeTextSecondaryColor = Color.parseColor("#FBCFE8");
            themeAccentColor = Color.parseColor("#F472B6");
            themeGoldColor = Color.parseColor("#FCD34D");
            themeAccentContrastColor = Color.parseColor("#280B1C");
        } else if ("royal-violet".equals(colorThemeId)) {
            themeIsLight = false;
            themeCanvasColor = Color.parseColor("#160F2A");
            themeSurfaceColor = Color.parseColor("#23183E");
            themeSurfaceStrongColor = Color.parseColor("#1C1330");
            themeTextPrimaryColor = Color.parseColor("#F5F3FF");
            themeTextSecondaryColor = Color.parseColor("#DDD6FE");
            themeAccentColor = Color.parseColor("#A78BFA");
            themeGoldColor = Color.parseColor("#F59E0B");
            themeAccentContrastColor = Color.parseColor("#1B0E38");
        } else if ("ivory-gold".equals(colorThemeId)) {
            themeIsLight = true;
            themeCanvasColor = Color.parseColor("#FDF8ED");
            themeSurfaceColor = Color.parseColor("#FFFCF5");
            themeSurfaceStrongColor = Color.parseColor("#FBF7EE");
            themeTextPrimaryColor = Color.parseColor("#291D0E");
            themeTextSecondaryColor = Color.parseColor("#6B4E2E");
            themeAccentColor = Color.parseColor("#B45309");
            themeGoldColor = Color.parseColor("#047857");
            themeAccentContrastColor = Color.parseColor("#FFFBEB");
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        boolean showOnLock = prefs.getBoolean("hisn_show_on_lockscreen_v1", true);
        boolean isPreview = intent != null && intent.getBooleanExtra("isPreview", false);
        boolean liveUpdate = intent != null && intent.getBooleanExtra("liveUpdate", false);
        long previewAutoCloseMs = intent != null ? intent.getLongExtra("previewAutoCloseMs", 0L) : 0L;

        String savedTemplate = prefs.getString("popup_template", "frosted-mist");
        String savedAnim = prefs.getString("popup_animation", "slide-top");
        String savedLang = prefs.getString("popup_lang", "ar");
        String savedColorTheme = prefs.getString("popup_color_theme", "theme");
        String savedIconStyle = prefs.getString("popup_icon_style", "bell");

        String extraTemplate = intent != null ? intent.getStringExtra("template") : null;
        String extraAnim = intent != null ? intent.getStringExtra("animation") : null;
        String extraLang = intent != null ? intent.getStringExtra("lang") : null;
        String extraColorTheme = intent != null ? intent.getStringExtra("colorTheme") : null;
        String extraIconStyle = intent != null ? intent.getStringExtra("iconStyle") : null;
        String extraTitle = intent != null ? intent.getStringExtra("title") : null;
        String extraBody = intent != null ? intent.getStringExtra("body") : null;
        int extraTarget = intent != null ? intent.getIntExtra("target", 0) : 0;

        String nextTemplate = normalizeTemplate(!TextUtils.isEmpty(extraTemplate) ? extraTemplate : savedTemplate);
        String nextAnim = normalizeAnimation(!TextUtils.isEmpty(extraAnim) ? extraAnim : savedAnim);
        String nextLang = normalizeLang(!TextUtils.isEmpty(extraLang) ? extraLang : savedLang);
        String nextTitle = !TextUtils.isEmpty(extraTitle) ? extraTitle : getDefaultTitle(nextLang);
        String nextBody = !TextUtils.isEmpty(extraBody)
                ? extraBody
                : "سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.";
        int nextTarget = extraTarget > 0 ? extraTarget : 5;

        // Guard against simultaneous or burst alerts interrupting active tasbih or repeating audio
        if (!isPreview && sIsOverlayShowing && !sIsPreviewSession && !isClosing) {
            long elapsed = SystemClock.elapsedRealtime() - sLastNonPreviewStartMs;
            if ((hasStartedTasbih && currentCount < targetCount) || elapsed < 2500L) {
                postSilentReminderToShade(this, nextTemplate, nextAnim, nextTitle, nextBody, nextTarget, nextLang);
                return START_NOT_STICKY;
            }
        }
        if (!isPreview) {
            sLastNonPreviewStartMs = SystemClock.elapsedRealtime();
        }

        boolean keepLivePreview = isPreview
                && liveUpdate
                && sIsOverlayShowing
                && sIsPreviewSession
                && overlayView != null
                && !isClosing;
        int prevCount = currentCount;
        boolean prevStarted = hasStartedTasbih;
        boolean prevMinimized = isMinimizedForLater;
        boolean prevGemExpanded = isGemExpanded;
        String prevTemplate = activeTemplate;
        int prevOrbX = orbWindowX;
        int prevOrbY = orbWindowY;

        activeSessionId++;
        stopActiveMotionAnimation();
        handler.removeCallbacksAndMessages(null);
        removeOverlayImmediate();

        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        DisplayMetrics dm = getResources().getDisplayMetrics();
        density = dm.density;
        screenWidth = dm.widthPixels;
        screenHeight = dm.heightPixels;

        isPreviewMode = isPreview;
        sIsPreviewSession = isPreview;
        activeColorTheme = normalizeColorTheme(!TextUtils.isEmpty(extraColorTheme) ? extraColorTheme : savedColorTheme);
        activeIconStyle = normalizeIconStyle(!TextUtils.isEmpty(extraIconStyle) ? extraIconStyle : savedIconStyle);
        loadThemePalette();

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
        activeTemplate = nextTemplate;
        activeAnimation = nextAnim;
        activeLang = nextLang;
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

        activeTitle = nextTitle;
        activeBody = nextBody;
        targetCount = nextTarget;

        sIsOverlayShowing = true;
        isClosing = false;
        wasMissed = !isPreview;
        loadSavedPopupPosition();

        if (keepLivePreview) {
            currentCount = Math.min(prevCount, targetCount);
            hasStartedTasbih = prevStarted;
            sHasStartedTasbih = prevStarted;
            orbWindowX = prevOrbX;
            orbWindowY = prevOrbY;
            isMinimizedForLater = prevMinimized && !"floating-bubble".equals(activeTemplate);
            isGemExpanded = "floating-bubble".equals(activeTemplate)
                    && "floating-bubble".equals(prevTemplate)
                    && prevGemExpanded;
        } else {
            currentCount = 0;
            hasStartedTasbih = false;
            sHasStartedTasbih = false;
            isGemExpanded = false;
            isMinimizedForLater = false;
            orbWindowX = -1;
            orbWindowY = -1;
        }

        autoDismissRunnable = this::closeWithAnimation;
        boolean playEntry = !keepLivePreview;

        if ("floating-bubble".equals(activeTemplate)) {
            if (isGemExpanded) {
                showExpandedGemCard(playEntry);
            } else {
                showCollapsedGemOrb(playEntry);
            }
        } else if (isMinimizedForLater) {
            showMinimizedFloatingIcon(playEntry);
        } else {
            showStandardTemplate(playEntry);
        }

        if (!keepLivePreview) {
            vibrate(isPreview ? 14 : 24);
        }
        boolean soundHandled = intent != null && intent.getBooleanExtra("soundHandled", false);
        String extraSoundId = intent != null ? intent.getStringExtra("soundId") : null;
        if (!soundHandled && !keepLivePreview) {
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
                labelHideForLater = "Hide for later";
                labelRestore = "Show reminder";
                isRtl = false;
                break;
            case "fr":
                labelTasbihNow = "Tasbih";
                labelClose = "Fermer";
                labelTarget = "Objectif";
                labelCompleted = "Terminé ✓";
                labelHideForLater = "Masquer";
                labelRestore = "Afficher";
                isRtl = false;
                break;
            case "es":
                labelTasbihNow = "Tasbih";
                labelClose = "Cerrar";
                labelTarget = "Objetivo";
                labelCompleted = "Completado ✓";
                labelHideForLater = "Ocultar";
                labelRestore = "Mostrar";
                isRtl = false;
                break;
            case "tr":
                labelTasbihNow = "Zikret";
                labelClose = "Kapat";
                labelTarget = "Hedef";
                labelCompleted = "Tamamlandı ✓";
                labelHideForLater = "Gizle";
                labelRestore = "Göster";
                isRtl = false;
                break;
            case "ur":
                labelTasbihNow = "تسبیح کریں";
                labelClose = "بند کریں";
                labelTarget = "ہدف";
                labelCompleted = "مکمل ہو گیا ✓";
                labelHideForLater = "بعد کے لیے چھپائیں";
                labelRestore = "دکھائیں";
                isRtl = true;
                break;
            case "id":
                labelTasbihNow = "Bertasbih";
                labelClose = "Tutup";
                labelTarget = "Target";
                labelCompleted = "Selesai ✓";
                labelHideForLater = "Sembunyikan";
                labelRestore = "Tampilkan";
                isRtl = false;
                break;
            case "ar":
            default:
                labelTasbihNow = "سَبِّح الآن";
                labelClose = "إغلاق";
                labelTarget = "العدد المطلوب";
                labelCompleted = "تَمَّ بِحَمْدِ اللَّهِ ✓";
                labelHideForLater = "إخفاء لوقت لاحق";
                labelRestore = "عرض التذكير";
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
        if (raw == null) return "frosted-mist";
        switch (raw) {
            case "frosted":
            case "frosted-mist":
                return "frosted-mist";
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
            case "arch-mihrab":
            case "royal-banner":
            case "crystal-prism":
            case "compact-ticker":
                return raw;
            default:
                return "frosted-mist";
        }
    }

    private String normalizeAnimation(String raw) {
        if (raw == null) return "slide-top";
        switch (raw) {
            case "slide-top":
            case "glow-fade":
            case "elastic-bounce":
            case "center-expand":
            case "bottom-rise":
            case "side-glide":
            case "flip-unfold":
            case "ripple-bloom":
                return raw;
            default:
                return "slide-top";
        }
    }

    private String normalizeColorTheme(String raw) {
        if (raw == null) return "theme";
        switch (raw) {
            case "emerald-gold":
            case "midnight-sapphire":
            case "desert-amber":
            case "rose-pearl":
            case "royal-violet":
            case "ivory-gold":
                return raw;
            default:
                return "theme";
        }
    }

    private String normalizeIconStyle(String raw) {
        if (raw == null) return "bell";
        switch (raw) {
            case "gem":
            case "crescent":
            case "beads":
            case "lantern":
            case "star-eight":
                return raw;
            default:
                return "bell";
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

    private class SwipeablePopupHostLayout extends FrameLayout {
        private final View targetContent;
        private final float touchSlop;
        private float downRawX;
        private float downRawY;
        private boolean swipingHorizontal = false;

        SwipeablePopupHostLayout(View targetContent) {
            super(FloatingCapsuleService.this);
            this.targetContent = targetContent;
            this.touchSlop = ViewConfiguration.get(FloatingCapsuleService.this).getScaledTouchSlop();
            setClipChildren(false);
            setClipToPadding(false);
        }

        @Override
        public boolean onInterceptTouchEvent(MotionEvent ev) {
            if (isClosing || targetContent == null) return false;
            switch (ev.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    downRawX = ev.getRawX();
                    downRawY = ev.getRawY();
                    swipingHorizontal = false;
                    break;
                case MotionEvent.ACTION_MOVE:
                    float dx = ev.getRawX() - downRawX;
                    float dy = ev.getRawY() - downRawY;
                    if (Math.abs(dx) > touchSlop * 1.15f && Math.abs(dx) > Math.abs(dy) * 1.3f) {
                        swipingHorizontal = true;
                        handler.removeCallbacks(autoDismissRunnable);
                        return true;
                    }
                    break;
            }
            return super.onInterceptTouchEvent(ev);
        }

        @Override
        public boolean onTouchEvent(MotionEvent ev) {
            if (isClosing || targetContent == null) return super.onTouchEvent(ev);
            switch (ev.getActionMasked()) {
                case MotionEvent.ACTION_MOVE:
                    if (swipingHorizontal) {
                        float dx = ev.getRawX() - downRawX;
                        targetContent.setTranslationX(dx);
                        float fade = Math.max(0.25f, 1f - Math.abs(dx) / (screenWidth * 0.45f));
                        targetContent.setAlpha(fade);
                        return true;
                    }
                    break;
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL:
                    if (swipingHorizontal) {
                        swipingHorizontal = false;
                        float dx = ev.getRawX() - downRawX;
                        if (Math.abs(dx) >= 64f * density) {
                            swipeMinimizeToEdge(dx < 0 ? "left" : "right");
                        } else {
                            targetContent.animate()
                                    .translationX(0f)
                                    .alpha(1f)
                                    .setDuration(200L)
                                    .setInterpolator(new OvershootInterpolator(1.2f))
                                    .start();
                            if (!hasStartedTasbih && !isMinimizedForLater) {
                                scheduleIdleDismiss(AUTO_DISMISS_IDLE_MS);
                            }
                        }
                        return true;
                    }
                    break;
            }
            return super.onTouchEvent(ev);
        }
    }

    private void swipeMinimizeToEdge(final String edge) {
        if (isClosing) return;
        vibrate(14);
        wasMissed = false;
        isMinimizedForLater = true;
        handler.removeCallbacks(autoDismissRunnable);
        final int sessionId = activeSessionId;
        final int padTop = Math.round(HOST_PAD_TOP_DP * density);
        final int swipeY = overlayParams != null
                ? Math.max(getMinAllowedTopY(), overlayParams.y + padTop)
                : Math.round(screenHeight * 0.35f);
        final int boxSize = "floating-bubble".equals(activeTemplate)
                ? (int) (ORB_BOX_DP * density)
                : (int) (78 * density);
        final int marginPx = Math.round(12 * density);

        orbWindowX = "left".equals(edge)
                ? marginPx
                : Math.max(marginPx, screenWidth - boxSize - marginPx);
        orbWindowY = Math.max(
                getMinAllowedTopY(),
                Math.min(screenHeight - boxSize - Math.round(108 * density), swipeY)
        );

        final View animTarget = overlayContentView != null ? overlayContentView : overlayView;
        final float outX = "left".equals(edge) ? -screenWidth * 0.9f : screenWidth * 0.9f;

        Runnable minimizeToBadge = () -> {
            if (sessionId != activeSessionId || isClosing) return;
            if ("floating-bubble".equals(activeTemplate)) {
                showCollapsedGemOrb(true);
            } else {
                showMinimizedFloatingIcon(true);
            }
        };

        if (animTarget != null) {
            animTarget.animate()
                    .translationX(outX)
                    .scaleX(0.72f)
                    .scaleY(0.72f)
                    .alpha(0f)
                    .setDuration(190L)
                    .setInterpolator(new AccelerateInterpolator(1.35f))
                    .withEndAction(minimizeToBadge)
                    .start();
        } else {
            minimizeToBadge.run();
        }
    }

    private FrameLayout wrapInAnimationHost(
            View content, int contentWidthPx, int padLeft, int padTop, int padRight, int padBottom) {
        SwipeablePopupHostLayout host = new SwipeablePopupHostLayout(content);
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

    private void loadSavedPopupPosition() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        String savedPreset = prefs.getString("popup_position", "top");
        if ("center".equals(savedPreset) || "bottom".equals(savedPreset)) {
            popupPositionPreset = savedPreset;
        } else {
            popupPositionPreset = "top";
        }
        popupCustomTopPx = prefs.getInt("popup_y_px", -1);
    }

    private void savePopupPreset(String preset) {
        popupPositionPreset = preset;
        popupCustomTopPx = -1;
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                .edit()
                .putString("popup_position", preset)
                .putInt("popup_y_px", -1)
                .apply();
    }

    private void savePopupCustomTopY(int topY) {
        popupCustomTopPx = topY;
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                .edit()
                .putInt("popup_y_px", topY)
                .apply();
    }

    private int getMinAllowedTopY() {
        return getStatusBarTopInsetPx() + Math.round(8f * density);
    }

    private int getMaxAllowedTopY(int approxHeightPx) {
        int bottomSafe = Math.round(52f * density);
        return Math.max(getMinAllowedTopY(), screenHeight - approxHeightPx - bottomSafe);
    }

    private int computePresetTopY(String preset, int approxHeightPx) {
        int minY = getMinAllowedTopY();
        int maxY = getMaxAllowedTopY(approxHeightPx);
        if ("center".equals(preset)) {
            return Math.max(minY, Math.min(maxY, (screenHeight - approxHeightPx) / 2));
        }
        if ("bottom".equals(preset)) {
            return maxY;
        }
        return minY + Math.round(4f * density);
    }

    private int computeInitialTopY(int approxHeightPx) {
        int minY = getMinAllowedTopY();
        int maxY = getMaxAllowedTopY(approxHeightPx);
        if (popupCustomTopPx >= 0) {
            return Math.max(minY, Math.min(maxY, popupCustomTopPx));
        }
        return computePresetTopY(popupPositionPreset, approxHeightPx);
    }

    private void animateOverlayVerticalTo(final int targetTopY) {
        if (overlayView == null || overlayParams == null || wm == null || isClosing) return;
        final int padTop = Math.round(HOST_PAD_TOP_DP * density);
        final int startTopY = overlayParams.y + padTop;
        ValueAnimator anim = ValueAnimator.ofInt(startTopY, targetTopY);
        anim.setDuration(240L);
        anim.setInterpolator(new DecelerateInterpolator(1.6f));
        anim.addUpdateListener(a -> {
            if (overlayView == null || overlayParams == null || isClosing) return;
            overlayParams.y = ((int) a.getAnimatedValue()) - padTop;
            try {
                wm.updateViewLayout(overlayView, overlayParams);
            } catch (Exception ignored) {
            }
        });
        anim.start();
    }

    private View buildVerticalDragBar() {
        float d = density;
        FrameLayout outer = new FrameLayout(this);
        outer.setPadding((int) (6 * d), (int) (2 * d), (int) (6 * d), (int) (4 * d));

        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        bar.setGravity(Gravity.CENTER_VERTICAL);

        VectorArrowButtonView downBtn = new VectorArrowButtonView(d, false);
        LinearLayout.LayoutParams downP = new LinearLayout.LayoutParams((int) (26 * d), (int) (20 * d));
        bar.addView(downBtn, downP);

        FrameLayout gripWrap = new FrameLayout(this);
        View gripPill = new View(this);
        GradientDrawable gripBg = new GradientDrawable();
        gripBg.setCornerRadius(99f * d);
        gripBg.setColor(withAlpha(themeTextSecondaryColor, themeIsLight ? 0x66 : 0x55));
        gripPill.setBackground(gripBg);
        FrameLayout.LayoutParams pillP = new FrameLayout.LayoutParams((int) (36 * d), Math.max(2, Math.round(3.5f * d)));
        pillP.gravity = Gravity.CENTER;
        gripWrap.addView(gripPill, pillP);
        LinearLayout.LayoutParams gripP = new LinearLayout.LayoutParams(0, (int) (20 * d), 1f);
        bar.addView(gripWrap, gripP);

        VectorArrowButtonView upBtn = new VectorArrowButtonView(d, true);
        LinearLayout.LayoutParams upP = new LinearLayout.LayoutParams((int) (26 * d), (int) (20 * d));
        bar.addView(upBtn, upP);

        outer.addView(bar, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.WRAP_CONTENT));

        upBtn.setOnClickListener(v -> {
            vibrate(10);
            int cardH = overlayContentView != null && overlayContentView.getHeight() > 0
                    ? overlayContentView.getHeight()
                    : Math.round(180f * d);
            String nextPreset = "bottom".equals(popupPositionPreset) ? "center" : "top";
            if (popupCustomTopPx >= 0) {
                int midY = computePresetTopY("center", cardH);
                nextPreset = popupCustomTopPx > midY + Math.round(30 * d) ? "center" : "top";
            }
            savePopupPreset(nextPreset);
            animateOverlayVerticalTo(computePresetTopY(nextPreset, cardH));
            if (!isMinimizedForLater && !hasStartedTasbih) {
                scheduleIdleDismiss(AUTO_DISMISS_IDLE_MS);
            }
        });

        downBtn.setOnClickListener(v -> {
            vibrate(10);
            int cardH = overlayContentView != null && overlayContentView.getHeight() > 0
                    ? overlayContentView.getHeight()
                    : Math.round(180f * d);
            String nextPreset = "top".equals(popupPositionPreset) ? "center" : "bottom";
            if (popupCustomTopPx >= 0) {
                int midY = computePresetTopY("center", cardH);
                nextPreset = popupCustomTopPx < midY - Math.round(30 * d) ? "center" : "bottom";
            }
            savePopupPreset(nextPreset);
            animateOverlayVerticalTo(computePresetTopY(nextPreset, cardH));
            if (!isMinimizedForLater && !hasStartedTasbih) {
                scheduleIdleDismiss(AUTO_DISMISS_IDLE_MS);
            }
        });

        final int padTop = Math.round(HOST_PAD_TOP_DP * d);
        gripWrap.setOnTouchListener(new View.OnTouchListener() {
            private float downRawY;
            private int startTopY;
            private boolean moved = false;

            @Override
            public boolean onTouch(View v, MotionEvent event) {
                if (overlayView == null || overlayParams == null || wm == null) return false;
                int cardH = overlayContentView != null && overlayContentView.getHeight() > 0
                        ? overlayContentView.getHeight()
                        : Math.round(180f * d);
                switch (event.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        downRawY = event.getRawY();
                        startTopY = overlayParams.y + padTop;
                        moved = false;
                        gripPill.animate().scaleX(1.22f).alpha(0.95f).setDuration(90).start();
                        handler.removeCallbacks(autoDismissRunnable);
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        float dy = event.getRawY() - downRawY;
                        if (Math.abs(dy) > 4f * d) moved = true;
                        int nextTopY = Math.max(
                                getMinAllowedTopY(),
                                Math.min(getMaxAllowedTopY(cardH), Math.round(startTopY + dy))
                        );
                        overlayParams.y = nextTopY - padTop;
                        try {
                            wm.updateViewLayout(overlayView, overlayParams);
                        } catch (Exception ignored) {
                        }
                        return true;
                    case MotionEvent.ACTION_UP:
                    case MotionEvent.ACTION_CANCEL:
                        gripPill.animate().scaleX(1f).alpha(1f).setDuration(150).start();
                        if (moved) {
                            int finalTopY = Math.max(
                                    getMinAllowedTopY(),
                                    Math.min(getMaxAllowedTopY(cardH), overlayParams.y + padTop)
                            );
                            savePopupCustomTopY(finalTopY);
                            vibrate(10);
                        }
                        if (!isMinimizedForLater && !hasStartedTasbih) {
                            scheduleIdleDismiss(AUTO_DISMISS_IDLE_MS);
                        }
                        return true;
                }
                return false;
            }
        });

        return outer;
    }

    private void showStandardTemplate(boolean playEntryAnim) {
        float d = density;
        int padSide = Math.round(HOST_PAD_SIDE_DP * d);
        int padTop = Math.round(HOST_PAD_TOP_DP * d);
        int padBot = Math.round(HOST_PAD_BOT_DP * d);
        int maxCardWidth = Math.min((int) (screenWidth * 0.92f), (int) (352 * d));
        View content;

        switch (activeTemplate) {
            case "dynamic-island":
                content = buildSmartCapsule();
                overlayContentView = content;
                overlayView = wrapInAnimationHost(content, maxCardWidth, padSide, padTop, padSide, padBot);
                overlayParams = createBaseParams(
                        maxCardWidth + padSide * 2,
                        Gravity.TOP | Gravity.CENTER_HORIZONTAL,
                        0,
                        computeInitialTopY(Math.round(150f * d)) - padTop
                );
                break;

            case "side-ribbon":
            case "compact-ticker":
                int dockWidth = Math.min((int) (screenWidth * 0.92f), (int) (("compact-ticker".equals(activeTemplate) ? 352 : 348) * d));
                content = "compact-ticker".equals(activeTemplate) ? buildCompactTicker() : buildSideRibbonDock();
                overlayContentView = content;
                overlayView = wrapInAnimationHost(content, dockWidth, padSide, padTop, padSide, padBot);
                overlayParams = createBaseParams(
                        dockWidth + padSide * 2,
                        "compact-ticker".equals(activeTemplate)
                                ? (Gravity.TOP | Gravity.CENTER_HORIZONTAL)
                                : (Gravity.TOP | (isRtl ? Gravity.RIGHT : Gravity.LEFT)),
                        "compact-ticker".equals(activeTemplate) ? 0 : ((int) (12 * d) - padSide),
                        computeInitialTopY(Math.round(140f * d)) - padTop
                );
                break;

            case "frosted-mist":
            case "arch-mihrab":
            case "royal-banner":
            case "crystal-prism":
            case "glass-card":
            default:
                int glassWidth = Math.min((int) (screenWidth * 0.92f), (int) (348 * d));
                content = buildStyledCardTemplate(activeTemplate);
                overlayContentView = content;
                overlayView = wrapInAnimationHost(content, glassWidth, padSide, padTop, padSide, padBot);
                overlayParams = createBaseParams(
                        glassWidth + padSide * 2,
                        Gravity.TOP | Gravity.CENTER_HORIZONTAL,
                        0,
                        computeInitialTopY(Math.round(190f * d)) - padTop
                );
                break;
        }

        attachOverlayAndAnimateEntry(playEntryAnim);
    }

    // -------------------------------------------------------------------------
    // Shared Translucent Frosted Glass + Dynamic Theme + Islamic Pattern
    // -------------------------------------------------------------------------
    private Drawable createLuxuryGlassBackground(float cornerRadiusDp) {
        return createLuxuryGlassBackground(cornerRadiusDp, "glass-card");
    }

    private Drawable createStyledTemplateBackground(String templateId) {
        if ("frosted-mist".equals(templateId)) {
            return createLuxuryGlassBackground(24f, "frosted-mist");
        }
        if ("arch-mihrab".equals(templateId)) {
            return createLuxuryGlassBackground(28f, "arch-mihrab");
        }
        if ("royal-banner".equals(templateId)) {
            return createLuxuryGlassBackground(22f, "royal-banner");
        }
        if ("crystal-prism".equals(templateId)) {
            return createLuxuryGlassBackground(12f, "crystal-prism");
        }
        return createLuxuryGlassBackground(24f, "glass-card");
    }

    private Drawable createLuxuryGlassBackground(float cornerRadiusDp, String templateStyle) {
        int borderColor = "royal-banner".equals(templateStyle) ? themeGoldColor : themeAccentColor;
        return new IslamicGeometricGlassDrawable(
                cornerRadiusDp,
                density,
                themeSurfaceStrongColor,
                themeCanvasColor,
                borderColor,
                themeGoldColor,
                themeIsLight,
                templateStyle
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
    private static int blendRgb(int c1, int c2, float ratio) {
        float inv = 1f - ratio;
        return Color.rgb(
                Math.min(255, Math.max(0, Math.round(Color.red(c1) * inv + Color.red(c2) * ratio))),
                Math.min(255, Math.max(0, Math.round(Color.green(c1) * inv + Color.green(c2) * ratio))),
                Math.min(255, Math.max(0, Math.round(Color.blue(c1) * inv + Color.blue(c2) * ratio)))
        );
    }

    private static class IslamicGeometricGlassDrawable extends Drawable {
        private final float cornerRadiusPx;
        private final float d;
        private final String templateStyle;
        private final int topSurfaceColor;
        private final int midSurfaceColor;
        private final int bottomCanvasColor;
        private final int accentGlowColor;
        private final int goldGlowColor;
        private final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint mistPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint goldMistPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint sheenPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint patternPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint archPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint topHighlightPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint innerAccentPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path clipPath = new Path();
        private final RectF boundsF = new RectF();
        private final RectF innerBoundsF = new RectF();
        private final RectF arcF = new RectF();
        private final boolean isLightSurface;
        private final boolean isFrosted;

        IslamicGeometricGlassDrawable(
                float cornerRadiusDp,
                float density,
                int surfaceColor,
                int canvasColor,
                int accentColor,
                int goldColor,
                boolean isLight,
                String templateStyle
        ) {
            this.d = density;
            this.cornerRadiusPx = cornerRadiusDp * density;
            this.templateStyle = templateStyle != null ? templateStyle : "glass-card";
            this.isLightSurface = isLight;
            this.isFrosted = "frosted-mist".equals(this.templateStyle);

            int frostedTopRgb = blendRgb(surfaceColor, Color.WHITE, isLight ? 0.35f : 0.14f);
            int bgAlphaTop = isFrosted ? (isLight ? 0xEB : 0xE6) : (isLight ? 0xF0 : 0xEC);
            int bgAlphaMid = isFrosted ? (isLight ? 0xE5 : 0xE1) : (isLight ? 0xEC : 0xE8);
            int bgAlphaBot = isFrosted ? (isLight ? 0xEE : 0xEA) : (isLight ? 0xF2 : 0xEE);
            this.topSurfaceColor = Color.argb(bgAlphaTop, Color.red(frostedTopRgb), Color.green(frostedTopRgb), Color.blue(frostedTopRgb));
            this.midSurfaceColor = Color.argb(bgAlphaMid, Color.red(surfaceColor), Color.green(surfaceColor), Color.blue(surfaceColor));
            this.bottomCanvasColor = Color.argb(bgAlphaBot, Color.red(canvasColor), Color.green(canvasColor), Color.blue(canvasColor));
            this.accentGlowColor = Color.argb(isLight ? 0x26 : 0x2C, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor));
            this.goldGlowColor = Color.argb(isLight ? 0x1A : 0x1E, Color.red(goldColor), Color.green(goldColor), Color.blue(goldColor));

            bgPaint.setStyle(Paint.Style.FILL);
            mistPaint.setStyle(Paint.Style.FILL);
            goldMistPaint.setStyle(Paint.Style.FILL);
            sheenPaint.setStyle(Paint.Style.FILL);

            int patAlpha = isFrosted ? (isLight ? 16 : 12) : (isLight ? 24 : 19);
            int archAlpha = isFrosted ? (isLight ? 14 : 10) : (isLight ? 22 : 18);
            patternPaint.setStyle(Paint.Style.STROKE);
            patternPaint.setStrokeWidth(0.85f * density);
            patternPaint.setColor(Color.argb(patAlpha, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor)));

            archPaint.setStyle(Paint.Style.STROKE);
            archPaint.setStrokeWidth(0.8f * density);
            archPaint.setColor(Color.argb(archAlpha, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor)));

            int rimRgb = blendRgb(accentColor, Color.WHITE, isFrosted ? 0.38f : 0.16f);
            borderPaint.setStyle(Paint.Style.STROKE);
            borderPaint.setStrokeWidth(("royal-banner".equals(this.templateStyle) ? 1.55f : 1.15f) * density);
            borderPaint.setColor(Color.argb(isLight ? 0x99 : 0x85, Color.red(rimRgb), Color.green(rimRgb), Color.blue(rimRgb)));

            topHighlightPaint.setStyle(Paint.Style.STROKE);
            topHighlightPaint.setStrokeWidth(1.1f * density);
            topHighlightPaint.setColor(Color.argb(isLight ? 0x90 : 0x42, 255, 255, 255));

            innerAccentPaint.setStyle(Paint.Style.STROKE);
            innerAccentPaint.setStrokeWidth(0.95f * density);
            innerAccentPaint.setColor(Color.argb(isLight ? 0x4A : 0x42, Color.red(goldColor), Color.green(goldColor), Color.blue(goldColor)));
        }

        @Override
        protected void onBoundsChange(Rect bounds) {
            super.onBoundsChange(bounds);
            boundsF.set(bounds);
            float inset = 0.6f * d;
            boundsF.inset(inset, inset);
            innerBoundsF.set(boundsF);
            innerBoundsF.inset(4.5f * d, 4.5f * d);
            float radius = Math.min(cornerRadiusPx, Math.min(boundsF.width(), boundsF.height()) / 2f);
            clipPath.reset();
            clipPath.addRoundRect(boundsF, radius, radius, Path.Direction.CW);

            bgPaint.setShader(new LinearGradient(
                    boundsF.left, boundsF.top, boundsF.right, boundsF.bottom,
                    new int[]{topSurfaceColor, midSurfaceColor, bottomCanvasColor},
                    new float[]{0f, 0.44f, 1f},
                    Shader.TileMode.CLAMP
            ));
            float w = Math.max(1f, boundsF.width());
            float h = Math.max(1f, boundsF.height());
            mistPaint.setShader(new RadialGradient(
                    boundsF.left + w * 0.14f, boundsF.top + h * 0.08f, w * 0.72f,
                    accentGlowColor, Color.TRANSPARENT, Shader.TileMode.CLAMP
            ));
            goldMistPaint.setShader(new RadialGradient(
                    boundsF.right - w * 0.12f, boundsF.bottom - h * 0.05f, w * 0.58f,
                    goldGlowColor, Color.TRANSPARENT, Shader.TileMode.CLAMP
            ));
            sheenPaint.setShader(new LinearGradient(
                    boundsF.left, boundsF.top, boundsF.left, boundsF.top + h * 0.42f,
                    Color.argb(isLightSurface ? 0x58 : 0x26, 255, 255, 255),
                    Color.TRANSPARENT,
                    Shader.TileMode.CLAMP
            ));
            topHighlightPaint.setShader(new LinearGradient(
                    boundsF.left, boundsF.top, boundsF.left, boundsF.top + h * 0.48f,
                    Color.argb(isLightSurface ? 0xA8 : 0x4A, 255, 255, 255),
                    Color.TRANSPARENT,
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
            canvas.drawRect(boundsF, mistPaint);
            canvas.drawRect(boundsF, goldMistPaint);
            canvas.drawRect(boundsF, sheenPaint);

            float w = boundsF.width();
            float h = boundsF.height();
            float cx = boundsF.centerX();
            float cy = boundsF.centerY();

            if ("arch-mihrab".equals(templateStyle)) {
                arcF.set(cx - w * 0.46f, boundsF.top + 4f * d, cx + w * 0.46f, boundsF.bottom + 36f * d);
                canvas.drawArc(arcF, 180f, 180f, false, innerAccentPaint);
                arcF.inset(8f * d, 8f * d);
                canvas.drawArc(arcF, 180f, 180f, false, archPaint);
            } else if ("crystal-prism".equals(templateStyle)) {
                canvas.drawLine(boundsF.left + w * 0.14f, boundsF.top, boundsF.left, boundsF.top + h * 0.34f, innerAccentPaint);
                canvas.drawLine(boundsF.right - w * 0.14f, boundsF.top, boundsF.right, boundsF.top + h * 0.34f, innerAccentPaint);
                canvas.drawLine(boundsF.left + w * 0.18f, boundsF.bottom, boundsF.right - w * 0.18f, boundsF.top, archPaint);
            } else if ("royal-banner".equals(templateStyle)) {
                float ir = Math.max(4f * d, Math.min(cornerRadiusPx, Math.min(innerBoundsF.width(), innerBoundsF.height()) / 2f) - 4.5f * d);
                canvas.drawRoundRect(innerBoundsF, ir, ir, innerAccentPaint);
            }

            if (!isFrosted) {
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
            }

            RectF rimF = new RectF(boundsF);
            rimF.inset(1.0f * d, 1.0f * d);
            float rimR = Math.max(2f, Math.min(cornerRadiusPx, Math.min(rimF.width(), rimF.height()) / 2f) - 1.0f * d);
            canvas.drawRoundRect(rimF, rimR, rimR, topHighlightPaint);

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

    private interface TargetSelectionListener {
        void onSelectTarget(int nextTarget);
    }

    private LinearLayout buildPopupTargetSelectorGrid(final TargetSelectionListener listener) {
        float d = density;
        LinearLayout grid = new LinearLayout(this);
        grid.setOrientation(LinearLayout.VERTICAL);
        grid.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        grid.setClipChildren(false);
        grid.setClipToPadding(false);

        int rows = 2;
        int cols = 5;
        for (int r = 0; r < rows; r++) {
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
            LinearLayout.LayoutParams rowLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT,
                    LinearLayout.LayoutParams.WRAP_CONTENT
            );
            if (r == 0) {
                rowLp.bottomMargin = Math.round(5f * d);
            }
            for (int c = 0; c < cols; c++) {
                int idx = r * cols + c;
                if (idx >= POPUP_TARGET_CHOICES.length) break;
                final int choice = POPUP_TARGET_CHOICES[idx];

                TextView chip = new TextView(this);
                chip.setTag(choice);
                chip.setText(String.valueOf(choice));
                chip.setGravity(Gravity.CENTER);
                chip.setTextSize(11f);
                chip.setTypeface(Typeface.DEFAULT_BOLD);
                chip.setMinHeight(Math.round(28f * d));
                chip.setPadding(Math.round(4f * d), Math.round(4f * d), Math.round(4f * d), Math.round(4f * d));
                attachTactileFeedback(chip);

                chip.setOnClickListener(v -> {
                    if (isClosing) return;
                    vibrate(10);
                    targetCount = choice;
                    if (!hasStartedTasbih || isPreviewMode) {
                        scheduleIdleDismiss(AUTO_DISMISS_IDLE_MS);
                    } else {
                        handler.removeCallbacks(autoDismissRunnable);
                    }
                    refreshPopupTargetChipStyles(grid);
                    listener.onSelectTarget(choice);
                });

                LinearLayout.LayoutParams chipLp = new LinearLayout.LayoutParams(
                        0,
                        LinearLayout.LayoutParams.WRAP_CONTENT,
                        1f
                );
                if (c < cols - 1) {
                    chipLp.rightMargin = Math.round(5f * d);
                }
                row.addView(chip, chipLp);
            }
            grid.addView(row, rowLp);
        }

        refreshPopupTargetChipStyles(grid);
        return grid;
    }

    private void refreshPopupTargetChipStyles(LinearLayout grid) {
        if (grid == null) return;
        float d = density;
        for (int r = 0; r < grid.getChildCount(); r++) {
            View child = grid.getChildAt(r);
            if (!(child instanceof LinearLayout)) continue;
            LinearLayout row = (LinearLayout) child;
            for (int c = 0; c < row.getChildCount(); c++) {
                View v = row.getChildAt(c);
                if (!(v instanceof TextView)) continue;
                TextView chip = (TextView) v;
                Object tagObj = chip.getTag();
                int choice = tagObj instanceof Integer ? (Integer) tagObj : 0;
                boolean active = (choice == targetCount);

                GradientDrawable bg = new GradientDrawable();
                bg.setCornerRadius(9f * d);
                if (active) {
                    bg.setColor(themeAccentColor);
                    bg.setStroke(Math.max(1, Math.round(1.1f * d)), themeGoldColor);
                    chip.setTextColor(themeAccentContrastColor);
                } else {
                    bg.setColor(withAlpha(themeCanvasColor, themeIsLight ? 0x22 : 0x52));
                    bg.setStroke(Math.max(1, Math.round(0.9f * d)), withAlpha(themeTextSecondaryColor, 0x3D));
                    chip.setTextColor(themeTextSecondaryColor);
                }
                chip.setBackground(wrapWithGoldRipple(bg));
            }
        }
    }

    // -------------------------------------------------------------------------
    // 1. Smart Floating Capsule (الكبسولة الذكية العائمة)
    // -------------------------------------------------------------------------
    private View buildSmartCapsule() {
        float d = density;
        LinearLayout capsule = new LinearLayout(this);
        capsule.setOrientation(LinearLayout.VERTICAL);
        capsule.setClipChildren(false);
        capsule.setClipToPadding(false);
        capsule.setPadding((int) (14 * d), (int) (7 * d), (int) (14 * d), (int) (11 * d));
        if (Build.VERSION.SDK_INT >= 21) capsule.setElevation(24 * d);
        capsule.setBackground(createLuxuryGlassBackground(26f));

        capsule.addView(buildVerticalDragBar());

        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);
        topRow.setClipChildren(false);
        topRow.setClipToPadding(false);

        VectorBellView bellBadge = new VectorBellView(d, true);
        LinearLayout.LayoutParams bellP = new LinearLayout.LayoutParams((int) (42 * d), (int) (42 * d));
        bellP.setMarginEnd((int) (8 * d));
        topRow.addView(bellBadge, bellP);

        TextView metaTv = new TextView(this);
        metaTv.setText(activeTitle + " · \u2066" + currentCount + " / " + targetCount + "\u2069");
        metaTv.setTextColor(themeGoldColor);
        metaTv.setTextSize(11.5f);
        metaTv.setTypeface(Typeface.DEFAULT_BOLD);
        metaTv.setLineSpacing(0, 1.15f);
        metaTv.setTextDirection(getLocaleTextDirection());
        LinearLayout.LayoutParams metaP = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        metaP.setMarginEnd((int) (8 * d));
        topRow.addView(metaTv, metaP);

        TextView tapBtn = createGradientPillButton(
                labelTasbihNow,
                999f,
                12.5f,
                7.5f,
                11.5f,
                themeAccentColor,
                themeGoldColor,
                themeAccentContrastColor
        );
        TasbihRippleButtonHost tapHost = new TasbihRippleButtonHost(tapBtn, 999f);
        LinearLayout.LayoutParams tapP = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        tapP.setMarginEnd((int) (6 * d));
        topRow.addView(tapHost, tapP);

        VectorMinimizeButtonView minBtn = new VectorMinimizeButtonView(d, 30);
        minBtn.setContentDescription(labelHideForLater);
        LinearLayout.LayoutParams minP = new LinearLayout.LayoutParams((int) (30 * d), (int) (30 * d));
        minP.setMarginEnd((int) (5 * d));
        topRow.addView(minBtn, minP);
        minBtn.setOnClickListener(v -> hideForLater());

        VectorCloseButtonView closeBtn = new VectorCloseButtonView(d, 30, true);
        topRow.addView(closeBtn, new LinearLayout.LayoutParams((int) (30 * d), (int) (30 * d)));
        capsule.addView(topRow);

        TextView dhikrTv = new TextView(this);
        dhikrTv.setText(activeBody);
        dhikrTv.setTextColor(themeTextPrimaryColor);
        dhikrTv.setTextSize(15f);
        dhikrTv.setTypeface(Typeface.DEFAULT_BOLD);
        dhikrTv.setGravity(Gravity.CENTER);
        dhikrTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        dhikrTv.setLineSpacing(0, 1.25f);
        dhikrTv.setPadding((int) (4 * d), (int) (10 * d), (int) (4 * d), (int) (8 * d));
        capsule.addView(dhikrTv);

        ProgressBar progBar = createSmoothProgressBar();
        progBar.setMax(targetCount * PROGRESS_PRECISION);
        progBar.setProgress(currentCount * PROGRESS_PRECISION);

        final LinearLayout[] targetGridHolder = new LinearLayout[1];
        TextView targetToggleBtn = new TextView(this);
        targetToggleBtn.setText("\u200E" + targetCount + " ▾\u200E");
        targetToggleBtn.setTextDirection(View.TEXT_DIRECTION_LTR);
        targetToggleBtn.setTextColor(themeGoldColor);
        targetToggleBtn.setTextSize(10.5f);
        targetToggleBtn.setTypeface(Typeface.DEFAULT_BOLD);
        targetToggleBtn.setGravity(Gravity.CENTER);
        targetToggleBtn.setPadding((int) (9 * d), (int) (4 * d), (int) (9 * d), (int) (4 * d));
        GradientDrawable toggleBg = new GradientDrawable();
        toggleBg.setCornerRadius(999f * d);
        toggleBg.setColor(withAlpha(themeCanvasColor, themeIsLight ? 0x33 : 0x66));
        toggleBg.setStroke(Math.max(1, Math.round(0.9f * d)), withAlpha(themeGoldColor, 0x66));
        targetToggleBtn.setBackground(wrapWithGoldRipple(toggleBg));
        LinearLayout.LayoutParams ttP = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        ttP.setMarginStart((int) (6 * d));
        ttP.setMarginEnd((int) (5 * d));
        if (currentCount >= targetCount) {
            targetToggleBtn.setVisibility(View.GONE);
        }
        topRow.addView(targetToggleBtn, Math.max(0, topRow.getChildCount() - 2), ttP);

        targetGridHolder[0] = buildPopupTargetSelectorGrid(nextTarget -> {
            progBar.setMax(targetCount * PROGRESS_PRECISION);
            animateProgressBar(progBar, currentCount);
            targetToggleBtn.setText("\u200E" + targetCount + " ▾\u200E");
            if (targetGridHolder[0] != null) targetGridHolder[0].setVisibility(View.GONE);
            if (currentCount >= targetCount) {
                wasMissed = false;
                bellBadge.setCompleted(true);
                metaTv.setTextColor(Color.parseColor("#34D399"));
                metaTv.setText(activeTitle + " · \u2066" + currentCount + " / " + targetCount + "\u2069");
                dhikrTv.setText(labelCompleted);
                dhikrTv.setTextDirection(getLocaleTextDirection());
                dhikrTv.setTextColor(themeGoldColor);
                tapHost.setVisibility(View.GONE);
                targetToggleBtn.setVisibility(View.GONE);
                scheduleCompletedDismiss();
            } else {
                metaTv.setText(activeTitle + " · \u2066" + currentCount + " / " + targetCount + "\u2069");
            }
        });
        targetGridHolder[0].setVisibility(View.GONE);
        targetToggleBtn.setOnClickListener(v -> {
            if (targetGridHolder[0] == null) return;
            boolean nextVisible = targetGridHolder[0].getVisibility() != View.VISIBLE;
            targetGridHolder[0].setVisibility(nextVisible ? View.VISIBLE : View.GONE);
            targetToggleBtn.setText("\u200E" + targetCount + (nextVisible ? " ▴\u200E" : " ▾\u200E"));
        });
        LinearLayout.LayoutParams tgP = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        tgP.setMargins(0, 0, 0, (int) (8 * d));
        capsule.addView(targetGridHolder[0], tgP);

        LinearLayout.LayoutParams pbP = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, (int) (4.5f * d));
        pbP.setMargins(0, 0, 0, (int) (2 * d));
        capsule.addView(progBar, pbP);

        closeBtn.setOnClickListener(v -> closeManually());
        tapBtn.setOnClickListener(v -> {
            if (currentCount >= targetCount) return;
            bellBadge.triggerTapPulse();
            tapHost.triggerRipples();
            recordTapIncrement();
            animateProgressBar(progBar, currentCount);
            if (currentCount >= targetCount) {
                wasMissed = false;
                bellBadge.setCompleted(true);
                metaTv.setTextColor(Color.parseColor("#34D399"));
                metaTv.setText(activeTitle + " · \u2066" + currentCount + " / " + targetCount + "\u2069");
                dhikrTv.setText(labelCompleted);
                dhikrTv.setTextDirection(getLocaleTextDirection());
                dhikrTv.setTextColor(themeGoldColor);
                tapHost.setVisibility(View.GONE);
                if (targetGridHolder[0] != null) targetGridHolder[0].setVisibility(View.GONE);
                scheduleCompletedDismiss();
            } else {
                metaTv.setText(activeTitle + " · \u2066" + currentCount + " / " + targetCount + "\u2069");
            }
        });

        return capsule;
    }

    // -------------------------------------------------------------------------
    // 2. Luminous Glass Card + Arch Mihrab + Royal Banner + Crystal Prism
    // -------------------------------------------------------------------------
    private View buildStyledCardTemplate(String templateId) {
        boolean isFrosted = "frosted-mist".equals(templateId);
        boolean isArch = "arch-mihrab".equals(templateId);
        boolean isRoyal = "royal-banner".equals(templateId);
        boolean isPrism = "crystal-prism".equals(templateId);

        float d = density;
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setClipChildren(false);
        card.setClipToPadding(false);
        if (isFrosted) {
            card.setPadding(0, 0, 0, 0);
        } else {
            card.setPadding((int) (13 * d), (int) (7 * d), (int) (13 * d), (int) (11 * d));
        }
        if (Build.VERSION.SDK_INT >= 21) card.setElevation(22 * d);
        card.setBackground(createStyledTemplateBackground(templateId));

        if (isRoyal) {
            View crown = new View(this);
            GradientDrawable crownBg = new GradientDrawable(
                    GradientDrawable.Orientation.LEFT_RIGHT,
                    new int[]{Color.TRANSPARENT, themeGoldColor, Color.TRANSPARENT}
            );
            crownBg.setCornerRadius(99f * d);
            crown.setBackground(crownBg);
            LinearLayout.LayoutParams crownP = new LinearLayout.LayoutParams((int) (120 * d), Math.max(2, (int) (3 * d)));
            crownP.gravity = Gravity.CENTER_HORIZONTAL;
            crownP.bottomMargin = (int) (5 * d);
            card.addView(crown, crownP);
        }

        int dividerColor = withAlpha(themeTextSecondaryColor, themeIsLight ? 0x2E : 0x28);

        LinearLayout headerSection = new LinearLayout(this);
        headerSection.setOrientation(LinearLayout.VERTICAL);
        if (isFrosted) {
            headerSection.setPadding((int) (12 * d), (int) (4 * d), (int) (12 * d), (int) (9 * d));
        }
        headerSection.addView(buildVerticalDragBar());

        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);

        VectorBellView bellBox = new VectorBellView(d, true);
        if (isPrism) {
            bellBox.setRotation(10f);
        }
        LinearLayout.LayoutParams bellP = new LinearLayout.LayoutParams((int) (32 * d), (int) (32 * d));
        bellP.setMarginEnd((int) (9 * d));
        topRow.addView(bellBox, bellP);

        boolean isRtlHeader = isRtl;
        LinearLayout titleCol = new LinearLayout(this);
        titleCol.setOrientation(LinearLayout.VERTICAL);
        titleCol.setLayoutDirection(isRtlHeader ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        titleCol.setGravity(isRtlHeader ? Gravity.RIGHT : Gravity.LEFT);

        TextView titleTv = new TextView(this);
        titleTv.setText(activeTitle);
        titleTv.setTextColor(isRoyal || isArch ? themeGoldColor : themeAccentColor);
        titleTv.setTextSize(12.5f);
        titleTv.setTypeface(Typeface.DEFAULT_BOLD);
        titleTv.setTextDirection(getLocaleTextDirection());
        titleCol.addView(titleTv, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        TextView subTv = new TextView(this);
        subTv.setText(currentCount + " / " + targetCount);
        subTv.setTextColor(withAlpha(themeTextSecondaryColor, themeIsLight ? 0xEE : 0xDC));
        subTv.setTextSize(10.5f);
        subTv.setTypeface(Typeface.DEFAULT_BOLD);
        subTv.setTextDirection(View.TEXT_DIRECTION_LTR);
        if (Build.VERSION.SDK_INT >= 21) subTv.setFontFeatureSettings("tnum");
        subTv.setGravity(isRtlHeader ? Gravity.RIGHT : Gravity.LEFT);
        LinearLayout.LayoutParams subLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        subLp.topMargin = Math.round(1.5f * d);
        titleCol.addView(subTv, subLp);

        LinearLayout.LayoutParams titleColLp = new LinearLayout.LayoutParams(
                0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        titleColLp.setMarginEnd((int) (6 * d));
        topRow.addView(titleCol, titleColLp);

        TextView targetToggleBtn = new TextView(this);
        targetToggleBtn.setText("#  " + targetCount + "  ▾");
        targetToggleBtn.setTextDirection(View.TEXT_DIRECTION_LTR);
        targetToggleBtn.setTextColor(themeTextPrimaryColor);
        targetToggleBtn.setTextSize(10.5f);
        targetToggleBtn.setTypeface(Typeface.DEFAULT_BOLD);
        targetToggleBtn.setGravity(Gravity.CENTER);
        targetToggleBtn.setPadding((int) (10 * d), (int) (6 * d), (int) (10 * d), (int) (6 * d));
        GradientDrawable toggleBg = new GradientDrawable();
        toggleBg.setCornerRadius(11f * d);
        toggleBg.setColor(themeIsLight ? Color.argb(0x88, 255, 255, 255) : Color.argb(0x16, 255, 255, 255));
        toggleBg.setStroke(Math.max(1, Math.round(0.95f * d)), themeIsLight ? withAlpha(themeTextSecondaryColor, 0x35) : Color.argb(0x36, 255, 255, 255));
        targetToggleBtn.setBackground(wrapWithGoldRipple(toggleBg));
        LinearLayout.LayoutParams ttP = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        ttP.setMarginEnd((int) (6 * d));
        topRow.addView(targetToggleBtn, ttP);

        View minBtn = isFrosted ? createSquareIconButton("min") : new VectorMinimizeButtonView(d, 28);
        minBtn.setContentDescription(labelHideForLater);
        LinearLayout.LayoutParams minP = new LinearLayout.LayoutParams(
                (int) ((isFrosted ? 30 : 28) * d), (int) ((isFrosted ? 30 : 28) * d));
        minP.setMarginEnd((int) (6 * d));
        topRow.addView(minBtn, minP);
        minBtn.setOnClickListener(v -> hideForLater());

        View closeX = isFrosted ? createSquareIconButton("close") : new VectorCloseButtonView(d, 28, true);
        topRow.addView(closeX, new LinearLayout.LayoutParams(
                (int) ((isFrosted ? 30 : 28) * d), (int) ((isFrosted ? 30 : 28) * d)));
        headerSection.addView(topRow);

        final LinearLayout[] targetGridHolder = new LinearLayout[1];

        LinearLayout bodyStage = new LinearLayout(this);
        bodyStage.setOrientation(LinearLayout.VERTICAL);
        bodyStage.setGravity(Gravity.CENTER);
        if (isFrosted) {
            bodyStage.setPadding(0, 0, 0, 0);
            GradientDrawable stageBg = new GradientDrawable(
                    GradientDrawable.Orientation.TOP_BOTTOM,
                    new int[]{
                            themeIsLight ? Color.argb(0x88, 255, 255, 255) : Color.argb(0x18, 255, 255, 255),
                            withAlpha(themeCanvasColor, themeIsLight ? 0x62 : 0x5E)
                    }
            );
            stageBg.setCornerRadius(16f * d);
            stageBg.setStroke(Math.max(1, Math.round(0.95f * d)), themeIsLight ? withAlpha(themeTextSecondaryColor, 0x35) : Color.argb(0x34, 255, 255, 255));
            bodyStage.setBackground(stageBg);
        } else {
            bodyStage.setPadding((int) (10 * d), (int) (10 * d), (int) (10 * d), (int) (10 * d));
        }

        TextView dhikrTv = new TextView(this);
        dhikrTv.setText(activeBody);
        dhikrTv.setTextColor(themeTextPrimaryColor);
        dhikrTv.setTextSize(15.5f);
        dhikrTv.setTypeface(Typeface.DEFAULT_BOLD);
        dhikrTv.setGravity(Gravity.CENTER);
        dhikrTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        dhikrTv.setLineSpacing(0, 1.32f);
        if (isFrosted) {
            dhikrTv.setPadding((int) (14 * d), (int) (14 * d), (int) (14 * d), (int) (12 * d));
        }
        bodyStage.addView(dhikrTv, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        ProgressBar progBar = createSmoothProgressBar();
        progBar.setMax(targetCount * PROGRESS_PRECISION);
        progBar.setProgress(currentCount * PROGRESS_PRECISION);

        if (isFrosted) {
            LinearLayout.LayoutParams stagePbLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, Math.max(3, Math.round(2.5f * d)));
            stagePbLp.setMargins((int) (12 * d), 0, (int) (12 * d), Math.round(1.5f * d));
            bodyStage.addView(progBar, stagePbLp);
        }

        LinearLayout botRow = new LinearLayout(this);
        botRow.setOrientation(LinearLayout.HORIZONTAL);
        botRow.setGravity(Gravity.CENTER_VERTICAL);
        botRow.setClipChildren(false);
        botRow.setClipToPadding(false);

        float btnCorner = isRoyal ? 999f : 12f;
        final TextView[] tapCountHolder = new TextView[1];
        LinearLayout tapBtn = createGradientCounterPillButton(
                labelTasbihNow,
                currentCount,
                targetCount,
                tapCountHolder,
                btnCorner,
                16f,
                10f,
                12.5f,
                themeAccentColor,
                themeGoldColor,
                themeAccentContrastColor,
                isFrosted
        );
        TasbihRippleButtonHost tapHost = new TasbihRippleButtonHost(tapBtn, btnCorner, true);

        if (isFrosted) {
            LinearLayout.LayoutParams tapLp = new LinearLayout.LayoutParams(
                    0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
            tapLp.setMarginEnd((int) (8 * d));
            botRow.addView(tapHost, tapLp);

            View dismissSqBtn = createSquareIconButton("close");
            dismissSqBtn.setOnClickListener(v -> closeManually());
            botRow.addView(dismissSqBtn, new LinearLayout.LayoutParams((int) (38 * d), (int) (38 * d)));
        } else {
            botRow.addView(tapHost, new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        }

        targetGridHolder[0] = buildPopupTargetSelectorGrid(nextTarget -> {
            progBar.setMax(targetCount * PROGRESS_PRECISION);
            animateProgressBar(progBar, currentCount);
            subTv.setText(currentCount + " / " + targetCount);
            targetToggleBtn.setText("#  " + targetCount + "  ▾");
            if (targetGridHolder[0] != null) targetGridHolder[0].setVisibility(View.GONE);
            if (currentCount >= targetCount) {
                wasMissed = false;
                bellBox.setCompleted(true);
                dhikrTv.setText(labelCompleted);
                dhikrTv.setTextDirection(getLocaleTextDirection());
                dhikrTv.setTextColor(themeGoldColor);
                botRow.setVisibility(View.GONE);
                targetToggleBtn.setVisibility(View.GONE);
                scheduleCompletedDismiss();
            } else if (tapCountHolder[0] != null) {
                tapCountHolder[0].setText(isFrosted
                        ? ("(" + currentCount + "/" + targetCount + ")")
                        : ("(" + currentCount + " / " + targetCount + ")"));
            }
        });
        targetGridHolder[0].setVisibility(View.GONE);
        LinearLayout.LayoutParams tgP = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        tgP.setMargins(0, (int) (8 * d), 0, 0);
        headerSection.addView(targetGridHolder[0], tgP);
        card.addView(headerSection);

        targetToggleBtn.setOnClickListener(v -> {
            if (targetGridHolder[0] == null) return;
            boolean nextVisible = targetGridHolder[0].getVisibility() != View.VISIBLE;
            targetGridHolder[0].setVisibility(nextVisible ? View.VISIBLE : View.GONE);
            targetToggleBtn.setText("#  " + targetCount + (nextVisible ? "  ▴" : "  ▾"));
        });

        if (isFrosted) {
            View divTop = new View(this);
            divTop.setBackgroundColor(dividerColor);
            card.addView(divTop, new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, Math.max(1, Math.round(0.9f * d))));

            LinearLayout stageWrap = new LinearLayout(this);
            stageWrap.setOrientation(LinearLayout.VERTICAL);
            stageWrap.setPadding((int) (12 * d), (int) (10 * d), (int) (12 * d), (int) (10 * d));
            stageWrap.addView(bodyStage, new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
            card.addView(stageWrap);

            if (currentCount >= targetCount) {
                targetToggleBtn.setVisibility(View.GONE);
            } else {
                View divBot = new View(this);
                divBot.setBackgroundColor(dividerColor);
                card.addView(divBot, new LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.MATCH_PARENT, Math.max(1, Math.round(0.9f * d))));

                LinearLayout footerWrap = new LinearLayout(this);
                footerWrap.setOrientation(LinearLayout.VERTICAL);
                footerWrap.setPadding((int) (12 * d), (int) (9 * d), (int) (12 * d), (int) (10 * d));
                footerWrap.setBackgroundColor(themeIsLight ? Color.argb(0x22, 255, 255, 255) : Color.argb(0x0D, 255, 255, 255));
                footerWrap.addView(botRow);
                card.addView(footerWrap);
            }
        } else {
            LinearLayout.LayoutParams stageLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            stageLp.setMargins(0, (int) (8 * d), 0, (int) (8 * d));
            card.addView(bodyStage, stageLp);

            LinearLayout.LayoutParams pbP = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, (int) (4.5f * d));
            pbP.setMargins(0, 0, 0, (int) (9 * d));
            card.addView(progBar, pbP);

            if (currentCount >= targetCount) {
                targetToggleBtn.setVisibility(View.GONE);
                botRow.setVisibility(View.GONE);
            }
            card.addView(botRow);
        }

        closeX.setOnClickListener(v -> closeManually());
        tapBtn.setOnClickListener(v -> {
            if (currentCount >= targetCount) return;
            bellBox.triggerTapPulse();
            tapHost.triggerRipples();
            recordTapIncrement();
            animateProgressBar(progBar, currentCount);
            subTv.setText(currentCount + " / " + targetCount);
            if (currentCount >= targetCount) {
                wasMissed = false;
                bellBox.setCompleted(true);
                dhikrTv.setText(labelCompleted);
                dhikrTv.setTextDirection(getLocaleTextDirection());
                dhikrTv.setTextColor(themeGoldColor);
                botRow.setVisibility(View.GONE);
                targetToggleBtn.setVisibility(View.GONE);
                if (targetGridHolder[0] != null) targetGridHolder[0].setVisibility(View.GONE);
                scheduleCompletedDismiss();
            } else if (tapCountHolder[0] != null) {
                tapCountHolder[0].setText(isFrosted
                        ? ("(" + currentCount + "/" + targetCount + ")")
                        : ("(" + currentCount + " / " + targetCount + ")"));
            }
        });

        return card;
    }

    // -------------------------------------------------------------------------
    // 3. Sleek Edge Dock & 8. Compact Ticker
    // -------------------------------------------------------------------------
    private View buildCompactTicker() {
        return buildDockInternal(true);
    }

    private View buildSideRibbonDock() {
        return buildDockInternal(false);
    }

    private View buildDockInternal(boolean isTicker) {
        float d = density;
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setClipChildren(false);
        root.setClipToPadding(false);
        root.setPadding((int) (13 * d), (int) (7 * d), (int) (13 * d), (int) (12 * d));
        if (Build.VERSION.SDK_INT >= 21) root.setElevation(24 * d);
        root.setBackground(createLuxuryGlassBackground(isTicker ? 30f : 20f));

        root.addView(buildVerticalDragBar());

        LinearLayout dock = new LinearLayout(this);
        dock.setOrientation(LinearLayout.HORIZONTAL);
        dock.setGravity(Gravity.CENTER_VERTICAL);
        dock.setClipChildren(false);
        dock.setClipToPadding(false);

        if (isTicker) {
            VectorBellView leadIcon = new VectorBellView(d, true);
            LinearLayout.LayoutParams iconP = new LinearLayout.LayoutParams((int) (36 * d), (int) (36 * d));
            iconP.setMarginEnd((int) (10 * d));
            dock.addView(leadIcon, iconP);
        }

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
        catTv.setLineSpacing(0, 1.15f);
        catTv.setTextDirection(getLocaleTextDirection());
        headerRow.addView(catTv, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        VectorMinimizeButtonView minBtn = new VectorMinimizeButtonView(d, 28);
        minBtn.setContentDescription(labelHideForLater);
        LinearLayout.LayoutParams minP = new LinearLayout.LayoutParams((int) (28 * d), (int) (28 * d));
        minP.setMarginEnd((int) (5 * d));
        headerRow.addView(minBtn, minP);
        minBtn.setOnClickListener(v -> hideForLater());

        VectorCloseButtonView closeX = new VectorCloseButtonView(d, 28, true);
        headerRow.addView(closeX, new LinearLayout.LayoutParams((int) (28 * d), (int) (28 * d)));
        bodyCol.addView(headerRow);

        TextView dhikrTv = new TextView(this);
        dhikrTv.setText(activeBody);
        dhikrTv.setTextColor(themeTextPrimaryColor);
        dhikrTv.setTextSize(14.5f);
        dhikrTv.setTypeface(Typeface.DEFAULT_BOLD);
        dhikrTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        dhikrTv.setGravity(Gravity.START);
        dhikrTv.setLineSpacing(0, 1.25f);
        dhikrTv.setPadding(0, (int) (4 * d), 0, (int) (7 * d));
        bodyCol.addView(dhikrTv);

        ProgressBar progBar = createSmoothProgressBar();
        progBar.setMax(targetCount * PROGRESS_PRECISION);
        progBar.setProgress(currentCount * PROGRESS_PRECISION);

        final LinearLayout[] targetGridHolder = new LinearLayout[1];
        targetGridHolder[0] = buildPopupTargetSelectorGrid(nextTarget -> {
            progBar.setMax(targetCount * PROGRESS_PRECISION);
            animateProgressBar(progBar, currentCount);
            if (currentCount >= targetCount) {
                wasMissed = false;
                ringBtn.setState(currentCount, targetCount, true);
                dhikrTv.setText(labelCompleted);
                dhikrTv.setTextDirection(getLocaleTextDirection());
                dhikrTv.setTextColor(themeGoldColor);
                if (targetGridHolder[0] != null) targetGridHolder[0].setVisibility(View.GONE);
                scheduleCompletedDismiss();
            } else {
                ringBtn.setState(currentCount, targetCount, false);
            }
        });
        LinearLayout.LayoutParams tgP = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        tgP.setMargins(0, 0, 0, (int) (7 * d));
        if (currentCount >= targetCount) {
            targetGridHolder[0].setVisibility(View.GONE);
        }
        bodyCol.addView(targetGridHolder[0], tgP);

        bodyCol.addView(progBar, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, (int) (4.5f * d)));

        dock.addView(bodyCol, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));
        root.addView(dock);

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
                if (targetGridHolder[0] != null) targetGridHolder[0].setVisibility(View.GONE);
                scheduleCompletedDismiss();
            } else {
                ringBtn.setState(currentCount, targetCount, false);
            }
        });

        return root;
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
        orbMask.setShape(GradientDrawable.RECTANGLE);
        orbMask.setCornerRadius(18f * d);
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
            applyLanguageDirection(overlayView);
            container.setAlpha(1f);
            container.setTranslationX(0f);
            container.setTranslationY(0f);
            container.setScaleX(1f);
            container.setScaleY(1f);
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
        int cardW = Math.min((int) (screenWidth * 0.92f), (int) (380 * d));
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setClipChildren(false);
        card.setClipToPadding(false);
        card.setPadding((int) (15 * d), (int) (8 * d), (int) (15 * d), (int) (14 * d));
        if (Build.VERSION.SDK_INT >= 21) card.setElevation(24 * d);
        card.setBackground(createLuxuryGlassBackground(24f));

        card.addView(buildVerticalDragBar());

        LinearLayout topRow = new LinearLayout(this);
        topRow.setOrientation(LinearLayout.HORIZONTAL);
        topRow.setGravity(Gravity.CENTER_VERTICAL);

        VectorBellView gemIcon = new VectorBellView(d, true);
        LinearLayout.LayoutParams gemP = new LinearLayout.LayoutParams((int) (36 * d), (int) (36 * d));
        gemP.setMarginEnd((int) (8 * d));
        topRow.addView(gemIcon, gemP);

        TextView titleTv = new TextView(this);
        titleTv.setText(activeTitle);
        titleTv.setTextColor(themeGoldColor);
        titleTv.setTextSize(12.5f);
        titleTv.setTypeface(Typeface.DEFAULT_BOLD);
        titleTv.setLineSpacing(0, 1.15f);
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
        dhikrTv.setLineSpacing(0, 1.25f);
        dhikrTv.setPadding((int) (2 * d), (int) (12 * d), (int) (2 * d), (int) (10 * d));
        card.addView(dhikrTv);

        ProgressBar progBar = createSmoothProgressBar();
        progBar.setMax(targetCount * PROGRESS_PRECISION);
        progBar.setProgress(currentCount * PROGRESS_PRECISION);

        LinearLayout botRow = new LinearLayout(this);
        botRow.setOrientation(LinearLayout.HORIZONTAL);
        botRow.setGravity(Gravity.CENTER_VERTICAL);
        botRow.setClipChildren(false);
        botRow.setClipToPadding(false);

        final TextView[] tapCountHolder = new TextView[1];
        LinearLayout tapBtn = createGradientCounterPillButton(
                labelTasbihNow,
                currentCount,
                targetCount,
                tapCountHolder,
                14f,
                15f,
                8.5f,
                12f,
                themeAccentColor,
                themeGoldColor,
                themeAccentContrastColor,
                false
        );
        TasbihRippleButtonHost tapHost = new TasbihRippleButtonHost(tapBtn, 14f);
        botRow.addView(tapHost);

        botRow.addView(new View(this), new LinearLayout.LayoutParams(0, 1, 1f));

        TextView closeTextBtn = createSecondaryDismissButton(labelClose);
        botRow.addView(closeTextBtn);

        final LinearLayout[] targetGridHolder = new LinearLayout[1];
        targetGridHolder[0] = buildPopupTargetSelectorGrid(nextTarget -> {
            progBar.setMax(targetCount * PROGRESS_PRECISION);
            animateProgressBar(progBar, currentCount);
            if (currentCount >= targetCount) {
                wasMissed = false;
                gemIcon.setCompleted(true);
                dhikrTv.setText(labelCompleted);
                dhikrTv.setTextDirection(getLocaleTextDirection());
                dhikrTv.setTextColor(themeGoldColor);
                botRow.setVisibility(View.GONE);
                if (targetGridHolder[0] != null) targetGridHolder[0].setVisibility(View.GONE);
                scheduleCompletedDismiss();
            } else if (tapCountHolder[0] != null) {
                tapCountHolder[0].setText("(" + currentCount + " / " + targetCount + ")");
            }
        });
        LinearLayout.LayoutParams tgP = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        tgP.setMargins(0, 0, 0, (int) (10 * d));
        if (currentCount >= targetCount) {
            targetGridHolder[0].setVisibility(View.GONE);
            botRow.setVisibility(View.GONE);
        }
        card.addView(targetGridHolder[0], tgP);

        LinearLayout.LayoutParams pbP = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, (int) (5.5f * d));
        pbP.setMargins(0, 0, 0, (int) (12 * d));
        card.addView(progBar, pbP);

        card.addView(botRow);

        minimizeBtn.setOnClickListener(v -> hideForLater());
        closeX.setOnClickListener(v -> closeManually());
        closeTextBtn.setOnClickListener(v -> closeManually());
        tapBtn.setOnClickListener(v -> {
            if (currentCount >= targetCount) return;
            gemIcon.triggerTapPulse();
            tapHost.triggerRipples();
            recordTapIncrement();
            animateProgressBar(progBar, currentCount);
            if (currentCount >= targetCount) {
                wasMissed = false;
                gemIcon.setCompleted(true);
                dhikrTv.setText(labelCompleted);
                dhikrTv.setTextDirection(getLocaleTextDirection());
                dhikrTv.setTextColor(themeGoldColor);
                botRow.setVisibility(View.GONE);
                if (targetGridHolder[0] != null) targetGridHolder[0].setVisibility(View.GONE);
                scheduleCompletedDismiss();
            } else if (tapCountHolder[0] != null) {
                tapCountHolder[0].setText("(" + currentCount + " / " + targetCount + ")");
            }
        });

        overlayContentView = card;
        overlayView = wrapInAnimationHost(card, cardW, padSide, padTop, padSide, padBot);
        overlayParams = createBaseParams(
                cardW + padSide * 2,
                Gravity.TOP | Gravity.CENTER_HORIZONTAL,
                0,
                computeInitialTopY(Math.round(220f * d)) - padTop
        );
        attachOverlayAndAnimateEntry(playEntryAnim);
        if (!hasStartedTasbih) {
            scheduleIdleDismiss(AUTO_DISMISS_IDLE_MS);
        }
    }

    private void hideForLater() {
        if (isClosing) return;
        vibrate(14);
        isMinimizedForLater = true;
        wasMissed = false;
        handler.removeCallbacks(autoDismissRunnable);
        if ("floating-bubble".equals(activeTemplate)) {
            showCollapsedGemOrb(false);
        } else {
            showMinimizedFloatingIcon(true);
        }
    }

    private void restoreFromMinimized() {
        if (isClosing) return;
        vibrate(14);
        isMinimizedForLater = false;
        if ("floating-bubble".equals(activeTemplate)) {
            showExpandedGemCard(true);
        } else {
            removeOverlayImmediate();
            showStandardTemplate(true);
            if (!hasStartedTasbih) {
                scheduleIdleDismiss(AUTO_DISMISS_IDLE_MS);
            }
        }
    }

    private void showMinimizedFloatingIcon(boolean playEntryAnim) {
        removeOverlayImmediate();
        float d = density;
        int boxSize = (int) (78 * d);
        int padH = Math.round(ORB_HOST_PAD_H_DP * d);
        int padTop = Math.round(ORB_HOST_PAD_TOP_DP * d);
        int padBot = Math.round(ORB_HOST_PAD_BOT_DP * d);

        FrameLayout container = new FrameLayout(this);
        container.setClipChildren(false);
        container.setClipToPadding(false);

        MinimizedReminderBadgeView badgeView = new MinimizedReminderBadgeView(d);
        badgeView.setProgress(currentCount, targetCount, currentCount >= targetCount);
        badgeView.setContentDescription(labelRestore);
        GradientDrawable badgeMask = new GradientDrawable();
        badgeMask.setShape(GradientDrawable.RECTANGLE);
        badgeMask.setCornerRadius(18f * d);
        badgeMask.setColor(Color.TRANSPARENT);
        badgeView.setBackground(wrapWithGoldRipple(badgeMask));

        FrameLayout.LayoutParams badgeP = new FrameLayout.LayoutParams((int) (64 * d), (int) (64 * d));
        badgeP.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;
        container.addView(badgeView, badgeP);

        VectorCloseButtonView dismissChip = new VectorCloseButtonView(d, 22, true);
        FrameLayout.LayoutParams chipP = new FrameLayout.LayoutParams((int) (22 * d), (int) (22 * d));
        chipP.gravity = Gravity.TOP | (isRtl ? Gravity.LEFT : Gravity.RIGHT);
        container.addView(dismissChip, chipP);
        dismissChip.setOnClickListener(v -> closeManually());

        if (orbWindowX < 0 || orbWindowY < 0) {
            orbWindowX = isRtl
                    ? (screenWidth - boxSize - (int) (12 * d))
                    : (int) (12 * d);
            orbWindowY = Math.max(getMinAllowedTopY(), Math.min(screenHeight - boxSize - (int) (120 * d), (int) (screenHeight * 0.42f)));
        }

        FrameLayout host = new FrameLayout(this);
        host.setClipChildren(false);
        host.setClipToPadding(false);
        host.setPadding(padH, padTop, padH, padBot);
        host.addView(container, new FrameLayout.LayoutParams(boxSize, boxSize));

        overlayContentView = container;
        overlayView = host;
        overlayParams = createBaseParams(
                boxSize + padH * 2,
                Gravity.TOP | Gravity.LEFT,
                orbWindowX - padH,
                orbWindowY - padTop
        );
        overlayParams.height = boxSize + padTop + padBot;
        applyLanguageDirection(overlayView);
        wm.addView(overlayView, overlayParams);

        if (playEntryAnim) {
            container.setScaleX(0.72f);
            container.setScaleY(0.72f);
            container.setAlpha(0f);
            container.animate()
                    .scaleX(1f)
                    .scaleY(1f)
                    .alpha(1f)
                    .setDuration(240L)
                    .setInterpolator(new OvershootInterpolator(1.25f))
                    .start();
        }

        if (minimizedBobAnimator != null) {
            minimizedBobAnimator.cancel();
        }
        minimizedBobAnimator = ValueAnimator.ofFloat(0f, 1f);
        minimizedBobAnimator.setDuration(2400L);
        minimizedBobAnimator.setRepeatMode(ValueAnimator.REVERSE);
        minimizedBobAnimator.setRepeatCount(ValueAnimator.INFINITE);
        minimizedBobAnimator.setInterpolator(new android.view.animation.AccelerateDecelerateInterpolator());
        minimizedBobAnimator.addUpdateListener(anim -> {
            if (container == overlayContentView && !isClosing) {
                float p = (float) anim.getAnimatedValue();
                container.setTranslationY(-4.5f * d * p);
            }
        });
        minimizedBobAnimator.start();

        final int touchSlop = ViewConfiguration.get(this).getScaledTouchSlop();
        badgeView.setOnTouchListener(new View.OnTouchListener() {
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
                        badgeView.triggerTapBurst();
                        v.animate().scaleX(0.92f).scaleY(0.92f).setDuration(80).start();
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        float dx = event.getRawX() - downRawX;
                        float dy = event.getRawY() - downRawY;
                        if (!dragging && (Math.abs(dx) > touchSlop || Math.abs(dy) > touchSlop)) {
                            dragging = true;
                        }
                        if (dragging) {
                            orbWindowX = Math.max(0, Math.min(screenWidth - boxSize, (int) (startOrbX + dx)));
                            orbWindowY = Math.max(getMinAllowedTopY(), Math.min(screenHeight - boxSize - (int) (24 * d), (int) (startOrbY + dy)));
                            overlayParams.x = orbWindowX - padH;
                            overlayParams.y = orbWindowY - padTop;
                            try {
                                wm.updateViewLayout(overlayView, overlayParams);
                            } catch (Exception ignored) {
                            }
                        }
                        return true;
                    case MotionEvent.ACTION_UP:
                    case MotionEvent.ACTION_CANCEL:
                        v.animate().scaleX(1f).scaleY(1f).setDuration(180).setInterpolator(new OvershootInterpolator(1.3f)).start();
                        if (!dragging && event.getActionMasked() == MotionEvent.ACTION_UP) {
                            restoreFromMinimized();
                        } else if (dragging) {
                            int targetOrbX = (orbWindowX + boxSize / 2 < screenWidth / 2)
                                    ? (int) (12 * d)
                                    : (screenWidth - boxSize - (int) (12 * d));
                            ValueAnimator snap = ValueAnimator.ofInt(orbWindowX, targetOrbX);
                            snap.setDuration(240L);
                            snap.setInterpolator(new DecelerateInterpolator());
                            snap.addUpdateListener(anim -> {
                                if (overlayView == null || isClosing) return;
                                orbWindowX = (int) anim.getAnimatedValue();
                                overlayParams.x = orbWindowX - padH;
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
        v.setCameraDistance(8000f * d);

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
                            v.setTranslationX(0f);
                            v.setTranslationY(0f);
                            v.setRotationX(0f);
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
                            v.setTranslationX(0f);
                            v.setTranslationY((-44f * d) * (1f - easedT));
                            v.setRotationX(0f);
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
                            v.setTranslationX(0f);
                            v.setTranslationY(0f);
                            v.setRotationX(0f);
                            v.setScaleX(scale);
                            v.setScaleY(scale);
                        },
                        true,
                        null
                );
                break;

            case "bottom-rise":
                runFrameAnimation(
                        v,
                        sessionId,
                        320L,
                        new DecelerateInterpolator(2.0f),
                        (rawT, easedT) -> {
                            float alpha = Math.max(0f, Math.min(1f, easedT));
                            float scale = 0.94f + 0.06f * easedT;
                            v.setAlpha(alpha);
                            v.setTranslationX(0f);
                            v.setTranslationY((44f * d) * (1f - easedT));
                            v.setRotationX(0f);
                            v.setScaleX(scale);
                            v.setScaleY(scale);
                        },
                        true,
                        null
                );
                break;

            case "side-glide":
                final float entryStartX = (isRtl ? -54f : 54f) * d;
                runFrameAnimation(
                        v,
                        sessionId,
                        320L,
                        new DecelerateInterpolator(2.0f),
                        (rawT, easedT) -> {
                            float alpha = Math.max(0f, Math.min(1f, easedT));
                            float scale = 0.96f + 0.04f * easedT;
                            v.setAlpha(alpha);
                            v.setTranslationX(entryStartX * (1f - easedT));
                            v.setTranslationY(0f);
                            v.setRotationX(0f);
                            v.setScaleX(scale);
                            v.setScaleY(scale);
                        },
                        true,
                        null
                );
                break;

            case "flip-unfold":
                runFrameAnimation(
                        v,
                        sessionId,
                        380L,
                        new DecelerateInterpolator(1.8f),
                        (rawT, easedT) -> {
                            float alpha = Math.max(0f, Math.min(1f, easedT * 1.2f));
                            float scale = 0.92f + 0.08f * easedT;
                            v.setAlpha(alpha);
                            v.setTranslationX(0f);
                            v.setTranslationY((-16f * d) * (1f - easedT));
                            v.setRotationX(-22f * (1f - easedT));
                            v.setScaleX(scale);
                            v.setScaleY(scale);
                        },
                        true,
                        null
                );
                break;

            case "ripple-bloom":
                runFrameAnimation(
                        v,
                        sessionId,
                        420L,
                        new OvershootInterpolator(1.45f),
                        (rawT, easedT) -> {
                            float alpha = Math.max(0f, Math.min(1f, rawT * 2.1f));
                            float scale = 0.78f + 0.22f * easedT;
                            v.setAlpha(alpha);
                            v.setTranslationX(0f);
                            v.setTranslationY(0f);
                            v.setRotationX(0f);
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
                            v.setTranslationX(0f);
                            v.setTranslationY((-42f * d) * (1f - easedT));
                            v.setRotationX(0f);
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

    public static void postSilentReminderToShade(
            Context ctx,
            String template,
            String animation,
            String title,
            String body,
            int target,
            String lang
    ) {
        if (ctx == null) return;
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;

            String channelId = "hisn_missed_reminders_silent";
            if (Build.VERSION.SDK_INT >= 26) {
                try {
                    nm.deleteNotificationChannel("hisn_missed_reminders");
                } catch (Exception ignored) {
                }
                NotificationChannel channel = new NotificationChannel(
                        channelId,
                        "تذكيرات في شريط الإشعارات (صامتة)",
                        NotificationManager.IMPORTANCE_LOW
                );
                channel.setDescription("تظهر في شريط الإشعارات فقط بدون انبثاق أو صوت");
                channel.setSound(null, null);
                channel.enableVibration(false);
                channel.setShowBadge(true);
                nm.createNotificationChannel(channel);
            }

            Intent intent = new Intent(ctx, FloatingCapsuleService.class);
            intent.setPackage(ctx.getPackageName());
            intent.putExtra("template", template != null ? template : "glass-card");
            intent.putExtra("animation", animation != null ? animation : "slide-top");
            intent.putExtra("title", title != null ? title : "");
            intent.putExtra("body", body != null ? body : "");
            intent.putExtra("target", Math.max(1, target));
            intent.putExtra("lang", lang != null ? lang : "ar");

            int requestCode = (int) (System.currentTimeMillis() & 0x7fffffff);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 23) {
                flags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent pi;
            if (Build.VERSION.SDK_INT >= 26) {
                pi = PendingIntent.getForegroundService(ctx, requestCode, intent, flags);
            } else {
                pi = PendingIntent.getService(ctx, requestCode, intent, flags);
            }

            Notification.Builder builder;
            if (Build.VERSION.SDK_INT >= 26) {
                builder = new Notification.Builder(ctx, channelId);
            } else {
                builder = new Notification.Builder(ctx);
                builder.setPriority(Notification.PRIORITY_LOW);
                builder.setSound(null);
                builder.setDefaults(0);
            }
            if (Build.VERSION.SDK_INT >= 21) {
                builder.setCategory(Notification.CATEGORY_REMINDER);
            }

            builder.setContentTitle(title != null ? title : "حِصْنُ الْمُسْلِمِ")
                    .setContentText(body != null ? body : "")
                    .setStyle(new Notification.BigTextStyle().bigText(body != null ? body : ""))
                    .setSmallIcon(R.drawable.ic_tasbih_tile)
                    .setAutoCancel(true)
                    .setOnlyAlertOnce(true)
                    .setContentIntent(pi);

            nm.notify(9911, builder.build());
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    private void postMissedNotification() {
        if (isPreviewMode) return;
        postSilentReminderToShade(
                this,
                activeTemplate,
                activeAnimation,
                activeTitle,
                activeBody,
                targetCount,
                activeLang
        );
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
        animTarget.setCameraDistance(8000f * d);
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
                            animTarget.setTranslationX(0f);
                            animTarget.setTranslationY(0f);
                            animTarget.setRotationX(0f);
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
                            animTarget.setTranslationX(0f);
                            animTarget.setTranslationY((-36f * d) * easedT);
                            animTarget.setRotationX(0f);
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
                            animTarget.setTranslationX(0f);
                            animTarget.setTranslationY(0f);
                            animTarget.setRotationX(0f);
                            animTarget.setScaleX(scale);
                            animTarget.setScaleY(scale);
                        },
                        false,
                        finishClose
                );
                break;
            case "bottom-rise":
                runFrameAnimation(
                        animTarget,
                        sessionId,
                        250L,
                        new AccelerateInterpolator(1.35f),
                        (rawT, easedT) -> {
                            float alpha = Math.max(0f, Math.min(1f, 1f - easedT));
                            float scale = 1f - 0.05f * easedT;
                            animTarget.setAlpha(alpha);
                            animTarget.setTranslationX(0f);
                            animTarget.setTranslationY((38f * d) * easedT);
                            animTarget.setRotationX(0f);
                            animTarget.setScaleX(scale);
                            animTarget.setScaleY(scale);
                        },
                        false,
                        finishClose
                );
                break;
            case "side-glide":
                final float exitEndX = (isRtl ? -48f : 48f) * d;
                runFrameAnimation(
                        animTarget,
                        sessionId,
                        250L,
                        new AccelerateInterpolator(1.35f),
                        (rawT, easedT) -> {
                            float alpha = Math.max(0f, Math.min(1f, 1f - easedT));
                            animTarget.setAlpha(alpha);
                            animTarget.setTranslationX(exitEndX * easedT);
                            animTarget.setTranslationY(0f);
                            animTarget.setRotationX(0f);
                        },
                        false,
                        finishClose
                );
                break;
            case "flip-unfold":
                runFrameAnimation(
                        animTarget,
                        sessionId,
                        250L,
                        new AccelerateInterpolator(1.3f),
                        (rawT, easedT) -> {
                            float alpha = Math.max(0f, Math.min(1f, 1f - easedT));
                            float scale = 1f - 0.08f * easedT;
                            animTarget.setAlpha(alpha);
                            animTarget.setTranslationX(0f);
                            animTarget.setTranslationY(0f);
                            animTarget.setRotationX(-18f * easedT);
                            animTarget.setScaleX(scale);
                            animTarget.setScaleY(scale);
                        },
                        false,
                        finishClose
                );
                break;
            case "ripple-bloom":
                runFrameAnimation(
                        animTarget,
                        sessionId,
                        260L,
                        new AccelerateInterpolator(1.4f),
                        (rawT, easedT) -> {
                            float alpha = Math.max(0f, Math.min(1f, 1f - easedT));
                            float scale = 1f - 0.22f * easedT;
                            animTarget.setAlpha(alpha);
                            animTarget.setTranslationX(0f);
                            animTarget.setTranslationY(0f);
                            animTarget.setRotationX(0f);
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
                            animTarget.setTranslationX(0f);
                            animTarget.setTranslationY((-36f * d) * easedT);
                            animTarget.setRotationX(0f);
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
        if (hasStartedTasbih && !isPreviewMode) {
            handler.removeCallbacks(autoDismissRunnable);
            return;
        }
        handler.removeCallbacks(autoDismissRunnable);
        handler.postDelayed(autoDismissRunnable, delayMs);
    }

    private void scheduleCompletedDismiss() {
        handler.removeCallbacks(autoDismissRunnable);
        handler.postDelayed(autoDismissRunnable, AUTO_DISMISS_COMPLETED_MS);
    }

    private void recordTapIncrement() {
        wasMissed = false;
        hasStartedTasbih = true;
        sHasStartedTasbih = true;
        handler.removeCallbacks(autoDismissRunnable);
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

    private LinearLayout createGradientCounterPillButton(
            String label, int count, int target, TextView[] outCountTv,
            float cornerDp, float padH, float padV, float textSp,
            int startColor, int endColor, int textColor, boolean compactStyle) {
        float d = density;
        LinearLayout container = new LinearLayout(this);
        container.setOrientation(LinearLayout.HORIZONTAL);
        container.setLayoutDirection(isRtl ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        container.setGravity(Gravity.CENTER);
        container.setPadding((int) (padH * d), (int) (padV * d), (int) (padH * d), (int) (padV * d));

        if (compactStyle) {
            View checkIcon = new VectorCheckIconView(d, textColor);
            LinearLayout.LayoutParams checkLp = new LinearLayout.LayoutParams((int) (16 * d), (int) (16 * d));
            checkLp.setMarginEnd(Math.round(6f * d));
            container.addView(checkIcon, checkLp);
        }

        TextView labelTv = new TextView(this);
        labelTv.setText(label);
        labelTv.setTextColor(textColor);
        labelTv.setTextSize(textSp);
        labelTv.setTypeface(Typeface.DEFAULT_BOLD);
        labelTv.setTextDirection(getLocaleTextDirection());
        container.addView(labelTv, new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT));

        TextView countTv = new TextView(this);
        countTv.setText(compactStyle ? ("(" + count + "/" + target + ")") : ("(" + count + " / " + target + ")"));
        countTv.setTextColor(textColor);
        countTv.setTextSize(textSp);
        countTv.setTypeface(Typeface.DEFAULT_BOLD);
        countTv.setTextDirection(View.TEXT_DIRECTION_LTR);
        if (Build.VERSION.SDK_INT >= 21) {
            countTv.setFontFeatureSettings("tnum");
        }
        LinearLayout.LayoutParams countLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        countLp.setMarginStart(Math.round(6f * d));
        container.addView(countTv, countLp);
        if (outCountTv != null && outCountTv.length > 0) {
            outCountTv[0] = countTv;
        }

        GradientDrawable bg = new GradientDrawable(
                GradientDrawable.Orientation.TL_BR, new int[]{startColor, endColor});
        bg.setCornerRadius(cornerDp * d);
        container.setBackground(wrapWithGoldRipple(bg));
        attachTactileFeedback(container);
        return container;
    }

    private View createSquareIconButton(String kind) {
        final float d = density;
        final View v = new View(this) {
            private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            {
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeCap(Paint.Cap.ROUND);
                p.setStrokeJoin(Paint.Join.ROUND);
                p.setStrokeWidth(1.65f * d);
                p.setColor(withAlpha(themeTextSecondaryColor, themeIsLight ? 0xEE : 0xD8));
            }
            @Override
            protected void onDraw(Canvas canvas) {
                float cx = getWidth() / 2f;
                float cy = getHeight() / 2f;
                if ("min".equals(kind)) {
                    float a = 1.6f * d;
                    float b = 5.4f * d;
                    canvas.drawLine(cx + b, cy - b, cx + a, cy - a, p);
                    canvas.drawLine(cx + a, cy - a - 2.8f * d, cx + a, cy - a, p);
                    canvas.drawLine(cx + a, cy - a, cx + a + 2.8f * d, cy - a, p);
                    canvas.drawLine(cx - b, cy + b, cx - a, cy + a, p);
                    canvas.drawLine(cx - a - 2.8f * d, cy + a, cx - a, cy + a, p);
                    canvas.drawLine(cx - a, cy + a, cx - a, cy + a + 2.8f * d, p);
                } else {
                    float half = 4.6f * d;
                    canvas.drawLine(cx - half, cy - half, cx + half, cy + half, p);
                    canvas.drawLine(cx + half, cy - half, cx - half, cy + half, p);
                }
            }
        };
        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(10f * d);
        bg.setColor(themeIsLight ? Color.argb(0x88, 255, 255, 255) : Color.argb(0x16, 255, 255, 255));
        bg.setStroke(Math.max(1, Math.round(0.95f * d)), themeIsLight ? withAlpha(themeTextSecondaryColor, 0x35) : Color.argb(0x36, 255, 255, 255));
        v.setBackground(wrapWithLightGoldRipple(bg));
        attachTactileFeedback(v);
        return v;
    }

    private class VectorCheckIconView extends View {
        private final float d;
        private final Paint ringPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        VectorCheckIconView(float density, int color) {
            super(FloatingCapsuleService.this);
            this.d = density;
            ringPaint.setStyle(Paint.Style.STROKE);
            ringPaint.setStrokeCap(Paint.Cap.ROUND);
            ringPaint.setStrokeJoin(Paint.Join.ROUND);
            ringPaint.setStrokeWidth(1.6f * d);
            ringPaint.setColor(color);
        }
        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f;
            float cy = getHeight() / 2f;
            float r = Math.min(getWidth(), getHeight()) * 0.42f;
            canvas.drawCircle(cx, cy, r, ringPaint);
            canvas.drawLine(cx - r * 0.42f, cy + r * 0.02f, cx - r * 0.08f, cy + r * 0.36f, ringPaint);
            canvas.drawLine(cx - r * 0.08f, cy + r * 0.36f, cx + r * 0.44f, cy - r * 0.28f, ringPaint);
        }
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

    private class TasbihRippleButtonHost extends FrameLayout {
        private final float cornerRadiusDp;
        private final Paint wavePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF waveRect = new RectF();
        private float wavePhase1 = -1f;
        private float wavePhase2 = -1f;
        private ValueAnimator waveAnimator;

        TasbihRippleButtonHost(View childButton, float cornerRadiusDp) {
            this(childButton, cornerRadiusDp, false);
        }

        TasbihRippleButtonHost(View childButton, float cornerRadiusDp, boolean fillWidth) {
            super(FloatingCapsuleService.this);
            this.cornerRadiusDp = cornerRadiusDp;
            setClipChildren(false);
            setClipToPadding(false);
            setWillNotDraw(false);
            wavePaint.setStyle(Paint.Style.STROKE);

            FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                    fillWidth ? LayoutParams.MATCH_PARENT : LayoutParams.WRAP_CONTENT,
                    LayoutParams.WRAP_CONTENT);
            lp.gravity = Gravity.CENTER;
            addView(childButton, lp);
        }

        @Override
        protected void onDetachedFromWindow() {
            if (waveAnimator != null) {
                waveAnimator.cancel();
                waveAnimator = null;
            }
            super.onDetachedFromWindow();
        }

        void triggerRipples() {
            if (waveAnimator != null) {
                waveAnimator.cancel();
            }
            waveAnimator = ValueAnimator.ofFloat(0f, 1f);
            waveAnimator.setDuration(580L);
            waveAnimator.setInterpolator(new LinearInterpolator());
            waveAnimator.addUpdateListener(anim -> {
                float raw = (float) anim.getAnimatedValue();
                wavePhase1 = Math.min(1f, raw / 0.80f);
                if (raw > 0.16f) {
                    wavePhase2 = Math.min(1f, (raw - 0.16f) / 0.84f);
                } else {
                    wavePhase2 = -1f;
                }
                if (raw >= 0.99f) {
                    wavePhase1 = -1f;
                    wavePhase2 = -1f;
                }
                invalidate();
            });
            waveAnimator.start();
        }

        private void drawWave(Canvas canvas, float phase, int color, float maxExpandDp, float strokeDp) {
            if (phase < 0f || phase >= 1f) return;
            float w = getWidth();
            float h = getHeight();
            if (w <= 0f || h <= 0f) return;

            float eased = 1f - (1f - phase) * (1f - phase);
            float expandPx = maxExpandDp * density * eased;
            float baseRadius = cornerRadiusDp > 200f
                    ? (Math.min(w, h) / 2f)
                    : (cornerRadiusDp * density);
            float rx = baseRadius + expandPx;

            waveRect.set(-expandPx, -expandPx, w + expandPx, h + expandPx);
            int alpha = Math.max(0, Math.round((1f - eased) * 215f));
            wavePaint.setColor(withAlpha(color, alpha));
            wavePaint.setStrokeWidth(Math.max(1f, strokeDp * density * (1f - eased * 0.4f)));
            canvas.drawRoundRect(waveRect, rx, rx, wavePaint);
        }

        @Override
        protected void dispatchDraw(Canvas canvas) {
            super.dispatchDraw(canvas);
            drawWave(canvas, wavePhase1, themeAccentColor, 13f, 2.2f);
            drawWave(canvas, wavePhase2, themeGoldColor, 17f, 1.8f);
        }
    }

    // -------------------------------------------------------------------------
    // Custom Canvas Vector Views (Zero Text Emojis or Character Symbols)
    // -------------------------------------------------------------------------

    private void buildPopupIconShapePath(Path out, String style, float cx, float cy, float rx, float ry) {
        out.reset();
        float left = cx - rx;
        float top = cy - ry;
        float w = rx * 2f;
        float h = ry * 2f;
        String resolved = style != null ? style : "bell";
        switch (resolved) {
            case "gem":
                out.moveTo(left + w * 0.28f, top + h * 0.11f);
                out.lineTo(left + w * 0.72f, top + h * 0.11f);
                out.lineTo(left + w * 0.91f, top + h * 0.37f);
                out.lineTo(left + w * 0.50f, top + h * 0.91f);
                out.lineTo(left + w * 0.09f, top + h * 0.37f);
                out.close();
                break;
            case "crescent":
                out.moveTo(left + w * 0.50f, top + h * 0.08f);
                out.cubicTo(
                        left + w * 0.70f, top + h * 0.16f,
                        left + w * 0.86f, top + h * 0.33f,
                        left + w * 0.87f, top + h * 0.54f
                );
                out.cubicTo(
                        left + w * 0.88f, top + h * 0.76f,
                        left + w * 0.70f, top + h * 0.91f,
                        left + w * 0.50f, top + h * 0.91f
                );
                out.cubicTo(
                        left + w * 0.30f, top + h * 0.91f,
                        left + w * 0.12f, top + h * 0.76f,
                        left + w * 0.13f, top + h * 0.54f
                );
                out.cubicTo(
                        left + w * 0.14f, top + h * 0.33f,
                        left + w * 0.30f, top + h * 0.16f,
                        left + w * 0.50f, top + h * 0.08f
                );
                out.close();
                break;
            case "beads":
                out.moveTo(left + w * 0.28f, top + h * 0.14f);
                out.quadTo(left + w * 0.50f, top + h * 0.06f, left + w * 0.72f, top + h * 0.14f);
                out.quadTo(left + w * 0.86f, top + h * 0.14f, left + w * 0.86f, top + h * 0.28f);
                out.quadTo(left + w * 0.94f, top + h * 0.50f, left + w * 0.86f, top + h * 0.72f);
                out.quadTo(left + w * 0.86f, top + h * 0.86f, left + w * 0.72f, top + h * 0.86f);
                out.quadTo(left + w * 0.50f, top + h * 0.94f, left + w * 0.28f, top + h * 0.86f);
                out.quadTo(left + w * 0.14f, top + h * 0.86f, left + w * 0.14f, top + h * 0.72f);
                out.quadTo(left + w * 0.06f, top + h * 0.50f, left + w * 0.14f, top + h * 0.28f);
                out.quadTo(left + w * 0.14f, top + h * 0.14f, left + w * 0.28f, top + h * 0.14f);
                out.close();
                break;
            case "lantern":
                out.moveTo(left + w * 0.50f, top + h * 0.08f);
                out.lineTo(left + w * 0.71f, top + h * 0.24f);
                out.lineTo(left + w * 0.83f, top + h * 0.41f);
                out.lineTo(left + w * 0.73f, top + h * 0.78f);
                out.lineTo(left + w * 0.81f, top + h * 0.88f);
                out.lineTo(left + w * 0.19f, top + h * 0.88f);
                out.lineTo(left + w * 0.27f, top + h * 0.78f);
                out.lineTo(left + w * 0.17f, top + h * 0.41f);
                out.lineTo(left + w * 0.29f, top + h * 0.24f);
                out.close();
                break;
            case "star-eight":
                out.moveTo(left + w * 0.50f, top + h * 0.06f);
                out.lineTo(left + w * 0.62f, top + h * 0.21f);
                out.lineTo(left + w * 0.81f, top + h * 0.19f);
                out.lineTo(left + w * 0.79f, top + h * 0.38f);
                out.lineTo(left + w * 0.94f, top + h * 0.50f);
                out.lineTo(left + w * 0.79f, top + h * 0.62f);
                out.lineTo(left + w * 0.81f, top + h * 0.81f);
                out.lineTo(left + w * 0.62f, top + h * 0.79f);
                out.lineTo(left + w * 0.50f, top + h * 0.94f);
                out.lineTo(left + w * 0.38f, top + h * 0.79f);
                out.lineTo(left + w * 0.19f, top + h * 0.81f);
                out.lineTo(left + w * 0.21f, top + h * 0.62f);
                out.lineTo(left + w * 0.06f, top + h * 0.50f);
                out.lineTo(left + w * 0.21f, top + h * 0.38f);
                out.lineTo(left + w * 0.19f, top + h * 0.19f);
                out.lineTo(left + w * 0.38f, top + h * 0.21f);
                out.close();
                break;
            case "bell":
            default:
                out.moveTo(left + w * 0.50f, top + h * 0.10f);
                out.cubicTo(
                        left + w * 0.66f, top + h * 0.10f,
                        left + w * 0.75f, top + h * 0.24f,
                        left + w * 0.76f, top + h * 0.46f
                );
                out.cubicTo(
                        left + w * 0.77f, top + h * 0.61f,
                        left + w * 0.84f, top + h * 0.71f,
                        left + w * 0.89f, top + h * 0.77f
                );
                out.lineTo(left + w * 0.11f, top + h * 0.77f);
                out.cubicTo(
                        left + w * 0.16f, top + h * 0.71f,
                        left + w * 0.23f, top + h * 0.61f,
                        left + w * 0.24f, top + h * 0.46f
                );
                out.cubicTo(
                        left + w * 0.25f, top + h * 0.24f,
                        left + w * 0.34f, top + h * 0.10f,
                        left + w * 0.50f, top + h * 0.10f
                );
                out.close();
                break;
        }
    }

    private void drawPopupShapeAccents(Canvas canvas, String style, float cx, float cy, float rx, float ry, Paint strokePaint, Paint fillPaint, float d) {
        float left = cx - rx;
        float top = cy - ry;
        float w = rx * 2f;
        float h = ry * 2f;
        String resolved = style != null ? style : "bell";
        if ("gem".equals(resolved)) {
            canvas.drawLine(left + w * 0.11f, top + h * 0.37f, left + w * 0.89f, top + h * 0.37f, strokePaint);
            canvas.drawLine(left + w * 0.28f, top + h * 0.11f, left + w * 0.34f, top + h * 0.37f, strokePaint);
            canvas.drawLine(left + w * 0.72f, top + h * 0.11f, left + w * 0.66f, top + h * 0.37f, strokePaint);
            canvas.drawLine(left + w * 0.34f, top + h * 0.37f, left + w * 0.50f, top + h * 0.90f, strokePaint);
            canvas.drawLine(left + w * 0.66f, top + h * 0.37f, left + w * 0.50f, top + h * 0.90f, strokePaint);
        } else if ("crescent".equals(resolved)) {
            canvas.drawCircle(left + w * 0.50f, top + h * 0.22f, 2.2f * d, fillPaint);
            canvas.drawCircle(left + w * 0.67f, top + h * 0.24f, 1.5f * d, fillPaint);
        } else if ("beads".equals(resolved)) {
            canvas.drawCircle(left + w * 0.50f, top + h * 0.18f, 1.9f * d, fillPaint);
            canvas.drawCircle(left + w * 0.82f, top + h * 0.50f, 1.6f * d, fillPaint);
            canvas.drawCircle(left + w * 0.18f, top + h * 0.50f, 1.6f * d, fillPaint);
            canvas.drawCircle(left + w * 0.50f, top + h * 0.82f, 1.6f * d, fillPaint);
        } else if ("lantern".equals(resolved)) {
            canvas.drawLine(left + w * 0.29f, top + h * 0.25f, left + w * 0.71f, top + h * 0.25f, strokePaint);
            canvas.drawLine(left + w * 0.27f, top + h * 0.77f, left + w * 0.73f, top + h * 0.77f, strokePaint);
            canvas.drawCircle(left + w * 0.50f, top + h * 0.12f, 1.7f * d, fillPaint);
        } else if ("star-eight".equals(resolved)) {
            RectF innerBox = new RectF(left + w * 0.25f, top + h * 0.25f, left + w * 0.75f, top + h * 0.75f);
            canvas.drawRoundRect(innerBox, 3.2f * d, 3.2f * d, strokePaint);
        } else {
            canvas.drawCircle(left + w * 0.50f, top + h * 0.11f, 2.0f * d, fillPaint);
            RectF clapperArc = new RectF(left + w * 0.41f, top + h * 0.73f, left + w * 0.59f, top + h * 0.87f);
            canvas.drawArc(clapperArc, 15f, 150f, false, strokePaint);
        }
    }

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
        private final Path outerShapePath = new Path();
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
            float r = Math.min(w, h) / 2f - 2.6f * d;

            buildPopupIconShapePath(outerShapePath, activeIconStyle, cx, cy, r, r);
            canvas.drawPath(outerShapePath, glassBgPaint);
            canvas.drawPath(outerShapePath, glassStrokePaint);

            if (tapWavePhase >= 0f && tapWavePhase < 1f) {
                float waveRadius = r * (0.80f + tapWavePhase * 0.44f);
                int alpha = Math.max(0, Math.round((1f - tapWavePhase) * 210f));
                tapWavePaint.setColor(withAlpha(themeGoldColor, alpha));
                buildPopupIconShapePath(path, activeIconStyle, cx, cy, waveRadius, waveRadius);
                canvas.drawPath(path, tapWavePaint);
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
            if ("gem".equals(activeIconStyle)) {
                float crownW = u * 0.56f;
                float girdleW = u * 0.94f;
                float topY = cy - u * 0.68f;
                float girdleY = cy - u * 0.16f;
                float botY = cy + u * 0.88f;

                path.reset();
                path.moveTo(cx - crownW, topY);
                path.lineTo(cx + crownW, topY);
                path.lineTo(cx + girdleW, girdleY);
                path.lineTo(cx, botY);
                path.lineTo(cx - girdleW, girdleY);
                path.close();
                canvas.drawPath(path, bellPaint);
                canvas.drawLine(cx - girdleW, girdleY, cx + girdleW, girdleY, clapperPaint);
                canvas.drawLine(cx - crownW, topY, cx, botY, clapperPaint);
                canvas.drawLine(cx + crownW, topY, cx, botY, clapperPaint);
            } else if ("crescent".equals(activeIconStyle)) {
                path.reset();
                RectF outer = new RectF(cx - u * 0.82f, cy - u * 0.82f, cx + u * 0.82f, cy + u * 0.82f);
                path.addArc(outer, 55f, 235f);
                RectF inner = new RectF(cx - u * 0.30f, cy - u * 0.72f, cx + u * 0.86f, cy + u * 0.62f);
                path.arcTo(inner, 250f, -185f);
                path.close();
                canvas.drawPath(path, bellPaint);

                float sx = isRtl ? (cx - u * 0.42f) : (cx + u * 0.44f);
                float sy = cy - u * 0.28f;
                float srOuter = u * 0.30f;
                float srInner = srOuter * 0.42f;
                path.reset();
                for (int i = 0; i < 10; i++) {
                    double starAngle = Math.toRadians(-90.0 + i * 36.0);
                    float starRadius = (i % 2 == 0) ? srOuter : srInner;
                    float starX = sx + (float) (Math.cos(starAngle) * starRadius);
                    float starY = sy + (float) (Math.sin(starAngle) * starRadius);
                    if (i == 0) path.moveTo(starX, starY);
                    else path.lineTo(starX, starY);
                }
                path.close();
                canvas.drawPath(path, clapperPaint);
            } else if ("beads".equals(activeIconStyle)) {
                for (int i = 0; i < 8; i++) {
                    double angle = Math.toRadians(i * 45.0 - 90.0);
                    float bx = cx + (float) (Math.cos(angle) * u * 0.72f);
                    float by = cy + (float) (Math.sin(angle) * u * 0.72f);
                    canvas.drawCircle(bx, by, 1.55f * d, i % 2 == 0 ? bellPaint : clapperPaint);
                }
                canvas.drawCircle(cx, cy - u * 1.06f, 1.3f * d, clapperPaint);
            } else if ("lantern".equals(activeIconStyle)) {
                canvas.drawCircle(cx, cy - u * 0.96f, 1.15f * d, clapperPaint);
                path.reset();
                path.moveTo(cx - u * 0.34f, cy - u * 0.70f);
                path.lineTo(cx + u * 0.34f, cy - u * 0.70f);
                path.lineTo(cx + u * 0.62f, cy - u * 0.26f);
                path.lineTo(cx + u * 0.48f, cy + u * 0.66f);
                path.lineTo(cx - u * 0.48f, cy + u * 0.66f);
                path.lineTo(cx - u * 0.62f, cy - u * 0.26f);
                path.close();
                canvas.drawPath(path, bellPaint);
                canvas.drawCircle(cx, cy + u * 0.14f, 1.6f * d, clapperPaint);
            } else if ("star-eight".equals(activeIconStyle)) {
                float half = u * 0.68f;
                canvas.drawRect(cx - half, cy - half, cx + half, cy + half, bellPaint);
                canvas.save();
                canvas.rotate(45f, cx, cy);
                canvas.drawRect(cx - half, cy - half, cx + half, cy + half, bellPaint);
                canvas.restore();
                canvas.drawCircle(cx, cy, 1.65f * d, clapperPaint);
            } else {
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
            }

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

    private class VectorArrowButtonView extends View {
        private final boolean pointUp;
        private final Paint arrowPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path arrowPath = new Path();

        VectorArrowButtonView(float density, boolean pointUp) {
            super(FloatingCapsuleService.this);
            this.pointUp = pointUp;
            arrowPaint.setStyle(Paint.Style.STROKE);
            arrowPaint.setStrokeCap(Paint.Cap.ROUND);
            arrowPaint.setStrokeJoin(Paint.Join.ROUND);
            arrowPaint.setStrokeWidth(1.65f * density);
            arrowPaint.setColor(withAlpha(themeTextSecondaryColor, themeIsLight ? 0xCC : 0xB8));

            GradientDrawable bg = new GradientDrawable();
            bg.setCornerRadius(99f * density);
            bg.setColor(withAlpha(themeCanvasColor, themeIsLight ? 0x22 : 0x40));
            setBackground(wrapWithLightGoldRipple(bg));
            attachTactileFeedback(this);
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f;
            float cy = getHeight() / 2f;
            float w = Math.min(getWidth(), getHeight()) * 0.24f;
            float h = Math.min(getWidth(), getHeight()) * 0.14f;
            arrowPath.reset();
            if (pointUp) {
                arrowPath.moveTo(cx - w, cy + h);
                arrowPath.lineTo(cx, cy - h);
                arrowPath.lineTo(cx + w, cy + h);
            } else {
                arrowPath.moveTo(cx - w, cy - h);
                arrowPath.lineTo(cx, cy + h);
                arrowPath.lineTo(cx + w, cy - h);
            }
            canvas.drawPath(arrowPath, arrowPaint);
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
                float p1 = Math.min(1f, tapWavePhase / 0.82f);
                float waveR1 = r + p1 * 11.5f * d;
                int alpha1 = Math.max(0, Math.round((1f - p1) * 225f));
                tapWavePaint.setColor(withAlpha(themeAccentColor, alpha1));
                tapWavePaint.setStrokeWidth(2.2f * d);
                canvas.drawCircle(cx, cy, waveR1, tapWavePaint);

                if (tapWavePhase > 0.16f) {
                    float p2 = Math.min(1f, (tapWavePhase - 0.16f) / 0.84f);
                    float waveR2 = r + p2 * 14.5f * d;
                    int alpha2 = Math.max(0, Math.round((1f - p2) * 200f));
                    tapWavePaint.setColor(withAlpha(themeGoldColor, alpha2));
                    tapWavePaint.setStrokeWidth(1.8f * d);
                    canvas.drawCircle(cx, cy, waveR2, tapWavePaint);
                }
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

    private class MinimizedReminderBadgeView extends View {
        private final float d;
        private final Paint cardPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint liquidPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint detailStrokePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint detailFillPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint tapBurstPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint checkPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint textPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint barTrackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint barFillPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path shapePath = new Path();
        private final Path burstPath = new Path();
        private final Path iconPath = new Path();
        private final RectF barRect = new RectF();
        private int count = 0;
        private int total = 5;
        private boolean done = false;
        private float tapBurstPhase = -1f;
        private ValueAnimator tapBurstAnimator;

        MinimizedReminderBadgeView(float density) {
            super(FloatingCapsuleService.this);
            this.d = density;

            cardPaint.setStyle(Paint.Style.FILL);
            borderPaint.setStyle(Paint.Style.STROKE);
            borderPaint.setStrokeCap(Paint.Cap.ROUND);
            borderPaint.setStrokeJoin(Paint.Join.ROUND);
            borderPaint.setStrokeWidth(1.65f * d);
            borderPaint.setColor(withAlpha(themeAccentColor, 0xB8));

            liquidPaint.setStyle(Paint.Style.FILL);

            detailStrokePaint.setStyle(Paint.Style.STROKE);
            detailStrokePaint.setStrokeCap(Paint.Cap.ROUND);
            detailStrokePaint.setStrokeJoin(Paint.Join.ROUND);
            detailStrokePaint.setStrokeWidth(1.1f * d);
            detailStrokePaint.setColor(withAlpha(themeGoldColor, 0x66));

            detailFillPaint.setStyle(Paint.Style.FILL);
            detailFillPaint.setColor(withAlpha(themeGoldColor, 0x99));

            tapBurstPaint.setStyle(Paint.Style.STROKE);
            tapBurstPaint.setStrokeJoin(Paint.Join.ROUND);
            tapBurstPaint.setStrokeWidth(2.0f * d);

            checkPaint.setStyle(Paint.Style.STROKE);
            checkPaint.setStrokeCap(Paint.Cap.ROUND);
            checkPaint.setStrokeJoin(Paint.Join.ROUND);
            checkPaint.setStrokeWidth(2.5f * d);
            checkPaint.setColor(Color.parseColor("#34D399"));

            textPaint.setTextAlign(Paint.Align.CENTER);
            textPaint.setTypeface(Typeface.DEFAULT_BOLD);
            textPaint.setColor(themeTextPrimaryColor);
            textPaint.setTextSize(10.8f * d);
            if (Build.VERSION.SDK_INT >= 21) {
                textPaint.setFontFeatureSettings("tnum");
            }

            barTrackPaint.setStyle(Paint.Style.FILL);
            barTrackPaint.setColor(withAlpha(themeAccentColor, 0x38));

            barFillPaint.setStyle(Paint.Style.FILL);
        }

        @Override
        protected void onDetachedFromWindow() {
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
            float rx = w / 2f - 4.5f * d;
            float ry = h / 2f - 4.5f * d;

            if (tapBurstPhase >= 0f && tapBurstPhase < 1f) {
                float expand = tapBurstPhase * 4.8f * d;
                buildPopupIconShapePath(burstPath, activeIconStyle, cx, cy, rx + expand, ry + expand);
                int alpha = Math.max(0, Math.round((1f - tapBurstPhase) * 215f));
                tapBurstPaint.setColor(withAlpha(themeAccentColor, alpha));
                canvas.drawPath(burstPath, tapBurstPaint);
            }

            buildPopupIconShapePath(shapePath, activeIconStyle, cx, cy, rx, ry);
            cardPaint.setShader(new LinearGradient(
                    0,
                    0,
                    w,
                    h,
                    withAlpha(blendColor(themeSurfaceStrongColor, themeAccentColor, 0.18f), themeIsLight ? 0xFA : 0xF2),
                    withAlpha(themeCanvasColor, themeIsLight ? 0xF5 : 0xEE),
                    Shader.TileMode.CLAMP
            ));
            canvas.drawPath(shapePath, cardPaint);

            float frac = Math.max(0f, Math.min(1f, (float) count / (float) total));
            canvas.save();
            canvas.clipPath(shapePath);

            float fillTop = (cy + ry) - (ry * 2f) * frac;
            liquidPaint.setColor(withAlpha(done ? themeGoldColor : themeAccentColor, done ? 0x42 : 0x36));
            canvas.drawRect(cx - rx, fillTop, cx + rx, cy + ry, liquidPaint);

            drawPopupShapeAccents(canvas, activeIconStyle, cx, cy, rx, ry, detailStrokePaint, detailFillPaint, d);

            float barHalfW = rx * 0.56f;
            float barTop = cy + ry * 0.52f;
            float barBot = barTop + 3.2f * d;
            barRect.set(cx - barHalfW, barTop, cx + barHalfW, barBot);
            canvas.drawRoundRect(barRect, 2f * d, 2f * d, barTrackPaint);

            if (frac > 0.01f) {
                float fillRight = (cx - barHalfW) + (barHalfW * 2f) * frac;
                barRect.set(cx - barHalfW, barTop, fillRight, barBot);
                barFillPaint.setShader(new LinearGradient(
                        cx - barHalfW, barTop, cx + barHalfW, barTop,
                        themeAccentColor, themeGoldColor, Shader.TileMode.CLAMP
                ));
                canvas.drawRoundRect(barRect, 2f * d, 2f * d, barFillPaint);
            }
            canvas.restore();

            borderPaint.setColor(withAlpha(done ? themeGoldColor : themeAccentColor, 0xCC));
            canvas.drawPath(shapePath, borderPaint);

            if (done) {
                iconPath.reset();
                iconPath.moveTo(cx - 5.5f * d, cy + 0.2f * d);
                iconPath.lineTo(cx - 1.5f * d, cy + 4.4f * d);
                iconPath.lineTo(cx + 6.2f * d, cy - 4.4f * d);
                canvas.drawPath(iconPath, checkPaint);
            } else {
                textPaint.setColor(themeTextPrimaryColor);
                Paint.FontMetrics fm = textPaint.getFontMetrics();
                float textY = (cy + 1.5f * d) - (fm.ascent + fm.descent) / 2f;
                canvas.drawText(count + "/" + total, cx, textY, textPaint);
            }
        }
    }

    private class GemOrbView extends View {
        private final float d;
        private final Paint orbPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint liquidPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint detailStrokePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint detailFillPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint ambientRipplePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint tapBurstPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint barTrackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint barFillPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint checkPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint textPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path shapePath = new Path();
        private final Path ripplePath = new Path();
        private final Path checkPath = new Path();
        private final RectF barRect = new RectF();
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

            orbPaint.setStyle(Paint.Style.FILL);
            borderPaint.setStyle(Paint.Style.STROKE);
            borderPaint.setStrokeCap(Paint.Cap.ROUND);
            borderPaint.setStrokeJoin(Paint.Join.ROUND);
            borderPaint.setStrokeWidth(1.75f * d);
            borderPaint.setColor(withAlpha(themeAccentColor, 0xCC));

            liquidPaint.setStyle(Paint.Style.FILL);

            detailStrokePaint.setStyle(Paint.Style.STROKE);
            detailStrokePaint.setStrokeCap(Paint.Cap.ROUND);
            detailStrokePaint.setStrokeJoin(Paint.Join.ROUND);
            detailStrokePaint.setStrokeWidth(1.15f * d);
            detailStrokePaint.setColor(withAlpha(themeGoldColor, 0x70));

            detailFillPaint.setStyle(Paint.Style.FILL);
            detailFillPaint.setColor(withAlpha(themeGoldColor, 0xA6));

            ambientRipplePaint.setStyle(Paint.Style.STROKE);
            ambientRipplePaint.setStrokeJoin(Paint.Join.ROUND);
            ambientRipplePaint.setStrokeWidth(1.45f * d);

            tapBurstPaint.setStyle(Paint.Style.STROKE);
            tapBurstPaint.setStrokeJoin(Paint.Join.ROUND);
            tapBurstPaint.setStrokeWidth(2.2f * d);

            barTrackPaint.setStyle(Paint.Style.FILL);
            barTrackPaint.setColor(withAlpha(themeAccentColor, 0x38));

            barFillPaint.setStyle(Paint.Style.FILL);

            checkPaint.setStyle(Paint.Style.STROKE);
            checkPaint.setStrokeCap(Paint.Cap.ROUND);
            checkPaint.setStrokeJoin(Paint.Join.ROUND);
            checkPaint.setStrokeWidth(2.5f * d);
            checkPaint.setColor(Color.parseColor("#34D399"));

            textPaint.setTextAlign(Paint.Align.CENTER);
            textPaint.setTypeface(Typeface.DEFAULT_BOLD);
            textPaint.setColor(themeTextPrimaryColor);
            textPaint.setTextSize(11f * d);
            if (Build.VERSION.SDK_INT >= 21) {
                textPaint.setFontFeatureSettings("tnum");
            }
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
            float rx = w / 2f - 7.5f * d;
            float ry = h / 2f - 7.5f * d;

            for (int wave = 0; wave < 2; wave++) {
                float phase = (ambientPhase + wave * 0.5f) % 1f;
                float exp = phase * 6.5f * d;
                buildPopupIconShapePath(ripplePath, activeIconStyle, cx, cy, rx + exp, ry + exp);
                int alpha = Math.max(0, Math.round((1f - phase) * 145f));
                ambientRipplePaint.setColor(withAlpha(themeGoldColor, alpha));
                canvas.drawPath(ripplePath, ambientRipplePaint);
            }

            if (tapBurstPhase >= 0f && tapBurstPhase < 1f) {
                float exp = tapBurstPhase * 7.5f * d;
                buildPopupIconShapePath(ripplePath, activeIconStyle, cx, cy, rx + exp, ry + exp);
                int alpha = Math.max(0, Math.round((1f - tapBurstPhase) * 230f));
                tapBurstPaint.setColor(withAlpha(themeAccentColor, alpha));
                canvas.drawPath(ripplePath, tapBurstPaint);
            }

            buildPopupIconShapePath(shapePath, activeIconStyle, cx, cy, rx, ry);
            orbPaint.setShader(new LinearGradient(
                    cx - rx,
                    cy - ry,
                    cx + rx,
                    cy + ry,
                    withAlpha(blendColor(themeSurfaceStrongColor, themeAccentColor, 0.24f), themeIsLight ? 0xFA : 0xF2),
                    withAlpha(themeCanvasColor, themeIsLight ? 0xF2 : 0xEC),
                    Shader.TileMode.CLAMP
            ));
            canvas.drawPath(shapePath, orbPaint);

            float frac = Math.max(0f, Math.min(1f, (float) count / (float) total));
            canvas.save();
            canvas.clipPath(shapePath);

            float fillTop = (cy + ry) - (ry * 2f) * frac;
            liquidPaint.setColor(withAlpha(done ? themeGoldColor : themeAccentColor, done ? 0x45 : 0x3A));
            canvas.drawRect(cx - rx, fillTop, cx + rx, cy + ry, liquidPaint);

            drawPopupShapeAccents(canvas, activeIconStyle, cx, cy, rx, ry, detailStrokePaint, detailFillPaint, d);

            float barHalfW = rx * 0.56f;
            float barTop = cy + ry * 0.52f;
            float barBot = barTop + 3.2f * d;
            barRect.set(cx - barHalfW, barTop, cx + barHalfW, barBot);
            canvas.drawRoundRect(barRect, 2f * d, 2f * d, barTrackPaint);

            if (frac > 0.01f) {
                float fillRight = (cx - barHalfW) + (barHalfW * 2f) * frac;
                barRect.set(cx - barHalfW, barTop, fillRight, barBot);
                barFillPaint.setShader(new LinearGradient(
                        cx - barHalfW, barTop, cx + barHalfW, barTop,
                        themeAccentColor, themeGoldColor, Shader.TileMode.CLAMP
                ));
                canvas.drawRoundRect(barRect, 2f * d, 2f * d, barFillPaint);
            }
            canvas.restore();

            borderPaint.setColor(withAlpha(done ? themeGoldColor : themeAccentColor, 0xCC));
            canvas.drawPath(shapePath, borderPaint);

            if (done) {
                checkPath.reset();
                checkPath.moveTo(cx - 5.5f * d, cy + 0.2f * d);
                checkPath.lineTo(cx - 1.5f * d, cy + 4.4f * d);
                checkPath.lineTo(cx + 6.2f * d, cy - 4.4f * d);
                canvas.drawPath(checkPath, checkPaint);
            } else {
                textPaint.setColor(themeTextPrimaryColor);
                Paint.FontMetrics fm = textPaint.getFontMetrics();
                float textY = (cy + 1.5f * d) - (fm.ascent + fm.descent) / 2f;
                canvas.drawText(count + "/" + total, cx, textY, textPaint);
            }
        }
    }

    private void removeOverlayImmediate() {
        stopActiveMotionAnimation();
        if (minimizedBobAnimator != null) {
            minimizedBobAnimator.cancel();
            minimizedBobAnimator = null;
        }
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
        sIsOverlayShowing = false;
        sHasStartedTasbih = false;
        sIsPreviewSession = false;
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
        sIsOverlayShowing = false;
        sHasStartedTasbih = false;
        sIsPreviewSession = false;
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
