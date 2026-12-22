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
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PixelFormat;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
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

    private String activeShapeStyle = "golden-rosary";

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
    private TextView panelDhikrArabicTv;
    private TextView panelDhikrMeaningTv;
    private TextView panelTapBtnTv;
    private EditText panelCustomTargetEt;
    private boolean suppressCustomInputWatcher = false;
    private final List<TextView> presetChipViews = new ArrayList<>();
    private final List<TextView> targetChipViews = new ArrayList<>();
    private final List<TextView> shapeChipViews = new ArrayList<>();

    private static class ShapeMeta {
        final String id;
        final String ar;
        final String en;
        ShapeMeta(String id, String ar, String en) {
            this.id = id;
            this.ar = ar;
            this.en = en;
        }
        String getTitle(String lang) {
            return "ar".equals(lang) ? ar : en;
        }
    }

    private static final ShapeMeta[] SHAPE_METAS = new ShapeMeta[]{
            new ShapeMeta("classic-ring", "الحلقة الكلاسيكية", "Classic Ring"),
            new ShapeMeta("golden-rosary", "المسبحة الذهبية", "Golden Rosary"),
            new ShapeMeta("modern-capsule", "الكبسولة العصرية", "Modern Capsule"),
            new ShapeMeta("digital-tally", "العداد الذكي", "Smart Tally"),
            new ShapeMeta("arabesque-octagram", "النجمة الثمانية", "Arabesque Star"),
            new ShapeMeta("lotus-mihrab", "المحراب المضيء", "Luminous Mihrab")
    };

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

        String savedShape = prefs.getString("floating_tasbih_shape", "golden-rosary");
        activeShapeStyle = (savedShape != null && !savedShape.trim().isEmpty()) ? savedShape.trim() : "golden-rosary";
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
                .putString("floating_tasbih_shape", activeShapeStyle)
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
        int pad = Math.round(16f * d);
        card.setPadding(pad, pad, pad, pad);

        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setShape(GradientDrawable.RECTANGLE);
        cardBg.setCornerRadius(24f * d);
        cardBg.setColor(withAlpha(surfaceStrongColor, themeIsLight ? 216 : 208));
        cardBg.setStroke(Math.max(2, Math.round(1.35f * d)), withAlpha(goldColor, 0x8C));
        card.setBackground(cardBg);

        // --- Header Row ---
        LinearLayout headerRow = new LinearLayout(this);
        headerRow.setOrientation(LinearLayout.HORIZONTAL);
        headerRow.setGravity(Gravity.CENTER_VERTICAL);

        RosaryCrestBadgeView badgeIcon = new RosaryCrestBadgeView(d);
        LinearLayout.LayoutParams badgeLp = new LinearLayout.LayoutParams(Math.round(32f * d), Math.round(32f * d));
        badgeLp.setMarginEnd(Math.round(8f * d));
        headerRow.addView(badgeIcon, badgeLp);

        LinearLayout titleCol = new LinearLayout(this);
        titleCol.setOrientation(LinearLayout.VERTICAL);

        TextView titleTv = new TextView(this);
        titleTv.setText(getPanelTitle());
        titleTv.setTextColor(primaryTextColor);
        titleTv.setTextSize(12.5f);
        titleTv.setTypeface(null, Typeface.BOLD);
        titleTv.setTextDirection(isRtl ? View.TEXT_DIRECTION_RTL : View.TEXT_DIRECTION_LTR);
        titleCol.addView(titleTv);

        panelHeaderCounterTv = new TextView(this);
        panelHeaderCounterTv.setTextColor(goldColor);
        panelHeaderCounterTv.setTextSize(11f);
        panelHeaderCounterTv.setTypeface(null, Typeface.BOLD);
        panelHeaderCounterTv.setTextDirection(View.TEXT_DIRECTION_LTR);
        if (Build.VERSION.SDK_INT >= 21) {
            panelHeaderCounterTv.setFontFeatureSettings("tnum");
        }
        titleCol.addView(panelHeaderCounterTv);

        headerRow.addView(titleCol, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        PanelActionIconButton minimizeBtn = new PanelActionIconButton(d, true, secondaryTextColor);
        LinearLayout.LayoutParams minLp = new LinearLayout.LayoutParams(Math.round(36f * d), Math.round(36f * d));
        minLp.setMarginEnd(Math.round(6f * d));
        minimizeBtn.setOnClickListener(v -> {
            setOverlayFocusable(false);
            showFloatingOrb();
        });
        headerRow.addView(minimizeBtn, minLp);

        PanelActionIconButton hideBtn = new PanelActionIconButton(d, false, secondaryTextColor);
        LinearLayout.LayoutParams hideLp = new LinearLayout.LayoutParams(Math.round(36f * d), Math.round(36f * d));
        hideBtn.setOnClickListener(v -> {
            setOverlayFocusable(false);
            hideAndStop();
        });
        headerRow.addView(hideBtn, hideLp);

        card.addView(headerRow);

        // --- Active Dhikr Preview Box ---
        LinearLayout previewBox = new LinearLayout(this);
        previewBox.setOrientation(LinearLayout.VERTICAL);
        previewBox.setGravity(Gravity.CENTER);
        int previewPad = Math.round(12f * d);
        previewBox.setPadding(previewPad, previewPad, previewPad, previewPad);
        GradientDrawable previewBg = new GradientDrawable();
        previewBg.setCornerRadius(16f * d);
        previewBg.setColor(withAlpha(canvasColor, 235));
        previewBg.setStroke(Math.max(1, Math.round(1f * d)), withAlpha(secondaryTextColor, 0x29));
        previewBox.setBackground(previewBg);
        LinearLayout.LayoutParams previewLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        previewLp.topMargin = Math.round(12f * d);

        panelDhikrArabicTv = new TextView(this);
        panelDhikrArabicTv.setGravity(Gravity.CENTER);
        panelDhikrArabicTv.setTextDirection(View.TEXT_DIRECTION_RTL);
        panelDhikrArabicTv.setTypeface(null, Typeface.BOLD);
        previewBox.addView(panelDhikrArabicTv);

        panelDhikrMeaningTv = new TextView(this);
        panelDhikrMeaningTv.setGravity(Gravity.CENTER);
        panelDhikrMeaningTv.setTextColor(secondaryTextColor);
        panelDhikrMeaningTv.setTextSize(11.5f);
        panelDhikrMeaningTv.setPadding(0, Math.round(4f * d), 0, 0);
        previewBox.addView(panelDhikrMeaningTv);

        card.addView(previewBox, previewLp);

        // --- 8 Dhikr Presets Section ---
        TextView dhikrSectionLabel = new TextView(this);
        dhikrSectionLabel.setText(getSelectDhikrLabel());
        dhikrSectionLabel.setTextColor(accentColor);
        dhikrSectionLabel.setTextSize(11f);
        dhikrSectionLabel.setTypeface(null, Typeface.BOLD);
        dhikrSectionLabel.setTextDirection(isRtl ? View.TEXT_DIRECTION_RTL : View.TEXT_DIRECTION_LTR);
        LinearLayout.LayoutParams dhikrLblLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        dhikrLblLp.topMargin = Math.round(12f * d);
        dhikrLblLp.bottomMargin = Math.round(6f * d);
        card.addView(dhikrSectionLabel, dhikrLblLp);

        FlowWrapLayout presetsWrap = new FlowWrapLayout(this, Math.round(6f * d), Math.round(6f * d));
        presetsWrap.setLayoutDirection(isRtl ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        presetChipViews.clear();
        for (final DhikrPreset preset : DHIKR_PRESETS) {
            TextView chip = new TextView(this);
            chip.setText(preset.getShortLabel(activeLang));
            chip.setTag(preset.id);
            chip.setTextSize(11f);
            chip.setTypeface(null, Typeface.BOLD);
            chip.setPadding(Math.round(10f * d), Math.round(7f * d), Math.round(10f * d), Math.round(7f * d));
            chip.setMinHeight(Math.round(34f * d));
            chip.setGravity(Gravity.CENTER);
            chip.setOnClickListener(v -> {
                setOverlayFocusable(false);
                activePresetId = preset.id;
                activeDhikr = preset.arabic;
                savePreferences();
                broadcastConfigChanged();
                updatePanelVisualState();
            });
            presetChipViews.add(chip);
            presetsWrap.addView(chip);
        }
        card.addView(presetsWrap, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        // --- Target Selector + Custom Target Input ---
        TextView targetSectionLabel = new TextView(this);
        targetSectionLabel.setText(getTargetSectionLabel());
        targetSectionLabel.setTextColor(goldColor);
        targetSectionLabel.setTextSize(11f);
        targetSectionLabel.setTypeface(null, Typeface.BOLD);
        targetSectionLabel.setTextDirection(isRtl ? View.TEXT_DIRECTION_RTL : View.TEXT_DIRECTION_LTR);
        LinearLayout.LayoutParams targetLblLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        targetLblLp.topMargin = Math.round(12f * d);
        targetLblLp.bottomMargin = Math.round(6f * d);
        card.addView(targetSectionLabel, targetLblLp);

        LinearLayout targetContainer = new LinearLayout(this);
        targetContainer.setOrientation(LinearLayout.VERTICAL);
        targetContainer.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        targetChipViews.clear();

        int gapPx = Math.round(5f * d);
        for (int rowStart = 0; rowStart < TARGET_PRESETS.length; rowStart += 5) {
            LinearLayout row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
            for (int col = 0; col < 5 && (rowStart + col) < TARGET_PRESETS.length; col++) {
                final int val = TARGET_PRESETS[rowStart + col];
                TextView targetBtn = new TextView(this);
                targetBtn.setText(val == 0 ? "∞" : String.valueOf(val));
                targetBtn.setTag(val);
                targetBtn.setTextSize(11f);
                targetBtn.setTypeface(null, Typeface.BOLD);
                targetBtn.setGravity(Gravity.CENTER);
                targetBtn.setMinHeight(Math.round(34f * d));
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
                LinearLayout.LayoutParams btnLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
                if (col < 4) {
                    btnLp.rightMargin = gapPx;
                }
                targetChipViews.add(targetBtn);
                row.addView(targetBtn, btnLp);
            }
            LinearLayout.LayoutParams rowLp = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            rowLp.bottomMargin = gapPx;
            targetContainer.addView(row, rowLp);
        }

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
        panelCustomTargetEt.setMinHeight(Math.round(36f * d));
        panelCustomTargetEt.setPadding(Math.round(8f * d), Math.round(6f * d), Math.round(8f * d), Math.round(6f * d));
        if (Build.VERSION.SDK_INT >= 21) {
            panelCustomTargetEt.setFontFeatureSettings("tnum");
        }
        if (!isPresetTarget(targetCount) && targetCount > 0) {
            suppressCustomInputWatcher = true;
            panelCustomTargetEt.setText(String.valueOf(targetCount));
            suppressCustomInputWatcher = false;
        }
        panelCustomTargetEt.setOnClickListener(v -> enableCustomTargetKeyboard());
        panelCustomTargetEt.setOnFocusChangeListener((v, hasFocus) -> {
            if (!hasFocus) {
                setOverlayFocusable(false);
            }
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
            @Override
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {
            }

            @Override
            public void onTextChanged(CharSequence s, int start, int before, int count) {
            }

            @Override
            public void afterTextChanged(Editable s) {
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
                } catch (NumberFormatException ignored) {
                }
            }
        });
        LinearLayout.LayoutParams customLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        targetContainer.addView(panelCustomTargetEt, customLp);
        card.addView(targetContainer, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        // --- 6 Shapes Selection Section ---
        TextView shapeSectionLabel = new TextView(this);
        shapeSectionLabel.setText("ar".equals(activeLang) ? "شكل المسبحة العائمة" : "Floating Tasbih Shape");
        shapeSectionLabel.setTextColor(accentColor);
        shapeSectionLabel.setTextSize(11f);
        shapeSectionLabel.setTypeface(null, Typeface.BOLD);
        shapeSectionLabel.setTextDirection(isRtl ? View.TEXT_DIRECTION_RTL : View.TEXT_DIRECTION_LTR);
        LinearLayout.LayoutParams shapeLblLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        shapeLblLp.topMargin = Math.round(12f * d);
        shapeLblLp.bottomMargin = Math.round(6f * d);
        card.addView(shapeSectionLabel, shapeLblLp);

        FlowWrapLayout shapesWrap = new FlowWrapLayout(this, Math.round(6f * d), Math.round(6f * d));
        shapesWrap.setLayoutDirection(isRtl ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        shapeChipViews.clear();
        for (final ShapeMeta shape : SHAPE_METAS) {
            TextView chip = new TextView(this);
            chip.setText(shape.getTitle(activeLang));
            chip.setTag(shape.id);
            chip.setTextSize(11f);
            chip.setTypeface(null, Typeface.BOLD);
            chip.setPadding(Math.round(10f * d), Math.round(7f * d), Math.round(10f * d), Math.round(7f * d));
            chip.setMinHeight(Math.round(34f * d));
            chip.setGravity(Gravity.CENTER);
            chip.setOnClickListener(v -> {
                setOverlayFocusable(false);
                activeShapeStyle = shape.id;
                savePreferences();
                broadcastConfigChanged();
                updatePanelVisualState();
                if (orbCanvasView != null) {
                    orbCanvasView.invalidate();
                }
            });
            shapeChipViews.add(chip);
            shapesWrap.addView(chip);
        }
        card.addView(shapesWrap, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        // --- Actions Footer: Reset + Full-width Gradient +1 Tap Button ---
        LinearLayout footerRow = new LinearLayout(this);
        footerRow.setOrientation(LinearLayout.HORIZONTAL);
        footerRow.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams footerLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        footerLp.topMargin = Math.round(14f * d);

        TextView resetBtn = new TextView(this);
        resetBtn.setText("↺  " + getResetLabel());
        resetBtn.setTextColor(secondaryTextColor);
        resetBtn.setTextSize(12f);
        resetBtn.setTypeface(null, Typeface.BOLD);
        resetBtn.setGravity(Gravity.CENTER);
        resetBtn.setMinHeight(Math.round(44f * d));
        resetBtn.setPadding(Math.round(14f * d), Math.round(10f * d), Math.round(14f * d), Math.round(10f * d));
        GradientDrawable resetBg = new GradientDrawable();
        resetBg.setCornerRadius(14f * d);
        resetBg.setColor(withAlpha(surfaceColor, 235));
        resetBg.setStroke(Math.max(1, Math.round(1f * d)), withAlpha(secondaryTextColor, 0x33));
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
        resetLp.setMarginEnd(Math.round(8f * d));
        footerRow.addView(resetBtn, resetLp);

        panelTapBtnTv = new TextView(this);
        panelTapBtnTv.setTextColor(accentContrastColor);
        panelTapBtnTv.setTextSize(13f);
        panelTapBtnTv.setTypeface(null, Typeface.BOLD);
        panelTapBtnTv.setGravity(Gravity.CENTER);
        panelTapBtnTv.setMinHeight(Math.round(44f * d));
        panelTapBtnTv.setPadding(Math.round(16f * d), Math.round(10f * d), Math.round(16f * d), Math.round(10f * d));
        if (Build.VERSION.SDK_INT >= 21) {
            panelTapBtnTv.setFontFeatureSettings("tnum");
        }
        GradientDrawable tapGrad = new GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                new int[]{accentColor, goldColor}
        );
        tapGrad.setCornerRadius(14f * d);
        panelTapBtnTv.setBackground(tapGrad);
        panelTapBtnTv.setOnClickListener(v -> {
            setOverlayFocusable(false);
            v.animate().scaleX(0.96f).scaleY(0.96f).setDuration(75)
                    .withEndAction(() -> v.animate().scaleX(1f).scaleY(1f).setDuration(130).start())
                    .start();
            performTasbihClick();
        });
        LinearLayout.LayoutParams tapLp = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
        footerRow.addView(panelTapBtnTv, tapLp);
        card.addView(footerRow, footerLp);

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

    private void updatePanelVisualState() {
        if (!isPanelExpanded) return;
        float d = density;

        if (panelHeaderCounterTv != null) {
            panelHeaderCounterTv.setText(targetCount > 0
                    ? (currentCount + " / " + targetCount)
                    : (currentCount + " · ∞"));
        }

        DhikrPreset activePreset = findPresetById(activePresetId);
        if (panelDhikrArabicTv != null && panelDhikrMeaningTv != null) {
            if (!activePreset.arabic.isEmpty()) {
                panelDhikrArabicTv.setText(activePreset.arabic);
                panelDhikrArabicTv.setTextColor(primaryTextColor);
                panelDhikrArabicTv.setTextSize(17.5f);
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
            bg.setColor(selected ? withAlpha(accentColor, 46) : withAlpha(surfaceColor, 175));
            bg.setStroke(
                    Math.max(1, Math.round((selected ? 1.3f : 1f) * d)),
                    selected ? accentColor : withAlpha(secondaryTextColor, 0x33)
            );
            chip.setBackground(bg);
            chip.setTextColor(selected ? accentColor : secondaryTextColor);
        }

        for (TextView btn : targetChipViews) {
            int val = (btn.getTag() instanceof Integer) ? (Integer) btn.getTag() : 33;
            boolean active = (targetCount == val);
            GradientDrawable bg = new GradientDrawable();
            bg.setCornerRadius(12f * d);
            bg.setColor(active ? withAlpha(goldColor, 51) : withAlpha(surfaceColor, 175));
            bg.setStroke(
                    Math.max(1, Math.round((active ? 1.3f : 1f) * d)),
                    active ? goldColor : withAlpha(secondaryTextColor, 0x33)
            );
            btn.setBackground(bg);
            btn.setTextColor(active ? goldColor : secondaryTextColor);
        }

        if (panelCustomTargetEt != null) {
            boolean customActive = !isPresetTarget(targetCount) && targetCount > 0;
            GradientDrawable bg = new GradientDrawable();
            bg.setCornerRadius(12f * d);
            bg.setColor(withAlpha(canvasColor, 185));
            bg.setStroke(
                    Math.max(1, Math.round((customActive ? 1.4f : 1f) * d)),
                    customActive ? goldColor : withAlpha(secondaryTextColor, 0x33)
            );
            panelCustomTargetEt.setBackground(bg);
        }

        for (TextView chip : shapeChipViews) {
            String sid = String.valueOf(chip.getTag());
            boolean active = sid.equals(activeShapeStyle);
            GradientDrawable bg = new GradientDrawable();
            bg.setCornerRadius(12f * d);
            bg.setColor(active ? withAlpha(goldColor, 51) : withAlpha(surfaceColor, 175));
            bg.setStroke(
                    Math.max(1, Math.round((active ? 1.4f : 1f) * d)),
                    active ? goldColor : withAlpha(secondaryTextColor, 0x33)
            );
            chip.setBackground(bg);
            chip.setTextColor(active ? goldColor : secondaryTextColor);
        }

        if (panelTapBtnTv != null) {
            panelTapBtnTv.setText("✓  " + getTapNowLabel() + "  (" + currentCount + ")");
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
        private static final int ROSARY_BEAD_COUNT = 12;
        private final float d;
        private final Paint glowPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint fillPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint cordPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint beadPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint beadSpecPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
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

            cordPaint.setStyle(Paint.Style.STROKE);
            cordPaint.setStrokeWidth(1.4f * d);
            cordPaint.setColor(withAlpha(goldColor, 76));

            beadPaint.setStyle(Paint.Style.FILL);
            beadSpecPaint.setStyle(Paint.Style.FILL);
            beadSpecPaint.setColor(Color.parseColor("#FFFBEB"));

            trackPaint.setStyle(Paint.Style.STROKE);
            trackPaint.setStrokeWidth(3.2f * d);
            trackPaint.setColor(withAlpha(goldColor, 48));

            arcPaint.setStyle(Paint.Style.STROKE);
            arcPaint.setStrokeCap(Paint.Cap.ROUND);
            arcPaint.setStrokeWidth(3.5f * d);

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

        private void drawShapeContour(Canvas canvas, float cx, float cy, float r, Paint paint) {
            if ("modern-capsule".equals(activeShapeStyle)) {
                canvas.drawRoundRect(cx - r, cy - r, cx + r, cy + r, 24f * d, 24f * d, paint);
            } else if ("digital-tally".equals(activeShapeStyle)) {
                canvas.drawRoundRect(cx - r, cy - r, cx + r, cy + r, 18f * d, 18f * d, paint);
            } else if ("arabesque-octagram".equals(activeShapeStyle)) {
                float sqHalf = r * 0.82f;
                canvas.drawRoundRect(cx - sqHalf, cy - sqHalf, cx + sqHalf, cy + sqHalf, 7f * d, 7f * d, paint);
                canvas.save();
                canvas.rotate(45, cx, cy);
                canvas.drawRoundRect(cx - sqHalf, cy - sqHalf, cx + sqHalf, cy + sqHalf, 7f * d, 7f * d, paint);
                canvas.restore();
            } else if ("lotus-mihrab".equals(activeShapeStyle)) {
                Path p = new Path();
                float left = cx - r * 0.72f;
                float right = cx + r * 0.72f;
                float bot = cy + r * 0.88f;
                float shoulderY = cy - r * 0.12f;
                float topY = cy - r * 0.88f;
                p.moveTo(left, bot);
                p.lineTo(right, bot);
                p.lineTo(right, shoulderY);
                p.quadTo(right, topY + r * 0.28f, cx, topY);
                p.quadTo(left, topY + r * 0.28f, left, shoulderY);
                p.close();
                canvas.drawPath(p, paint);
            } else {
                canvas.drawCircle(cx, cy, r, paint);
            }
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f;
            float cy = getHeight() / 2f;
            float orbR = (ORB_SIZE_DP * d) / 2f; // 34dp
            float beadOrbitR = orbR - 5.2f * d;  // ~28.8dp
            float ringR = orbR - 11.2f * d;      // ~22.8dp

            // 1) Outer shaped expanding tap ripples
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

                // Wave 1: 0..700ms warm gold ring
                if (elapsed <= 700L) {
                    float t1 = rippleInterp.getInterpolation(elapsed / 700f);
                    float rr1 = orbR + t1 * (21f * d);
                    int a1 = Math.max(0, Math.round((1f - t1) * 235f));
                    ripplePaint.setStrokeWidth(2.0f * d);
                    ripplePaint.setColor(withAlpha(goldColor, a1));
                    drawShapeContour(canvas, cx, cy, rr1, ripplePaint);
                }

                // Wave 2: 110..960ms accent-gold halo
                if (elapsed >= 110L && elapsed <= 960L) {
                    float t2 = rippleInterp.getInterpolation((elapsed - 110L) / 850f);
                    float rr2 = orbR + t2 * (21f * d);
                    int a2 = Math.max(0, Math.round((1f - t2) * 210f));
                    ripplePaint.setStrokeWidth(1.5f * d);
                    ripplePaint.setColor(withAlpha(accentColor, a2));
                    drawShapeContour(canvas, cx, cy, rr2, ripplePaint);
                }
            }

            // 2) Soft ambient aura
            glowPaint.setShader(new RadialGradient(
                    cx, cy, orbR + 10f * d,
                    new int[]{
                            Color.TRANSPARENT,
                            withAlpha(goldColor, themeIsLight ? 60 : 88),
                            withAlpha(accentColor, themeIsLight ? 20 : 30),
                            Color.TRANSPARENT
                    },
                    new float[]{0.68f, 0.78f, 0.90f, 1f},
                    Shader.TileMode.CLAMP
            ));
            canvas.drawCircle(cx, cy, orbR + 10f * d, glowPaint);

            // 3) Body and Interior according to activeShapeStyle
            if ("classic-ring".equals(activeShapeStyle)) {
                fillPaint.setColor(withAlpha(surfaceStrongColor, themeIsLight ? 165 : 150));
                canvas.drawCircle(cx, cy, orbR, fillPaint);
                borderPaint.setColor(reachedTarget ? goldColor : withAlpha(accentColor, 180));
                canvas.drawCircle(cx, cy, orbR - 0.75f * d, borderPaint);

                arcRect.set(cx - ringR, cy - ringR, cx + ringR, cy + ringR);
                canvas.drawCircle(cx, cy, ringR, trackPaint);
                float sweep = Math.max(0f, Math.min(360f, animatedFraction * 360f));
                if (sweep > 0.2f) {
                    arcPaint.setColor(reachedTarget ? goldColor : accentColor);
                    canvas.drawArc(arcRect, -90f, sweep, false, arcPaint);
                }
                for (int q = 0; q < 4; q++) {
                    double qRad = Math.toRadians(q * 90.0 - 90.0);
                    float qx = cx + (float) (Math.cos(qRad) * (ringR - 5f * d));
                    float qy = cy + (float) (Math.sin(qRad) * (ringR - 5f * d));
                    beadPaint.setColor(reachedTarget ? goldColor : accentColor);
                    canvas.drawCircle(qx, qy, 1.8f * d, beadPaint);
                }
            } else if ("modern-capsule".equals(activeShapeStyle)) {
                fillPaint.setColor(withAlpha(surfaceStrongColor, themeIsLight ? 165 : 150));
                canvas.drawRoundRect(cx - orbR, cy - orbR, cx + orbR, cy + orbR, 24f * d, 24f * d, fillPaint);
                borderPaint.setColor(reachedTarget ? goldColor : withAlpha(accentColor, 180));
                canvas.drawRoundRect(cx - orbR + 0.75f * d, cy - orbR + 0.75f * d, cx + orbR - 0.75f * d, cy + orbR - 0.75f * d, 24f * d, 24f * d, borderPaint);

                beadPaint.setColor(reachedTarget ? goldColor : accentColor);
                canvas.drawCircle(cx, cy - orbR * 0.65f, 2.4f * d, beadPaint);

                float pillW = 38f * d;
                float pillH = 3.8f * d;
                float pillY = cy + orbR * 0.58f;
                trackPaint.setStrokeWidth(pillH);
                canvas.drawRoundRect(cx - pillW / 2f, pillY, cx + pillW / 2f, pillY + pillH, pillH / 2f, pillH / 2f, trackPaint);
                float pw = Math.max(pillH, animatedFraction * pillW);
                arcPaint.setColor(reachedTarget ? goldColor : accentColor);
                canvas.drawRoundRect(cx - pillW / 2f, pillY, cx - pillW / 2f + pw, pillY + pillH, pillH / 2f, pillH / 2f, arcPaint);
            } else if ("digital-tally".equals(activeShapeStyle)) {
                fillPaint.setColor(withAlpha(surfaceStrongColor, themeIsLight ? 175 : 160));
                canvas.drawRoundRect(cx - orbR, cy - orbR, cx + orbR, cy + orbR, 18f * d, 18f * d, fillPaint);
                borderPaint.setColor(reachedTarget ? goldColor : withAlpha(accentColor, 175));
                canvas.drawRoundRect(cx - orbR + 0.75f * d, cy - orbR + 0.75f * d, cx + orbR - 0.75f * d, cy + orbR - 0.75f * d, 18f * d, 18f * d, borderPaint);

                for (int i = 0; i < 16; i++) {
                    double aRad = Math.toRadians(i * 22.5 - 90.0);
                    float x1 = cx + (float) (Math.cos(aRad) * (orbR - 9.5f * d));
                    float y1 = cy + (float) (Math.sin(aRad) * (orbR - 9.5f * d));
                    float x2 = cx + (float) (Math.cos(aRad) * (orbR - 4.5f * d));
                    float y2 = cy + (float) (Math.sin(aRad) * (orbR - 4.5f * d));
                    boolean isLit = (displayTarget <= 0 || reachedTarget || (i / 16f) <= animatedFraction);
                    ripplePaint.setStrokeWidth(i % 4 == 0 ? 2f * d : 1.2f * d);
                    ripplePaint.setColor(isLit ? (reachedTarget ? goldColor : accentColor) : withAlpha(secondaryTextColor, 40));
                    canvas.drawLine(x1, y1, x2, y2, ripplePaint);
                }
            } else if ("arabesque-octagram".equals(activeShapeStyle)) {
                fillPaint.setColor(withAlpha(surfaceStrongColor, themeIsLight ? 175 : 160));
                borderPaint.setColor(withAlpha(goldColor, 210));
                float sqHalf = orbR * 0.76f;
                RectF sqRect = new RectF(cx - sqHalf, cy - sqHalf, cx + sqHalf, cy + sqHalf);
                canvas.drawRoundRect(sqRect, 8f * d, 8f * d, fillPaint);
                canvas.drawRoundRect(sqRect, 8f * d, 8f * d, borderPaint);
                canvas.save();
                canvas.rotate(45, cx, cy);
                canvas.drawRoundRect(sqRect, 8f * d, 8f * d, fillPaint);
                canvas.drawRoundRect(sqRect, 8f * d, 8f * d, borderPaint);
                canvas.restore();

                arcRect.set(cx - ringR * 0.85f, cy - ringR * 0.85f, cx + ringR * 0.85f, cy + ringR * 0.85f);
                canvas.drawCircle(cx, cy, ringR * 0.85f, trackPaint);
                float sweep = Math.max(0f, Math.min(360f, animatedFraction * 360f));
                if (sweep > 0.2f) {
                    arcPaint.setColor(reachedTarget ? goldColor : accentColor);
                    canvas.drawArc(arcRect, -90f, sweep, false, arcPaint);
                }
            } else if ("lotus-mihrab".equals(activeShapeStyle)) {
                fillPaint.setColor(withAlpha(surfaceStrongColor, themeIsLight ? 175 : 160));
                borderPaint.setColor(withAlpha(goldColor, 215));
                Path mihrab = new Path();
                float left = cx - orbR * 0.65f;
                float right = cx + orbR * 0.65f;
                float bot = cy + orbR * 0.82f;
                float shoulderY = cy - orbR * 0.08f;
                float topY = cy - orbR * 0.85f;
                mihrab.moveTo(left, bot);
                mihrab.lineTo(right, bot);
                mihrab.lineTo(right, shoulderY);
                mihrab.quadTo(right, topY + orbR * 0.26f, cx, topY);
                mihrab.quadTo(left, topY + orbR * 0.26f, left, shoulderY);
                mihrab.close();
                canvas.drawPath(mihrab, fillPaint);

                canvas.save();
                canvas.clipPath(mihrab);
                float fillY = bot - animatedFraction * (bot - topY);
                glowPaint.setColor(withAlpha(reachedTarget ? goldColor : accentColor, 65));
                glowPaint.setStyle(Paint.Style.FILL);
                canvas.drawRect(left, fillY, right, bot, glowPaint);
                glowPaint.setStyle(Paint.Style.STROKE);
                glowPaint.setStrokeWidth(1.5f * d);
                glowPaint.setColor(reachedTarget ? goldColor : accentColor);
                canvas.drawLine(left, fillY, right, fillY, glowPaint);
                canvas.restore();

                canvas.drawPath(mihrab, borderPaint);
                beadPaint.setColor(goldColor);
                canvas.drawCircle(cx, topY + 4f * d, 1.8f * d, beadPaint);
            } else {
                // Golden Rosary (Default)
                int topGlowBase = Color.rgb(
                        Math.min(255, Math.round(Color.red(surfaceStrongColor) * 0.78f + Color.red(goldColor) * 0.22f)),
                        Math.min(255, Math.round(Color.green(surfaceStrongColor) * 0.78f + Color.green(goldColor) * 0.22f)),
                        Math.min(255, Math.round(Color.blue(surfaceStrongColor) * 0.78f + Color.blue(goldColor) * 0.22f))
                );
                int topGlow = withAlpha(topGlowBase, themeIsLight ? 182 : 176);
                int glassSurface = withAlpha(surfaceStrongColor, themeIsLight ? 156 : 150);
                fillPaint.setShader(new RadialGradient(
                        cx - orbR * 0.40f,
                        cy - orbR * 0.44f,
                        orbR * 1.55f,
                        new int[]{topGlow, glassSurface},
                        new float[]{0f, 0.82f},
                        Shader.TileMode.CLAMP
                ));
                canvas.drawCircle(cx, cy, orbR, fillPaint);

                borderPaint.setColor(withAlpha(goldColor, themeIsLight ? 190 : 175));
                canvas.drawCircle(cx, cy, orbR - 0.75f * d, borderPaint);

                canvas.drawCircle(cx, cy, beadOrbitR, cordPaint);
                int litBeads = (displayTarget <= 0 || reachedTarget)
                        ? ROSARY_BEAD_COUNT
                        : Math.round(animatedFraction * ROSARY_BEAD_COUNT);
                for (int i = 0; i < ROSARY_BEAD_COUNT; i++) {
                    double angleRad = Math.toRadians(i * 30.0 - 90.0);
                    float bx = cx + (float) (Math.cos(angleRad) * beadOrbitR);
                    float by = cy + (float) (Math.sin(angleRad) * beadOrbitR);
                    boolean isCrown = (i == 0);
                    boolean isLit = (displayTarget <= 0) || reachedTarget || (i < litBeads);
                    float br = isCrown ? 3.5f * d : 2.3f * d;

                    if (isLit) {
                        beadPaint.setColor(goldColor);
                        canvas.drawCircle(bx, by, br, beadPaint);
                        canvas.drawCircle(bx - br * 0.30f, by - br * 0.30f, br * 0.36f, beadSpecPaint);
                    } else {
                        beadPaint.setColor(withAlpha(goldColor, themeIsLight ? 92 : 76));
                        canvas.drawCircle(bx, by, br, beadPaint);
                    }
                }

                arcRect.set(cx - ringR, cy - ringR, cx + ringR, cy + ringR);
                canvas.drawCircle(cx, cy, ringR, trackPaint);

                float sweep = Math.max(0f, Math.min(360f, animatedFraction * 360f));
                if (sweep > 0.2f) {
                    arcPaint.setColor(goldColor);
                    canvas.drawArc(arcRect, -90f, sweep, false, arcPaint);
                }
            }

            // 4) Centered Count + Target Labels
            countTextPaint.setColor(reachedTarget ? goldColor : primaryTextColor);
            countTextPaint.setShadowLayer(2.4f * d, 0f, 0.5f * d, withAlpha(surfaceStrongColor, 185));
            targetTextPaint.setColor(goldColor);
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

            GradientDrawable bg = new GradientDrawable();
            bg.setShape(GradientDrawable.OVAL);
            bg.setColor(withAlpha(surfaceStrongColor, themeIsLight ? 176 : 170));
            bg.setStroke(Math.max(1, Math.round(1.25f * d)), withAlpha(goldColor, 0xB8));
            setBackground(bg);

            iconPaint.setStyle(Paint.Style.STROKE);
            iconPaint.setStrokeCap(Paint.Cap.ROUND);
            iconPaint.setStrokeWidth(1.5f * d);
            iconPaint.setColor(goldColor);

            knobFillPaint.setStyle(Paint.Style.FILL);
            knobFillPaint.setColor(withAlpha(surfaceStrongColor, 210));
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
        panelDhikrArabicTv = null;
        panelDhikrMeaningTv = null;
        panelTapBtnTv = null;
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
