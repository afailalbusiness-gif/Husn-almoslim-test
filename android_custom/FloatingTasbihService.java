package com.hisn.muslim.app;

import android.animation.Animator;
import android.animation.AnimatorListenerAdapter;
import android.animation.ValueAnimator;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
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
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.IBinder;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.service.quicksettings.TileService;
import android.text.Editable;
import android.text.InputFilter;
import android.text.InputType;
import android.text.TextWatcher;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.view.animation.DecelerateInterpolator;
import android.view.animation.OvershootInterpolator;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.List;

/**
 * Circular Floating Tasbih overlay service matching the in-app orb pixel-for-pixel:
 * - 64dp circular orb with animated progress ring, golden completion state, and outer tap ripples
 * - Overlapping 28dp circular settings button anchored on the inward edge
 * - Magnetic left/right screen-edge snapping on drag release
 * - Expandable glassmorphic panel with 8 dhikr presets, targets (∞, 33, 100, 1000, custom), reset, minimize & hide
 */
public class FloatingTasbihService extends Service {
    private static final String PREFS_NAME = MainActivity.PREFS_NAME;
    private static volatile boolean serviceRunning = false;
    private static volatile boolean currentlyActive = false;

    private static final float ORB_SIZE_DP = 68f;
    private static final float ORB_HOST_PAD_DP = 20f;
    private static final float SETTINGS_BTN_DP = 28f;
    private static final float EDGE_MARGIN_DP = 12f;
    private static final float TOP_SAFE_DP = 72f;
    private static final float BOTTOM_SAFE_DP = 84f;
    private static final int[] TARGET_PRESETS = new int[]{0, 5, 10, 15, 20, 30, 33, 50, 100, 1000};

    private static final class DhikrPreset {
        final String id;
        final String arabic;
        final String labelAr;
        final String labelEn;
        final String labelFr;
        final String labelEs;
        final String labelTr;
        final String labelUr;
        final String labelId;
        final String meaningEn;
        final String meaningFr;
        final String meaningEs;
        final String meaningTr;
        final String meaningUr;
        final String meaningId;

        DhikrPreset(
                String id,
                String arabic,
                String labelAr,
                String labelEn,
                String labelFr,
                String labelEs,
                String labelTr,
                String labelUr,
                String labelId,
                String meaningEn,
                String meaningFr,
                String meaningEs,
                String meaningTr,
                String meaningUr,
                String meaningId
        ) {
            this.id = id;
            this.arabic = arabic;
            this.labelAr = labelAr;
            this.labelEn = labelEn;
            this.labelFr = labelFr;
            this.labelEs = labelEs;
            this.labelTr = labelTr;
            this.labelUr = labelUr;
            this.labelId = labelId;
            this.meaningEn = meaningEn;
            this.meaningFr = meaningFr;
            this.meaningEs = meaningEs;
            this.meaningTr = meaningTr;
            this.meaningUr = meaningUr;
            this.meaningId = meaningId;
        }

        String getShortLabel(String lang) {
            if ("en".equals(lang)) return labelEn;
            if ("fr".equals(lang)) return labelFr;
            if ("es".equals(lang)) return labelEs;
            if ("tr".equals(lang)) return labelTr;
            if ("ur".equals(lang)) return labelUr;
            if ("id".equals(lang)) return labelId;
            return labelAr;
        }

        String getMeaning(String lang) {
            if ("en".equals(lang)) return meaningEn;
            if ("fr".equals(lang)) return meaningFr;
            if ("es".equals(lang)) return meaningEs;
            if ("tr".equals(lang)) return meaningTr;
            if ("ur".equals(lang)) return meaningUr;
            if ("id".equals(lang)) return meaningId;
            return "";
        }
    }

    private static final DhikrPreset[] DHIKR_PRESETS = new DhikrPreset[]{
            new DhikrPreset(
                    "free",
                    "",
                    "تسبيح حر مفتوح",
                    "Free Open Tasbih",
                    "Tasbih Libre",
                    "Tasbih Libre",
                    "Serbest Zikir",
                    "آزاد تسبیح",
                    "Tasbih Bebas",
                    "Recite any remembrance freely and tap to count.",
                    "Récitez librement toute évocation et appuyez pour compter.",
                    "Recita cualquier recuerdo libremente y pulsa para contar.",
                    "Dilediğiniz zikri okuyun ve saymak için dokunun.",
                    "اپنی پسند کا کوئی بھی ذکر پڑھیں اور گنتی کے لیے دبائیں۔",
                    "Baca dzikir apa saja secara bebas dan ketuk untuk menghitung."
            ),
            new DhikrPreset(
                    "subhanallah",
                    "سُبْحَانَ اللَّهِ",
                    "سُبْحَانَ اللَّهِ",
                    "SubhanAllah",
                    "SubhanAllah",
                    "SubhanAllah",
                    "Sübhanallah",
                    "سبحان اللہ",
                    "Subhanallah",
                    "Glory be to Allah.",
                    "Gloire à Allah.",
                    "Gloria a Allah.",
                    "Allah tüm noksanlıklardan münezzehtir.",
                    "اللہ پاک ہے۔",
                    "Mahasuci Allah."
            ),
            new DhikrPreset(
                    "alhamdulillah",
                    "الْحَمْدُ لِلَّهِ",
                    "الْحَمْدُ لِلَّهِ",
                    "Alhamdulillah",
                    "Al-Hamdoulillah",
                    "Alhamdulillah",
                    "Elhamdülillah",
                    "الحمد للہ",
                    "Alhamdulillah",
                    "All praise is due to Allah.",
                    "Louange à Allah.",
                    "Alabado sea Allah.",
                    "Hamd Allah’a mahsustur.",
                    "تمام تعریفیں اللہ کے لیے ہیں۔",
                    "Segala puji bagi Allah."
            ),
            new DhikrPreset(
                    "allahuakbar",
                    "اللَّهُ أَكْبَرُ",
                    "اللَّهُ أَكْبَرُ",
                    "Allahu Akbar",
                    "Allahou Akbar",
                    "Allahu Akbar",
                    "Allahu Ekber",
                    "اللہ اکبر",
                    "Allahu Akbar",
                    "Allah is the Greatest.",
                    "Allah est le Plus Grand.",
                    "Allah es el Más Grande.",
                    "Allah en büyüktür.",
                    "اللہ سب سے بڑا ہے۔",
                    "Allah Mahabesar."
            ),
            new DhikrPreset(
                    "tahlil",
                    "لَا إِلَهَ إِلَّا اللَّهُ",
                    "لَا إِلَهَ إِلَّا اللَّهُ",
                    "La ilaha illallah",
                    "La ilaha illa Allah",
                    "La ilaha illa Allah",
                    "Lâ ilâhe illallah",
                    "لا الہ الا اللہ",
                    "La ilaha illallah",
                    "There is no deity worthy of worship except Allah.",
                    "Il n’y a de divinité digne d’adoration qu’Allah.",
                    "No hay más divinidad que Allah.",
                    "Allah’tan başka ilah yoktur.",
                    "اللہ کے سوا کوئی معبود نہیں۔",
                    "Tiada tuhan selain Allah."
            ),
            new DhikrPreset(
                    "istighfar",
                    "أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ",
                    "الاستغفار",
                    "Astaghfirullah",
                    "Astaghfiroullah",
                    "Astaghfirullah",
                    "Estağfirullah",
                    "استغفار",
                    "Istighfar",
                    "I seek the forgiveness of Allah, the Almighty, and repent to Him.",
                    "Je demande pardon à Allah le Tout-Puissant et je me repens à Lui.",
                    "Pido perdón a Allah el Grandioso y me arrepiento ante Él.",
                    "Yüce Allah’tan bağışlanma diler ve O’na tövbe ederim.",
                    "میں عظمت والے اللہ سے مغفرت مانگتا ہوں اور توبہ کرتا ہوں۔",
                    "Aku memohon ampun kepada Allah Yang Maha Agung dan bertobat kepada-Nya."
            ),
            new DhikrPreset(
                    "salawat",
                    "اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ",
                    "الصلاة على النبي ﷺ",
                    "Salawat",
                    "Salawat",
                    "Salawat",
                    "Salavat",
                    "درود شریف",
                    "Shalawat",
                    "O Allah, send blessings and peace upon our Prophet Muhammad.",
                    "Ô Allah, accorde Ta grâce et Ta paix à notre Prophète Mouhammad.",
                    "Oh Allah, bendice y concede paz a nuestro Profeta Muhammad.",
                    "Allah’ım, Peygamberimiz Muhammed’e salat ve selam eyle.",
                    "اے اللہ! ہمارے نبی محمد ﷺ پر درود و سلام نازل فرما۔",
                    "Ya Allah, limpahkan shalawat dan salam kepada Nabi kami Muhammad."
            ),
            new DhikrPreset(
                    "hawqala",
                    "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ",
                    "الحوقلة",
                    "Hawqala",
                    "Hawqala",
                    "Hawqala",
                    "Havkale",
                    "حوقلہ",
                    "Hauqalah",
                    "There is no might nor power except with Allah.",
                    "Il n’y a de force ni de puissance qu’en Allah.",
                    "No hay poder ni fuerza sino con Allah.",
                    "Güç ve kuvvet yalnızca Allah’tandır.",
                    "اللہ کے سوا کوئی طاقت اور قوت نہیں۔",
                    "Tiada daya dan upaya melainkan dengan Allah."
            )
    };

    private WindowManager wm;
    private View floatingView;
    private WindowManager.LayoutParams windowParams;
    private BroadcastReceiver themeReceiver;

    private float density = 1f;
    private int screenWidth = 1080;
    private int screenHeight = 1920;

    private int currentCount = 0;
    private int targetCount = 33;
    private String activePresetId = "free";
    private String activeDhikr = "";
    private String activeLang = "ar";
    private boolean vibrationEnabled = true;

    private boolean isPanelExpanded = false;
    private int orbWindowX = -1;
    private int orbWindowY = -1;
    private String orbEdge = "right";

    // Theme palette
    private boolean themeIsLight = false;
    private int canvasColor = Color.parseColor("#0B0F13");
    private int surfaceColor = Color.parseColor("#121821");
    private int surfaceStrongColor = Color.parseColor("#141B24");
    private int primaryTextColor = Color.parseColor("#FAFAFA");
    private int secondaryTextColor = Color.parseColor("#D4D4D8");
    private int accentColor = Color.parseColor("#F59E0B");
    private int goldColor = Color.parseColor("#FBBF24");
    private int accentContrastColor = Color.parseColor("#141008");

    // Orb live references
    private CircularOrbView orbCanvasView;
    private SettingsTriggerView settingsTriggerView;
    private ValueAnimator edgeSnapAnimator;

    // Panel live references
    private TextView panelHeaderCounterTv;
    private MiniRingBadgeView panelRingBadgeView;
    private View panelVibBtnView;
    private TextView panelDhikrArabicTv;
    private TextView panelDhikrMeaningTv;
    private View panelProgressFillView;
    private View panelProgressTrackView;
    private LinearLayout panelCustomRow;
    private TextView panelCustomToggleBtn;
    private TextView panelUndoBtnTv;
    private TextView panelTapBtnTv;
    private TextView panelTapCountTv;
    private EditText panelCustomTargetEt;
    private boolean suppressCustomInputWatcher = false;
    private boolean customRowVisible = false;
    private final List<TextView> presetChipViews = new ArrayList<>();
    private final List<TextView> targetChipViews = new ArrayList<>();

    public static boolean isServiceRunning() {
        return serviceRunning;
    }

    public static boolean isCurrentlyActive() {
        return serviceRunning && currentlyActive;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        serviceRunning = true;
        refreshDisplayMetrics();
        loadPreferences();
        registerThemeReceiver();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        serviceRunning = true;
        refreshDisplayMetrics();
        loadPreferences();

        String action = intent != null ? intent.getAction() : null;
        if ("REFRESH".equals(action)) {
            if (currentlyActive) {
                refreshActiveUi();
            }
            return START_STICKY;
        }

        boolean nextVisible;
        if ("TOGGLE_OFF".equals(action)) {
            nextVisible = false;
        } else if ("TOGGLE_ON".equals(action)) {
            nextVisible = true;
        } else if ("TOGGLE".equals(action)) {
            nextVisible = !currentlyActive;
        } else {
            nextVisible = true;
        }

        if (!nextVisible) {
            hideAndStop();
            return START_NOT_STICKY;
        }

        if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(this)) {
            hideAndStop();
            return START_NOT_STICKY;
        }

