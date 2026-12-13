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
 * Dedicated lockscreen-capable Activity for displaying interactive Tasbih and waking Dhikr alerts
 * directly above the system keyguard without requiring the user to unlock their device.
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

    // Tasbih mode state
    private int tasbihCount = 0;
    private int tasbihTarget = 33;
    private String tasbihPresetId = "free";

    // Dhikr alert mode state
    private String dhikrTitle = "";
    private String dhikrBody = "";
    private int dhikrTarget = 5;
    private int dhikrCount = 0;
    private int dhikrNotifId = -1;
    private boolean dhikrCompleted = false;

    // UI references
    private FrameLayout rootLayout;
    private LinearLayout cardContainer;
    private LinearLayout topBar;
    private TextView appBrandBadge;
    private TextClock lockClockView;
    private TextView closeBtnView;

    // Tasbih views
    private LinearLayout tasbihBodyGroup;
    private LinearLayout tasbihDhikrBox;
    private TextView tasbihArabicView;
    private TextView tasbihMeaningView;
    private WrapLayout presetChipsWrap;
    private final List<TextView> presetChipViews = new ArrayList<>();
    private LinearLayout targetRowLayout;
    private final List<TextView> targetChipViews = new ArrayList<>();
    private LockTasbihOrbView tasbihOrbView;
    private TextView tasbihResetBtn;

    // Dhikr alert views
    private LinearLayout dhikrAlertBodyGroup;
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

        boolean wakeScreen = getIntent() != null && getIntent().getBooleanExtra("wakeScreen", false);
        configureLockscreenWindow(wakeScreen);

        DisplayMetrics dm = getResources().getDisplayMetrics();
        d = dm.density;

        loadThemeAndLang();
        loadTasbihPrefs();
        parseIntentState(getIntent(), true);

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
        boolean wakeScreen = intent != null && intent.getBooleanExtra("wakeScreen", false);
        configureLockscreenWindow(wakeScreen);

        loadThemeAndLang();
        loadTasbihPrefs();
        parseIntentState(intent, true);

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
        }
        win.addFlags(flags);

        if (Build.VERSION.SDK_INT >= 21) {
            win.clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS);
            win.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
            win.setStatusBarColor(Color.TRANSPARENT);
            win.setNavigationBarColor(Color.TRANSPARENT);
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
        rootLayout.setFitsSystemWindows(true);
        rootLayout.setPadding(dp(16), dp(20), dp(16), dp(24));

        ScrollView mainScroll = new ScrollView(this);
        mainScroll.setFillViewport(true);
        mainScroll.setVerticalScrollBarEnabled(false);
        mainScroll.setOverScrollMode(View.OVER_SCROLL_NEVER);

        LinearLayout centerShell = new LinearLayout(this);
        centerShell.setOrientation(LinearLayout.VERTICAL);
        centerShell.setGravity(Gravity.CENTER_HORIZONTAL);

        // Top Lockscreen Bar (Clock + Brand + Close Button >=48dp)
        topBar = new LinearLayout(this);
        topBar.setOrientation(LinearLayout.HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        topBar.setPadding(dp(4), dp(8), dp(4), dp(16));

        LinearLayout timeBrandCol = new LinearLayout(this);
        timeBrandCol.setOrientation(LinearLayout.VERTICAL);

        lockClockView = new TextClock(this);
        lockClockView.setFormat12Hour("hh:mm a");
        lockClockView.setFormat24Hour("HH:mm");
        lockClockView.setTextSize(32);
        lockClockView.setTypeface(Typeface.DEFAULT_BOLD);
        lockClockView.setTextDirection(View.TEXT_DIRECTION_LTR);
        if (Build.VERSION.SDK_INT >= 21) lockClockView.setFontFeatureSettings("tnum");
        timeBrandCol.addView(lockClockView);

        appBrandBadge = new TextView(this);
        appBrandBadge.setTextSize(13);
        appBrandBadge.setTypeface(Typeface.DEFAULT_BOLD);
        timeBrandCol.addView(appBrandBadge);

        topBar.addView(timeBrandCol, new LinearLayout.LayoutParams(0, -2, 1f));

        closeBtnView = new TextView(this);
        closeBtnView.setTextSize(13);
        closeBtnView.setTypeface(Typeface.DEFAULT_BOLD);
        closeBtnView.setGravity(Gravity.CENTER);
        closeBtnView.setMinWidth(dp(84));
        closeBtnView.setMinHeight(dp(48));
        closeBtnView.setPadding(dp(16), dp(10), dp(16), dp(10));
        closeBtnView.setOnClickListener(v -> dismissLockscreenCard(true));
        topBar.addView(closeBtnView, new LinearLayout.LayoutParams(-2, -2));

        centerShell.addView(topBar, new LinearLayout.LayoutParams(-1, -2));

        // Central Glass Surface Card
        cardContainer = new LinearLayout(this);
        cardContainer.setOrientation(LinearLayout.VERTICAL);
        cardContainer.setGravity(Gravity.CENTER_HORIZONTAL);
        cardContainer.setPadding(dp(18), dp(20), dp(18), dp(22));
        if (Build.VERSION.SDK_INT >= 21) {
            cardContainer.setElevation(dp(14));
        }

        buildTasbihSection(cardContainer);
        buildDhikrAlertSection(cardContainer);

        LinearLayout.LayoutParams cardLp = new LinearLayout.LayoutParams(-1, -2);
        cardLp.topMargin = dp(4);
        centerShell.addView(cardContainer, cardLp);

        mainScroll.addView(centerShell, new FrameLayout.LayoutParams(-1, -1));
        rootLayout.addView(mainScroll, new FrameLayout.LayoutParams(-1, -1));
        setContentView(rootLayout);
    }

    private void buildTasbihSection(LinearLayout parent) {
        tasbihBodyGroup = new LinearLayout(this);
        tasbihBodyGroup.setOrientation(LinearLayout.VERTICAL);
        tasbihBodyGroup.setGravity(Gravity.CENTER_HORIZONTAL);

        // Active Dhikr Text Display
        tasbihDhikrBox = new LinearLayout(this);
        tasbihDhikrBox.setOrientation(LinearLayout.VERTICAL);
        tasbihDhikrBox.setGravity(Gravity.CENTER_HORIZONTAL);
        tasbihDhikrBox.setPadding(dp(14), dp(14), dp(14), dp(14));

        tasbihArabicView = new TextView(this);
        tasbihArabicView.setTextSize(21);
        tasbihArabicView.setTypeface(Typeface.create(Typeface.SERIF, Typeface.BOLD));
        tasbihArabicView.setGravity(Gravity.CENTER);
        tasbihArabicView.setTextDirection(View.TEXT_DIRECTION_RTL);
        tasbihArabicView.setLineSpacing(dp(5), 1f);
        tasbihDhikrBox.addView(tasbihArabicView);

        tasbihMeaningView = new TextView(this);
        tasbihMeaningView.setTextSize(13);
        tasbihMeaningView.setGravity(Gravity.CENTER);
        tasbihMeaningView.setLineSpacing(dp(2), 1f);
        LinearLayout.LayoutParams mLp = new LinearLayout.LayoutParams(-1, -2);
        mLp.topMargin = dp(6);
        tasbihDhikrBox.addView(tasbihMeaningView, mLp);

        tasbihBodyGroup.addView(tasbihDhikrBox, new LinearLayout.LayoutParams(-1, -2));

        // Large Center-Bottom Ergonomic Tasbih Tap Orb (164dp touch target)
        tasbihOrbView = new LockTasbihOrbView(this, d);
        tasbihOrbView.setOnTouchListener(new View.OnTouchListener() {
            boolean pressedInside = false;

            @Override
            public boolean onTouch(View v, MotionEvent e) {
                float cx = v.getWidth() / 2f;
                float cy = v.getHeight() / 2f;
                float hitRadius = 80f * d;
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN: {
                        float dx = e.getX() - cx;
                        float dy = e.getY() - cy;
                        pressedInside = (dx * dx + dy * dy) <= hitRadius * hitRadius;
                        if (!pressedInside) return false;
                        tasbihOrbView.animatePress(true);
                        return true;
                    }
                    case MotionEvent.ACTION_UP: {
                        if (!pressedInside) return false;
                        pressedInside = false;
                        tasbihOrbView.animatePress(false);
                        recordLockTasbihTap();
                        return true;
                    }
                    case MotionEvent.ACTION_CANCEL: {
                        if (!pressedInside) return false;
                        pressedInside = false;
                        tasbihOrbView.animatePress(false);
                        return true;
                    }
                    default:
                        return false;
                }
            }
        });
        LinearLayout.LayoutParams orbLp = new LinearLayout.LayoutParams(dp(188), dp(188));
        orbLp.topMargin = dp(18);
        orbLp.bottomMargin = dp(10);
        tasbihBodyGroup.addView(tasbihOrbView, orbLp);

        // Target Selector Row + Reset Button
        targetRowLayout = new LinearLayout(this);
        targetRowLayout.setOrientation(LinearLayout.HORIZONTAL);
        targetRowLayout.setGravity(Gravity.CENTER);
        targetChipViews.clear();
        for (int tg : TARGET_PRESETS) {
            TextView chip = new TextView(this);
            chip.setText(tg == 0 ? "∞" : String.valueOf(tg));
            chip.setTextSize(13);
            chip.setTypeface(Typeface.DEFAULT_BOLD);
            chip.setGravity(Gravity.CENTER);
            chip.setMinHeight(dp(44));
            chip.setMinWidth(dp(50));
            chip.setPadding(dp(12), dp(8), dp(12), dp(8));
            if (Build.VERSION.SDK_INT >= 21) chip.setFontFeatureSettings("tnum");
            chip.setOnClickListener(v -> {
                tasbihTarget = tg;
                prefs.edit().putInt("floating_target", tasbihTarget).commit();
                tasbihOrbView.updateProgressSweep(true);
                updateTargetChipsTheme();
                syncServiceNotification();
            });
            LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(-2, -2);
            clp.setMarginStart(dp(4));
            clp.setMarginEnd(dp(4));
            targetChipViews.add(chip);
            targetRowLayout.addView(chip, clp);
        }
        LinearLayout.LayoutParams trLp = new LinearLayout.LayoutParams(-1, -2);
        trLp.topMargin = dp(8);
        tasbihBodyGroup.addView(targetRowLayout, trLp);

        // Quick Dhikr Presets Wrap
        presetChipsWrap = new WrapLayout(this, dp(6), dp(6));
        presetChipViews.clear();
        for (int i = 0; i < PRESET_IDS.length; i++) {
            final String pId = PRESET_IDS[i];
            TextView chip = new TextView(this);
            chip.setTextSize(12);
            chip.setTypeface(Typeface.DEFAULT_BOLD);
            chip.setGravity(Gravity.CENTER);
            chip.setMinHeight(dp(40));
            chip.setPadding(dp(12), dp(8), dp(12), dp(8));
            chip.setOnClickListener(v -> {
                tasbihPresetId = pId;
                prefs.edit().putString("floating_preset_id", tasbihPresetId).commit();
                updateTasbihDhikrText();
                updatePresetChipsTheme();
                syncServiceNotification();
            });
            presetChipViews.add(chip);
            presetChipsWrap.addView(chip);
        }
        LinearLayout.LayoutParams pwLp = new LinearLayout.LayoutParams(-1, -2);
        pwLp.topMargin = dp(14);
        tasbihBodyGroup.addView(presetChipsWrap, pwLp);

        // Reset Button (>=48dp height)
        tasbihResetBtn = new TextView(this);
        tasbihResetBtn.setTextSize(13);
        tasbihResetBtn.setTypeface(Typeface.DEFAULT_BOLD);
        tasbihResetBtn.setGravity(Gravity.CENTER);
        tasbihResetBtn.setMinHeight(dp(48));
        tasbihResetBtn.setPadding(dp(20), dp(10), dp(20), dp(10));
        tasbihResetBtn.setOnClickListener(v -> {
            tasbihCount = 0;
            prefs.edit().putInt("floating_count", 0).commit();
            tasbihOrbView.updateProgressSweep(true);
            tasbihOrbView.triggerTapRipples();
            syncServiceNotification();
        });
        LinearLayout.LayoutParams rbLp = new LinearLayout.LayoutParams(-1, -2);
        rbLp.topMargin = dp(14);
        tasbihBodyGroup.addView(tasbihResetBtn, rbLp);

        parent.addView(tasbihBodyGroup, new LinearLayout.LayoutParams(-1, -2));
    }

    private void buildDhikrAlertSection(LinearLayout parent) {
        dhikrAlertBodyGroup = new LinearLayout(this);
        dhikrAlertBodyGroup.setOrientation(LinearLayout.VERTICAL);
        dhikrAlertBodyGroup.setGravity(Gravity.CENTER_HORIZONTAL);

        dhikrCategoryChip = new TextView(this);
        dhikrCategoryChip.setTextSize(13);
        dhikrCategoryChip.setTypeface(Typeface.DEFAULT_BOLD);
        dhikrCategoryChip.setGravity(Gravity.CENTER);
        dhikrCategoryChip.setPadding(dp(14), dp(6), dp(14), dp(6));
        dhikrAlertBodyGroup.addView(dhikrCategoryChip, new LinearLayout.LayoutParams(-2, -2));

        dhikrAlertTextView = new TextView(this);
        dhikrAlertTextView.setTextSize(22);
        dhikrAlertTextView.setTypeface(Typeface.create(Typeface.SERIF, Typeface.BOLD));
        dhikrAlertTextView.setGravity(Gravity.CENTER);
        dhikrAlertTextView.setTextDirection(View.TEXT_DIRECTION_RTL);
        dhikrAlertTextView.setLineSpacing(dp(6), 1f);
        dhikrAlertTextView.setPadding(dp(8), dp(22), dp(8), dp(22));
        dhikrAlertBodyGroup.addView(dhikrAlertTextView, new LinearLayout.LayoutParams(-1, -2));

        dhikrTargetCounterView = new TextView(this);
        dhikrTargetCounterView.setTextSize(15);
        dhikrTargetCounterView.setTypeface(Typeface.DEFAULT_BOLD);
        dhikrTargetCounterView.setGravity(Gravity.CENTER);
        if (Build.VERSION.SDK_INT >= 21) dhikrTargetCounterView.setFontFeatureSettings("tnum");
        LinearLayout.LayoutParams tcLp = new LinearLayout.LayoutParams(-2, -2);
        tcLp.bottomMargin = dp(18);
        dhikrAlertBodyGroup.addView(dhikrTargetCounterView, tcLp);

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
        dhikrAlertBodyGroup.addView(dhikrCtaBtn, new LinearLayout.LayoutParams(-1, -2));

        dhikrDismissHint = new TextView(this);
        dhikrDismissHint.setTextSize(12);
        dhikrDismissHint.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams dhLp = new LinearLayout.LayoutParams(-1, -2);
        dhLp.topMargin = dp(12);
        dhikrAlertBodyGroup.addView(dhikrDismissHint, dhLp);

        parent.addView(dhikrAlertBodyGroup, new LinearLayout.LayoutParams(-1, -2));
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

        tasbihOrbView.updateProgressSweep(true);
        tasbihOrbView.triggerTapRipples();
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
        rootLayout.setLayoutDirection(dir);
        appBrandBadge.setText(getAppBrandTitle(appLang));
        closeBtnView.setText(getLocClose(appLang));

        if ("dhikr".equals(mode)) {
            tasbihBodyGroup.setVisibility(View.GONE);
            dhikrAlertBodyGroup.setVisibility(View.VISIBLE);
            updateDhikrAlertTexts();
        } else {
            dhikrAlertBodyGroup.setVisibility(View.GONE);
            tasbihBodyGroup.setVisibility(View.VISIBLE);
            for (int i = 0; i < presetChipViews.size() && i < PRESET_IDS.length; i++) {
                presetChipViews.get(i).setText(getPresetShortLabel(i, appLang));
            }
            tasbihResetBtn.setText(getLocReset(appLang));
            updateTasbihDhikrText();
            updatePresetChipsTheme();
            updateTargetChipsTheme();
            tasbihOrbView.updateProgressSweep(false);
        }
    }

    private void updateTasbihDhikrText() {
        int idx = indexOfPreset(tasbihPresetId);
        String arabic = PRESET_ARABIC[idx];
        if (!arabic.isEmpty()) {
            tasbihArabicView.setVisibility(View.VISIBLE);
            tasbihArabicView.setText(arabic);
            if (!"ar".equals(appLang)) {
                tasbihMeaningView.setVisibility(View.VISIBLE);
                tasbihMeaningView.setText(getPresetMeaning(idx, appLang));
            } else {
                tasbihMeaningView.setVisibility(View.GONE);
            }
        } else {
            tasbihArabicView.setVisibility(View.GONE);
            tasbihMeaningView.setVisibility(View.VISIBLE);
            tasbihMeaningView.setText(getLocFreeMode(appLang));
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
        int borderSubtle = withAlpha(themeTextSecondary, themeIsLight ? 0x2A : 0x28);
        int surfaceStrongBg = withAlpha(themeSurfaceStrong, themeIsLight ? 0xF5 : 0xEB);
        int surfaceBg = withAlpha(themeSurface, themeIsLight ? 0xEC : 0xDC);

        GradientDrawable screenBg = new GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{themeCanvas, blendColors(themeCanvas, themeSurface, 0.45f), themeCanvas}
        );
        rootLayout.setBackground(screenBg);

        lockClockView.setTextColor(themeTextPrimary);
        appBrandBadge.setTextColor(themeGold);

        GradientDrawable closeBg = new GradientDrawable();
        closeBg.setCornerRadius(14 * d);
        closeBg.setColor(surfaceBg);
        closeBg.setStroke(Math.max(1, dp(1)), borderSubtle);
        closeBtnView.setBackground(closeBg);
        closeBtnView.setTextColor(themeTextSecondary);

        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setCornerRadius(24 * d);
        cardBg.setColor(surfaceStrongBg);
        cardBg.setStroke(Math.max(1, dp(1)), borderLuminous);
        cardContainer.setBackground(cardBg);

        // Tasbih styling
        GradientDrawable dhikrBoxBg = new GradientDrawable();
        dhikrBoxBg.setCornerRadius(16 * d);
        dhikrBoxBg.setColor(withAlpha(themeCanvas, themeIsLight ? 0xF8 : 0xE6));
        dhikrBoxBg.setStroke(Math.max(1, dp(1)), borderSubtle);
        tasbihDhikrBox.setBackground(dhikrBoxBg);
        tasbihArabicView.setTextColor(themeTextPrimary);
        tasbihMeaningView.setTextColor(themeTextSecondary);

        GradientDrawable resetBg = new GradientDrawable();
        resetBg.setCornerRadius(14 * d);
        resetBg.setColor(surfaceBg);
        resetBg.setStroke(Math.max(1, dp(1)), borderSubtle);
        tasbihResetBtn.setBackground(resetBg);
        tasbihResetBtn.setTextColor(themeTextSecondary);

        updatePresetChipsTheme();
        updateTargetChipsTheme();
        tasbihOrbView.invalidate();

        // Dhikr Alert styling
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

    private void updatePresetChipsTheme() {
        int borderSubtle = withAlpha(themeTextSecondary, themeIsLight ? 0x28 : 0x26);
        int surfaceBg = withAlpha(themeSurface, themeIsLight ? 0xEC : 0xDC);
        for (int i = 0; i < presetChipViews.size() && i < PRESET_IDS.length; i++) {
            TextView chip = presetChipViews.get(i);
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

    private void updateTargetChipsTheme() {
        int borderSubtle = withAlpha(themeTextSecondary, themeIsLight ? 0x28 : 0x26);
        int surfaceBg = withAlpha(themeSurface, themeIsLight ? 0xEC : 0xDC);
        for (int i = 0; i < targetChipViews.size() && i < TARGET_PRESETS.length; i++) {
            TextView chip = targetChipViews.get(i);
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
                    if ("tasbih".equals(mode) && tasbihOrbView != null) {
                        tasbihOrbView.updateProgressSweep(false);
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

    private static String getLocReset(String lang) {
        switch (lang) {
            case "en": return "Reset Counter";
            case "fr": return "Réinitialiser";
            case "es": return "Reiniciar";
            case "tr": return "Sıfırla";
            case "ur": return "ری سیٹ";
            case "id": return "Reset Hitungan";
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
            case "id": return "Bertasbih";
            default: return "سَبِّح الآن";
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

    private static String getLocFreeMode(String lang) {
        switch (lang) {
            case "en": return "Free Open Tasbih — Tap below to count";
            case "fr": return "Tasbih Libre — Appuyez ci-dessous";
            case "es": return "Tasbih Libre — Pulsa abajo";
            case "tr": return "Serbest Zikir — Saymak için dokunun";
            case "ur": return "آزاد تسبیح — گنتی کے لیے نیچے دبائیں";
            case "id": return "Tasbih Bebas — Ketuk di bawah";
            default: return "تسبيح حر مفتوح — اضغط على الدائرة للعد";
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

    private static String getPresetShortLabel(int idx, String lang) {
        switch (idx) {
            case 0:
                if ("en".equals(lang) || "fr".equals(lang) || "es".equals(lang)) return "Free";
                if ("tr".equals(lang)) return "Serbest";
                if ("ur".equals(lang)) return "آزاد";
                if ("id".equals(lang)) return "Bebas";
                return "تسبيح حر";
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
                if ("ur".equals(lang)) return "درود";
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
            default: return getLocFreeMode(lang);
        }
    }

    private class LockTasbihOrbView extends View {
        private final float density;
        private final Paint auraPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint trackPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint progressPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint countPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint targetPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint ripplePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF arcRect = new RectF();
        private final Interpolator rippleInterpolator = new PathInterpolator(0.16f, 1f, 0.3f, 1f);

        private float pressScale = 1f;
        private float currentSweep = 0f;
        private ValueAnimator sweepAnimator;

        private class TapRipple {
            final long startMs;
            final long durationMs;
            final boolean gold;

            TapRipple(long startMs, long durationMs, boolean gold) {
                this.startMs = startMs;
                this.durationMs = durationMs;
                this.gold = gold;
            }
        }

        private final List<TapRipple> ripples = new ArrayList<>();
        private final Runnable ticker = new Runnable() {
            @Override
            public void run() {
                if (!ripples.isEmpty()) {
                    invalidate();
                    postOnAnimation(this);
                }
            }
        };

        LockTasbihOrbView(Context c, float density) {
            super(c);
            this.density = density;

            borderPaint.setStyle(Paint.Style.STROKE);
            borderPaint.setStrokeWidth(1.2f * density);

            trackPaint.setStyle(Paint.Style.STROKE);
            trackPaint.setStrokeWidth(8f * density);

            progressPaint.setStyle(Paint.Style.STROKE);
            progressPaint.setStrokeWidth(8f * density);
            progressPaint.setStrokeCap(Paint.Cap.ROUND);

            countPaint.setTextSize(34f * density);
            countPaint.setTypeface(Typeface.DEFAULT_BOLD);
            countPaint.setTextAlign(Paint.Align.CENTER);
            if (Build.VERSION.SDK_INT >= 21) countPaint.setFontFeatureSettings("tnum");

            targetPaint.setTextSize(15f * density);
            targetPaint.setTypeface(Typeface.DEFAULT_BOLD);
            targetPaint.setTextAlign(Paint.Align.CENTER);
            if (Build.VERSION.SDK_INT >= 21) targetPaint.setFontFeatureSettings("tnum");

            ripplePaint.setStyle(Paint.Style.STROKE);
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
            sweepAnimator.setDuration(180);
            sweepAnimator.setInterpolator(new DecelerateInterpolator());
            sweepAnimator.addUpdateListener(v -> {
                currentSweep = (float) v.getAnimatedValue();
                invalidate();
            });
            sweepAnimator.start();
        }

        void animatePress(boolean down) {
            ValueAnimator a = ValueAnimator.ofFloat(pressScale, down ? 0.94f : 1f);
            a.setDuration(down ? 80 : 170);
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
            while (ripples.size() > 3) ripples.remove(0);
            ripples.add(new TapRipple(now, 640L, false));
            ripples.add(new TapRipple(now + 90L, 760L, true));
            if (wasEmpty) postOnAnimation(ticker);
            invalidate();
        }

        @Override
        protected void onDraw(Canvas canvas) {
            float cx = getWidth() / 2f;
            float cy = getHeight() / 2f;
            float orbR = 68f * density;

            long now = SystemClock.uptimeMillis();
            Iterator<TapRipple> it = ripples.iterator();
            float endR = (Math.min(getWidth(), getHeight()) / 2f) - 2f * density;
            while (it.hasNext()) {
                TapRipple tr = it.next();
                long elapsed = now - tr.startMs;
                if (elapsed < 0) continue;
                if (elapsed >= tr.durationMs) {
                    it.remove();
                    continue;
                }
                float eased = rippleInterpolator.getInterpolation(elapsed / (float) tr.durationMs);
                float r = orbR + (endR - orbR) * eased;
                int alpha = Math.max(0, Math.round((1f - eased) * 210f));
                ripplePaint.setStrokeWidth(2.2f * density);
                ripplePaint.setColor(withAlpha(tr.gold ? themeGold : themeAccent, alpha));
                canvas.drawCircle(cx, cy, r, ripplePaint);
            }

            canvas.save();
            canvas.scale(pressScale, pressScale, cx, cy);

            auraPaint.setShader(new RadialGradient(
                    cx, cy, orbR + 14f * density,
                    new int[]{withAlpha(themeAccent, 0x3E), Color.TRANSPARENT},
                    new float[]{0.5f, 1f},
                    Shader.TileMode.CLAMP
            ));
            canvas.drawCircle(cx, cy, orbR + 14f * density, auraPaint);

            int solidBase = withAlpha(themeSurfaceStrong, themeIsLight ? 0xF5 : 0xEB);
            int tint = blendColors(solidBase, themeAccent, 0.24f);
            bgPaint.setShader(new RadialGradient(
                    cx - orbR * 0.38f, cy - orbR * 0.42f, orbR * 1.45f,
                    new int[]{tint, solidBase},
                    new float[]{0f, 1f},
                    Shader.TileMode.CLAMP
            ));
            canvas.drawCircle(cx, cy, orbR, bgPaint);

            borderPaint.setColor(withAlpha(themeAccent, 0x55));
            canvas.drawCircle(cx, cy, orbR - 0.6f * density, borderPaint);

            float ringR = 57f * density;
            trackPaint.setColor(withAlpha(themeAccent, 0x38));
            canvas.drawCircle(cx, cy, ringR, trackPaint);

            boolean reached = (tasbihTarget > 0 && tasbihCount > 0 && tasbihCount % tasbihTarget == 0);
            progressPaint.setColor(reached ? themeGold : themeAccent);
            arcRect.set(cx - ringR, cy - ringR, cx + ringR, cy + ringR);
            if (currentSweep > 0.5f) {
                canvas.drawArc(arcRect, -90f, currentSweep, false, progressPaint);
            }

            countPaint.setColor(reached ? themeGold : themeTextPrimary);
            targetPaint.setColor(themeAccent);

            String countStr = String.valueOf(tasbihCount);
            String targetStr = tasbihTarget > 0 ? ("/ " + tasbihTarget) : "∞";

            Paint.FontMetrics cFm = countPaint.getFontMetrics();
            Paint.FontMetrics tFm = targetPaint.getFontMetrics();
            float cH = -cFm.ascent;
            float tH = -tFm.ascent;
            float gap = 5f * density;
            float totalH = cH + gap + tH;
            float countBaseline = cy - (totalH / 2f) + cH;
            float targetBaseline = countBaseline + gap + tH;

            canvas.drawText(countStr, cx, countBaseline, countPaint);
            canvas.drawText(targetStr, cx, targetBaseline, targetPaint);

            canvas.restore();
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
