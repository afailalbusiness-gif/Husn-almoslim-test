package com.hisn.muslim.app;

import android.animation.ValueAnimator;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RadialGradient;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.text.TextUtils;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.view.animation.DecelerateInterpolator;
import android.view.animation.Interpolator;
import android.view.animation.OvershootInterpolator;
import android.view.animation.PathInterpolator;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextClock;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

/**
 * Lockscreen-capable Activity:
 * - "tasbih" mode: Pure #000000 AMOLED pixels-off screen showing ONLY the exact Floating Tasbih Orb
 *   (and its expandable compact floating panel on badge tap), synced 1:1 with FloatingTasbihService.
 * - "dhikr" mode: Interactive waking Dhikr alert card triggered by scheduled reminders.
 */
public class LockscreenActivity extends Activity {
    private static volatile boolean currentlyVisible = false;
    private static volatile String activeModeStatic = "tasbih";

    public static boolean isCurrentlyVisible() {
        return currentlyVisible;
    }

    public static String getActiveMode() {
        return activeModeStatic;
    }

    private static final int[] TARGET_PRESETS = new int[]{0, 33, 100, 1000};
    private static final String[] PRESET_IDS = new String[]{
            "free", "subhanallah", "alhamdulillah", "allahuakbar",
            "tahlil", "istighfar", "salawat", "hawqala"
    };
    private static final String[] PRESET_ARABIC = new String[]{
            "",
            "سُبْحَانَ اللَّهِ",
            "الْحَمْدُ لِلَّهِ",
            "اللَّهُ أَكْبَرُ",
            "لَا إِلَهَ إِلَّا اللَّهُ",
            "أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ",
            "اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ",
            "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ"
    };

    private SharedPreferences prefs;
    private BroadcastReceiver stateReceiver;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private Runnable autoDismissRunnable;

    private float d = 1f;
    private int sw = 1080;
    private int sh = 2400;
    private int orbPadPx = 22;
    private int orbBoxPx = 108;

    private String mode = "tasbih"; // "tasbih" or "dhikr"
    private String appLang = "ar";
    private boolean themeIsLight = false;
    private int themeCanvas = Color.parseColor("#0B0F13");
    private int themeSurface = Color.parseColor("#121821");
    private int themeSurfaceStrong = Color.parseColor("#141B24");
    private int themeTextPrimary = Color.parseColor("#FAFAFA");
    private int themeTextSecondary = Color.parseColor("#D4D4D8");
    private int themeTextMuted = Color.parseColor("#94A3B8");
    private int themeAccent = Color.parseColor("#F59E0B");
    private int themeGold = Color.parseColor("#FBBF24");
    private int themeAccentContrast = Color.parseColor("#141008");

    // Tasbih floating mode state (synced with FloatingTasbihService)
    private int tasbihCount = 0;
    private int tasbihTarget = 33;
    private String tasbihPresetId = "free";
    private boolean orbWasOnRightEdge = true;
    private int savedOrbY = 0;
    private boolean panelOpen = false;

    // Dhikr alert mode state
    private String dhikrTitle = "";
    private String dhikrBody = "";
    private int dhikrTarget = 5;
    private int dhikrCount = 0;
    private int dhikrNotifId = -1;
    private boolean dhikrCompleted = false;

    // Root
    private FrameLayout rootLayout;

    // Tasbih pure-black AMOLED stage + exact floating orb & panel
    private FrameLayout tasbihFloatingStage;
    private FrameLayout lockOrbWrap;
    private ExactOrbView lockOrb;
    private ExactBadgeView lockBadge;
    private FrameLayout lockPanelCard;
    private ScrollView lockPanelScroll;
    private LinearLayout lockPanelContent;
    private LinearLayout lockPanelHeader;
    private FrameLayout lockHeaderIconBox;
    private LucideIconView lockHeaderIcon;
    private LucideIconView lockMinimizeIcon;
    private LucideIconView lockHideIcon;
    private LucideIconView lockResetIcon;
    private LucideIconView lockTapIcon;
    private FrameLayout lockColBtn;
    private FrameLayout lockHidBtn;
    private TextView lockTitleView;
    private TextView lockCountView;
    private LinearLayout lockDhikrBox;
    private TextView lockDhikrArabicView;
    private TextView lockDhikrMeaningView;
    private TextView lockSelectDhikrLabel;
    private WrapLayout lockPresetWrap;
    private final List<TextView> lockPresetChips = new ArrayList<>();
    private TextView lockTargetLabel;
    private LinearLayout lockTargetRow;
    private final List<TextView> lockTargetChips = new ArrayList<>();
    private LinearLayout lockResetBtn;
    private TextView lockResetTextView;
    private LinearLayout lockTapCtaBtn;
    private TextView lockTapTextView;
    private TextView lockTapCountView;

    // Dhikr alert mode views
    private ScrollView dhikrScroll;
    private LinearLayout dhikrCenterShell;
    private LinearLayout dhikrTopBar;
    private TextClock dhikrClockView;
    private TextView dhikrBrandBadge;
    private TextView dhikrCloseBtn;
    private LinearLayout dhikrCardContainer;
    private TextView dhikrCategoryChip;
    private TextView dhikrAlertTextView;
    private TextView dhikrTargetCounterView;
    private LinearLayout dhikrCtaBtn;
    private TextView dhikrCtaLabel;
    private TextView dhikrDismissHint;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        prefs = getSharedPreferences(MainActivity.PREFS_NAME, MODE_PRIVATE);

        DisplayMetrics dm = getResources().getDisplayMetrics();
        d = dm.density;
        sw = dm.widthPixels;
        sh = dm.heightPixels;
        orbPadPx = Math.round(22 * d);
        orbBoxPx = Math.round(64 * d) + (orbPadPx * 2);

        loadThemeAndLang();
        loadTasbihPrefs();
        parseIntentState(getIntent(), true);
        configureLockscreenWindow(getIntent() != null && getIntent().getBooleanExtra("wakeScreen", false));

        buildUi();
        applyTheme();
        refreshContent();
        registerLocalReceivers();

        if ("dhikr".equals(mode)) {
            scheduleDhikrAutoClose(35000L);
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);

        loadThemeAndLang();
        loadTasbihPrefs();
        parseIntentState(intent, true);
        configureLockscreenWindow(intent != null && intent.getBooleanExtra("wakeScreen", false));

        applyTheme();
        refreshContent();