        showFloatingOrb();
        setVisibleState(true);
        return START_STICKY;
    }

    private void refreshDisplayMetrics() {
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        DisplayMetrics dm = getResources().getDisplayMetrics();
        density = Math.max(1f, dm.density);
        if (wm != null && wm.getDefaultDisplay() != null) {
            DisplayMetrics real = new DisplayMetrics();
            wm.getDefaultDisplay().getRealMetrics(real);
            screenWidth = Math.max(320, real.widthPixels);
            screenHeight = Math.max(480, real.heightPixels);
            density = Math.max(1f, real.density);
        } else {
            screenWidth = Math.max(320, dm.widthPixels);
            screenHeight = Math.max(480, dm.heightPixels);
        }
    }

    private void setVisibleState(boolean visible) {
        currentlyActive = visible;
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        prefs.edit().putBoolean("floating_tasbih_visible", visible).commit();

        Intent visIntent = new Intent(MainActivity.ACTION_TASBIH_VISIBILITY);
        visIntent.setPackage(getPackageName());
        visIntent.putExtra("visible", visible);
        sendBroadcast(visIntent);

        if (Build.VERSION.SDK_INT >= 24) {
            try {
                TileService.requestListeningState(this, new ComponentName(this, TasbihTileService.class));
            } catch (Exception ignored) {
            }
        }
    }

    private void hideAndStop() {
        isPanelExpanded = false;
        removeFloatingWidget();
        setVisibleState(false);
        stopSelf();
    }

    private DhikrPreset findPresetById(String id) {
        if (id != null) {
            for (DhikrPreset p : DHIKR_PRESETS) {
                if (p.id.equals(id)) return p;
            }
        }
        return DHIKR_PRESETS[0];
    }

    private DhikrPreset findPresetByArabic(String dhikr) {
        if (dhikr == null || dhikr.trim().isEmpty()) return DHIKR_PRESETS[0];
        String trimmed = dhikr.trim();
        for (DhikrPreset p : DHIKR_PRESETS) {
            if (!p.arabic.isEmpty() && p.arabic.equals(trimmed)) {
                return p;
            }
        }
        return DHIKR_PRESETS[1]; // Fallback to SubhanAllah if matching legacy default
    }

    private void loadPreferences() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        currentCount = Math.max(0, prefs.getInt("floating_count", prefs.getInt("floating_tasbih_count", 0)));
        targetCount = Math.max(0, prefs.getInt("floating_tasbih_target", 33));

        String savedPresetId = prefs.getString("floating_tasbih_preset_id", null);
        if (savedPresetId != null && !savedPresetId.trim().isEmpty()) {
            DhikrPreset p = findPresetById(savedPresetId.trim());
            activePresetId = p.id;
            activeDhikr = p.arabic;
        } else {
            String legacyDhikr = prefs.getString("floating_tasbih_dhikr", "");
            DhikrPreset matched = findPresetByArabic(legacyDhikr);
            activePresetId = matched.id;
            activeDhikr = matched.arabic;
        }

        String lang = prefs.getString("popup_lang", "ar");
        activeLang = (lang != null && !lang.trim().isEmpty()) ? lang.trim() : "ar";
        vibrationEnabled = prefs.getBoolean("vibration_enabled", true);

        int orbSizePx = Math.round(ORB_SIZE_DP * density);
        int marginPx = Math.round(EDGE_MARGIN_DP * density);
        boolean isRtl = isRtlLanguage(activeLang);
        String defaultEdge = isRtl ? "right" : "left";
        orbEdge = prefs.getString("floating_tasbih_edge", defaultEdge);
        if (!"left".equals(orbEdge) && !"right".equals(orbEdge)) {
            orbEdge = defaultEdge;
        }

        int savedX = prefs.getInt("floating_tasbih_x", -1);
        int savedY = prefs.getInt("floating_tasbih_y", -1);
        orbWindowX = "left".equals(orbEdge)
                ? marginPx
                : Math.max(marginPx, screenWidth - orbSizePx - marginPx);
        if (savedX >= 0 && savedX <= screenWidth - orbSizePx) {
            orbEdge = (savedX + orbSizePx / 2 < screenWidth / 2) ? "left" : "right";
            orbWindowX = "left".equals(orbEdge)
                    ? marginPx
                    : Math.max(marginPx, screenWidth - orbSizePx - marginPx);
        }

        int defaultY = Math.max(
                Math.round(TOP_SAFE_DP * density),
                screenHeight - orbSizePx - Math.round(178 * density)
        );
        orbWindowY = clampOrbY(savedY >= 0 ? savedY : defaultY);

        themeIsLight = prefs.getBoolean("theme_is_light", false);
        canvasColor = parseHexSafe(
                prefs.getString("theme_canvas", themeIsLight ? "#F5F4EF" : "#0B0F13"),
                Color.parseColor(themeIsLight ? "#F5F4EF" : "#0B0F13")
        );
        surfaceColor = parseHexSafe(
                prefs.getString("theme_surface", themeIsLight ? "#FFFFFF" : "#121821"),
                Color.parseColor(themeIsLight ? "#FFFFFF" : "#121821")
        );
        surfaceStrongColor = parseHexSafe(
                prefs.getString("theme_surface_strong", themeIsLight ? "#FFFFFF" : "#141B24"),
                Color.parseColor(themeIsLight ? "#FFFFFF" : "#141B24")
        );
        primaryTextColor = parseHexSafe(
                prefs.getString("theme_text_primary", themeIsLight ? "#0F172A" : "#FAFAFA"),
                Color.parseColor(themeIsLight ? "#0F172A" : "#FAFAFA")
        );
        secondaryTextColor = parseHexSafe(
                prefs.getString("theme_text_secondary", themeIsLight ? "#475569" : "#94A3B8"),
                Color.parseColor(themeIsLight ? "#475569" : "#94A3B8")
        );
        accentColor = parseHexSafe(prefs.getString("theme_accent", "#F59E0B"), Color.parseColor("#F59E0B"));
        goldColor = parseHexSafe(prefs.getString("theme_gold", "#FBBF24"), Color.parseColor("#FBBF24"));
        accentContrastColor = parseHexSafe(prefs.getString("theme_accent_contrast", "#141008"), Color.parseColor("#141008"));
    }

    private int clampOrbY(int y) {
        int orbSizePx = Math.round(ORB_SIZE_DP * density);
        int topSafePx = Math.round(TOP_SAFE_DP * density);
        int botSafePx = Math.round(BOTTOM_SAFE_DP * density);
        int maxY = Math.max(topSafePx, screenHeight - orbSizePx - botSafePx);
        return Math.max(topSafePx, Math.min(y, maxY));
    }

    private void savePreferences() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        prefs.edit()
                .putInt("floating_count", currentCount)
                .putInt("floating_tasbih_count", currentCount)
                .putInt("floating_tasbih_target", targetCount)
                .putString("floating_tasbih_preset_id", activePresetId)
                .putString("floating_tasbih_dhikr", activeDhikr)
                .putInt("floating_tasbih_x", orbWindowX)
                .putInt("floating_tasbih_y", orbWindowY)
                .putString("floating_tasbih_edge", orbEdge)
                .apply();
    }

    private void broadcastConfigChanged() {
        Intent intent = new Intent(MainActivity.ACTION_TASBIH_CONFIG_CHANGED);
        intent.setPackage(getPackageName());
        sendBroadcast(intent);
    }

    private void registerThemeReceiver() {
        if (themeReceiver != null) return;
        themeReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                loadPreferences();
                if (floatingView != null && currentlyActive) {
                    if (isPanelExpanded) {
                        showExpandedPanel(false);
                    } else {
                        showFloatingOrb();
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

    private void refreshActiveUi() {
        if (isPanelExpanded) {
            if (floatingView == null) {
                showExpandedPanel(false);
            } else {
                updatePanelVisualState();
            }
        } else {
            if (floatingView == null || orbCanvasView == null) {
                showFloatingOrb();
            } else {
                orbCanvasView.updateState(currentCount, targetCount, true);
                if (settingsTriggerView != null) {
                    settingsTriggerView.refreshPalette();
                }
                updateOrbPositionAndEdgeLayout();
            }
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

    private static int withAlpha(int color, int alpha) {
        return Color.argb(
                Math.max(0, Math.min(255, alpha)),
                Color.red(color),
                Color.green(color),
                Color.blue(color)
        );
    }

    private static boolean isRtlLanguage(String lang) {
        return "ar".equals(lang) || "ur".equals(lang);
    }

    private int getWindowType() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;
    }

    private WindowManager.LayoutParams createBaseOverlayParams(int widthPx, int heightPx, int xPx, int yPx) {
        int flags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS;
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(
                widthPx,
                heightPx,
                getWindowType(),
                flags,
                PixelFormat.TRANSLUCENT
        );
        if (Build.VERSION.SDK_INT >= 28) {
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        p.gravity = Gravity.TOP | Gravity.LEFT;
        p.x = xPx;
        p.y = yPx;
        return p;
    }

    // -------------------------------------------------------------------------
    // 1. Circular Draggable Orb Mode (Matches FloatingTasbihOrb.tsx)
    // -------------------------------------------------------------------------
    private void showFloatingOrb() {
        removeFloatingWidget();
        isPanelExpanded = false;
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        if (wm == null) return;

        final float d = density;
        final int orbPx = Math.round(ORB_SIZE_DP * d);
        final int padPx = Math.round(ORB_HOST_PAD_DP * d);
        final int settingsPx = Math.round(SETTINGS_BTN_DP * d);
        final int hostSize = orbPx + padPx * 2;

        FrameLayout host = new FrameLayout(this);
        host.setClipChildren(false);
        host.setClipToPadding(false);

        orbCanvasView = new CircularOrbView(d);
        orbCanvasView.updateState(currentCount, targetCount, false);
        FrameLayout.LayoutParams orbLp = new FrameLayout.LayoutParams(hostSize, hostSize);
        orbLp.gravity = Gravity.TOP | Gravity.LEFT;
        host.addView(orbCanvasView, orbLp);

        settingsTriggerView = new SettingsTriggerView(d);
        FrameLayout.LayoutParams setLp = new FrameLayout.LayoutParams(settingsPx, settingsPx);
        setLp.gravity = Gravity.TOP | Gravity.LEFT;
        positionSettingsTriggerParams(setLp, padPx, orbPx, settingsPx, orbEdge);
        host.addView(settingsTriggerView, setLp);

        settingsTriggerView.setOnClickListener(v -> showExpandedPanel(true));

        windowParams = createBaseOverlayParams(
                hostSize,
                hostSize,
                orbWindowX - padPx,
                orbWindowY - padPx
        );

        final int touchSlop = ViewConfiguration.get(this).getScaledTouchSlop();
        orbCanvasView.setOnTouchListener(new View.OnTouchListener() {
            private float downRawX, downRawY;
            private int startOrbX, startOrbY;
            private boolean dragging = false;

            @Override
            public boolean onTouch(View v, MotionEvent event) {
                switch (event.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN: {
                        // Only capture touches within a generous circular hit area around the 64dp orb
                        float dxCenter = event.getX() - hostSize / 2f;
                        float dyCenter = event.getY() - hostSize / 2f;
                        if (Math.hypot(dxCenter, dyCenter) > (orbPx / 2f + 8f * d)) {
                            return false;
                        }
                        if (edgeSnapAnimator != null) {
                            edgeSnapAnimator.cancel();
                            edgeSnapAnimator = null;
                        }
                        downRawX = event.getRawX();
                        downRawY = event.getRawY();
                        startOrbX = orbWindowX;
                        startOrbY = orbWindowY;
                        dragging = false;
                        v.animate().scaleX(0.94f).scaleY(0.94f).setDuration(80)
                                .setInterpolator(new DecelerateInterpolator()).start();
                        return true;
                    }
                    case MotionEvent.ACTION_MOVE: {
                        float dx = event.getRawX() - downRawX;
                        float dy = event.getRawY() - downRawY;
                        if (!dragging && Math.hypot(dx, dy) > touchSlop) {
                            dragging = true;
                        }
                        if (dragging) {
                            int minX = Math.round(6f * d);
                            int maxX = Math.max(minX, screenWidth - orbPx - Math.round(6f * d));
                            orbWindowX = Math.max(minX, Math.min(maxX, Math.round(startOrbX + dx)));
                            orbWindowY = clampOrbY(Math.round(startOrbY + dy));
                            windowParams.x = orbWindowX - padPx;
                            windowParams.y = orbWindowY - padPx;
                            try {
                                wm.updateViewLayout(floatingView, windowParams);
                            } catch (Exception ignored) {
                            }
                        }
                        return true;
                    }
                    case MotionEvent.ACTION_UP:
                    case MotionEvent.ACTION_CANCEL: {
                        v.animate().scaleX(1f).scaleY(1f).setDuration(190)
                                .setInterpolator(new OvershootInterpolator(1.35f)).start();
                        if (!dragging && event.getActionMasked() == MotionEvent.ACTION_UP) {
                            orbCanvasView.triggerGoldenRipples();
                            performTasbihClick();
                        } else if (dragging) {
                            snapOrbToNearestEdge();
                        }
                        return true;
                    }
                }
                return false;
            }
        });

        floatingView = host;
        try {
            wm.addView(floatingView, windowParams);
            host.setAlpha(0f);
            host.setScaleX(0.82f);
            host.setScaleY(0.82f);
            host.animate()
                    .alpha(1f)
                    .scaleX(1f)
                    .scaleY(1f)
                    .setDuration(220)
                    .setInterpolator(new DecelerateInterpolator(1.8f))
                    .start();
        } catch (Exception ignored) {
            floatingView = null;
        }
    }

    private void positionSettingsTriggerParams(
            FrameLayout.LayoutParams lp,
            int padPx,
            int orbPx,
            int settingsPx,
            String edge
    ) {
        int halfSet = settingsPx / 2;
        lp.topMargin = padPx + Math.round(6f * density);
        if ("left".equals(edge)) {
            lp.leftMargin = padPx + orbPx - halfSet;
        } else {
            lp.leftMargin = padPx - halfSet;
        }
    }

    private void updateOrbPositionAndEdgeLayout() {
        if (floatingView == null || windowParams == null || wm == null) return;
        int padPx = Math.round(ORB_HOST_PAD_DP * density);
        int orbPx = Math.round(ORB_SIZE_DP * density);
        int settingsPx = Math.round(SETTINGS_BTN_DP * density);
        windowParams.x = orbWindowX - padPx;
        windowParams.y = orbWindowY - padPx;
        if (settingsTriggerView != null && settingsTriggerView.getLayoutParams() instanceof FrameLayout.LayoutParams) {
            FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) settingsTriggerView.getLayoutParams();
            positionSettingsTriggerParams(lp, padPx, orbPx, settingsPx, orbEdge);
            settingsTriggerView.setLayoutParams(lp);
        }
        try {
            wm.updateViewLayout(floatingView, windowParams);
        } catch (Exception ignored) {
        }
    }

    private void snapOrbToNearestEdge() {
        final int orbPx = Math.round(ORB_SIZE_DP * density);
        final int marginPx = Math.round(EDGE_MARGIN_DP * density);
        final int padPx = Math.round(ORB_HOST_PAD_DP * density);
        final int settingsPx = Math.round(SETTINGS_BTN_DP * density);

        final String nextEdge = (orbWindowX + orbPx / 2 < screenWidth / 2) ? "left" : "right";
        final int targetX = "left".equals(nextEdge)
                ? marginPx
                : Math.max(marginPx, screenWidth - orbPx - marginPx);

        orbEdge = nextEdge;
        if (settingsTriggerView != null && settingsTriggerView.getLayoutParams() instanceof FrameLayout.LayoutParams) {
            FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) settingsTriggerView.getLayoutParams();
            positionSettingsTriggerParams(lp, padPx, orbPx, settingsPx, orbEdge);
            settingsTriggerView.setLayoutParams(lp);
        }

        if (edgeSnapAnimator != null) edgeSnapAnimator.cancel();
        edgeSnapAnimator = ValueAnimator.ofInt(orbWindowX, targetX);
        edgeSnapAnimator.setDuration(280);
        edgeSnapAnimator.setInterpolator(new DecelerateInterpolator(2.0f));
        edgeSnapAnimator.addUpdateListener(anim -> {
            if (floatingView == null || isPanelExpanded || wm == null) return;
            orbWindowX = (int) anim.getAnimatedValue();
            windowParams.x = orbWindowX - padPx;
            windowParams.y = orbWindowY - padPx;
            try {
                wm.updateViewLayout(floatingView, windowParams);
            } catch (Exception ignored) {
            }
        });
        edgeSnapAnimator.addListener(new AnimatorListenerAdapter() {
            @Override
            public void onAnimationEnd(Animator animation) {
                orbWindowX = targetX;
                savePreferences();
            }
        });
        edgeSnapAnimator.start();
    }

    // -------------------------------------------------------------------------
    // 2. Expandable Glassmorphic Panel Mode (8 Presets, Targets, Custom, Reset, Minimize, Hide)
    // -------------------------------------------------------------------------
    private void showExpandedPanel(boolean animateEntry) {
        removeFloatingWidget();
        isPanelExpanded = true;
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        if (wm == null) return;

        final float d = density;
        final boolean isRtl = isRtlLanguage(activeLang);
        final int cardWidth = Math.min(Math.round(330f * d), Math.round(screenWidth * 0.92f));
        final int maxPanelHeight = Math.round(screenHeight * 0.76f);
        final int marginPx = Math.round(EDGE_MARGIN_DP * d);

        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.VERTICAL);
        card.setLayoutDirection(isRtl ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        card.setPadding(0, 0, 0, 0);

        card.setBackground(new FrostedPanelDrawable(
                24f, d, surfaceStrongColor, canvasColor, accentColor, goldColor, themeIsLight
        ));

        int dividerColor = themeIsLight ? withAlpha(secondaryTextColor, 0x2E) : Color.argb(0x28, 255, 255, 255);
        int sidePad = Math.round(12f * d);

        // --- Header Section (minimal drag bar + title/ring + quick icons) ---
        LinearLayout headerWrap = new LinearLayout(this);
        headerWrap.setOrientation(LinearLayout.VERTICAL);
        headerWrap.setPadding(sidePad, Math.round(4f * d), sidePad, Math.round(9f * d));

        LinearLayout dragBar = new LinearLayout(this);
        dragBar.setOrientation(LinearLayout.HORIZONTAL);
        dragBar.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        dragBar.setGravity(Gravity.CENTER_VERTICAL);
        dragBar.setPadding(Math.round(2f * d), Math.round(2f * d), Math.round(2f * d), Math.round(5f * d));

        PanelChevronView downBtn = new PanelChevronView(d, false, secondaryTextColor);
        downBtn.setOnClickListener(v -> {
            if (windowParams == null || wm == null || floatingView == null) return;
            int step = Math.round(64f * d);
            int maxY = Math.max(Math.round(72f * d), screenHeight - Math.round(320f * d));
            windowParams.y = Math.min(maxY, windowParams.y + step);
            try { wm.updateViewLayout(floatingView, windowParams); } catch (Exception ignored) {}
        });
        dragBar.addView(downBtn, new LinearLayout.LayoutParams(Math.round(26f * d), Math.round(20f * d)));

        FrameLayout gripWrap = new FrameLayout(this);
        View gripPill = new View(this);
        GradientDrawable gripBg = new GradientDrawable();
        gripBg.setCornerRadius(99f * d);
        gripBg.setColor(withAlpha(secondaryTextColor, themeIsLight ? 0x66 : 0x55));
        gripPill.setBackground(gripBg);
        FrameLayout.LayoutParams pillP = new FrameLayout.LayoutParams(Math.round(36f * d), Math.max(2, Math.round(3.5f * d)));
        pillP.gravity = Gravity.CENTER;
        gripWrap.addView(gripPill, pillP);
        dragBar.addView(gripWrap, new LinearLayout.LayoutParams(0, Math.round(20f * d), 1f));

        PanelChevronView upBtn = new PanelChevronView(d, true, secondaryTextColor);
        upBtn.setOnClickListener(v -> {
            if (windowParams == null || wm == null || floatingView == null) return;
            int step = Math.round(64f * d);
            windowParams.y = Math.max(Math.round(48f * d), windowParams.y - step);
            try { wm.updateViewLayout(floatingView, windowParams); } catch (Exception ignored) {}
        });
        dragBar.addView(upBtn, new LinearLayout.LayoutParams(Math.round(26f * d), Math.round(20f * d)));
        headerWrap.addView(dragBar);

        LinearLayout headerRow = new LinearLayout(this);
        headerRow.setOrientation(LinearLayout.HORIZONTAL);
        headerRow.setGravity(Gravity.CENTER_VERTICAL);

        panelRingBadgeView = new MiniRingBadgeView(d);
        LinearLayout.LayoutParams badgeLp = new LinearLayout.LayoutParams(Math.round(34f * d), Math.round(34f * d));
        badgeLp.setMarginEnd(Math.round(9f * d));
        headerRow.addView(panelRingBadgeView, badgeLp);

        LinearLayout titleCol = new LinearLayout(this);
        titleCol.setOrientation(LinearLayout.VERTICAL);
        titleCol.setGravity(isRtl ? Gravity.RIGHT : Gravity.LEFT);

        TextView titleTv = new TextView(this);
        titleTv.setText(getPanelTitle());
        titleTv.setTextColor(primaryTextColor);
        titleTv.setTextSize(12.5f);
        titleTv.setTypeface(null, Typeface.BOLD);
        titleTv.setTextDirection(isRtl ? View.TEXT_DIRECTION_RTL : View.TEXT_DIRECTION_LTR);
        titleTv.setGravity(isRtl ? Gravity.RIGHT : Gravity.LEFT);
        titleCol.addView(titleTv, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        panelHeaderCounterTv = new TextView(this);
        panelHeaderCounterTv.setTextColor(goldColor);
        panelHeaderCounterTv.setTextSize(11f);
        panelHeaderCounterTv.setTypeface(null, Typeface.BOLD);
        panelHeaderCounterTv.setTextDirection(View.TEXT_DIRECTION_LTR);
        panelHeaderCounterTv.setGravity(isRtl ? Gravity.RIGHT : Gravity.LEFT);
        if (Build.VERSION.SDK_INT >= 21) {
            panelHeaderCounterTv.setFontFeatureSettings("tnum");
        }
        LinearLayout.LayoutParams counterLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        counterLp.topMargin = Math.round(1.5f * d);
        titleCol.addView(panelHeaderCounterTv, counterLp);

        headerRow.addView(titleCol, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        panelVibBtnView = createVibToggleButton(d);
        LinearLayout.LayoutParams vibLp = new LinearLayout.LayoutParams(Math.round(32f * d), Math.round(32f * d));
        vibLp.setMarginEnd(Math.round(6f * d));
        panelVibBtnView.setOnClickListener(v -> {
            setOverlayFocusable(false);
            vibrationEnabled = !vibrationEnabled;
            getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit()
                    .putBoolean("vibration_enabled", vibrationEnabled).apply();
            updatePanelVisualState();
        });
        headerRow.addView(panelVibBtnView, vibLp);

        PanelActionIconButton minimizeBtn = new PanelActionIconButton(d, true, secondaryTextColor);
        LinearLayout.LayoutParams minLp = new LinearLayout.LayoutParams(Math.round(32f * d), Math.round(32f * d));
        minLp.setMarginEnd(Math.round(6f * d));
        minimizeBtn.setOnClickListener(v -> {
            setOverlayFocusable(false);
            showFloatingOrb();
        });
        headerRow.addView(minimizeBtn, minLp);

        PanelActionIconButton hideBtn = new PanelActionIconButton(d, false, secondaryTextColor);
        LinearLayout.LayoutParams hideLp = new LinearLayout.LayoutParams(Math.round(32f * d), Math.round(32f * d));
        hideBtn.setOnClickListener(v -> {
            setOverlayFocusable(false);
            hideAndStop();
        });
        headerRow.addView(hideBtn, hideLp);

        headerWrap.addView(headerRow);
        card.addView(headerWrap);

        View divHeader = new View(this);
        divHeader.setBackgroundColor(dividerColor);
        card.addView(divHeader, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, Math.max(1, Math.round(0.9f * d))));

        // --- Body Section ---
        LinearLayout bodyWrap = new LinearLayout(this);
        bodyWrap.setOrientation(LinearLayout.VERTICAL);
        bodyWrap.setPadding(sidePad, Math.round(10f * d), sidePad, Math.round(10f * d));

        // Active Dhikr Switcher Box with < / > arrows + bottom progress bar
        LinearLayout previewBox = new LinearLayout(this);
        previewBox.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable previewBg = new GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{
                        themeIsLight ? Color.argb(0x88, 255, 255, 255) : Color.argb(0x18, 255, 255, 255),
                        withAlpha(canvasColor, themeIsLight ? 0x62 : 0x5E)
                }
        );
        previewBg.setCornerRadius(16f * d);
        previewBg.setStroke(Math.max(1, Math.round(0.95f * d)),
                themeIsLight ? withAlpha(secondaryTextColor, 0x35) : Color.argb(0x34, 255, 255, 255));
        previewBox.setBackground(previewBg);

        LinearLayout switcherRow = new LinearLayout(this);
        switcherRow.setOrientation(LinearLayout.HORIZONTAL);
        switcherRow.setGravity(Gravity.CENTER_VERTICAL);
        switcherRow.setPadding(Math.round(6f * d), Math.round(10f * d), Math.round(6f * d), Math.round(9f * d));

        PanelSideArrowView prevArrow = new PanelSideArrowView(d, !isRtl, secondaryTextColor);
        prevArrow.setOnClickListener(v -> {
            setOverlayFocusable(false);
            cyclePreset(-1);
        });
        switcherRow.addView(prevArrow, new LinearLayout.LayoutParams(Math.round(28f * d), Math.round(32f * d)));

        LinearLayout textCol = new LinearLayout(this);
        textCol.setOrientation(LinearLayout.VERTICAL);
        textCol.setGravity(Gravity.CENTER);
        textCol.setPadding(Math.round(4f * d), 0, Math.round(4f * d), 0);

        panelDhikrArabicTv = new TextView(this);
        panelDhikrArabicTv.setGravity(Gravity.CENTER);
        panelDhikrArabicTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        panelDhikrArabicTv.setTypeface(null, Typeface.BOLD);
        textCol.addView(panelDhikrArabicTv);

        panelDhikrMeaningTv = new TextView(this);
        panelDhikrMeaningTv.setGravity(Gravity.CENTER);
        panelDhikrMeaningTv.setTextColor(secondaryTextColor);
        panelDhikrMeaningTv.setTextSize(11f);
        panelDhikrMeaningTv.setPadding(0, Math.round(3f * d), 0, 0);
        textCol.addView(panelDhikrMeaningTv);

        switcherRow.addView(textCol, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        PanelSideArrowView nextArrow = new PanelSideArrowView(d, isRtl, secondaryTextColor);
        nextArrow.setOnClickListener(v -> {
            setOverlayFocusable(false);
            cyclePreset(1);
        });
        switcherRow.addView(nextArrow, new LinearLayout.LayoutParams(Math.round(28f * d), Math.round(32f * d)));
        previewBox.addView(switcherRow);

        FrameLayout pbTrack = new FrameLayout(this);
        GradientDrawable trackBg = new GradientDrawable();
        trackBg.setCornerRadius(99f * d);
        trackBg.setColor(withAlpha(secondaryTextColor, 0x24));
        pbTrack.setBackground(trackBg);
        panelProgressTrackView = pbTrack;
        View pbFill = new View(this);
        GradientDrawable fillBg = new GradientDrawable(
                GradientDrawable.Orientation.LEFT_RIGHT,
                new int[]{accentColor, goldColor}
        );
        fillBg.setCornerRadius(99f * d);
        pbFill.setBackground(fillBg);
        panelProgressFillView = pbFill;
        pbTrack.addView(pbFill, new FrameLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT));
        LinearLayout.LayoutParams pbTrackLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, Math.max(3, Math.round(2.5f * d)));
        pbTrackLp.setMargins(Math.round(12f * d), 0, Math.round(12f * d), Math.round(2f * d));
        previewBox.addView(pbTrack, pbTrackLp);

        bodyWrap.addView(previewBox, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        // --- Horizontal Scrollable Single-Row Dhikr Presets ---
        HorizontalScrollView presetsScroll = new HorizontalScrollView(this);
        presetsScroll.setHorizontalScrollBarEnabled(false);
        presetsScroll.setOverScrollMode(View.OVER_SCROLL_NEVER);
        LinearLayout.LayoutParams presetsScrollLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        presetsScrollLp.topMargin = Math.round(10f * d);

        LinearLayout presetsRow = new LinearLayout(this);
        presetsRow.setOrientation(LinearLayout.HORIZONTAL);
        presetsRow.setLayoutDirection(isRtl ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        presetChipViews.clear();
        for (int i = 0; i < DHIKR_PRESETS.length; i++) {
            final DhikrPreset preset = DHIKR_PRESETS[i];
            TextView chip = new TextView(this);
            chip.setText(preset.getShortLabel(activeLang));
            chip.setTag(preset.id);
            chip.setTextSize(11f);
            chip.setTypeface(null, Typeface.BOLD);
            chip.setSingleLine(true);
            chip.setPadding(Math.round(11f * d), Math.round(6.5f * d), Math.round(11f * d), Math.round(6.5f * d));
            chip.setMinHeight(Math.round(32f * d));
            chip.setGravity(Gravity.CENTER);
            chip.setOnClickListener(v -> {
                setOverlayFocusable(false);
                activePresetId = preset.id;
                activeDhikr = preset.arabic;
                savePreferences();
                broadcastConfigChanged();
                updatePanelVisualState();
            });
            LinearLayout.LayoutParams chipLp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            if (i < DHIKR_PRESETS.length - 1) {
                chipLp.setMarginEnd(Math.round(6f * d));
            }
            presetChipViews.add(chip);
            presetsRow.addView(chip, chipLp);
        }
        presetsScroll.addView(presetsRow);
        if (isRtl) {
            presetsScroll.post(() -> presetsScroll.fullScroll(View.FOCUS_RIGHT));
        }
        bodyWrap.addView(presetsScroll, presetsScrollLp);

        // --- Target Header Row: Label + # Custom Toggle ---
        LinearLayout targetHeaderRow = new LinearLayout(this);
        targetHeaderRow.setOrientation(LinearLayout.HORIZONTAL);
        targetHeaderRow.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams targetHdrLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        targetHdrLp.topMargin = Math.round(11f * d);
        targetHdrLp.bottomMargin = Math.round(7f * d);

        TextView targetSectionLabel = new TextView(this);
        targetSectionLabel.setText(getTargetSectionLabel());
        targetSectionLabel.setTextColor(goldColor);
        targetSectionLabel.setTextSize(11f);
        targetSectionLabel.setTypeface(null, Typeface.BOLD);
        targetSectionLabel.setTextDirection(isRtl ? View.TEXT_DIRECTION_RTL : View.TEXT_DIRECTION_LTR);
        targetHeaderRow.addView(targetSectionLabel, new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        panelCustomToggleBtn = new TextView(this);
        panelCustomToggleBtn.setText("#  " + getCustomShortLabel());
        panelCustomToggleBtn.setTextSize(10.5f);
        panelCustomToggleBtn.setTypeface(null, Typeface.BOLD);
        panelCustomToggleBtn.setPadding(Math.round(9f * d), Math.round(4f * d), Math.round(9f * d), Math.round(4f * d));
        panelCustomToggleBtn.setGravity(Gravity.CENTER);
        panelCustomToggleBtn.setOnClickListener(v -> {
            customRowVisible = !customRowVisible;
            if (panelCustomRow != null) {
                panelCustomRow.setVisibility(customRowVisible ? View.VISIBLE : View.GONE);
            }
            if (customRowVisible) {
                enableCustomTargetKeyboard();
            } else {
                setOverlayFocusable(false);
            }
            updatePanelVisualState();
        });
        targetHeaderRow.addView(panelCustomToggleBtn, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        bodyWrap.addView(targetHeaderRow, targetHdrLp);

        // --- Horizontal Scrollable Single-Row Target Chips ---
        HorizontalScrollView targetsScroll = new HorizontalScrollView(this);
        targetsScroll.setHorizontalScrollBarEnabled(false);
        targetsScroll.setOverScrollMode(View.OVER_SCROLL_NEVER);
        LinearLayout targetsRow = new LinearLayout(this);
        targetsRow.setOrientation(LinearLayout.HORIZONTAL);
        targetsRow.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        targetChipViews.clear();
        int[] orderedTargets = new int[]{0, 33, 100, 10, 5, 15, 20, 30, 50, 1000};
        for (int i = 0; i < orderedTargets.length; i++) {
            final int val = orderedTargets[i];
            TextView targetBtn = new TextView(this);
            targetBtn.setText(val == 0 ? "∞" : String.valueOf(val));
            targetBtn.setTag(val);
            targetBtn.setTextSize(11f);
            targetBtn.setTypeface(null, Typeface.BOLD);
            targetBtn.setGravity(Gravity.CENTER);
            targetBtn.setMinWidth(Math.round(42f * d));
            targetBtn.setMinHeight(Math.round(32f * d));
            targetBtn.setPadding(Math.round(10f * d), Math.round(5f * d), Math.round(10f * d), Math.round(5f * d));
            if (Build.VERSION.SDK_INT >= 21) {
                targetBtn.setFontFeatureSettings("tnum");
            }
            targetBtn.setOnClickListener(v -> {
                setOverlayFocusable(false);
                targetCount = val;
                if (panelCustomTargetEt != null) {
                    suppressCustomInputWatcher = true;
                    panelCustomTargetEt.setText("");
                    suppressCustomInputWatcher = false;
                }
                savePreferences();
                broadcastConfigChanged();
                updatePanelVisualState();
            });
            LinearLayout.LayoutParams btnLp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            if (i < orderedTargets.length - 1) {
                btnLp.rightMargin = Math.round(6f * d);
            }
            targetChipViews.add(targetBtn);
            targetsRow.addView(targetBtn, btnLp);
        }
        targetsScroll.addView(targetsRow);
        bodyWrap.addView(targetsScroll, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        // --- Collapsible Custom Target Row ---
        panelCustomTargetEt = new EditText(this);
        panelCustomTargetEt.setHint(getCustomTargetPlaceholder());
        panelCustomTargetEt.setHintTextColor(withAlpha(secondaryTextColor, 175));
        panelCustomTargetEt.setTextColor(primaryTextColor);
        panelCustomTargetEt.setTextSize(11.5f);
        panelCustomTargetEt.setTypeface(null, Typeface.BOLD);
        panelCustomTargetEt.setGravity(Gravity.CENTER);
        panelCustomTargetEt.setSingleLine(true);
        panelCustomTargetEt.setInputType(InputType.TYPE_CLASS_NUMBER);
        panelCustomTargetEt.setImeOptions(EditorInfo.IME_ACTION_DONE);
        panelCustomTargetEt.setFilters(new InputFilter[]{new InputFilter.LengthFilter(7)});
        panelCustomTargetEt.setMinHeight(Math.round(34f * d));
        panelCustomTargetEt.setPadding(Math.round(8f * d), Math.round(5f * d), Math.round(8f * d), Math.round(5f * d));
        if (Build.VERSION.SDK_INT >= 21) {
            panelCustomTargetEt.setFontFeatureSettings("tnum");
        }
        customRowVisible = !isPresetTarget(targetCount) && targetCount > 0;
        if (customRowVisible) {
            suppressCustomInputWatcher = true;
            panelCustomTargetEt.setText(String.valueOf(targetCount));
            suppressCustomInputWatcher = false;
        }
        panelCustomTargetEt.setOnClickListener(v -> enableCustomTargetKeyboard());
        panelCustomTargetEt.setOnFocusChangeListener((v, hasFocus) -> {
            if (!hasFocus) setOverlayFocusable(false);
        });
        panelCustomTargetEt.setOnEditorActionListener((v, actionId, event) -> {
            if (actionId == EditorInfo.IME_ACTION_DONE
                    || (event != null && event.getKeyCode() == KeyEvent.KEYCODE_ENTER)) {
                setOverlayFocusable(false);
                return true;
            }
            return false;
        });
        panelCustomTargetEt.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
            @Override public void afterTextChanged(Editable s) {
                if (suppressCustomInputWatcher) return;
                String raw = s != null ? s.toString().trim() : "";
                if (raw.isEmpty()) return;
                try {
                    int parsed = Integer.parseInt(raw);
                    if (parsed >= 1 && parsed <= 1000000) {
                        targetCount = parsed;
                        savePreferences();
                        broadcastConfigChanged();
                        updatePanelVisualState();
                    }
                } catch (NumberFormatException ignored) {}
            }
        });

        panelCustomRow = new LinearLayout(this);
        panelCustomRow.setOrientation(LinearLayout.HORIZONTAL);
        panelCustomRow.setGravity(Gravity.CENTER_VERTICAL);
        panelCustomRow.setLayoutDirection(isRtl ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        panelCustomRow.setVisibility(customRowVisible ? View.VISIBLE : View.GONE);
        LinearLayout.LayoutParams customRowLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        customRowLp.topMargin = Math.round(7f * d);

        LinearLayout.LayoutParams customEtLp = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        customEtLp.setMarginEnd(Math.round(6f * d));
        panelCustomRow.addView(panelCustomTargetEt, customEtLp);

        TextView confirmCustomBtn = new TextView(this);
        confirmCustomBtn.setText("✓");
        confirmCustomBtn.setTextColor(accentContrastColor);
        confirmCustomBtn.setTextSize(14f);
        confirmCustomBtn.setTypeface(null, Typeface.BOLD);
        confirmCustomBtn.setGravity(Gravity.CENTER);
        confirmCustomBtn.setMinWidth(Math.round(40f * d));
        confirmCustomBtn.setMinHeight(Math.round(34f * d));
        GradientDrawable confirmBg = new GradientDrawable();
        confirmBg.setCornerRadius(11f * d);
        confirmBg.setColor(accentColor);
        confirmCustomBtn.setBackground(confirmBg);
        confirmCustomBtn.setOnClickListener(v -> {
            String raw = panelCustomTargetEt.getText() != null
                    ? panelCustomTargetEt.getText().toString().trim() : "";
            if (!raw.isEmpty()) {
                try {
                    int parsed = Integer.parseInt(raw);
                    if (parsed >= 1 && parsed <= 1000000) {
                        targetCount = parsed;
                        savePreferences();
                        broadcastConfigChanged();
                        updatePanelVisualState();
                        updateTileService();
                    }
                } catch (NumberFormatException ignored) {}
            }
            customRowVisible = false;
            panelCustomRow.setVisibility(View.GONE);
            setOverlayFocusable(false);
        });
        panelCustomRow.addView(confirmCustomBtn, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        bodyWrap.addView(panelCustomRow, customRowLp);
        card.addView(bodyWrap);

        View divFooter = new View(this);
        divFooter.setBackgroundColor(dividerColor);
        card.addView(divFooter, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, Math.max(1, Math.round(0.9f * d))));

        // --- Footer Row: -1 Undo + Reset + Wide Golden CTA ---
        LinearLayout footerWrap = new LinearLayout(this);
        footerWrap.setOrientation(LinearLayout.VERTICAL);
        footerWrap.setPadding(sidePad, Math.round(9f * d), sidePad, Math.round(10f * d));
        footerWrap.setBackgroundColor(themeIsLight ? Color.argb(0x22, 255, 255, 255) : Color.argb(0x0D, 255, 255, 255));

        LinearLayout footerRow = new LinearLayout(this);
        footerRow.setOrientation(LinearLayout.HORIZONTAL);
        footerRow.setGravity(Gravity.CENTER_VERTICAL);

        panelUndoBtnTv = new TextView(this);
        panelUndoBtnTv.setText("↩  -1");
        panelUndoBtnTv.setTextDirection(View.TEXT_DIRECTION_LTR);
        panelUndoBtnTv.setTextColor(secondaryTextColor);
        panelUndoBtnTv.setTextSize(11.5f);
        panelUndoBtnTv.setTypeface(null, Typeface.BOLD);
        panelUndoBtnTv.setGravity(Gravity.CENTER);
        panelUndoBtnTv.setMinHeight(Math.round(40f * d));
        panelUndoBtnTv.setPadding(Math.round(10f * d), Math.round(8f * d), Math.round(10f * d), Math.round(8f * d));
        GradientDrawable undoBg = new GradientDrawable();
        undoBg.setCornerRadius(12f * d);
        undoBg.setColor(themeIsLight ? Color.argb(0x88, 255, 255, 255) : Color.argb(0x16, 255, 255, 255));
        undoBg.setStroke(Math.max(1, Math.round(0.95f * d)),
                themeIsLight ? withAlpha(secondaryTextColor, 0x35) : Color.argb(0x36, 255, 255, 255));
        panelUndoBtnTv.setBackground(undoBg);
        panelUndoBtnTv.setOnClickListener(v -> {
            if (currentCount <= 0) return;
            setOverlayFocusable(false);
            currentCount = Math.max(0, currentCount - 1);
            savePreferences();
            broadcastConfigChanged();
            updatePanelVisualState();
            updateTileService();
        });
        LinearLayout.LayoutParams undoLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        undoLp.setMarginEnd(Math.round(6f * d));
        footerRow.addView(panelUndoBtnTv, undoLp);

        TextView resetBtn = new TextView(this);
        resetBtn.setText("↺  " + getResetLabel());
        resetBtn.setTextColor(secondaryTextColor);
        resetBtn.setTextSize(11.5f);
        resetBtn.setTypeface(null, Typeface.BOLD);
        resetBtn.setGravity(Gravity.CENTER);
        resetBtn.setSingleLine(true);
        resetBtn.setMinHeight(Math.round(40f * d));
        resetBtn.setPadding(Math.round(11f * d), Math.round(8f * d), Math.round(11f * d), Math.round(8f * d));
        GradientDrawable resetBg = new GradientDrawable();
        resetBg.setCornerRadius(12f * d);
        resetBg.setColor(themeIsLight ? Color.argb(0x88, 255, 255, 255) : Color.argb(0x16, 255, 255, 255));
        resetBg.setStroke(Math.max(1, Math.round(0.95f * d)),
                themeIsLight ? withAlpha(secondaryTextColor, 0x35) : Color.argb(0x36, 255, 255, 255));
        resetBtn.setBackground(resetBg);
        resetBtn.setOnClickListener(v -> {
            setOverlayFocusable(false);
            currentCount = 0;
            savePreferences();
            broadcastConfigChanged();
            updatePanelVisualState();
            updateTileService();
        });
        LinearLayout.LayoutParams resetLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        resetLp.setMarginEnd(Math.round(6f * d));
        footerRow.addView(resetBtn, resetLp);

        LinearLayout tapContainer = new LinearLayout(this);
        tapContainer.setOrientation(LinearLayout.HORIZONTAL);
        tapContainer.setLayoutDirection(isRtl ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        tapContainer.setGravity(Gravity.CENTER);
        tapContainer.setMinimumHeight(Math.round(40f * d));
        tapContainer.setPadding(Math.round(12f * d), Math.round(8f * d), Math.round(12f * d), Math.round(8f * d));
        GradientDrawable tapGrad = new GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                new int[]{accentColor, goldColor}
        );
        tapGrad.setCornerRadius(12f * d);
        tapContainer.setBackground(tapGrad);

        PanelCheckIconView checkIcon = new PanelCheckIconView(d, accentContrastColor);
        LinearLayout.LayoutParams checkLp = new LinearLayout.LayoutParams(Math.round(15f * d), Math.round(15f * d));
        checkLp.setMarginEnd(Math.round(5f * d));
        tapContainer.addView(checkIcon, checkLp);

        panelTapBtnTv = new TextView(this);
        panelTapBtnTv.setText(getTapNowLabel());
        panelTapBtnTv.setTextColor(accentContrastColor);
        panelTapBtnTv.setTextSize(12.5f);
        panelTapBtnTv.setTypeface(null, Typeface.BOLD);
        panelTapBtnTv.setSingleLine(true);
        tapContainer.addView(panelTapBtnTv, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        panelTapCountTv = new TextView(this);
        panelTapCountTv.setTextColor(accentContrastColor);
        panelTapCountTv.setTextSize(12.5f);
        panelTapCountTv.setTypeface(null, Typeface.BOLD);
        panelTapCountTv.setTextDirection(View.TEXT_DIRECTION_LTR);
        if (Build.VERSION.SDK_INT >= 21) {
            panelTapCountTv.setFontFeatureSettings("tnum");
        }
        LinearLayout.LayoutParams tapCntLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        tapCntLp.setMarginStart(Math.round(5f * d));
        tapContainer.addView(panelTapCountTv, tapCntLp);

        tapContainer.setOnClickListener(v -> {
            setOverlayFocusable(false);
            v.animate().scaleX(0.96f).scaleY(0.96f).setDuration(75)
                    .withEndAction(() -> v.animate().scaleX(1f).scaleY(1f).setDuration(130).start())
                    .start();
            performTasbihClick();
        });
        footerRow.addView(tapContainer, new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        footerWrap.addView(footerRow);
        card.addView(footerWrap);

        // Wrap card in a ScrollView capped at 76% screen height for small screens
        ScrollView scrollWrapper = new ScrollView(this) {
            @Override
            protected void onMeasure(int widthMeasureSpec, int heightMeasureSpec) {
                int maxHSpec = MeasureSpec.makeMeasureSpec(maxPanelHeight, MeasureSpec.AT_MOST);
                super.onMeasure(widthMeasureSpec, maxHSpec);
            }
        };
        scrollWrapper.setVerticalScrollBarEnabled(false);
        scrollWrapper.setOverScrollMode(View.OVER_SCROLL_NEVER);
        scrollWrapper.addView(card, new FrameLayout.LayoutParams(
                cardWidth, ViewGroup.LayoutParams.WRAP_CONTENT));

        updatePanelVisualState();

        int panelX = "left".equals(orbEdge)
                ? marginPx
                : Math.max(marginPx, screenWidth - cardWidth - marginPx);
        int estimatedPanelH = Math.min(maxPanelHeight, Math.round(440f * d));
        int panelY = Math.min(
                Math.max(Math.round(72f * d), orbWindowY - Math.round(160f * d)),
                Math.max(Math.round(72f * d), screenHeight - estimatedPanelH - Math.round(28f * d))
        );

        windowParams = createBaseOverlayParams(
                cardWidth,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                panelX,
                panelY
        );

        floatingView = scrollWrapper;
        try {
            wm.addView(floatingView, windowParams);
            if (animateEntry) {
                scrollWrapper.setAlpha(0f);
                scrollWrapper.setScaleX(0.92f);
                scrollWrapper.setScaleY(0.92f);
                scrollWrapper.setTranslationY(10f * d);
                scrollWrapper.animate()
                        .alpha(1f)
                        .scaleX(1f)
                        .scaleY(1f)
                        .translationY(0f)
                        .setDuration(200)
                        .setInterpolator(new DecelerateInterpolator(1.8f))
                        .start();
            }
        } catch (Exception ignored) {
            floatingView = null;
        }
    }

    private void enableCustomTargetKeyboard() {
        if (panelCustomTargetEt == null) return;
        setOverlayFocusable(true);
        panelCustomTargetEt.post(() -> {
            if (panelCustomTargetEt == null) return;
            panelCustomTargetEt.requestFocus();
            panelCustomTargetEt.setSelection(panelCustomTargetEt.getText().length());
            InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) {
                imm.showSoftInput(panelCustomTargetEt, InputMethodManager.SHOW_IMPLICIT);
            }
        });
    }

    private void setOverlayFocusable(boolean focusable) {
        if (floatingView == null || windowParams == null || wm == null) return;
        if (!focusable) {
            InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null && panelCustomTargetEt != null) {
                imm.hideSoftInputFromWindow(panelCustomTargetEt.getWindowToken(), 0);
                panelCustomTargetEt.clearFocus();
            }
            windowParams.flags |= WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;
            windowParams.flags &= ~WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL;
        } else {
            windowParams.flags &= ~WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;
            windowParams.flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL;
        }
        try {
            wm.updateViewLayout(floatingView, windowParams);
        } catch (Exception ignored) {
        }
    }

    private boolean isPresetTarget(int target) {
        for (int p : TARGET_PRESETS) {
            if (p == target) return true;
        }
        return false;
    }

    private void cyclePreset(int delta) {
        int idx = 0;
        for (int i = 0; i < DHIKR_PRESETS.length; i++) {
            if (DHIKR_PRESETS[i].id.equals(activePresetId)) {
                idx = i;
                break;
            }
        }
        int next = (idx + delta + DHIKR_PRESETS.length) % DHIKR_PRESETS.length;
        activePresetId = DHIKR_PRESETS[next].id;
        activeDhikr = DHIKR_PRESETS[next].arabic;
        savePreferences();
        broadcastConfigChanged();
        updatePanelVisualState();
    }

    private String getCustomShortLabel() {
        if ("en".equals(activeLang)) return "Custom";
        if ("fr".equals(activeLang)) return "Perso";
        if ("es".equals(activeLang)) return "Pers.";
        if ("tr".equals(activeLang)) return "Özel";
        if ("ur".equals(activeLang)) return "مخصوص";
        if ("id".equals(activeLang)) return "Kustom";
        return "مخصص";
    }

    private void updatePanelVisualState() {
        if (!isPanelExpanded) return;
        float d = density;

        if (panelHeaderCounterTv != null) {
            panelHeaderCounterTv.setText(targetCount > 0
                    ? (currentCount + " / " + targetCount)
                    : (currentCount + " · ∞"));
        }
        if (panelRingBadgeView != null) {
            panelRingBadgeView.update(currentCount, targetCount);
        }
        if (panelVibBtnView != null) {
            GradientDrawable vbg = new GradientDrawable();
            vbg.setCornerRadius(10f * d);
            vbg.setColor(vibrationEnabled
                    ? withAlpha(goldColor, 48)
                    : (themeIsLight ? Color.argb(0x88, 255, 255, 255) : Color.argb(0x16, 255, 255, 255)));
            vbg.setStroke(Math.max(1, Math.round(0.95f * d)),
                    vibrationEnabled ? withAlpha(goldColor, 0xA6) : (themeIsLight ? withAlpha(secondaryTextColor, 0x35) : Color.argb(0x36, 255, 255, 255)));
            panelVibBtnView.setBackground(vbg);
            panelVibBtnView.setAlpha(vibrationEnabled ? 1f : 0.72f);
            panelVibBtnView.invalidate();
        }
        if (panelProgressTrackView != null && panelProgressFillView != null) {
            final float ratio = targetCount > 0
                    ? Math.min(1f, (float) (currentCount % Math.max(1, targetCount) == 0 && currentCount > 0 ? targetCount : (currentCount % Math.max(1, targetCount))) / (float) targetCount)
                    : 0f;
            panelProgressTrackView.post(() -> {
                if (panelProgressTrackView == null || panelProgressFillView == null) return;
                int tw = panelProgressTrackView.getWidth();
                if (tw <= 0) return;
                ViewGroup.LayoutParams lp = panelProgressFillView.getLayoutParams();
                lp.width = Math.round(tw * ratio);
                panelProgressFillView.setLayoutParams(lp);
            });
        }

        DhikrPreset activePreset = findPresetById(activePresetId);
        if (panelDhikrArabicTv != null && panelDhikrMeaningTv != null) {
            if (!activePreset.arabic.isEmpty()) {
                panelDhikrArabicTv.setText(activePreset.arabic);
                panelDhikrArabicTv.setTextColor(primaryTextColor);
                panelDhikrArabicTv.setTextSize(16.5f);
                panelDhikrArabicTv.setTextDirection(View.TEXT_DIRECTION_RTL);
                if (!"ar".equals(activeLang)) {
                    panelDhikrMeaningTv.setText(activePreset.getMeaning(activeLang));
                    panelDhikrMeaningTv.setVisibility(View.VISIBLE);
                    panelDhikrMeaningTv.setTextDirection(isRtlLanguage(activeLang)
                            ? View.TEXT_DIRECTION_RTL
                            : View.TEXT_DIRECTION_LTR);
                } else {
                    panelDhikrMeaningTv.setVisibility(View.GONE);
                }
            } else {
                panelDhikrArabicTv.setText("ar".equals(activeLang)
                        ? getFreeModeLabel()
                        : activePreset.getMeaning(activeLang));
                panelDhikrArabicTv.setTextColor(secondaryTextColor);
                panelDhikrArabicTv.setTextSize(12.5f);
                panelDhikrArabicTv.setTextDirection(isRtlLanguage(activeLang)
                        ? View.TEXT_DIRECTION_RTL
                        : View.TEXT_DIRECTION_LTR);
                panelDhikrMeaningTv.setVisibility(View.GONE);
            }
        }

        for (TextView chip : presetChipViews) {
            String chipId = String.valueOf(chip.getTag());
            boolean selected = chipId.equals(activePreset.id);
            GradientDrawable bg = new GradientDrawable();
            bg.setCornerRadius(12f * d);
            bg.setColor(selected
                    ? withAlpha(accentColor, 48)
                    : (themeIsLight ? Color.argb(0x88, 255, 255, 255) : Color.argb(0x16, 255, 255, 255)));
            bg.setStroke(
                    Math.max(1, Math.round((selected ? 1.3f : 0.95f) * d)),
                    selected ? accentColor : (themeIsLight ? withAlpha(secondaryTextColor, 0x35) : Color.argb(0x34, 255, 255, 255))
            );
            chip.setBackground(bg);
            chip.setTextColor(selected ? accentColor : secondaryTextColor);
        }

        for (TextView btn : targetChipViews) {
            int val = (btn.getTag() instanceof Integer) ? (Integer) btn.getTag() : 33;
            boolean active = (targetCount == val);
            GradientDrawable bg = new GradientDrawable();
            bg.setCornerRadius(12f * d);
            bg.setColor(active
                    ? withAlpha(goldColor, 52)
                    : (themeIsLight ? Color.argb(0x88, 255, 255, 255) : Color.argb(0x16, 255, 255, 255)));
            bg.setStroke(
                    Math.max(1, Math.round((active ? 1.3f : 0.95f) * d)),
                    active ? goldColor : (themeIsLight ? withAlpha(secondaryTextColor, 0x35) : Color.argb(0x34, 255, 255, 255))
            );
            btn.setBackground(bg);
            btn.setTextColor(active ? goldColor : secondaryTextColor);
        }

        if (panelCustomToggleBtn != null) {
            boolean customActive = customRowVisible || (!isPresetTarget(targetCount) && targetCount > 0);
            GradientDrawable tbg = new GradientDrawable();
            tbg.setCornerRadius(10f * d);
            tbg.setColor(customActive
                    ? withAlpha(goldColor, 44)
                    : (themeIsLight ? Color.argb(0x80, 255, 255, 255) : Color.argb(0x14, 255, 255, 255)));
            tbg.setStroke(Math.max(1, Math.round(0.95f * d)),
                    customActive ? goldColor : (themeIsLight ? withAlpha(secondaryTextColor, 0x35) : Color.argb(0x34, 255, 255, 255)));
            panelCustomToggleBtn.setBackground(tbg);
            panelCustomToggleBtn.setTextColor(customActive ? goldColor : secondaryTextColor);
        }

        if (panelCustomTargetEt != null) {
            boolean customActive = !isPresetTarget(targetCount) && targetCount > 0;
            GradientDrawable bg = new GradientDrawable();
            bg.setCornerRadius(12f * d);
            bg.setColor(withAlpha(canvasColor, themeIsLight ? 128 : 108));
            bg.setStroke(
                    Math.max(1, Math.round((customActive ? 1.4f : 1f) * d)),
                    customActive ? goldColor : withAlpha(secondaryTextColor, 0x3D)
            );
            panelCustomTargetEt.setBackground(bg);
        }

        if (panelUndoBtnTv != null) {
            panelUndoBtnTv.setAlpha(currentCount > 0 ? 1f : 0.45f);
        }
        if (panelTapBtnTv != null) {
            panelTapBtnTv.setText(getTapNowLabel());
        }
        if (panelTapCountTv != null) {
            panelTapCountTv.setText("(" + currentCount + ")");
        }
    }

    // -------------------------------------------------------------------------
    // 3. Shared Tap, Vibration, Sync, & Localized Copy
    // -------------------------------------------------------------------------
    private void performTasbihClick() {
        currentCount++;
        boolean completedRound = targetCount > 0 && (currentCount % targetCount == 0);

        if (orbCanvasView != null && !isPanelExpanded) {
            orbCanvasView.updateState(currentCount, targetCount, true);
        }
        if (isPanelExpanded) {
            updatePanelVisualState();
        }

        synchronized (MainActivity.SYNC_LOCK) {
            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
            int pendingCount = prefs.getInt("pending_sync_count", 0) + 1;
            int pendingSessions = prefs.getInt("pending_completed_sessions", 0) + (completedRound ? 1 : 0);
            prefs.edit()
                    .putInt("floating_count", currentCount)
                    .putInt("floating_tasbih_count", currentCount)
                    .putInt("floating_tasbih_target", targetCount)
                    .putString("floating_tasbih_preset_id", activePresetId)
                    .putString("floating_tasbih_dhikr", activeDhikr)
                    .putInt("pending_sync_count", pendingCount)
                    .putInt("pending_completed_sessions", pendingSessions)
                    .commit();
        }

        if (vibrationEnabled) {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v != null) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        if (completedRound) {
                            v.vibrate(VibrationEffect.createWaveform(new long[]{0, 24, 36, 28}, -1));
                        } else {
                            v.vibrate(VibrationEffect.createOneShot(18, VibrationEffect.DEFAULT_AMPLITUDE));
                        }
                    } else {
                        v.vibrate(completedRound ? 58 : 18);
                    }
                }
            } catch (Exception ignored) {
            }
        }

        Intent syncIntent = new Intent(MainActivity.ACTION_TASBIH_SYNC);
        syncIntent.setPackage(getPackageName());
        sendBroadcast(syncIntent);
        broadcastConfigChanged();
        updateTileService();
    }

    private void updateTileService() {
        if (Build.VERSION.SDK_INT >= 24) {
            try {
                TileService.requestListeningState(this, new ComponentName(this, TasbihTileService.class));
            } catch (Exception ignored) {
            }
        }
    }

    private String getPanelTitle() {
        if ("en".equals(activeLang)) return "Floating Tasbih";
        if ("fr".equals(activeLang)) return "Tasbih Flottant";
        if ("es".equals(activeLang)) return "Tasbih Flotante";
        if ("tr".equals(activeLang)) return "Yüzen Tesbih";
        if ("ur".equals(activeLang)) return "فلوٹنگ تسبیح";
        if ("id".equals(activeLang)) return "Tasbih Mengambang";
        return "المسبحة العائمة";
    }

    private String getFreeModeLabel() {
        if ("en".equals(activeLang)) return "Free Open Tasbih";
        if ("fr".equals(activeLang)) return "Tasbih Libre";
        if ("es".equals(activeLang)) return "Tasbih Libre";
        if ("tr".equals(activeLang)) return "Serbest Zikir";
        if ("ur".equals(activeLang)) return "آزاد تسبیح";
        if ("id".equals(activeLang)) return "Tasbih Bebas";
        return "تسبيح حر مفتوح";
    }

    private String getSelectDhikrLabel() {
        if ("en".equals(activeLang)) return "Active Dhikr";
        if ("fr".equals(activeLang)) return "Dhikr Actuel";
        if ("es".equals(activeLang)) return "Dhikr Actual";
        if ("tr".equals(activeLang)) return "Seçili Zikir";
        if ("ur".equals(activeLang)) return "موجودہ ذکر";
        if ("id".equals(activeLang)) return "Dzikir Aktif";
        return "الذكر الحالي";
    }

    private String getTargetSectionLabel() {
        if ("en".equals(activeLang)) return "Target";
        if ("fr".equals(activeLang)) return "Objectif";
        if ("es".equals(activeLang)) return "Meta";
        if ("tr".equals(activeLang)) return "Hedef";
        if ("ur".equals(activeLang)) return "ہدف";
        if ("id".equals(activeLang)) return "Target";
        return "الهدف";
    }

    private String getCustomTargetPlaceholder() {
        if ("en".equals(activeLang)) return "Custom";
        if ("fr".equals(activeLang)) return "Autre";
        if ("es".equals(activeLang)) return "Otro";
        if ("tr".equals(activeLang)) return "Özel";
        if ("ur".equals(activeLang)) return "مخصوص";
        if ("id".equals(activeLang)) return "Lain";
        return "رقم مخصص";
    }

    private String getResetLabel() {
        if ("en".equals(activeLang)) return "Reset";
        if ("fr".equals(activeLang)) return "Réinitialiser";
        if ("es".equals(activeLang)) return "Reiniciar";
        if ("tr".equals(activeLang)) return "Sıfırla";
        if ("ur".equals(activeLang)) return "ری سیٹ";
        if ("id".equals(activeLang)) return "Reset";
        return "تصفير العداد";
    }

    private String getTapNowLabel() {
        if ("en".equals(activeLang)) return "Tap to Count";
        if ("fr".equals(activeLang)) return "Compter";
        if ("es".equals(activeLang)) return "Contar";
        if ("tr".equals(activeLang)) return "Zikret";
        if ("ur".equals(activeLang)) return "تسبیح کریں";
        if ("id".equals(activeLang)) return "Hitung";
        return "سَبِّح الآن";
    }

    // -------------------------------------------------------------------------
    // 4. Custom Canvas Views (64dp Ring + Ripples, Sliders Button, Minimize/Hide Icons)
    // -------------------------------------------------------------------------
    private static final class TapRipple {
        final long startMs;

        TapRipple(long startMs) {
            this.startMs = startMs;
        }
    }

    private class CircularOrbView extends View {
        private final float d;
        private final Paint glowPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint fillPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint arcPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint ripplePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint countTextPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint targetTextPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF arcRect = new RectF();
        private final DecelerateInterpolator rippleInterp = new DecelerateInterpolator(2.0f);
        private final List<TapRipple> ripples = new ArrayList<>();

        private int displayCount = 0;
        private int displayTarget = 33;
        private float animatedFraction = 0f;
        private boolean reachedTarget = false;
        private ValueAnimator arcAnimator;

        CircularOrbView(float density) {
            super(FloatingTasbihService.this);
            this.d = density;

            fillPaint.setStyle(Paint.Style.FILL);
            borderPaint.setStyle(Paint.Style.STROKE);
            borderPaint.setStrokeWidth(1.5f * d);

            trackPaint.setStyle(Paint.Style.STROKE);
            trackPaint.setStrokeWidth(3.8f * d);
            trackPaint.setColor(withAlpha(accentColor, 62));

            arcPaint.setStyle(Paint.Style.STROKE);
            arcPaint.setStrokeCap(Paint.Cap.ROUND);
            arcPaint.setStrokeWidth(4.0f * d);

            ripplePaint.setStyle(Paint.Style.STROKE);

            countTextPaint.setTextAlign(Paint.Align.CENTER);
            countTextPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            countTextPaint.setTextSize(15f * d);
            if (Build.VERSION.SDK_INT >= 21) {
                countTextPaint.setFontFeatureSettings("tnum");
            }

            targetTextPaint.setTextAlign(Paint.Align.CENTER);
            targetTextPaint.setTypeface(Typeface.create(Typeface.DEFAULT, Typeface.BOLD));
            targetTextPaint.setTextSize(9.5f * d);
            if (Build.VERSION.SDK_INT >= 21) {
                targetTextPaint.setFontFeatureSettings("tnum");
            }
        }

        @Override
        protected void onDetachedFromWindow() {
            if (arcAnimator != null) {
                arcAnimator.cancel();
                arcAnimator = null;
            }
            ripples.clear();
            super.onDetachedFromWindow();
        }

        void triggerGoldenRipples() {
            long now = SystemClock.uptimeMillis();
            if (ripples.size() >= 3) {
                ripples.remove(0);
            }
            ripples.add(new TapRipple(now));
            invalidate();
        }

        void updateState(int count, int target, boolean animate) {
            this.displayCount = count;
            this.displayTarget = target;
            boolean hasTarget = target > 0;
            this.reachedTarget = hasTarget && count > 0 && (count % target == 0);

            float nextFraction;
            if (!hasTarget) {
                nextFraction = 1f;
            } else if (count == 0) {
                nextFraction = 0f;
            } else if (count % target == 0) {
                nextFraction = 1f;
            } else {
                nextFraction = (float) (count % target) / (float) target;
            }

            if (arcAnimator != null) {
                arcAnimator.cancel();
                arcAnimator = null;
            }

            if (!animate) {
                animatedFraction = nextFraction;
                invalidate();
                return;
            }

            float startFrac = animatedFraction;
            // When starting a fresh round after 100%, sweep cleanly from 0
            if (nextFraction < startFrac && count % Math.max(1, target) == 1) {
                startFrac = 0f;
            }
            arcAnimator = ValueAnimator.ofFloat(startFrac, nextFraction);
            arcAnimator.setDuration(200L);
            arcAnimator.setInterpolator(new DecelerateInterpolator(1.6f));
            arcAnimator.addUpdateListener(anim -> {
                animatedFraction = (float) anim.getAnimatedValue();
                invalidate();
            });
            arcAnimator.start();
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f;
            float cy = getHeight() / 2f;
            float orbR = (ORB_SIZE_DP * d) / 2f; // 34dp

            // 1) Outer circular expanding tap ripples
            long now = SystemClock.uptimeMillis();
            boolean keepAnimatingRipples = false;
            for (int i = ripples.size() - 1; i >= 0; i--) {
                TapRipple r = ripples.get(i);
                long elapsed = now - r.startMs;
                if (elapsed >= 970L) {
                    ripples.remove(i);
                    continue;
                }
                keepAnimatingRipples = true;

                // Wave 1: 0..700ms primary aura ring
                if (elapsed <= 700L) {
                    float t1 = rippleInterp.getInterpolation(elapsed / 700f);
                    float rr1 = orbR + t1 * (21f * d);
                    int a1 = Math.max(0, Math.round((1f - t1) * 235f));
                    ripplePaint.setStrokeWidth(2.0f * d);
                    ripplePaint.setColor(withAlpha(accentColor, a1));
                    canvas.drawCircle(cx, cy, rr1, ripplePaint);
                }

                // Wave 2: 110..960ms secondary halo
                if (elapsed >= 110L && elapsed <= 960L) {
                    float t2 = rippleInterp.getInterpolation((elapsed - 110L) / 850f);
                    float rr2 = orbR + t2 * (21f * d);
                    int a2 = Math.max(0, Math.round((1f - t2) * 210f));
                    ripplePaint.setStrokeWidth(1.5f * d);
                    ripplePaint.setColor(withAlpha(goldColor, a2));
                    canvas.drawCircle(cx, cy, rr2, ripplePaint);
                }
            }

            // 2) Soft ambient outer aura
            glowPaint.setStyle(Paint.Style.FILL);
            glowPaint.setShader(new RadialGradient(
                    cx, cy, orbR + 12f * d,
                    new int[]{
                            Color.TRANSPARENT,
                            withAlpha(accentColor, themeIsLight ? 68 : 108),
                            withAlpha(accentColor, themeIsLight ? 24 : 38),
                            Color.TRANSPARENT
                    },
                    new float[]{0.64f, 0.76f, 0.89f, 1f},
                    Shader.TileMode.CLAMP
            ));
            canvas.drawCircle(cx, cy, orbR + 12f * d, glowPaint);
            glowPaint.setShader(null);

            // 3) Single sleek modern glowing ring body (no beads, no dashed ring, no quadrant dots)
            int topGlowBase = Color.rgb(
                    Math.min(255, Math.round(Color.red(surfaceStrongColor) * 0.82f + Color.red(accentColor) * 0.18f)),
                    Math.min(255, Math.round(Color.green(surfaceStrongColor) * 0.82f + Color.green(accentColor) * 0.18f)),
                    Math.min(255, Math.round(Color.blue(surfaceStrongColor) * 0.82f + Color.blue(accentColor) * 0.18f))
            );
            fillPaint.setStyle(Paint.Style.FILL);
            fillPaint.setShader(new RadialGradient(
                    cx - orbR * 0.35f,
                    cy - orbR * 0.38f,
                    orbR * 1.55f,
                    new int[]{
                            withAlpha(topGlowBase, themeIsLight ? 132 : 118),
                            withAlpha(surfaceStrongColor, themeIsLight ? 104 : 88)
                    },
                    new float[]{0f, 0.85f},
                    Shader.TileMode.CLAMP
            ));
            canvas.drawCircle(cx, cy, orbR, fillPaint);
            fillPaint.setShader(null);

            borderPaint.setStyle(Paint.Style.STROKE);
            borderPaint.setColor(reachedTarget ? goldColor : withAlpha(accentColor, 200));
            borderPaint.setStrokeWidth(1.5f * d);
            canvas.drawCircle(cx, cy, orbR - 0.75f * d, borderPaint);

            float modernRingR = orbR - 6.0f * d;
            arcRect.set(cx - modernRingR, cy - modernRingR, cx + modernRingR, cy + modernRingR);
            trackPaint.setStyle(Paint.Style.STROKE);
            trackPaint.setStrokeWidth(3.8f * d);
            trackPaint.setColor(withAlpha(accentColor, themeIsLight ? 52 : 62));
            canvas.drawCircle(cx, cy, modernRingR, trackPaint);

            float sweep = Math.max(0f, Math.min(360f, animatedFraction * 360f));
            if (sweep > 0.2f) {
                arcPaint.setStyle(Paint.Style.STROKE);
                arcPaint.setStrokeCap(Paint.Cap.ROUND);
                arcPaint.setStrokeWidth(4.0f * d);
                arcPaint.setColor(reachedTarget ? goldColor : accentColor);
                canvas.drawArc(arcRect, -90f, sweep, false, arcPaint);
            }

            // 4) Centered Count + Target Labels
            countTextPaint.setColor(reachedTarget ? goldColor : primaryTextColor);
            countTextPaint.setShadowLayer(2.4f * d, 0f, 0.5f * d, withAlpha(surfaceStrongColor, 185));
            targetTextPaint.setColor(reachedTarget ? goldColor : secondaryTextColor);
            targetTextPaint.setShadowLayer(1.8f * d, 0f, 0.5f * d, withAlpha(surfaceStrongColor, 175));

            String countStr = String.valueOf(displayCount);
            String targetStr = displayTarget > 0 ? ("/ " + displayTarget) : "∞";

            Paint.FontMetrics countFm = countTextPaint.getFontMetrics();
            Paint.FontMetrics targetFm = targetTextPaint.getFontMetrics();
            float gap = 1.5f * d;
            float countH = countFm.descent - countFm.ascent;
            float targetH = targetFm.descent - targetFm.ascent;
            float blockTop = cy - (countH + gap + targetH) / 2f;

            float countBaseline = blockTop - countFm.ascent;
            float targetBaseline = blockTop + countH + gap - targetFm.ascent;

            canvas.drawText(countStr, cx, countBaseline, countTextPaint);
            canvas.drawText(targetStr, cx, targetBaseline, targetTextPaint);

            if (keepAnimatingRipples) {
                postInvalidateOnAnimation();
            }
        }
    }

    private class SettingsTriggerView extends View {
        private final float d;
        private final Paint iconPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint knobFillPaint = new Paint(Paint.ANTI_ALIAS_FLAG);

        SettingsTriggerView(float density) {
            super(FloatingTasbihService.this);
            this.d = density;

            iconPaint.setStyle(Paint.Style.STROKE);
            iconPaint.setStrokeCap(Paint.Cap.ROUND);
            iconPaint.setStrokeWidth(1.5f * d);

            knobFillPaint.setStyle(Paint.Style.FILL);
            knobFillPaint.setColor(withAlpha(surfaceStrongColor, 210));
            refreshPalette();
        }

        void refreshPalette() {
            GradientDrawable bg = new GradientDrawable();
            bg.setShape(GradientDrawable.OVAL);
            bg.setColor(withAlpha(surfaceStrongColor, themeIsLight ? 176 : 168));
            bg.setStroke(Math.max(1, Math.round(1.25f * d)), withAlpha(accentColor, 0xC4));
            setBackground(bg);
            iconPaint.setColor(accentColor);
            invalidate();
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f;
            float cy = getHeight() / 2f;
            float half = 5.4f * d;
            float rowOffset = 3.5f * d;

            float y1 = cy - rowOffset;
            float y2 = cy;
            float y3 = cy + rowOffset;

            canvas.drawLine(cx - half, y1, cx + half, y1, iconPaint);
            canvas.drawLine(cx - half, y2, cx + half, y2, iconPaint);
            canvas.drawLine(cx - half, y3, cx + half, y3, iconPaint);

            float k1x = cx + 1.8f * d;
            float k2x = cx - 2.0f * d;
            float k3x = cx + 1.4f * d;
            float tickH = 1.6f * d;

            canvas.drawCircle(k1x, y1, 1.3f * d, knobFillPaint);
            canvas.drawLine(k1x, y1 - tickH, k1x, y1 + tickH, iconPaint);

            canvas.drawCircle(k2x, y2, 1.3f * d, knobFillPaint);
            canvas.drawLine(k2x, y2 - tickH, k2x, y2 + tickH, iconPaint);

            canvas.drawCircle(k3x, y3, 1.3f * d, knobFillPaint);
            canvas.drawLine(k3x, y3 - tickH, k3x, y3 + tickH, iconPaint);
        }
    }

    private class MiniRingBadgeView extends View {
        private final float d;
        private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint arcPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF arcBounds = new RectF();
        private float sweepDeg = 0f;

        MiniRingBadgeView(float density) {
            super(FloatingTasbihService.this);
            this.d = density;
            GradientDrawable bg = new GradientDrawable();
            bg.setShape(GradientDrawable.OVAL);
            bg.setColor(withAlpha(canvasColor, themeIsLight ? 185 : 210));
            bg.setStroke(Math.max(1, Math.round(1f * d)), withAlpha(goldColor, 0x44));
            setBackground(bg);

            trackPaint.setStyle(Paint.Style.STROKE);
            trackPaint.setStrokeWidth(2.4f * d);
            trackPaint.setColor(withAlpha(secondaryTextColor, 0x30));

            arcPaint.setStyle(Paint.Style.STROKE);
            arcPaint.setStrokeCap(Paint.Cap.ROUND);
            arcPaint.setStrokeWidth(2.6f * d);
            arcPaint.setColor(goldColor);
        }

        void update(int count, int target) {
            if (target > 0) {
                int rem = (count > 0 && count % target == 0) ? target : (count % target);
                sweepDeg = Math.min(360f, (rem / (float) target) * 360f);
            } else {
                sweepDeg = count > 0 ? 120f : 0f;
            }
            invalidate();
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f;
            float cy = getHeight() / 2f;
            float r = Math.min(cx, cy) - 5.2f * d;
            if (r <= 0f) return;
            arcBounds.set(cx - r, cy - r, cx + r, cy + r);
            canvas.drawCircle(cx, cy, r, trackPaint);
            if (sweepDeg > 0.5f) {
                canvas.drawArc(arcBounds, -90f, sweepDeg, false, arcPaint);
            }
        }
    }

    private View createVibToggleButton(final float d) {
        return new View(this) {
            private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            private final RectF box = new RectF();
            {
                p.setStyle(Paint.Style.STROKE);
                p.setStrokeCap(Paint.Cap.ROUND);
                p.setStrokeJoin(Paint.Join.ROUND);
                p.setStrokeWidth(1.5f * d);
            }
            @Override
            protected void onDraw(Canvas canvas) {
                p.setColor(vibrationEnabled ? goldColor : secondaryTextColor);
                float cx = getWidth() / 2f;
                float cy = getHeight() / 2f;
                box.set(cx - 3.6f * d, cy - 5.6f * d, cx + 3.6f * d, cy + 5.6f * d);
                canvas.drawRoundRect(box, 1.4f * d, 1.4f * d, p);
                canvas.drawLine(cx - 6.6f * d, cy - 2.6f * d, cx - 6.6f * d, cy + 2.6f * d, p);
                canvas.drawLine(cx + 6.6f * d, cy - 2.6f * d, cx + 6.6f * d, cy + 2.6f * d, p);
            }
        };
    }

    private class PanelChevronView extends View {
        private final float d;
        private final boolean pointUp;
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path path = new Path();
        PanelChevronView(float density, boolean pointUp, int color) {
            super(FloatingTasbihService.this);
            this.d = density;
            this.pointUp = pointUp;
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeCap(Paint.Cap.ROUND);
            p.setStrokeJoin(Paint.Join.ROUND);
            p.setStrokeWidth(1.6f * d);
            p.setColor(withAlpha(color, 0xA8));
        }
        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f;
            float cy = getHeight() / 2f;
            float dx = 4.2f * d;
            float dy = 2.1f * d;
            path.reset();
            if (pointUp) {
                path.moveTo(cx - dx, cy + dy);
                path.lineTo(cx, cy - dy);
                path.lineTo(cx + dx, cy + dy);
            } else {
                path.moveTo(cx - dx, cy - dy);
                path.lineTo(cx, cy + dy);
                path.lineTo(cx + dx, cy - dy);
            }
            canvas.drawPath(path, p);
        }
    }

    private class PanelSideArrowView extends View {
        private final float d;
        private final boolean pointRight;
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path path = new Path();
        PanelSideArrowView(float density, boolean pointRight, int color) {
            super(FloatingTasbihService.this);
            this.d = density;
            this.pointRight = pointRight;
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeCap(Paint.Cap.ROUND);
            p.setStrokeJoin(Paint.Join.ROUND);
            p.setStrokeWidth(1.75f * d);
            p.setColor(withAlpha(color, 0xCC));
        }
        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f;
            float cy = getHeight() / 2f;
            float dx = 2.8f * d;
            float dy = 5.0f * d;
            path.reset();
            if (pointRight) {
                path.moveTo(cx - dx, cy - dy);
                path.lineTo(cx + dx, cy);
                path.lineTo(cx - dx, cy + dy);
            } else {
                path.moveTo(cx + dx, cy - dy);
                path.lineTo(cx - dx, cy);
                path.lineTo(cx + dx, cy + dy);
            }
            canvas.drawPath(path, p);
        }
    }

    private static int blendGlassRgb(int c1, int c2, float ratio) {
        float inv = 1f - ratio;
        return Color.rgb(
                Math.min(255, Math.max(0, Math.round(Color.red(c1) * inv + Color.red(c2) * ratio))),
                Math.min(255, Math.max(0, Math.round(Color.green(c1) * inv + Color.green(c2) * ratio))),
                Math.min(255, Math.max(0, Math.round(Color.blue(c1) * inv + Color.blue(c2) * ratio)))
        );
    }

    private static class FrostedPanelDrawable extends Drawable {
        private final float cornerRadiusPx;
        private final float d;
        private final int topColor;
        private final int midColor;
        private final int botColor;
        private final int accentGlowColor;
        private final int goldGlowColor;
        private final boolean isLight;
        private final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint mistPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint goldMistPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint sheenPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint rimPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path clipPath = new Path();
        private final RectF boundsF = new RectF();
        private final RectF rimF = new RectF();

        FrostedPanelDrawable(
                float cornerRadiusDp, float density,
                int surfaceColor, int canvasColor,
                int accentColor, int goldColor, boolean isLight
        ) {
            this.d = density;
            this.cornerRadiusPx = cornerRadiusDp * density;
            this.isLight = isLight;

            int topRgb = blendGlassRgb(surfaceColor, Color.WHITE, isLight ? 0.35f : 0.14f);
            this.topColor = Color.argb(isLight ? 0xEB : 0xE6, Color.red(topRgb), Color.green(topRgb), Color.blue(topRgb));
            this.midColor = Color.argb(isLight ? 0xE5 : 0xE1, Color.red(surfaceColor), Color.green(surfaceColor), Color.blue(surfaceColor));
            this.botColor = Color.argb(isLight ? 0xEE : 0xEA, Color.red(canvasColor), Color.green(canvasColor), Color.blue(canvasColor));
            this.accentGlowColor = Color.argb(isLight ? 0x26 : 0x2C, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor));
            this.goldGlowColor = Color.argb(isLight ? 0x1A : 0x1E, Color.red(goldColor), Color.green(goldColor), Color.blue(goldColor));

            bgPaint.setStyle(Paint.Style.FILL);
            mistPaint.setStyle(Paint.Style.FILL);
            goldMistPaint.setStyle(Paint.Style.FILL);
            sheenPaint.setStyle(Paint.Style.FILL);

            int rimRgb = blendGlassRgb(accentColor, Color.WHITE, 0.38f);
            borderPaint.setStyle(Paint.Style.STROKE);
            borderPaint.setStrokeWidth(1.15f * density);
            borderPaint.setColor(Color.argb(isLight ? 0x99 : 0x85, Color.red(rimRgb), Color.green(rimRgb), Color.blue(rimRgb)));

            rimPaint.setStyle(Paint.Style.STROKE);
            rimPaint.setStrokeWidth(1.1f * density);
        }

        @Override
        protected void onBoundsChange(Rect bounds) {
            super.onBoundsChange(bounds);
            boundsF.set(bounds);
            boundsF.inset(0.6f * d, 0.6f * d);
            float r = Math.min(cornerRadiusPx, Math.min(boundsF.width(), boundsF.height()) / 2f);
            clipPath.reset();
            clipPath.addRoundRect(boundsF, r, r, Path.Direction.CW);

            float w = Math.max(1f, boundsF.width());
            float h = Math.max(1f, boundsF.height());
            bgPaint.setShader(new LinearGradient(
                    boundsF.left, boundsF.top, boundsF.right, boundsF.bottom,
                    new int[]{topColor, midColor, botColor},
                    new float[]{0f, 0.44f, 1f},
                    Shader.TileMode.CLAMP
            ));
            mistPaint.setShader(new RadialGradient(
                    boundsF.left + w * 0.14f, boundsF.top + h * 0.08f, w * 0.72f,
                    accentGlowColor, Color.TRANSPARENT, Shader.TileMode.CLAMP
            ));
            goldMistPaint.setShader(new RadialGradient(
                    boundsF.right - w * 0.12f, boundsF.bottom - h * 0.05f, w * 0.58f,
                    goldGlowColor, Color.TRANSPARENT, Shader.TileMode.CLAMP
            ));
            sheenPaint.setShader(new LinearGradient(
                    boundsF.left, boundsF.top, boundsF.left, boundsF.top + h * 0.40f,
                    Color.argb(isLight ? 0x58 : 0x26, 255, 255, 255),
                    Color.TRANSPARENT,
                    Shader.TileMode.CLAMP
            ));
            rimPaint.setShader(new LinearGradient(
                    boundsF.left, boundsF.top, boundsF.left, boundsF.top + h * 0.48f,
                    Color.argb(isLight ? 0xA8 : 0x4A, 255, 255, 255),
                    Color.TRANSPARENT,
                    Shader.TileMode.CLAMP
            ));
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
            rimF.set(boundsF);
            rimF.inset(1.0f * d, 1.0f * d);
            float rr = Math.max(2f, Math.min(cornerRadiusPx, Math.min(rimF.width(), rimF.height()) / 2f) - 1.0f * d);
            canvas.drawRoundRect(rimF, rr, rr, rimPaint);
            canvas.restore();
            canvas.drawPath(clipPath, borderPaint);
        }

        @Override public void setAlpha(int alpha) { bgPaint.setAlpha(alpha); borderPaint.setAlpha(alpha); invalidateSelf(); }
        @Override public void setColorFilter(ColorFilter cf) { bgPaint.setColorFilter(cf); borderPaint.setColorFilter(cf); invalidateSelf(); }
        @Override public int getOpacity() { return PixelFormat.TRANSLUCENT; }
    }

    private class PanelCheckIconView extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        PanelCheckIconView(float density, int color) {
            super(FloatingTasbihService.this);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeCap(Paint.Cap.ROUND);
            p.setStrokeJoin(Paint.Join.ROUND);
            p.setStrokeWidth(1.55f * density);
            p.setColor(color);
        }
        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f;
            float cy = getHeight() / 2f;
            float r = Math.min(getWidth(), getHeight()) * 0.42f;
            canvas.drawCircle(cx, cy, r, p);
            canvas.drawLine(cx - r * 0.42f, cy + r * 0.02f, cx - r * 0.08f, cy + r * 0.36f, p);
            canvas.drawLine(cx - r * 0.08f, cy + r * 0.36f, cx + r * 0.44f, cy - r * 0.28f, p);
        }
    }

    private class RosaryCrestBadgeView extends View {
        private final float d;
        private final Paint ringPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint beadPaint = new Paint(Paint.ANTI_ALIAS_FLAG);

        RosaryCrestBadgeView(float density) {
            super(FloatingTasbihService.this);
            this.d = density;
            GradientDrawable bg = new GradientDrawable();
            bg.setCornerRadius(10f * d);
            bg.setColor(withAlpha(goldColor, 42));
            bg.setStroke(Math.max(1, Math.round(1.1f * d)), withAlpha(goldColor, 0x80));
            setBackground(bg);

            ringPaint.setStyle(Paint.Style.STROKE);
            ringPaint.setStrokeWidth(1.25f * d);
            ringPaint.setColor(withAlpha(goldColor, 0xB8));

            beadPaint.setStyle(Paint.Style.FILL);
            beadPaint.setColor(goldColor);
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f;
            float cy = getHeight() / 2f + 1.2f * d;
            float r = 7.4f * d;
            canvas.drawCircle(cx, cy, r, ringPaint);
            for (int i = 0; i < 10; i++) {
                double a = Math.toRadians(i * 36.0 - 90.0);
                float bx = cx + (float) (Math.cos(a) * r);
                float by = cy + (float) (Math.sin(a) * r);
                canvas.drawCircle(bx, by, i == 0 ? 2.1f * d : 1.4f * d, beadPaint);
            }
            canvas.drawCircle(cx, cy - r - 2.3f * d, 1.4f * d, beadPaint);
        }
    }

    private class PanelActionIconButton extends View {
        private final float d;
        private final boolean isMinimize;
        private final Paint iconPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path path = new Path();

        PanelActionIconButton(float density, boolean isMinimize, int strokeColor) {
            super(FloatingTasbihService.this);
            this.d = density;
            this.isMinimize = isMinimize;

            GradientDrawable bg = new GradientDrawable();
            bg.setCornerRadius(11f * d);
            bg.setColor(withAlpha(surfaceColor, 175));
            bg.setStroke(Math.max(1, Math.round(1f * d)), withAlpha(secondaryTextColor, 0x26));
            setBackground(bg);

            iconPaint.setStyle(Paint.Style.STROKE);
            iconPaint.setStrokeCap(Paint.Cap.ROUND);
            iconPaint.setStrokeJoin(Paint.Join.ROUND);
            iconPaint.setStrokeWidth(1.65f * d);
            iconPaint.setColor(strokeColor);
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f;
            float cy = getHeight() / 2f;
            if (isMinimize) {
                // Minimize2-style inward opposing arrows
                float a = 2.0f * d;
                float b = 6.2f * d;
                // Top-right inward arrow
                canvas.drawLine(cx + b, cy - b, cx + a, cy - a, iconPaint);
                canvas.drawLine(cx + a, cy - a - 3.2f * d, cx + a, cy - a, iconPaint);
                canvas.drawLine(cx + a, cy - a, cx + a + 3.2f * d, cy - a, iconPaint);
                // Bottom-left inward arrow
                canvas.drawLine(cx - b, cy + b, cx - a, cy + a, iconPaint);
                canvas.drawLine(cx - a - 3.2f * d, cy + a, cx - a, cy + a, iconPaint);
                canvas.drawLine(cx - a, cy + a, cx - a, cy + a + 3.2f * d, iconPaint);
            } else {
                // EyeOff icon
                float rx = 6.5f * d;
                float ry = 4.2f * d;
                path.reset();
                path.moveTo(cx - rx, cy);
                path.quadTo(cx, cy - ry * 1.45f, cx + rx, cy);
                path.quadTo(cx, cy + ry * 1.45f, cx - rx, cy);
                canvas.drawPath(path, iconPaint);
                canvas.drawCircle(cx, cy, 1.9f * d, iconPaint);
                canvas.drawLine(cx - 6f * d, cy - 5.5f * d, cx + 6f * d, cy + 5.5f * d, iconPaint);
            }
        }
    }

    /**
     * Lightweight horizontal flow-wrap container for dhikr preset chips.
     */
    private static class FlowWrapLayout extends ViewGroup {
        private final int hGap;
        private final int vGap;

        FlowWrapLayout(Context context, int hGap, int vGap) {
            super(context);
            this.hGap = hGap;
            this.vGap = vGap;
        }

        @Override
        protected void onMeasure(int widthMeasureSpec, int heightMeasureSpec) {
            int maxWidth = MeasureSpec.getSize(widthMeasureSpec);
            int widthMode = MeasureSpec.getMode(widthMeasureSpec);
            if (widthMode == MeasureSpec.UNSPECIFIED || maxWidth <= 0) {
                maxWidth = getResources().getDisplayMetrics().widthPixels;
            }
            int availW = Math.max(1, maxWidth - getPaddingLeft() - getPaddingRight());

            int lineW = 0;
            int lineH = 0;
            int totalH = getPaddingTop() + getPaddingBottom();
            int count = getChildCount();

            int childWSpec = MeasureSpec.makeMeasureSpec(availW, MeasureSpec.AT_MOST);
            int childHSpec = MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED);

            for (int i = 0; i < count; i++) {
                View child = getChildAt(i);
                if (child.getVisibility() == GONE) continue;
                child.measure(childWSpec, childHSpec);
                int cw = child.getMeasuredWidth();
                int ch = child.getMeasuredHeight();

                if (lineW > 0 && lineW + hGap + cw > availW) {
                    totalH += lineH + vGap;
                    lineW = cw;
                    lineH = ch;
                } else {
                    lineW = (lineW == 0) ? cw : (lineW + hGap + cw);
                    lineH = Math.max(lineH, ch);
                }
            }
            if (lineH > 0) {
                totalH += lineH;
            }
            setMeasuredDimension(maxWidth, totalH);
        }

        @Override
        protected void onLayout(boolean changed, int l, int t, int r, int b) {
            boolean isRtl = getLayoutDirection() == LAYOUT_DIRECTION_RTL;
            int padL = getPaddingLeft();
            int padR = getPaddingRight();
            int availW = Math.max(1, (r - l) - padL - padR);

            int curY = getPaddingTop();
            int lineW = 0;
            int lineH = 0;
            int lineStartIdx = 0;
            int count = getChildCount();

            for (int i = 0; i <= count; i++) {
                View child = (i < count) ? getChildAt(i) : null;
                if (child != null && child.getVisibility() == GONE) continue;

                int cw = child != null ? child.getMeasuredWidth() : 0;
                int ch = child != null ? child.getMeasuredHeight() : 0;
                boolean flushLine = (child == null) || (lineW > 0 && lineW + hGap + cw > availW);

                if (flushLine) {
                    int cursorX = isRtl ? ((r - l) - padR) : padL;
                    for (int j = lineStartIdx; j < i; j++) {
                        View item = getChildAt(j);
                        if (item.getVisibility() == GONE) continue;
                        int iw = item.getMeasuredWidth();
                        int ih = item.getMeasuredHeight();
                        int top = curY + (lineH - ih) / 2;
                        if (isRtl) {
                            item.layout(cursorX - iw, top, cursorX, top + ih);
                            cursorX -= iw + hGap;
                        } else {
                            item.layout(cursorX, top, cursorX + iw, top + ih);
                            cursorX += iw + hGap;
                        }
                    }
                    curY += lineH + vGap;
                    lineW = cw;
                    lineH = ch;
                    lineStartIdx = i;
                } else {
                    lineW = (lineW == 0) ? cw : (lineW + hGap + cw);
                    lineH = Math.max(lineH, ch);
                }
            }
        }
    }

    private void removeFloatingWidget() {
        if (edgeSnapAnimator != null) {
            edgeSnapAnimator.cancel();
            edgeSnapAnimator = null;
        }
        if (floatingView != null && wm != null) {
            try {
                wm.removeView(floatingView);
            } catch (Exception ignored) {
            }
        }
        floatingView = null;
        orbCanvasView = null;
        settingsTriggerView = null;
        panelHeaderCounterTv = null;
        panelRingBadgeView = null;
        panelVibBtnView = null;
        panelDhikrArabicTv = null;
        panelDhikrMeaningTv = null;
        panelProgressFillView = null;
        panelProgressTrackView = null;
        panelCustomRow = null;
        panelCustomToggleBtn = null;
        panelUndoBtnTv = null;
        panelTapBtnTv = null;
        panelTapCountTv = null;
        panelCustomTargetEt = null;
        presetChipViews.clear();
        targetChipViews.clear();
    }

    @Override
    public void onDestroy() {
        serviceRunning = false;
        currentlyActive = false;
        isPanelExpanded = false;
        if (themeReceiver != null) {
            try {
                unregisterReceiver(themeReceiver);
            } catch (Exception ignored) {
            }
            themeReceiver = null;
        }
        removeFloatingWidget();
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        prefs.edit().putBoolean("floating_tasbih_visible", false).apply();

        Intent visIntent = new Intent(MainActivity.ACTION_TASBIH_VISIBILITY);
        visIntent.setPackage(getPackageName());
        visIntent.putExtra("visible", false);
        sendBroadcast(visIntent);

        updateTileService();
        super.onDestroy();
    }
}