        handler.removeCallbacksAndMessages(null);
        if ("dhikr".equals(mode)) {
            scheduleDhikrAutoClose(35000L);
        }
    }

    @Override
    protected void onStart() {
        super.onStart();
        currentlyVisible = true;
        activeModeStatic = mode;
    }

    @Override
    protected void onResume() {
        super.onResume();
        if ("tasbih".equals(mode)) {
            loadThemeAndLang();
            loadTasbihPrefs();
            applyTheme();
            applyTasbihOrbPosition();
            refreshContent();
            applySystemBarMode();
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && "tasbih".equals(mode)) {
            applySystemBarMode();
        }
    }

    @Override
    protected void onStop() {
        super.onStop();
        currentlyVisible = false;
    }

    @Override
    protected void onDestroy() {
        currentlyVisible = false;
        handler.removeCallbacksAndMessages(null);
        if (stateReceiver != null) {
            try {
                unregisterReceiver(stateReceiver);
            } catch (Exception ignored) {
            }
            stateReceiver = null;
        }
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if ("tasbih".equals(mode) && panelOpen) {
            collapseFloatingPanel();
            return;
        }
        dismissLockscreenCard(true);
    }

    private void configureLockscreenWindow(boolean wakeScreen) {
        Window win = getWindow();
        if (win == null) return;

        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(wakeScreen);
        }

        int flags = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                | WindowManager.LayoutParams.FLAG_ALLOW_LOCK_WHILE_SCREEN_ON;
        if (wakeScreen) {
            flags |= WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON;
        } else {
            win.clearFlags(WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
        win.addFlags(flags);

        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams wlp = win.getAttributes();
            wlp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            win.setAttributes(wlp);
        }

        win.setBackgroundDrawable(new ColorDrawable(Color.BLACK));

        if (Build.VERSION.SDK_INT >= 21) {
            win.clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS);
            win.clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_NAVIGATION);
            win.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
            win.setStatusBarColor(Color.BLACK);
            win.setNavigationBarColor(Color.BLACK);
        }

        applySystemBarMode();
    }

    @SuppressWarnings("deprecation")
    private void applySystemBarMode() {
        Window win = getWindow();
        if (win == null) return;
        View decor = win.getDecorView();
        if (decor == null) return;

        if ("tasbih".equals(mode)) {
            if (Build.VERSION.SDK_INT >= 30) {
                WindowInsetsController ctrl = win.getInsetsController();
                if (ctrl != null) {
                    ctrl.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                    ctrl.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                }
            } else {
                decor.setSystemUiVisibility(
                        View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                                | View.SYSTEM_UI_FLAG_FULLSCREEN
                                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                );
            }
        } else {
            if (Build.VERSION.SDK_INT >= 30) {
                WindowInsetsController ctrl = win.getInsetsController();
                if (ctrl != null) {
                    ctrl.show(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                }
            } else {
                decor.setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
            }
        }
    }

    private void parseIntentState(Intent intent, boolean allowSideEffects) {
        if (intent == null) {
            mode = "tasbih";
            activeModeStatic = mode;
            return;
        }
        String m = intent.getStringExtra("mode");
        mode = "dhikr".equals(m) ? "dhikr" : "tasbih";
        activeModeStatic = mode;

        if ("dhikr".equals(mode)) {
            String langExtra = intent.getStringExtra("lang");
            if (!TextUtils.isEmpty(langExtra)) {
                appLang = normalizeLang(langExtra);
            }
            String titleExtra = intent.getStringExtra("title");
            String bodyExtra = intent.getStringExtra("body");
            int targetExtra = intent.getIntExtra("target", 5);
            dhikrTitle = !TextUtils.isEmpty(titleExtra) ? titleExtra : getDefaultDhikrTitle(appLang);
            dhikrBody = !TextUtils.isEmpty(bodyExtra)
                    ? bodyExtra
                    : "سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.";
            dhikrTarget = Math.max(1, targetExtra);
            dhikrCount = 0;
            dhikrCompleted = false;
            dhikrNotifId = intent.getIntExtra("notifId", -1);

            if (allowSideEffects) {
                boolean playAudio = intent.getBooleanExtra("playAudio", false);
                if (playAudio) {
                    vibratePulse(24);
                    AlertSoundPlayer.playConfigured(this);
                }
            }
        }
    }

    private void buildUi() {
        rootLayout = new FrameLayout(this);
        rootLayout.setFitsSystemWindows(false);
        rootLayout.setBackgroundColor(Color.BLACK);
        rootLayout.setClipChildren(false);
        rootLayout.setClipToPadding(false);

        buildTasbihFloatingStage();
        buildDhikrAlertLayer();

        setContentView(rootLayout);
    }

    private void buildTasbihFloatingStage() {
        tasbihFloatingStage = new FrameLayout(this);
        tasbihFloatingStage.setBackgroundColor(Color.BLACK);
        tasbihFloatingStage.setClipChildren(false);
        tasbihFloatingStage.setClipToPadding(false);
        if (Build.VERSION.SDK_INT >= 17) {
            tasbihFloatingStage.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        }
        // Tapping outside the expanded panel collapses cleanly back to the single orb
        tasbihFloatingStage.setOnClickListener(v -> {
            if (panelOpen) {
                collapseFloatingPanel();
            }
        });

        // 1. Collapsed Floating Orb + Badge (identical to FloatingTasbihService)
        lockOrbWrap = new FrameLayout(this);
        lockOrbWrap.setClipChildren(false);
        lockOrbWrap.setClipToPadding(false);
        if (Build.VERSION.SDK_INT >= 17) {
            lockOrbWrap.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        }

        lockOrb = new ExactOrbView(this, d);
        lockOrbWrap.addView(lockOrb, new FrameLayout.LayoutParams(orbBoxPx, orbBoxPx));

        lockBadge = new ExactBadgeView(this, d);
        if (Build.VERSION.SDK_INT >= 21) {
            lockBadge.setElevation(dp(4));
        }
        int badgeSize = dp(28);
        FrameLayout.LayoutParams bp = new FrameLayout.LayoutParams(badgeSize, badgeSize);
        bp.gravity = Gravity.TOP | Gravity.LEFT;
        int badgeLeft = Math.max(0, orbPadPx - dp(14));
        int badgeTop = orbPadPx + dp(6);
        bp.leftMargin = badgeLeft;
        bp.topMargin = badgeTop;
        if (Build.VERSION.SDK_INT >= 17) {
            bp.setMarginStart(badgeLeft);
            bp.resolveLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        }
        lockOrbWrap.addView(lockBadge, bp);

        lockBadge.setOnClickListener(v -> openFloatingPanel());

        lockOrb.setOnTouchListener(new View.OnTouchListener() {
            int ix, iy;
            float tx, ty;
            boolean drag;
            boolean validDown;

            @Override
            public boolean onTouch(View v, MotionEvent e) {
                float cx = v.getWidth() / 2f;
                float cy = v.getHeight() / 2f;
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN: {
                        float dx = e.getX() - cx;
                        float dy = e.getY() - cy;
                        validDown = (dx * dx + dy * dy) <= (36f * d) * (36f * d);
                        if (!validDown) return false;
                        FrameLayout.LayoutParams curLp = (FrameLayout.LayoutParams) lockOrbWrap.getLayoutParams();
                        ix = curLp.leftMargin;
                        iy = curLp.topMargin;
                        tx = e.getRawX();
                        ty = e.getRawY();
                        drag = false;
                        lockOrb.animatePress(true);
                        return true;
                    }
                    case MotionEvent.ACTION_MOVE: {
                        if (!validDown) return false;
                        int dx = (int) (e.getRawX() - tx);
                        int dy = (int) (e.getRawY() - ty);
                        if (!drag && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
                            drag = true;
                        }
                        if (drag) {
                            FrameLayout.LayoutParams curLp = (FrameLayout.LayoutParams) lockOrbWrap.getLayoutParams();
                            curLp.leftMargin = Math.max(0, Math.min(sw - orbBoxPx, ix + dx));
                            curLp.topMargin = Math.max(dp(16), Math.min(sh - orbBoxPx - dp(16), iy + dy));
                            if (Build.VERSION.SDK_INT >= 17) {
                                curLp.setMarginStart(curLp.leftMargin);
                            }
                            lockOrbWrap.setLayoutParams(curLp);
                        }
                        return true;
                    }
                    case MotionEvent.ACTION_UP:
                    case MotionEvent.ACTION_CANCEL: {
                        if (!validDown) return false;
                        lockOrb.animatePress(false);
                        FrameLayout.LayoutParams curLp = (FrameLayout.LayoutParams) lockOrbWrap.getLayoutParams();
                        if (drag) {
                            snapLockOrbToEdge(curLp.leftMargin, curLp.topMargin);
                        } else if (e.getActionMasked() == MotionEvent.ACTION_UP) {
                            recordLockTasbihTap();
                        }
                        validDown = false;
                        return true;
                    }
                    default:
                        return false;
                }
            }
        });

        FrameLayout.LayoutParams orbWrapLp = new FrameLayout.LayoutParams(orbBoxPx, orbBoxPx);
        orbWrapLp.gravity = Gravity.TOP | Gravity.LEFT;
        tasbihFloatingStage.addView(lockOrbWrap, orbWrapLp);
        applyTasbihOrbPosition();

        // 2. Expanded Compact Panel (hidden until user taps badge)
        buildTasbihFloatingPanel();

        rootLayout.addView(tasbihFloatingStage, new FrameLayout.LayoutParams(-1, -1));
    }

    private void buildTasbihFloatingPanel() {
        int panelWidth = Math.min(dp(330), Math.round(sw * 0.92f));
        int maxPanelHeight = Math.round(sh * 0.76f);

        lockPanelCard = new FrameLayout(this);
        if (Build.VERSION.SDK_INT >= 21) {
            lockPanelCard.setElevation(dp(16));
        }
        lockPanelCard.setVisibility(View.GONE);
        lockPanelCard.setClickable(true);

        lockPanelScroll = new ScrollView(this) {
            @Override
            protected void onMeasure(int widthMeasureSpec, int heightMeasureSpec) {
                int maxHSpec = MeasureSpec.makeMeasureSpec(maxPanelHeight, MeasureSpec.AT_MOST);
                super.onMeasure(widthMeasureSpec, maxHSpec);
            }
        };
        lockPanelScroll.setVerticalScrollBarEnabled(false);
        lockPanelScroll.setOverScrollMode(View.OVER_SCROLL_NEVER);

        lockPanelContent = new LinearLayout(this);
        lockPanelContent.setOrientation(LinearLayout.VERTICAL);
        lockPanelContent.setPadding(dp(16), dp(16), dp(16), dp(16));

        // Header
        lockPanelHeader = new LinearLayout(this);
        lockPanelHeader.setOrientation(LinearLayout.HORIZONTAL);
        lockPanelHeader.setGravity(Gravity.CENTER_VERTICAL);

        lockHeaderIconBox = new FrameLayout(this);
        lockHeaderIcon = new LucideIconView(this, LucideIconView.ICON_SLIDERS, d);
        FrameLayout.LayoutParams hip = new FrameLayout.LayoutParams(dp(16), dp(16));
        hip.gravity = Gravity.CENTER;
        lockHeaderIconBox.addView(lockHeaderIcon, hip);
        lockPanelHeader.addView(lockHeaderIconBox, new LinearLayout.LayoutParams(dp(32), dp(32)));

        LinearLayout titleCol = new LinearLayout(this);
        titleCol.setOrientation(LinearLayout.VERTICAL);
        lockTitleView = new TextView(this);
        lockTitleView.setTextSize(12);
        lockTitleView.setTypeface(Typeface.DEFAULT_BOLD);
        lockTitleView.setSingleLine(true);
        lockTitleView.setEllipsize(TextUtils.TruncateAt.END);
        titleCol.addView(lockTitleView);

        lockCountView = new TextView(this);
        lockCountView.setTextSize(11);
        lockCountView.setTypeface(Typeface.DEFAULT_BOLD);
        lockCountView.setTextDirection(View.TEXT_DIRECTION_LTR);
        if (Build.VERSION.SDK_INT >= 21) lockCountView.setFontFeatureSettings("tnum");
        titleCol.addView(lockCountView);

        LinearLayout.LayoutParams titleColLp = new LinearLayout.LayoutParams(0, -2, 1f);
        titleColLp.setMarginStart(dp(8));
        titleColLp.setMarginEnd(dp(8));
        lockPanelHeader.addView(titleCol, titleColLp);

        lockColBtn = new FrameLayout(this);
        lockMinimizeIcon = new LucideIconView(this, LucideIconView.ICON_MINIMIZE, d);
        FrameLayout.LayoutParams mip = new FrameLayout.LayoutParams(dp(16), dp(16));
        mip.gravity = Gravity.CENTER;
        lockColBtn.addView(lockMinimizeIcon, mip);
        lockColBtn.setOnClickListener(v -> collapseFloatingPanel());
        lockPanelHeader.addView(lockColBtn, new LinearLayout.LayoutParams(dp(32), dp(32)));

        lockHidBtn = new FrameLayout(this);
        lockHideIcon = new LucideIconView(this, LucideIconView.ICON_EYE_OFF, d);
        FrameLayout.LayoutParams eip = new FrameLayout.LayoutParams(dp(16), dp(16));
        eip.gravity = Gravity.CENTER;
        lockHidBtn.addView(lockHideIcon, eip);
        lockHidBtn.setOnClickListener(v -> dismissLockscreenCard(true));
        LinearLayout.LayoutParams hidLp = new LinearLayout.LayoutParams(dp(32), dp(32));
        hidLp.setMarginStart(dp(4));
        lockPanelHeader.addView(lockHidBtn, hidLp);

        lockPanelHeader.setOnTouchListener(new View.OnTouchListener() {
            int ix, iy;
            float tx, ty;
            boolean drag;

            @Override
            public boolean onTouch(View v, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN: {
                        FrameLayout.LayoutParams curLp = (FrameLayout.LayoutParams) lockPanelCard.getLayoutParams();
                        ix = curLp.leftMargin;
                        iy = curLp.topMargin;
                        tx = e.getRawX();
                        ty = e.getRawY();
                        drag = false;
                        return true;
                    }
                    case MotionEvent.ACTION_MOVE: {
                        int dx = (int) (e.getRawX() - tx);
                        int dy = (int) (e.getRawY() - ty);
                        if (!drag && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) drag = true;
                        if (drag) {
                            int maxW = lockPanelCard.getWidth() > 0 ? lockPanelCard.getWidth() : dp(330);
                            int maxH = lockPanelCard.getHeight() > 0 ? lockPanelCard.getHeight() : dp(320);
                            FrameLayout.LayoutParams curLp = (FrameLayout.LayoutParams) lockPanelCard.getLayoutParams();
                            curLp.leftMargin = Math.max(dp(8), Math.min(sw - maxW - dp(8), ix + dx));
                            curLp.topMargin = Math.max(dp(24), Math.min(sh - maxH - dp(24), iy + dy));
                            if (Build.VERSION.SDK_INT >= 17) {
                                curLp.setMarginStart(curLp.leftMargin);
                            }
                            lockPanelCard.setLayoutParams(curLp);
                        }
                        return true;
                    }
                    default:
                        return false;
                }
            }
        });

        lockPanelContent.addView(lockPanelHeader);

        // Active Dhikr Text Box
        lockDhikrBox = new LinearLayout(this);
        lockDhikrBox.setOrientation(LinearLayout.VERTICAL);
        lockDhikrBox.setGravity(Gravity.CENTER_HORIZONTAL);
        lockDhikrBox.setPadding(dp(12), dp(12), dp(12), dp(12));

        lockDhikrArabicView = new TextView(this);
        lockDhikrArabicView.setTextSize(17);
        lockDhikrArabicView.setTypeface(Typeface.create(Typeface.SERIF, Typeface.BOLD));
        lockDhikrArabicView.setGravity(Gravity.CENTER);
        lockDhikrArabicView.setTextDirection(View.TEXT_DIRECTION_RTL);
        lockDhikrArabicView.setLineSpacing(dp(4), 1f);
        lockDhikrBox.addView(lockDhikrArabicView);

        lockDhikrMeaningView = new TextView(this);
        lockDhikrMeaningView.setTextSize(12);
        lockDhikrMeaningView.setGravity(Gravity.CENTER);
        lockDhikrMeaningView.setLineSpacing(dp(2), 1f);
        LinearLayout.LayoutParams mLp = new LinearLayout.LayoutParams(-1, -2);
        mLp.topMargin = dp(4);
        lockDhikrBox.addView(lockDhikrMeaningView, mLp);

        LinearLayout.LayoutParams dbLp = new LinearLayout.LayoutParams(-1, -2);
        dbLp.topMargin = dp(14);
        lockPanelContent.addView(lockDhikrBox, dbLp);

        // Select Dhikr Preset
        lockSelectDhikrLabel = new TextView(this);
        lockSelectDhikrLabel.setTextSize(11);
        lockSelectDhikrLabel.setTypeface(Typeface.DEFAULT_BOLD);
        LinearLayout.LayoutParams sdlLp = new LinearLayout.LayoutParams(-1, -2);
        sdlLp.topMargin = dp(14);
        lockPanelContent.addView(lockSelectDhikrLabel, sdlLp);

        lockPresetWrap = new WrapLayout(this, dp(6), dp(6));
        lockPresetChips.clear();
        for (String id : PRESET_IDS) {
            TextView chip = new TextView(this);
            chip.setTextSize(11);
            chip.setTypeface(Typeface.DEFAULT_BOLD);
            chip.setPadding(dp(10), dp(6), dp(10), dp(6));
            chip.setSingleLine(true);
            chip.setOnClickListener(v -> {
                tasbihPresetId = id;
                prefs.edit().putString("floating_preset_id", id).commit();
                updateLockDhikrBox();
                updateLockPresetChipStyles();
                syncServiceNotification();
            });
            lockPresetChips.add(chip);
            lockPresetWrap.addView(chip);
        }
        LinearLayout.LayoutParams pwLp = new LinearLayout.LayoutParams(-1, -2);
        pwLp.topMargin = dp(6);
        lockPanelContent.addView(lockPresetWrap, pwLp);

        // Target Selector Row
        lockTargetLabel = new TextView(this);
        lockTargetLabel.setTextSize(11);
        lockTargetLabel.setTypeface(Typeface.DEFAULT_BOLD);
        LinearLayout.LayoutParams tlLp = new LinearLayout.LayoutParams(-1, -2);
        tlLp.topMargin = dp(14);
        lockPanelContent.addView(lockTargetLabel, tlLp);

        lockTargetRow = new LinearLayout(this);
        lockTargetRow.setOrientation(LinearLayout.HORIZONTAL);
        lockTargetRow.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        lockTargetChips.clear();
        for (int i = 0; i < TARGET_PRESETS.length; i++) {
            final int tg = TARGET_PRESETS[i];
            TextView chip = new TextView(this);
            chip.setText(tg == 0 ? "∞" : String.valueOf(tg));
            chip.setTextSize(11);
            chip.setTypeface(Typeface.DEFAULT_BOLD);
            chip.setGravity(Gravity.CENTER);
            chip.setPadding(dp(4), dp(8), dp(4), dp(8));
            if (Build.VERSION.SDK_INT >= 21) chip.setFontFeatureSettings("tnum");
            chip.setOnClickListener(v -> {
                tasbihTarget = tg;
                prefs.edit().putInt("floating_target", tg).commit();
                updateTasbihCounterViews();
                updateLockTargetChipStyles();
                lockOrb.updateProgressSweep(true);
                syncServiceNotification();
            });
            LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(0, -2, 1f);
            if (i < TARGET_PRESETS.length - 1) clp.rightMargin = dp(6);
            lockTargetChips.add(chip);
            lockTargetRow.addView(chip, clp);
        }
        LinearLayout.LayoutParams trLp = new LinearLayout.LayoutParams(-1, -2);
        trLp.topMargin = dp(6);
        lockPanelContent.addView(lockTargetRow, trLp);

        // Actions Footer: Reset + Tap Now
        LinearLayout footerRow = new LinearLayout(this);
        footerRow.setOrientation(LinearLayout.HORIZONTAL);
        footerRow.setGravity(Gravity.CENTER_VERTICAL);

        lockResetBtn = new LinearLayout(this);
        lockResetBtn.setOrientation(LinearLayout.HORIZONTAL);
        lockResetBtn.setGravity(Gravity.CENTER);
        lockResetBtn.setPadding(dp(14), dp(10), dp(14), dp(10));
        lockResetIcon = new LucideIconView(this, LucideIconView.ICON_ROTATE_CCW, d);
        LinearLayout.LayoutParams riLp = new LinearLayout.LayoutParams(dp(14), dp(14));
        riLp.setMarginEnd(dp(6));
        lockResetBtn.addView(lockResetIcon, riLp);
        lockResetTextView = new TextView(this);
        lockResetTextView.setTextSize(12);
        lockResetTextView.setTypeface(Typeface.DEFAULT_BOLD);
        lockResetBtn.addView(lockResetTextView);
        lockResetBtn.setOnClickListener(v -> {
            tasbihCount = 0;
            prefs.edit().putInt("floating_count", 0).commit();
            updateTasbihCounterViews();
            lockOrb.updateProgressSweep(true);
            lockOrb.triggerTapRipples();
            syncServiceNotification();
        });
        LinearLayout.LayoutParams rbLp = new LinearLayout.LayoutParams(-2, -2);
        rbLp.setMarginEnd(dp(8));
        footerRow.addView(lockResetBtn, rbLp);

        lockTapCtaBtn = new LinearLayout(this);
        lockTapCtaBtn.setOrientation(LinearLayout.HORIZONTAL);
        lockTapCtaBtn.setGravity(Gravity.CENTER);
        lockTapCtaBtn.setPadding(dp(16), dp(10), dp(16), dp(10));
        if (Build.VERSION.SDK_INT >= 21) {
            lockTapCtaBtn.setElevation(dp(6));
        }

        lockTapIcon = new LucideIconView(this, LucideIconView.ICON_CHECK_CIRCLE, d);
        LinearLayout.LayoutParams tiLp = new LinearLayout.LayoutParams(dp(16), dp(16));
        tiLp.setMarginEnd(dp(8));
        lockTapCtaBtn.addView(lockTapIcon, tiLp);

        lockTapTextView = new TextView(this);
        lockTapTextView.setTextSize(12);
        lockTapTextView.setTypeface(Typeface.DEFAULT_BOLD);
        lockTapTextView.setSingleLine(true);
        lockTapTextView.setEllipsize(TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams ttLp = new LinearLayout.LayoutParams(-2, -2);
        ttLp.setMarginEnd(dp(6));
        lockTapCtaBtn.addView(lockTapTextView, ttLp);

        lockTapCountView = new TextView(this);
        lockTapCountView.setTextSize(12);
        lockTapCountView.setTypeface(Typeface.DEFAULT_BOLD);
        lockTapCountView.setTextDirection(View.TEXT_DIRECTION_LTR);
        if (Build.VERSION.SDK_INT >= 21) lockTapCountView.setFontFeatureSettings("tnum");
        lockTapCtaBtn.addView(lockTapCountView);

        lockTapCtaBtn.setOnTouchListener((v, e) -> {
            if (e.getActionMasked() == MotionEvent.ACTION_DOWN) {
                v.animate().scaleX(0.95f).scaleY(0.95f).setDuration(80).start();
            } else if (e.getActionMasked() == MotionEvent.ACTION_UP || e.getActionMasked() == MotionEvent.ACTION_CANCEL) {
                v.animate().scaleX(1f).scaleY(1f).setDuration(140).start();
            }
            return false;
        });
        lockTapCtaBtn.setOnClickListener(v -> recordLockTasbihTap());

        footerRow.addView(lockTapCtaBtn, new LinearLayout.LayoutParams(0, -2, 1f));

        LinearLayout.LayoutParams frLp = new LinearLayout.LayoutParams(-1, -2);
        frLp.topMargin = dp(14);
        lockPanelContent.addView(footerRow, frLp);

        lockPanelScroll.addView(lockPanelContent, new FrameLayout.LayoutParams(-1, -2));
        lockPanelCard.addView(lockPanelScroll, new FrameLayout.LayoutParams(panelWidth, -2));

        FrameLayout.LayoutParams cardLp = new FrameLayout.LayoutParams(panelWidth, -2);
        cardLp.gravity = Gravity.TOP | Gravity.LEFT;
        tasbihFloatingStage.addView(lockPanelCard, cardLp);
    }

    private void buildDhikrAlertLayer() {
        dhikrScroll = new ScrollView(this);
        dhikrScroll.setFillViewport(true);
        dhikrScroll.setVerticalScrollBarEnabled(false);
        dhikrScroll.setOverScrollMode(View.OVER_SCROLL_NEVER);
        dhikrScroll.setFitsSystemWindows(true);
        dhikrScroll.setPadding(dp(16), dp(20), dp(16), dp(24));

        dhikrCenterShell = new LinearLayout(this);
        dhikrCenterShell.setOrientation(LinearLayout.VERTICAL);
        dhikrCenterShell.setGravity(Gravity.CENTER_HORIZONTAL);

        dhikrTopBar = new LinearLayout(this);
        dhikrTopBar.setOrientation(LinearLayout.HORIZONTAL);
        dhikrTopBar.setGravity(Gravity.CENTER_VERTICAL);
        dhikrTopBar.setPadding(dp(4), dp(8), dp(4), dp(16));

        LinearLayout timeBrandCol = new LinearLayout(this);
        timeBrandCol.setOrientation(LinearLayout.VERTICAL);

        dhikrClockView = new TextClock(this);
        dhikrClockView.setFormat12Hour("hh:mm a");
        dhikrClockView.setFormat24Hour("HH:mm");
        dhikrClockView.setTextSize(32);
        dhikrClockView.setTypeface(Typeface.DEFAULT_BOLD);
        dhikrClockView.setTextDirection(View.TEXT_DIRECTION_LTR);
        if (Build.VERSION.SDK_INT >= 21) dhikrClockView.setFontFeatureSettings("tnum");
        timeBrandCol.addView(dhikrClockView);

        dhikrBrandBadge = new TextView(this);
        dhikrBrandBadge.setTextSize(13);
        dhikrBrandBadge.setTypeface(Typeface.DEFAULT_BOLD);
        timeBrandCol.addView(dhikrBrandBadge);

        dhikrTopBar.addView(timeBrandCol, new LinearLayout.LayoutParams(0, -2, 1f));

        dhikrCloseBtn = new TextView(this);
        dhikrCloseBtn.setTextSize(13);
        dhikrCloseBtn.setTypeface(Typeface.DEFAULT_BOLD);
        dhikrCloseBtn.setGravity(Gravity.CENTER);
        dhikrCloseBtn.setMinWidth(dp(84));
        dhikrCloseBtn.setMinHeight(dp(48));
        dhikrCloseBtn.setPadding(dp(16), dp(10), dp(16), dp(10));
        dhikrCloseBtn.setOnClickListener(v -> dismissLockscreenCard(true));
        dhikrTopBar.addView(dhikrCloseBtn, new LinearLayout.LayoutParams(-2, -2));

        dhikrCenterShell.addView(dhikrTopBar, new LinearLayout.LayoutParams(-1, -2));

        dhikrCardContainer = new LinearLayout(this);
        dhikrCardContainer.setOrientation(LinearLayout.VERTICAL);
        dhikrCardContainer.setGravity(Gravity.CENTER_HORIZONTAL);
        dhikrCardContainer.setPadding(dp(18), dp(20), dp(18), dp(22));
        if (Build.VERSION.SDK_INT >= 21) {
            dhikrCardContainer.setElevation(dp(14));
        }

        dhikrCategoryChip = new TextView(this);
        dhikrCategoryChip.setTextSize(13);
        dhikrCategoryChip.setTypeface(Typeface.DEFAULT_BOLD);
        dhikrCategoryChip.setGravity(Gravity.CENTER);
        dhikrCategoryChip.setPadding(dp(14), dp(6), dp(14), dp(6));
        dhikrCardContainer.addView(dhikrCategoryChip, new LinearLayout.LayoutParams(-2, -2));

        dhikrAlertTextView = new TextView(this);
        dhikrAlertTextView.setTextSize(22);
        dhikrAlertTextView.setTypeface(Typeface.create(Typeface.SERIF, Typeface.BOLD));
        dhikrAlertTextView.setGravity(Gravity.CENTER);
        dhikrAlertTextView.setTextDirection(View.TEXT_DIRECTION_RTL);
        dhikrAlertTextView.setLineSpacing(dp(6), 1f);
        dhikrAlertTextView.setPadding(dp(8), dp(22), dp(8), dp(22));
        dhikrCardContainer.addView(dhikrAlertTextView, new LinearLayout.LayoutParams(-1, -2));

        dhikrTargetCounterView = new TextView(this);
        dhikrTargetCounterView.setTextSize(15);
        dhikrTargetCounterView.setTypeface(Typeface.DEFAULT_BOLD);
        dhikrTargetCounterView.setGravity(Gravity.CENTER);
        if (Build.VERSION.SDK_INT >= 21) dhikrTargetCounterView.setFontFeatureSettings("tnum");
        LinearLayout.LayoutParams tcLp = new LinearLayout.LayoutParams(-2, -2);
        tcLp.bottomMargin = dp(18);
        dhikrCardContainer.addView(dhikrTargetCounterView, tcLp);

        dhikrCtaBtn = new LinearLayout(this);
        dhikrCtaBtn.setOrientation(LinearLayout.HORIZONTAL);
        dhikrCtaBtn.setGravity(Gravity.CENTER);
        dhikrCtaBtn.setMinimumHeight(dp(56));
        dhikrCtaBtn.setPadding(dp(20), dp(14), dp(20), dp(14));

        dhikrCtaLabel = new TextView(this);
        dhikrCtaLabel.setTextSize(16);
        dhikrCtaLabel.setTypeface(Typeface.DEFAULT_BOLD);
        dhikrCtaLabel.setGravity(Gravity.CENTER);
        if (Build.VERSION.SDK_INT >= 21) dhikrCtaLabel.setFontFeatureSettings("tnum");
        dhikrCtaBtn.addView(dhikrCtaLabel);

        dhikrCtaBtn.setOnClickListener(v -> handleDhikrAlertTap());
        dhikrCardContainer.addView(dhikrCtaBtn, new LinearLayout.LayoutParams(-1, -2));

        dhikrDismissHint = new TextView(this);
        dhikrDismissHint.setTextSize(12);
        dhikrDismissHint.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams dhLp = new LinearLayout.LayoutParams(-1, -2);
        dhLp.topMargin = dp(12);
        dhikrCardContainer.addView(dhikrDismissHint, dhLp);

        LinearLayout.LayoutParams cardLp = new LinearLayout.LayoutParams(-1, -2);
        cardLp.topMargin = dp(4);
        dhikrCenterShell.addView(dhikrCardContainer, cardLp);

        dhikrScroll.addView(dhikrCenterShell, new FrameLayout.LayoutParams(-1, -1));
        rootLayout.addView(dhikrScroll, new FrameLayout.LayoutParams(-1, -1));
    }

    private void applyTasbihOrbPosition() {
        if (lockOrbWrap == null) return;
        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) lockOrbWrap.getLayoutParams();
        if (lp == null) {
            lp = new FrameLayout.LayoutParams(orbBoxPx, orbBoxPx);
        }
        lp.gravity = Gravity.TOP | Gravity.LEFT;
        int targetX = orbWasOnRightEdge ? Math.max(0, sw - orbBoxPx) : 0;
        int clampedY = Math.max(dp(16), Math.min(sh - orbBoxPx - dp(16), savedOrbY));
        lp.leftMargin = targetX;
        lp.topMargin = clampedY;
        if (Build.VERSION.SDK_INT >= 17) {
            lp.setMarginStart(targetX);
        }
        lockOrbWrap.setLayoutParams(lp);
    }

    private void snapLockOrbToEdge(int currentX, int currentY) {
        orbWasOnRightEdge = (currentX + orbBoxPx / 2 >= sw / 2);
        savedOrbY = Math.max(dp(16), Math.min(sh - orbBoxPx - dp(16), currentY));
        if (prefs != null) {
            prefs.edit()
                    .putBoolean("floating_orb_right_edge", orbWasOnRightEdge)
                    .putInt("floating_orb_y", savedOrbY)
                    .commit();
        }
        int targetX = orbWasOnRightEdge ? Math.max(0, sw - orbBoxPx) : 0;
        ValueAnimator anim = ValueAnimator.ofInt(currentX, targetX);
        anim.setDuration(300);
        anim.setInterpolator(new PathInterpolator(0.22f, 1f, 0.36f, 1f));
        anim.addUpdateListener(a -> {
            if (lockOrbWrap == null) return;
            FrameLayout.LayoutParams curLp = (FrameLayout.LayoutParams) lockOrbWrap.getLayoutParams();
            curLp.leftMargin = (int) a.getAnimatedValue();
            curLp.topMargin = savedOrbY;
            if (Build.VERSION.SDK_INT >= 17) {
                curLp.setMarginStart(curLp.leftMargin);
            }
            lockOrbWrap.setLayoutParams(curLp);
        });
        anim.start();
    }

    private void openFloatingPanel() {
        panelOpen = true;
        FrameLayout.LayoutParams orbLp = (FrameLayout.LayoutParams) lockOrbWrap.getLayoutParams();
        orbWasOnRightEdge = (orbLp.leftMargin + orbBoxPx / 2 >= sw / 2);
        savedOrbY = orbLp.topMargin;

        lockOrbWrap.setVisibility(View.GONE);
        lockPanelCard.setVisibility(View.VISIBLE);

        int panelW = Math.min(dp(330), Math.round(sw * 0.92f));
        int panelX = orbWasOnRightEdge ? Math.max(dp(12), sw - panelW - dp(12)) : dp(12);
        int maxTop = Math.max(dp(72), sh - dp(430));
        int panelY = Math.min(Math.max(dp(72), savedOrbY - dp(120)), maxTop);

        FrameLayout.LayoutParams plp = (FrameLayout.LayoutParams) lockPanelCard.getLayoutParams();
        plp.gravity = Gravity.TOP | Gravity.LEFT;
        plp.leftMargin = panelX;
        plp.topMargin = panelY;
        if (Build.VERSION.SDK_INT >= 17) {
            plp.setMarginStart(panelX);
        }
        lockPanelCard.setLayoutParams(plp);

        lockPanelCard.setAlpha(0f);
        lockPanelCard.setScaleX(0.90f);
        lockPanelCard.setScaleY(0.90f);
        lockPanelCard.animate()
                .alpha(1f)
                .scaleX(1f)
                .scaleY(1f)
                .setDuration(200)
                .setInterpolator(new PathInterpolator(0.16f, 1f, 0.3f, 1f))
                .start();
    }

    private void collapseFloatingPanel() {
        panelOpen = false;
        lockPanelCard.setVisibility(View.GONE);
        lockOrbWrap.setVisibility(View.VISIBLE);
        applyTasbihOrbPosition();
        lockOrbWrap.setAlpha(0f);
        lockOrbWrap.setScaleX(0.78f);
        lockOrbWrap.setScaleY(0.78f);
        lockOrbWrap.animate()
                .alpha(1f)
                .scaleX(1f)
                .scaleY(1f)
                .setDuration(220)
                .setInterpolator(new PathInterpolator(0.16f, 1f, 0.3f, 1f))
                .start();
    }

    private void recordLockTasbihTap() {
        boolean reached;
        synchronized (MainActivity.SYNC_LOCK) {
            tasbihCount++;
            reached = (tasbihTarget > 0 && tasbihCount % tasbihTarget == 0);
            int pend = prefs.getInt("pending_sync_count", 0) + 1;
            int pendSessions = prefs.getInt("pending_completed_sessions", 0);
            if (reached) {
                pendSessions++;
            }
            prefs.edit()
                    .putInt("floating_count", tasbihCount)
                    .putInt("pending_sync_count", pend)
                    .putInt("pending_completed_sessions", pendSessions)
                    .commit();
        }
        Intent syncIntent = new Intent(MainActivity.ACTION_TASBIH_SYNC);
        syncIntent.setPackage(getPackageName());
        sendBroadcast(syncIntent);

        updateTasbihCounterViews();
        if (lockOrb != null) {
            lockOrb.updateProgressSweep(true);
            lockOrb.triggerTapRipples();
        }
        vibratePulse(reached ? 36 : 14);
        syncServiceNotification();
    }

    private void handleDhikrAlertTap() {
        if (dhikrCompleted) {
            dismissLockscreenCard(false);
            return;
        }
        dhikrCount++;
        boolean reached = dhikrCount >= dhikrTarget;
        synchronized (MainActivity.SYNC_LOCK) {
            int pend = prefs.getInt("pending_sync_count", 0) + 1;
            int pendSessions = prefs.getInt("pending_completed_sessions", 0);
            if (reached) pendSessions++;
            prefs.edit()
                    .putInt("pending_sync_count", pend)
                    .putInt("pending_completed_sessions", pendSessions)
                    .commit();
        }
        Intent syncIntent = new Intent(MainActivity.ACTION_TASBIH_SYNC);
        syncIntent.setPackage(getPackageName());
        sendBroadcast(syncIntent);

        vibratePulse(reached ? 36 : 16);

        if (reached) {
            dhikrCompleted = true;
            cancelDhikrNotification();
            updateDhikrAlertTexts();
            scheduleDhikrAutoClose(2000L);
        } else {
            updateDhikrAlertTexts();
            scheduleDhikrAutoClose(35000L);
        }
    }

    private void dismissLockscreenCard(boolean userInitiated) {
        if ("dhikr".equals(mode)) {
            cancelDhikrNotification();
            AlertSoundPlayer.stop();
        } else if (userInitiated) {
            Intent dismissBroadcast = new Intent(MainActivity.ACTION_LOCKSCREEN_TASBIH_DISMISSED);
            dismissBroadcast.setPackage(getPackageName());
            sendBroadcast(dismissBroadcast);
        }
        finish();
    }

    private void cancelDhikrNotification() {
        if (dhikrNotifId > 0) {
            try {
                NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
                if (nm != null) nm.cancel(dhikrNotifId);
            } catch (Exception ignored) {
            }
            dhikrNotifId = -1;
        }
    }

    private void scheduleDhikrAutoClose(long delayMs) {
        if (autoDismissRunnable != null) {
            handler.removeCallbacks(autoDismissRunnable);
        }
        autoDismissRunnable = () -> dismissLockscreenCard(false);
        handler.postDelayed(autoDismissRunnable, delayMs);
    }

    private void syncServiceNotification() {
        Intent updateIntent = new Intent(this, FloatingTasbihService.class);
        updateIntent.setAction("SYNC_LOCK_STATE");
        try {
            if (Build.VERSION.SDK_INT >= 26) startForegroundService(updateIntent);
            else startService(updateIntent);
        } catch (Exception ignored) {
        }
    }

    private void refreshContent() {
        int dir = isRtlLang(appLang) ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR;

        if ("dhikr".equals(mode)) {
            tasbihFloatingStage.setVisibility(View.GONE);
            dhikrScroll.setVisibility(View.VISIBLE);
            dhikrScroll.setLayoutDirection(dir);
            dhikrBrandBadge.setText(getAppBrandTitle(appLang));
            dhikrCloseBtn.setText(getLocClose(appLang));
            updateDhikrAlertTexts();
        } else {
            dhikrScroll.setVisibility(View.GONE);
            tasbihFloatingStage.setVisibility(View.VISIBLE);
            lockPanelContent.setLayoutDirection(dir);

            lockTitleView.setText(getLocFloatingTitle(appLang));
            lockSelectDhikrLabel.setText(getLocSelectDhikr(appLang));
            lockTargetLabel.setText(getLocTargetLabel(appLang));
            lockResetTextView.setText(getLocResetShort(appLang));
            lockTapTextView.setText(getLocTapNow(appLang));

            for (int i = 0; i < lockPresetChips.size() && i < PRESET_IDS.length; i++) {
                lockPresetChips.get(i).setText(getFloatingPresetShortLabel(i, appLang));
            }

            updateTasbihCounterViews();
            updateLockDhikrBox();
            updateLockPresetChipStyles();
            updateLockTargetChipStyles();
            if (lockOrb != null) {
                lockOrb.updateProgressSweep(false);
            }
            if (!panelOpen) {
                lockPanelCard.setVisibility(View.GONE);
                lockOrbWrap.setVisibility(View.VISIBLE);
            }
        }
    }

    private void updateTasbihCounterViews() {
        if (lockCountView != null) {
            lockCountView.setText(tasbihTarget > 0 ? (tasbihCount + " / " + tasbihTarget) : (tasbihCount + " · ∞"));
        }
        if (lockTapCountView != null) {
            lockTapCountView.setText("(" + tasbihCount + ")");
        }
    }

    private void updateLockDhikrBox() {
        int idx = indexOfPreset(tasbihPresetId);
        String arabic = PRESET_ARABIC[idx];
        if (!arabic.isEmpty()) {
            lockDhikrArabicView.setVisibility(View.VISIBLE);
            lockDhikrArabicView.setText(arabic);
            if (!"ar".equals(appLang)) {
                lockDhikrMeaningView.setVisibility(View.VISIBLE);
                lockDhikrMeaningView.setText(getPresetMeaning(idx, appLang));
                lockDhikrMeaningView.setTextDirection(isRtlLang(appLang) ? View.TEXT_DIRECTION_RTL : View.TEXT_DIRECTION_LTR);
            } else {
                lockDhikrMeaningView.setVisibility(View.GONE);
            }
        } else {
            lockDhikrArabicView.setVisibility(View.GONE);
            lockDhikrMeaningView.setVisibility(View.VISIBLE);
            lockDhikrMeaningView.setText("ar".equals(appLang) ? getLocFreeModeShort(appLang) : getPresetMeaning(0, appLang));
            lockDhikrMeaningView.setTextDirection(isRtlLang(appLang) ? View.TEXT_DIRECTION_RTL : View.TEXT_DIRECTION_LTR);
        }
    }

    private void updateDhikrAlertTexts() {
        dhikrCategoryChip.setText(dhikrTitle);
        dhikrAlertTextView.setText(dhikrBody);
        if (dhikrCompleted) {
            dhikrTargetCounterView.setText(getLocCompleted(appLang));
            dhikrCtaLabel.setText(getLocCompleted(appLang));
            dhikrDismissHint.setVisibility(View.GONE);
        } else {
            dhikrTargetCounterView.setText(dhikrCount + " / " + dhikrTarget);
            dhikrCtaLabel.setText(getLocTapNow(appLang) + " (" + dhikrCount + "/" + dhikrTarget + ")");
            dhikrDismissHint.setVisibility(View.VISIBLE);
            dhikrDismissHint.setText(getLocTapOrCloseHint(appLang));
        }
    }

    private void applyTheme() {
        int borderLuminous = withAlpha(themeAccent, themeIsLight ? 0x58 : 0x72);
        int borderSubtle = withAlpha(themeTextSecondary, themeIsLight ? 0x28 : 0x26);
        int surfaceStrongBg = withAlpha(themeSurfaceStrong, themeIsLight ? 0xF2 : 0xEB);
        int surfaceBg = withAlpha(themeSurface, themeIsLight ? 0xEB : 0xDD);

        // Background: 100% pure black #000000 for Tasbih AMOLED pixels-off lockscreen; themed canvas for Dhikr alerts
        if ("dhikr".equals(mode)) {
            GradientDrawable screenBg = new GradientDrawable(
                    GradientDrawable.Orientation.TOP_BOTTOM,
                    new int[]{themeCanvas, blendColors(themeCanvas, themeSurface, 0.45f), themeCanvas}
            );
            rootLayout.setBackground(screenBg);
        } else {
            rootLayout.setBackgroundColor(Color.BLACK);
        }

        // Exact Floating Tasbih Panel Styling
        GradientDrawable pbg = new GradientDrawable();
        pbg.setCornerRadius(24 * d);
        pbg.setColor(surfaceStrongBg);
        pbg.setStroke(Math.max(1, dp(1)), borderLuminous);
        lockPanelCard.setBackground(pbg);

        GradientDrawable hib = new GradientDrawable();
        hib.setCornerRadius(12 * d);
        hib.setColor(withAlpha(themeAccent, 0x24));
        hib.setStroke(Math.max(1, dp(1)), borderLuminous);
        lockHeaderIconBox.setBackground(hib);
        lockHeaderIcon.setIconColor(themeAccent);
        lockTitleView.setTextColor(themeTextPrimary);
        lockCountView.setTextColor(themeGold);

        GradientDrawable cbg = new GradientDrawable();
        cbg.setCornerRadius(12 * d);
        cbg.setColor(surfaceBg);
        lockColBtn.setBackground(cbg);
        lockMinimizeIcon.setIconColor(themeTextSecondary);

        GradientDrawable hbg = new GradientDrawable();
        hbg.setCornerRadius(12 * d);
        hbg.setColor(surfaceBg);
        lockHidBtn.setBackground(hbg);
        lockHideIcon.setIconColor(themeTextMuted);

        GradientDrawable dbg = new GradientDrawable();
        dbg.setCornerRadius(16 * d);
        dbg.setColor(withAlpha(themeCanvas, themeIsLight ? 0xF8 : 0xE6));
        dbg.setStroke(Math.max(1, dp(1)), borderSubtle);
        lockDhikrBox.setBackground(dbg);
        lockDhikrArabicView.setTextColor(themeTextPrimary);
        lockDhikrMeaningView.setTextColor(themeTextSecondary);

        lockSelectDhikrLabel.setTextColor(themeAccent);
        lockTargetLabel.setTextColor(themeGold);

        updateLockPresetChipStyles();
        updateLockTargetChipStyles();

        GradientDrawable rbg = new GradientDrawable();
        rbg.setCornerRadius(12 * d);
        rbg.setColor(surfaceBg);
        rbg.setStroke(Math.max(1, dp(1)), borderSubtle);
        lockResetBtn.setBackground(rbg);
        lockResetIcon.setIconColor(themeTextSecondary);
        lockResetTextView.setTextColor(themeTextSecondary);

        GradientDrawable panelCtaBg = new GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                new int[]{themeAccent, themeGold}
        );
        panelCtaBg.setCornerRadius(12 * d);
        lockTapCtaBtn.setBackground(panelCtaBg);
        lockTapIcon.setIconColor(themeAccentContrast);
        lockTapTextView.setTextColor(themeAccentContrast);
        lockTapCountView.setTextColor(themeAccentContrast);

        if (lockBadge != null) lockBadge.invalidate();
        if (lockOrb != null) lockOrb.invalidate();

        // Dhikr Alert Styling
        dhikrClockView.setTextColor(themeTextPrimary);
        dhikrBrandBadge.setTextColor(themeGold);

        GradientDrawable closeBg = new GradientDrawable();
        closeBg.setCornerRadius(14 * d);
        closeBg.setColor(surfaceBg);
        closeBg.setStroke(Math.max(1, dp(1)), borderSubtle);
        dhikrCloseBtn.setBackground(closeBg);
        dhikrCloseBtn.setTextColor(themeTextSecondary);

        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setCornerRadius(24 * d);
        cardBg.setColor(surfaceStrongBg);
        cardBg.setStroke(Math.max(1, dp(1)), borderLuminous);
        dhikrCardContainer.setBackground(cardBg);

        GradientDrawable catBg = new GradientDrawable();
        catBg.setCornerRadius(14 * d);
        catBg.setColor(withAlpha(themeAccent, 0x24));
        catBg.setStroke(Math.max(1, dp(1)), borderLuminous);
        dhikrCategoryChip.setBackground(catBg);
        dhikrCategoryChip.setTextColor(themeAccent);

        dhikrAlertTextView.setTextColor(themeTextPrimary);
        dhikrTargetCounterView.setTextColor(themeGold);
        dhikrDismissHint.setTextColor(themeTextMuted);

        GradientDrawable ctaBg = new GradientDrawable(
                GradientDrawable.Orientation.TL_BR,
                new int[]{themeAccent, themeGold}
        );
        ctaBg.setCornerRadius(16 * d);
        dhikrCtaBtn.setBackground(ctaBg);
        dhikrCtaLabel.setTextColor(themeAccentContrast);
    }

    private void updateLockPresetChipStyles() {
        int borderSubtle = withAlpha(themeTextSecondary, themeIsLight ? 0x28 : 0x26);
        int surfaceBg = withAlpha(themeSurface, themeIsLight ? 0xEB : 0xDD);
        for (int i = 0; i < lockPresetChips.size() && i < PRESET_IDS.length; i++) {
            TextView chip = lockPresetChips.get(i);
            boolean selected = PRESET_IDS[i].equals(tasbihPresetId);
            GradientDrawable bg = new GradientDrawable();
            bg.setCornerRadius(12 * d);
            if (selected) {
                bg.setColor(withAlpha(themeAccent, 0x2E));
                bg.setStroke(Math.max(1, dp(1)), themeAccent);
                chip.setTextColor(themeAccent);
            } else {
                bg.setColor(surfaceBg);
                bg.setStroke(Math.max(1, dp(1)), borderSubtle);
                chip.setTextColor(themeTextSecondary);
            }
            chip.setBackground(bg);
        }
    }

    private void updateLockTargetChipStyles() {
        int borderSubtle = withAlpha(themeTextSecondary, themeIsLight ? 0x28 : 0x26);
        int surfaceBg = withAlpha(themeSurface, themeIsLight ? 0xEB : 0xDD);
        for (int i = 0; i < lockTargetChips.size() && i < TARGET_PRESETS.length; i++) {
            TextView chip = lockTargetChips.get(i);
            boolean active = (tasbihTarget == TARGET_PRESETS[i]);
            GradientDrawable bg = new GradientDrawable();
            bg.setCornerRadius(12 * d);
            if (active) {
                bg.setColor(withAlpha(themeGold, 0x33));
                bg.setStroke(Math.max(1, dp(1)), themeGold);
                chip.setTextColor(themeGold);
            } else {
                bg.setColor(surfaceBg);
                bg.setStroke(Math.max(1, dp(1)), borderSubtle);
                chip.setTextColor(themeTextSecondary);
            }
            chip.setBackground(bg);
        }
    }

    private void loadThemeAndLang() {
        if (prefs == null) return;
        themeIsLight = prefs.getBoolean("theme_is_light", false);
        themeCanvas = parseHexSafe(prefs.getString("theme_canvas", "#0B0F13"), Color.parseColor("#0B0F13"));
        themeSurface = parseHexSafe(prefs.getString("theme_surface", "#121821"), Color.parseColor("#121821"));
        themeSurfaceStrong = parseHexSafe(prefs.getString("theme_surface_strong", "#141B24"), Color.parseColor("#141B24"));
        themeTextPrimary = parseHexSafe(prefs.getString("theme_text_primary", "#FAFAFA"), Color.parseColor("#FAFAFA"));
        themeTextSecondary = parseHexSafe(prefs.getString("theme_text_secondary", "#D4D4D8"), Color.parseColor("#D4D4D8"));
        themeTextMuted = withAlpha(themeTextSecondary, 0xB8);
        themeAccent = parseHexSafe(prefs.getString("theme_accent", "#F59E0B"), Color.parseColor("#F59E0B"));
        themeGold = parseHexSafe(prefs.getString("theme_gold", "#FBBF24"), Color.parseColor("#FBBF24"));
        themeAccentContrast = parseHexSafe(prefs.getString("theme_accent_contrast", "#141008"), Color.parseColor("#141008"));
        appLang = normalizeLang(prefs.getString("popup_lang", "ar"));
    }

    private void loadTasbihPrefs() {
        if (prefs == null) return;
        tasbihCount = prefs.getInt("floating_count", 0);
        tasbihTarget = prefs.getInt("floating_target", 33);
        String p = prefs.getString("floating_preset_id", "free");
        tasbihPresetId = PRESET_IDS[indexOfPreset(p)];

        boolean defaultRtl = isRtlLang(appLang);
        orbWasOnRightEdge = prefs.getBoolean("floating_orb_right_edge", defaultRtl);
        int defaultY = Math.max(dp(72), sh - dp(242) - orbPadPx);
        int rawY = prefs.getInt("floating_orb_y", defaultY);
        savedOrbY = Math.max(dp(16), Math.min(sh - orbBoxPx - dp(16), rawY));
    }

    private void registerLocalReceivers() {
        if (stateReceiver != null) return;
        stateReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent == null) return;
                String action = intent.getAction();
                if (MainActivity.ACTION_CLOSE_LOCKSCREEN_TASBIH.equals(action)) {
                    if ("tasbih".equals(mode)) {
                        finish();
                    }
                } else if (MainActivity.ACTION_THEME_UPDATED.equals(action)) {
                    loadThemeAndLang();
                    applyTheme();
                    refreshContent();
                } else if (MainActivity.ACTION_TASBIH_SYNC.equals(action)) {
                    loadTasbihPrefs();
                    if ("tasbih".equals(mode)) {
                        updateTasbihCounterViews();
                        updateLockDhikrBox();
                        updateLockPresetChipStyles();
                        updateLockTargetChipStyles();
                        if (lockOrb != null) {
                            lockOrb.updateProgressSweep(false);
                        }
                    }
                }
            }
        };
        IntentFilter filter = new IntentFilter();
        filter.addAction(MainActivity.ACTION_CLOSE_LOCKSCREEN_TASBIH);
        filter.addAction(MainActivity.ACTION_THEME_UPDATED);
        filter.addAction(MainActivity.ACTION_TASBIH_SYNC);
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(stateReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(stateReceiver, filter);
        }
    }

    private void vibratePulse(int ms) {
        if (prefs != null && !prefs.getBoolean("vibration_enabled", true)) return;
        try {
            Vibrator vb = (Vibrator) getSystemService(VIBRATOR_SERVICE);
            if (vb != null) {
                if (Build.VERSION.SDK_INT >= 26) {
                    vb.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    vb.vibrate(ms);
                }
            }
        } catch (Exception ignored) {
        }
    }

    private int dp(int val) {
        return Math.round(val * d);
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

    private int blendColors(int baseColor, int overlayColor, float ratio) {
        float inv = 1f - ratio;
        int r = Math.round(Color.red(baseColor) * inv + Color.red(overlayColor) * ratio);
        int g = Math.round(Color.green(baseColor) * inv + Color.green(overlayColor) * ratio);
        int b = Math.round(Color.blue(baseColor) * inv + Color.blue(overlayColor) * ratio);
        return Color.argb(Color.alpha(baseColor), r, g, b);
    }

    private static int indexOfPreset(String id) {
        if (id == null) return 0;
        for (int i = 0; i < PRESET_IDS.length; i++) {
            if (PRESET_IDS[i].equals(id)) return i;
        }
        return 0;
    }

    private static String normalizeLang(String raw) {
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

    private static boolean isRtlLang(String lang) {
        return "ar".equals(lang) || "ur".equals(lang);
    }

    private static String getAppBrandTitle(String lang) {
        switch (lang) {
            case "en": return "Hisn al-Muslim · Lockscreen";
            case "fr": return "Hisn al-Muslim · Verrouillé";
            case "es": return "Hisn al-Muslim · Bloqueo";
            case "tr": return "Hisn-ül Müslim · Kilit Ekranı";
            case "ur": return "حصن المسلم · لاک اسکرین";
            case "id": return "Hisnul Muslim · Layar Kunci";
            default: return "حِصْنُ الْمُسْلِمِ · شاشة القفل";
        }
    }

    private static String getLocFloatingTitle(String lang) {
        switch (lang) {
            case "en": return "Floating Tasbih";
            case "fr": return "Tasbih Flottant";
            case "es": return "Tasbih Flotante";
            case "tr": return "Yüzen Tesbih";
            case "ur": return "فلوٹنگ تسبیح";
            case "id": return "Tasbih Mengambang";
            default: return "المسبحة العائمة";
        }
    }

    private static String getLocSelectDhikr(String lang) {
        switch (lang) {
            case "en": return "Active Dhikr";
            case "fr": return "Dhikr Actuel";
            case "es": return "Dhikr Actual";
            case "tr": return "Seçili Zikir";
            case "ur": return "موجودہ ذکر";
            case "id": return "Dzikir Aktif";
            default: return "الذكر الحالي";
        }
    }

    private static String getLocTargetLabel(String lang) {
        switch (lang) {
            case "en": return "Target";
            case "fr": return "Objectif";
            case "es": return "Meta";
            case "tr": return "Hedef";
            case "ur": return "ہدف";
            case "id": return "Target";
            default: return "الهدف";
        }
    }

    private static String getDefaultDhikrTitle(String lang) {
        switch (lang) {
            case "en": return "Dhikr Reminder";
            case "fr": return "Rappel de Dhikr";
            case "es": return "Recordatorio de Dhikr";
            case "tr": return "Zikir Hatırlatıcısı";
            case "ur": return "ذکر کی یاددہانی";
            case "id": return "Pengingat Dzikir";
            default: return "ذكر وتنبيه";
        }
    }

    private static String getLocClose(String lang) {
        switch (lang) {
            case "en": return "Hide";
            case "fr": return "Masquer";
            case "es": return "Ocultar";
            case "tr": return "Gizle";
            case "ur": return "چھپائیں";
            case "id": return "Tutup";
            default: return "إغلاق";
        }
    }

    private static String getLocResetShort(String lang) {
        switch (lang) {
            case "en": return "Reset";
            case "fr": return "Réinitialiser";
            case "es": return "Reiniciar";
            case "tr": return "Sıfırla";
            case "ur": return "ری سیٹ";
            case "id": return "Reset";
            default: return "تصفير العداد";
        }
    }

    private static String getLocTapNow(String lang) {
        switch (lang) {
            case "en": return "Tasbih Now";
            case "fr": return "Réciter";
            case "es": return "Tasbih";
            case "tr": return "Tesbih Et";
            case "ur": return "تسبیح کریں";
            case "id": return "Tasbih";
            default: return "سبّح الآن";
        }
    }

    private static String getLocCompleted(String lang) {
        switch (lang) {
            case "en": return "Completed ✓";
            case "fr": return "Terminé ✓";
            case "es": return "Completado ✓";
            case "tr": return "Tamamlandı ✓";
            case "ur": return "مکمل ہو گیا ✓";
            case "id": return "Selesai ✓";
            default: return "تَمَّ بِحَمْدِ اللَّهِ ✓";
        }
    }

    private static String getLocFreeModeShort(String lang) {
        switch (lang) {
            case "en": return "Free Open Tasbih";
            case "fr": return "Tasbih Libre";
            case "es": return "Tasbih Libre";
            case "tr": return "Serbest Zikir";
            case "ur": return "آزاد تسبیح";
            case "id": return "Tasbih Bebas";
            default: return "تسبيح حر مفتوح";
        }
    }

    private static String getLocTapOrCloseHint(String lang) {
        switch (lang) {
            case "en": return "Tap button to count · Phone remains locked safely";
            case "fr": return "Appuyez pour compter · Le téléphone reste verrouillé";
            case "es": return "Pulsa para contar · El teléfono sigue bloqueado";
            case "tr": return "Saymak için dokunun · Telefon kilitli kalır";
            case "ur": return "گنتی کے لیے دبائیں · فون لاک ہی رہے گا";
            case "id": return "Ketuk untuk menghitung · Ponsel tetap terkunci";
            default: return "اضغط للعد أو أغلق البطاقة — يبقى هاتفك مقفلاً بأمان";
        }
    }

    private static String getFloatingPresetShortLabel(int idx, String lang) {
        switch (idx) {
            case 0: return getLocFreeModeShort(lang);
            case 1:
                if ("en".equals(lang) || "fr".equals(lang) || "es".equals(lang)) return "SubhanAllah";
                if ("tr".equals(lang)) return "Sübhanallah";
                if ("ur".equals(lang)) return "سبحان اللہ";
                if ("id".equals(lang)) return "Subhanallah";
                return "سُبْحَانَ اللَّهِ";
            case 2:
                if ("fr".equals(lang)) return "Al-Hamdoulillah";
                if ("en".equals(lang) || "es".equals(lang) || "id".equals(lang)) return "Alhamdulillah";
                if ("tr".equals(lang)) return "Elhamdülillah";
                if ("ur".equals(lang)) return "الحمد للہ";
                return "الْحَمْدُ لِلَّهِ";
            case 3:
                if ("fr".equals(lang)) return "Allahou Akbar";
                if ("en".equals(lang) || "es".equals(lang) || "id".equals(lang)) return "Allahu Akbar";
                if ("tr".equals(lang)) return "Allahu Ekber";
                if ("ur".equals(lang)) return "اللہ اکبر";
                return "اللَّهُ أَكْبَرُ";
            case 4:
                if ("fr".equals(lang) || "es".equals(lang)) return "La ilaha illa Allah";
                if ("en".equals(lang) || "id".equals(lang)) return "La ilaha illallah";
                if ("tr".equals(lang)) return "Lâ ilâhe illallah";
                if ("ur".equals(lang)) return "لا الہ الا اللہ";
                return "لَا إِلَهَ إِلَّا اللَّهُ";
            case 5:
                if ("en".equals(lang) || "es".equals(lang)) return "Astaghfirullah";
                if ("fr".equals(lang)) return "Astaghfiroullah";
                if ("tr".equals(lang)) return "Estağfirullah";
                if ("ur".equals(lang)) return "استغفار";
                if ("id".equals(lang)) return "Istighfar";
                return "الاستغفار";
            case 6:
                if ("en".equals(lang) || "fr".equals(lang) || "es".equals(lang)) return "Salawat";
                if ("tr".equals(lang)) return "Salavat";
                if ("ur".equals(lang)) return "درود شریف";
                if ("id".equals(lang)) return "Shalawat";
                return "الصلاة على النبي ﷺ";
            case 7:
                if ("en".equals(lang) || "fr".equals(lang) || "es".equals(lang)) return "Hawqala";
                if ("tr".equals(lang)) return "Havkale";
                if ("ur".equals(lang)) return "حوقلہ";
                if ("id".equals(lang)) return "Hauqalah";
                return "الحوقلة";
            default: return "";
        }
    }

    private static String getPresetMeaning(int idx, String lang) {
        switch (idx) {
            case 1: return "Glory be to Allah.";
            case 2: return "All praise is due to Allah.";
            case 3: return "Allah is the Greatest.";
            case 4: return "There is no deity worthy of worship except Allah.";
            case 5: return "I seek forgiveness from Allah and repent to Him.";
            case 6: return "O Allah, send blessings and peace upon Prophet Muhammad.";
            case 7: return "There is no might nor power except with Allah.";
            default: return getLocFreeModeShort(lang);
        }
    }

    // Pixel-for-pixel replica of FloatingTasbihService.BadgeView (28dp badge + 14dp SlidersHorizontal)
    private class ExactBadgeView extends View {
        private final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint iconPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final float density;

        ExactBadgeView(Context c, float density) {
            super(c);
            this.density = density;
            borderPaint.setStyle(Paint.Style.STROKE);
            borderPaint.setStrokeWidth(1f * density);
            iconPaint.setStyle(Paint.Style.STROKE);
            iconPaint.setStrokeCap(Paint.Cap.ROUND);
            iconPaint.setStrokeJoin(Paint.Join.ROUND);
            iconPaint.setStrokeWidth(1.25f * density);
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f;
            float cy = getHeight() / 2f;
            float r = Math.min(cx, cy) - 0.8f * density;

            bgPaint.setColor(withAlpha(themeSurfaceStrong, themeIsLight ? 0xF5 : 0xEE));
            borderPaint.setColor(withAlpha(themeAccent, themeIsLight ? 0x58 : 0x72));
            iconPaint.setColor(themeAccent);

            canvas.drawCircle(cx, cy, r, bgPaint);
            canvas.drawCircle(cx, cy, r, borderPaint);

            float iconSize = 14f * density;
            float ox = cx - iconSize / 2f;
            float oy = cy - iconSize / 2f;
            float s = iconSize / 24f;
            drawSlidersHorizontal(canvas, ox, oy, s, iconPaint);
        }
    }

    // Pixel-for-pixel replica of FloatingTasbihService.OrbView (64dp sphere inside 108dp box, 5dp ring, dual outer ripples)
    private class ExactOrbView extends View {
        private final Paint auraPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint edgeStrokePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint progressPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint countPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint targetPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint rippleGlowPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint rippleCorePaint = new Paint(Paint.ANTI_ALIAS_FLAG);

        private final RectF arcRect = new RectF();
        private final float density;
        private final Interpolator rippleInterpolator = new PathInterpolator(0.16f, 1f, 0.3f, 1f);

        private float pressScale = 1f;
        private float currentSweep = 0f;
        private ValueAnimator sweepAnimator;

        private class TapRipple {
            final long startMs;
            final long delayMs;
            final long durationMs;
            final boolean useGold;
            final float strokeDp;

            TapRipple(long startMs, long delayMs, long durationMs, boolean useGold, float strokeDp) {
                this.startMs = startMs;
                this.delayMs = delayMs;
                this.durationMs = durationMs;
                this.useGold = useGold;
                this.strokeDp = strokeDp;
            }
        }

        private final List<TapRipple> ripples = new ArrayList<>();
        private final Runnable rippleTicker = new Runnable() {
            @Override
            public void run() {
                if (!ripples.isEmpty()) {
                    invalidate();
                    postOnAnimation(this);
                }
            }
        };

        ExactOrbView(Context c, float density) {
            super(c);
            this.density = density;

            edgeStrokePaint.setStyle(Paint.Style.STROKE);
            edgeStrokePaint.setStrokeWidth(0.8f * density);

            trackPaint.setStyle(Paint.Style.STROKE);
            trackPaint.setStrokeWidth(5f * density);

            progressPaint.setStyle(Paint.Style.STROKE);
            progressPaint.setStrokeWidth(5f * density);
            progressPaint.setStrokeCap(Paint.Cap.ROUND);

            countPaint.setTextSize(16f * density);
            countPaint.setTypeface(Typeface.DEFAULT_BOLD);
            countPaint.setTextAlign(Paint.Align.CENTER);
            if (Build.VERSION.SDK_INT >= 21) countPaint.setFontFeatureSettings("tnum");

            targetPaint.setTextSize(10f * density);
            targetPaint.setTypeface(Typeface.DEFAULT_BOLD);
            targetPaint.setTextAlign(Paint.Align.CENTER);
            if (Build.VERSION.SDK_INT >= 21) targetPaint.setFontFeatureSettings("tnum");

            rippleGlowPaint.setStyle(Paint.Style.STROKE);
            rippleCorePaint.setStyle(Paint.Style.STROKE);

            currentSweep = computeTargetSweep();
        }

        private float computeTargetSweep() {
            if (tasbihTarget <= 0) return 360f;
            if (tasbihCount == 0) return 0f;
            int mod = tasbihCount % tasbihTarget;
            if (mod == 0) return 360f;
            return (mod / (float) tasbihTarget) * 360f;
        }

        void updateProgressSweep(boolean animate) {
            float targetSweep = computeTargetSweep();
            if (sweepAnimator != null) sweepAnimator.cancel();
            if (!animate) {
                currentSweep = targetSweep;
                invalidate();
                return;
            }
            float startSweep = (targetSweep < currentSweep && tasbihCount > 0 && tasbihTarget > 0 && (tasbihCount % tasbihTarget == 1))
                    ? 0f
                    : currentSweep;
            sweepAnimator = ValueAnimator.ofFloat(startSweep, targetSweep);
            sweepAnimator.setDuration(200);
            sweepAnimator.setInterpolator(new DecelerateInterpolator());
            sweepAnimator.addUpdateListener(v -> {
                currentSweep = (float) v.getAnimatedValue();
                invalidate();
            });
            sweepAnimator.start();
        }

        void animatePress(boolean down) {
            float targetScale = down ? 0.95f : 1f;
            animate().cancel();
            ValueAnimator a = ValueAnimator.ofFloat(pressScale, targetScale);
            a.setDuration(down ? 80 : 180);
            a.setInterpolator(down ? new DecelerateInterpolator() : new OvershootInterpolator(1.3f));
            a.addUpdateListener(v -> {
                pressScale = (float) v.getAnimatedValue();
                invalidate();
            });
            a.start();
        }

        void triggerTapRipples() {
            long now = SystemClock.uptimeMillis();
            boolean wasEmpty = ripples.isEmpty();
            while (ripples.size() > 4) {
                ripples.remove(0);
            }
            ripples.add(new TapRipple(now, 0L, 700L, false, 2.0f));
            ripples.add(new TapRipple(now, 110L, 850L, true, 1.5f));
            if (wasEmpty) {
                postOnAnimation(rippleTicker);
            }
            invalidate();
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f;
            float cy = getHeight() / 2f;
            float orbR = 32f * density; // exact 64dp diameter

            long now = SystemClock.uptimeMillis();
            Iterator<TapRipple> it = ripples.iterator();
            float startR = orbR + 2f * density;
            float endR = (Math.min(getWidth(), getHeight()) / 2f) - 2.5f * density;
            while (it.hasNext()) {
                TapRipple tr = it.next();
                long elapsed = now - tr.startMs - tr.delayMs;
                if (elapsed < 0) continue;
                if (elapsed >= tr.durationMs) {
                    it.remove();
                    continue;
                }
                float rawT = elapsed / (float) tr.durationMs;
                float easedT = rippleInterpolator.getInterpolation(rawT);
                float curR = startR + (endR - startR) * easedT;
                float opacity = Math.max(0f, 0.90f * (1f - easedT));
                int baseColor = tr.useGold ? themeGold : themeAccent;

                rippleGlowPaint.setStrokeWidth((tr.strokeDp + 4f) * density);
                rippleGlowPaint.setColor(withAlpha(baseColor, Math.round(opacity * 0.42f * 255f)));
                canvas.drawCircle(cx, cy, curR, rippleGlowPaint);

                rippleCorePaint.setStrokeWidth(tr.strokeDp * density);
                rippleCorePaint.setColor(withAlpha(baseColor, Math.round(opacity * 255f)));
                canvas.drawCircle(cx, cy, curR, rippleCorePaint);
            }

            canvas.save();
            canvas.scale(pressScale, pressScale, cx, cy);

            auraPaint.setShader(new RadialGradient(
                    cx, cy, 42f * density,
                    new int[]{withAlpha(themeAccent, 0x36), Color.TRANSPARENT},
                    new float[]{0.45f, 1f},
                    Shader.TileMode.CLAMP
            ));
            canvas.drawCircle(cx, cy, 42f * density, auraPaint);

            int solidBase = withAlpha(themeSurfaceStrong, themeIsLight ? 0xF2 : 0xEB);
            int highlightTint = blendColors(solidBase, themeAccent, 0.24f);
            float hx = cx - orbR * 0.40f;
            float hy = cy - orbR * 0.44f;
            bgPaint.setShader(new RadialGradient(
                    hx, hy, orbR * 1.48f,
                    new int[]{highlightTint, solidBase},
                    new float[]{0f, 1f},
                    Shader.TileMode.CLAMP
            ));
            canvas.drawCircle(cx, cy, orbR, bgPaint);

            edgeStrokePaint.setColor(withAlpha(themeAccent, themeIsLight ? 0x35 : 0x42));
            canvas.drawCircle(cx, cy, orbR - 0.4f * density, edgeStrokePaint);

            boolean reached = (tasbihTarget > 0 && tasbihCount > 0 && tasbihCount % tasbihTarget == 0);
            float ringR = 26f * density;
            trackPaint.setColor(withAlpha(themeAccent, 0x38));
            canvas.drawCircle(cx, cy, ringR, trackPaint);

            progressPaint.setColor(reached ? themeGold : themeAccent);
            arcRect.set(cx - ringR, cy - ringR, cx + ringR, cy + ringR);
            if (currentSweep > 0.5f) {
                canvas.drawArc(arcRect, -90f, currentSweep, false, progressPaint);
            }

            countPaint.setColor(reached ? themeGold : themeTextPrimary);
            targetPaint.setColor(themeAccent);

            String countStr = String.valueOf(tasbihCount);
            String targetStr = (tasbihTarget > 0) ? ("/ " + tasbihTarget) : "∞";

            Paint.FontMetrics cFm = countPaint.getFontMetrics();
            Paint.FontMetrics tFm = targetPaint.getFontMetrics();
            float cHeight = -cFm.ascent;
            float tHeight = -tFm.ascent;
            float gap = 3.5f * density;
            float totalH = cHeight + gap + tHeight;
            float countBaseline = cy - (totalH / 2f) + cHeight;
            float targetBaseline = countBaseline + gap + tHeight;

            canvas.drawText(countStr, cx, countBaseline, countPaint);
            canvas.drawText(targetStr, cx, targetBaseline, targetPaint);

            canvas.restore();
        }
    }

    private static void drawSlidersHorizontal(Canvas c, float ox, float oy, float s, Paint p) {
        c.drawLine(ox + 21 * s, oy + 4 * s, ox + 14 * s, oy + 4 * s, p);
        c.drawLine(ox + 10 * s, oy + 4 * s, ox + 3 * s, oy + 4 * s, p);
        c.drawLine(ox + 14 * s, oy + 2 * s, ox + 14 * s, oy + 6 * s, p);
        c.drawLine(ox + 21 * s, oy + 12 * s, ox + 12 * s, oy + 12 * s, p);
        c.drawLine(ox + 8 * s, oy + 12 * s, ox + 3 * s, oy + 12 * s, p);
        c.drawLine(ox + 8 * s, oy + 10 * s, ox + 8 * s, oy + 14 * s, p);
        c.drawLine(ox + 21 * s, oy + 20 * s, ox + 16 * s, oy + 20 * s, p);
        c.drawLine(ox + 12 * s, oy + 20 * s, ox + 3 * s, oy + 20 * s, p);
        c.drawLine(ox + 16 * s, oy + 18 * s, ox + 16 * s, oy + 22 * s, p);
    }

    private static class LucideIconView extends View {
        static final int ICON_SLIDERS = 0;
        static final int ICON_MINIMIZE = 1;
        static final int ICON_EYE_OFF = 2;
        static final int ICON_ROTATE_CCW = 3;
        static final int ICON_CHECK_CIRCLE = 4;

        private final int iconType;
        private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path path = new Path();
        private final RectF oval = new RectF();

        LucideIconView(Context c, int iconType, float density) {
            super(c);
            this.iconType = iconType;
            paint.setStyle(Paint.Style.STROKE);
            paint.setStrokeCap(Paint.Cap.ROUND);
            paint.setStrokeJoin(Paint.Join.ROUND);
            paint.setStrokeWidth(1.5f * density);
        }

        void setIconColor(int color) {
            paint.setColor(color);
            invalidate();
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float w = getWidth();
            float h = getHeight();
            float size = Math.min(w, h);
            float ox = (w - size) / 2f;
            float oy = (h - size) / 2f;
            float s = size / 24f;

            switch (iconType) {
                case ICON_SLIDERS:
                    drawSlidersHorizontal(canvas, ox, oy, s, paint);
                    break;
                case ICON_MINIMIZE:
                    path.reset();
                    path.moveTo(ox + 4 * s, oy + 14 * s);
                    path.lineTo(ox + 10 * s, oy + 14 * s);
                    path.lineTo(ox + 10 * s, oy + 20 * s);
                    path.moveTo(ox + 20 * s, oy + 10 * s);
                    path.lineTo(ox + 14 * s, oy + 10 * s);
                    path.lineTo(ox + 14 * s, oy + 4 * s);
                    canvas.drawPath(path, paint);
                    canvas.drawLine(ox + 14 * s, oy + 10 * s, ox + 21 * s, oy + 3 * s, paint);
                    canvas.drawLine(ox + 3 * s, oy + 21 * s, ox + 10 * s, oy + 14 * s, paint);
                    break;
                case ICON_EYE_OFF:
                    path.reset();
                    path.moveTo(ox + 9.88f * s, oy + 9.88f * s);
                    path.quadTo(ox + 12 * s, oy + 14.5f * s, ox + 14.12f * s, oy + 14.12f * s);
                    canvas.drawPath(path, paint);
                    path.reset();
                    path.moveTo(ox + 10.73f * s, oy + 5.08f * s);
                    path.cubicTo(ox + 15.5f * s, oy + 4.7f * s, ox + 19.6f * s, oy + 7.6f * s, ox + 21.8f * s, oy + 12 * s);
                    path.cubicTo(ox + 20.9f * s, oy + 13.7f * s, ox + 19.8f * s, oy + 15.1f * s, ox + 18.4f * s, oy + 16.2f * s);
                    canvas.drawPath(path, paint);
                    path.reset();
                    path.moveTo(ox + 6.6f * s, oy + 6.6f * s);
                    path.cubicTo(ox + 4.6f * s, oy + 7.9f * s, ox + 3.1f * s, oy + 9.8f * s, ox + 2.2f * s, oy + 12 * s);
                    path.cubicTo(ox + 4.6f * s, oy + 17.2f * s, ox + 10.5f * s, oy + 19.8f * s, ox + 15.6f * s, oy + 18.3f * s);
                    canvas.drawPath(path, paint);
                    canvas.drawLine(ox + 2 * s, oy + 2 * s, ox + 22 * s, oy + 22 * s, paint);
                    break;
                case ICON_ROTATE_CCW:
                    oval.set(ox + 3 * s, oy + 3 * s, ox + 21 * s, oy + 21 * s);
                    canvas.drawArc(oval, 175f, 295f, false, paint);
                    path.reset();
                    path.moveTo(ox + 3 * s, oy + 3 * s);
                    path.lineTo(ox + 3 * s, oy + 8 * s);
                    path.lineTo(ox + 8 * s, oy + 8 * s);
                    canvas.drawPath(path, paint);
                    break;
                case ICON_CHECK_CIRCLE:
                    oval.set(ox + 2 * s, oy + 2 * s, ox + 22 * s, oy + 22 * s);
                    canvas.drawArc(oval, -20f, 325f, false, paint);
                    path.reset();
                    path.moveTo(ox + 9 * s, oy + 11 * s);
                    path.lineTo(ox + 12 * s, oy + 14 * s);
                    path.lineTo(ox + 22 * s, oy + 4 * s);
                    canvas.drawPath(path, paint);
                    break;
                default:
                    break;
            }
        }
    }

    private static class WrapLayout extends ViewGroup {
        private final int hGap;
        private final int vGap;

        WrapLayout(Context context, int hGap, int vGap) {
            super(context);
            this.hGap = hGap;
            this.vGap = vGap;
        }

        @Override
        protected void onMeasure(int widthMeasureSpec, int heightMeasureSpec) {
            int maxWidth = MeasureSpec.getSize(widthMeasureSpec);
            int widthMode = MeasureSpec.getMode(widthMeasureSpec);
            int rowWidth = 0;
            int rowHeight = 0;
            int totalHeight = 0;
            int maxRowWidth = 0;

            int count = getChildCount();
            for (int i = 0; i < count; i++) {
                View child = getChildAt(i);
                if (child.getVisibility() == GONE) continue;
                measureChild(child, MeasureSpec.makeMeasureSpec(maxWidth, MeasureSpec.AT_MOST), heightMeasureSpec);
                int cw = child.getMeasuredWidth();
                int ch = child.getMeasuredHeight();
                int nextW = (rowWidth == 0) ? cw : (rowWidth + hGap + cw);
                if (widthMode != MeasureSpec.UNSPECIFIED && rowWidth > 0 && nextW > maxWidth) {
                    maxRowWidth = Math.max(maxRowWidth, rowWidth);
                    totalHeight += rowHeight + vGap;
                    rowWidth = cw;
                    rowHeight = ch;
                } else {
                    rowWidth = nextW;
                    rowHeight = Math.max(rowHeight, ch);
                }
            }
            maxRowWidth = Math.max(maxRowWidth, rowWidth);
            totalHeight += rowHeight;
            setMeasuredDimension(
                    widthMode == MeasureSpec.EXACTLY ? maxWidth : maxRowWidth,
                    resolveSize(totalHeight, heightMeasureSpec)
            );
        }

        @Override
        protected void onLayout(boolean changed, int l, int t, int r, int b) {
            int maxWidth = r - l;
            boolean rtl = getLayoutDirection() == LAYOUT_DIRECTION_RTL;
            int x = 0;
            int y = 0;
            int rowHeight = 0;

            int count = getChildCount();
            for (int i = 0; i < count; i++) {
                View child = getChildAt(i);
                if (child.getVisibility() == GONE) continue;
                int cw = child.getMeasuredWidth();
                int ch = child.getMeasuredHeight();
                if (x > 0 && x + cw > maxWidth) {
                    x = 0;
                    y += rowHeight + vGap;
                    rowHeight = 0;
                }
                int childLeft = rtl ? (maxWidth - x - cw) : x;
                child.layout(childLeft, y, childLeft + cw, y + ch);
                x += cw + hGap;
                rowHeight = Math.max(rowHeight, ch);
            }
        }
    }
}
