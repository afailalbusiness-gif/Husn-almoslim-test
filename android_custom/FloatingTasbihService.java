package com.hisn.muslim.app;

import android.animation.ValueAnimator;
import android.app.*;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.os.*;
import android.os.PowerManager;
import android.service.quicksettings.TileService;
import android.text.Editable;
import android.text.InputType;
import android.text.TextUtils;
import android.text.TextWatcher;
import android.view.*;
import android.view.animation.*;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.*;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

public class FloatingTasbihService extends Service {
    private static final String NOTIF_CHANNEL_ID = "hisn_tasbih_controls_v3";
    private static final int NOTIF_ID = 7711;
    private static volatile boolean serviceRunning = false;
    private static volatile boolean overlayShowing = false;

    public static boolean isServiceRunning() {
        return serviceRunning;
    }

    public static boolean isCurrentlyActive() {
        return serviceRunning && overlayShowing;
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

    private WindowManager wm;
    private WindowManager.LayoutParams lp;
    private FrameLayout root, orbWrap, panelCard;
    private ScrollView panelScroll;
    private LinearLayout panelContent, panelHeader, headerIconBox, dhikrBox, targetRow, resetBtn, tapCtaBtn;
    private WrapLayout presetWrap;
    private OrbView orb;
    private BadgeView badge;
    private LucideIconView headerIcon, minimizeIcon, hideIcon, resetIcon, tapIcon;
    private FrameLayout colBtn, hidBtn;
    private TextView pTitle, pCount, dhikrArabicView, dhikrMeaningView, selectDhikrLabel, targetLabel, resetTextView, tapTextView, tapCountView;
    private EditText customTargetInput;
    private final List<TextView> presetChips = new ArrayList<>();
    private final List<TextView> targetChips = new ArrayList<>();

    private int count = 0, target = 33;
    private String presetId = "free";
    private String appLang = "ar";
    private int sw = 1080, sh = 2400;
    private int orbBoxPx = 108;
    private int orbPadPx = 22;
    private boolean visible = true;
    private boolean panelOpen = false;
    private boolean justCreated = false;
    private boolean updatingTargetInput = false;
    private boolean orbWasOnRightEdge = false;
    private int savedOrbY = 0;
    private float d = 1f;

    private SharedPreferences prefs;
    private BroadcastReceiver themeReceiver;
    private BroadcastReceiver screenReceiver;
    private boolean dismissedForCurrentLock = false;

    // Active synced theme palette (matches themePalette.ts CSS vars)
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

    @Override
    public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        serviceRunning = true;
        justCreated = true;

        prefs = getSharedPreferences(MainActivity.PREFS_NAME, MODE_PRIVATE);
        count = prefs.getInt("floating_count", 0);
        target = prefs.getInt("floating_target", 33);
        presetId = prefs.getString("floating_preset_id", "free");
        if (!isValidPresetId(presetId)) presetId = "free";
        loadThemePalette();

        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) {
                NotificationChannel ch = new NotificationChannel(
                        NOTIF_CHANNEL_ID,
                        "المسبحة العائمة وشاشة القفل",
                        NotificationManager.IMPORTANCE_DEFAULT
                );
                ch.setDescription("التحكم السريع في المسبحة العائمة وعرضها على شاشة القفل بدون صوت");
                ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                ch.setShowBadge(false);
                ch.enableLights(false);
                ch.enableVibration(false);
                ch.setSound(null, null);
                nm.createNotificationChannel(ch);
            }
            startForeground(NOTIF_ID, buildForegroundNotification());
        }

        sw = getResources().getDisplayMetrics().widthPixels;
        sh = getResources().getDisplayMetrics().heightPixels;
        d = getResources().getDisplayMetrics().density;

        int tasbihFlags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS;

        int initialType = HisnAccessibilityService.isRunning()
                ? WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY
                : (Build.VERSION.SDK_INT >= 26
                        ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                        : WindowManager.LayoutParams.TYPE_PHONE);

        lp = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.WRAP_CONTENT,
                initialType,
                tasbihFlags,
                PixelFormat.TRANSLUCENT
        );
        lp.gravity = Gravity.TOP | Gravity.START;
        lp.softInputMode = WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE;

        // Match FloatingTasbihOrb.tsx: 64dp orb + 22dp radial margin around orb for non-clipped dual outer ripples
        orbPadPx = Math.round(22 * d);
        orbBoxPx = Math.round(64 * d) + (orbPadPx * 2); // 108dp total canvas
        syncOrbPositionFromPrefs(false);

        root = new FrameLayout(this);
        root.setClipChildren(false);
        root.setClipToPadding(false);

        buildCollapsedOrb();
        buildExpandedPanel();

        applyTheme();
        applyLocalizedTexts();
        updateCounterViews();
        showCollapsedOrb();

        attachOrReattachOverlayWindow();
        setOverlayVisible(true);
        registerThemeReceiver();
        registerScreenReceiver();
    }

    private void buildCollapsedOrb() {
        orbWrap = new FrameLayout(this);
        orbWrap.setClipChildren(false);
        orbWrap.setClipToPadding(false);
        if (Build.VERSION.SDK_INT >= 17) {
            orbWrap.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        }

        orb = new OrbView(this, d);
        orbWrap.addView(orb, new FrameLayout.LayoutParams(orbBoxPx, orbBoxPx));

        // Circular Settings Button (28dp badge):
        // Positioned on the LEFT side of the orb, embedded 50% (14dp) into the orb icon to save space
        badge = new BadgeView(this, d);
        badge.setElevation(dp(4));
        int badgeSize = dp(28);
        FrameLayout.LayoutParams bp = new FrameLayout.LayoutParams(badgeSize, badgeSize);
        bp.gravity = Gravity.TOP | Gravity.LEFT;
        // 50% of 28dp badge is 14dp. Orb circle starts at orbPadPx (22dp).
        // Placing center of badge at the left tangent of the orb circle:
        // Left margin = orbPadPx - (badgeSize / 2) = orbPadPx - dp(14).
        int badgeLeft = Math.max(0, orbPadPx - dp(14));
        int badgeTop = orbPadPx + dp(6); // Smoothly sits on the upper-left curve of the orb
        bp.leftMargin = badgeLeft;
        bp.topMargin = badgeTop;
        if (Build.VERSION.SDK_INT >= 17) {
            bp.setMarginStart(badgeLeft);
            bp.resolveLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        }
        orbWrap.addView(badge, bp);

        badge.setOnClickListener(v -> openExpandedPanel());

        orb.setOnTouchListener(new View.OnTouchListener() {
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
                        // Active hit target matches 64dp orb (r=32dp + slight tolerance)
                        validDown = (dx * dx + dy * dy) <= (36f * d) * (36f * d);
                        if (!validDown) return false;
                        ix = lp.x;
                        iy = lp.y;
                        tx = e.getRawX();
                        ty = e.getRawY();
                        drag = false;
                        orb.animatePress(true);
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
                            lp.x = ix + dx;
                            lp.y = Math.max(dp(16), Math.min(sh - orbBoxPx - dp(16), iy + dy));
                            safeUpdateLayout();
                        }
                        return true;
                    }
                    case MotionEvent.ACTION_UP:
                    case MotionEvent.ACTION_CANCEL: {
                        if (!validDown) return false;
                        orb.animatePress(false);
                        if (drag) {
                            snapOrbToNearestEdge(lp.x);
                        } else if (e.getActionMasked() == MotionEvent.ACTION_UP) {
                            recordTap();
                        }
                        validDown = false;
                        return true;
                    }
                    default:
                        return false;
                }
            }
        });

        root.addView(orbWrap, new FrameLayout.LayoutParams(orbBoxPx, orbBoxPx));
    }

    private void buildExpandedPanel() {
        int panelWidth = Math.min(dp(330), Math.round(sw * 0.92f));
        int maxPanelHeight = Math.round(sh * 0.76f);

        panelCard = new FrameLayout(this);
        panelCard.setElevation(dp(16));
        panelCard.setVisibility(View.GONE);

        panelScroll = new ScrollView(this) {
            @Override
            protected void onMeasure(int widthMeasureSpec, int heightMeasureSpec) {
                int maxHSpec = MeasureSpec.makeMeasureSpec(maxPanelHeight, MeasureSpec.AT_MOST);
                super.onMeasure(widthMeasureSpec, maxHSpec);
            }
        };
        panelScroll.setVerticalScrollBarEnabled(false);
        panelScroll.setOverScrollMode(View.OVER_SCROLL_NEVER);

        panelContent = new LinearLayout(this);
        panelContent.setOrientation(LinearLayout.VERTICAL);
        panelContent.setPadding(dp(16), dp(16), dp(16), dp(16));

        // 1. Header
        panelHeader = new LinearLayout(this);
        panelHeader.setOrientation(LinearLayout.HORIZONTAL);
        panelHeader.setGravity(Gravity.CENTER_VERTICAL);

        headerIconBox = new FrameLayout(this);
        headerIcon = new LucideIconView(this, LucideIconView.ICON_SLIDERS, d);
        FrameLayout.LayoutParams hip = new FrameLayout.LayoutParams(dp(16), dp(16));
        hip.gravity = Gravity.CENTER;
        headerIconBox.addView(headerIcon, hip);
        panelHeader.addView(headerIconBox, new LinearLayout.LayoutParams(dp(32), dp(32)));

        LinearLayout titleCol = new LinearLayout(this);
        titleCol.setOrientation(LinearLayout.VERTICAL);
        pTitle = new TextView(this);
        pTitle.setTextSize(12);
        pTitle.setTypeface(Typeface.DEFAULT_BOLD);
        pTitle.setSingleLine(true);
        pTitle.setEllipsize(TextUtils.TruncateAt.END);
        titleCol.addView(pTitle);

        pCount = new TextView(this);
        pCount.setTextSize(11);
        pCount.setTypeface(Typeface.DEFAULT_BOLD);
        pCount.setTextDirection(View.TEXT_DIRECTION_LTR);
        if (Build.VERSION.SDK_INT >= 21) pCount.setFontFeatureSettings("tnum");
        titleCol.addView(pCount);

        LinearLayout.LayoutParams titleColLp = new LinearLayout.LayoutParams(0, -2, 1f);
        titleColLp.setMarginStart(dp(8));
        titleColLp.setMarginEnd(dp(8));
        panelHeader.addView(titleCol, titleColLp);

        colBtn = new FrameLayout(this);
        minimizeIcon = new LucideIconView(this, LucideIconView.ICON_MINIMIZE, d);
        FrameLayout.LayoutParams mip = new FrameLayout.LayoutParams(dp(16), dp(16));
        mip.gravity = Gravity.CENTER;
        colBtn.addView(minimizeIcon, mip);
        colBtn.setOnClickListener(v -> collapsePanel());
        panelHeader.addView(colBtn, new LinearLayout.LayoutParams(dp(32), dp(32)));

        hidBtn = new FrameLayout(this);
        hideIcon = new LucideIconView(this, LucideIconView.ICON_EYE_OFF, d);
        FrameLayout.LayoutParams eip = new FrameLayout.LayoutParams(dp(16), dp(16));
        eip.gravity = Gravity.CENTER;
        hidBtn.addView(hideIcon, eip);
        hidBtn.setOnClickListener(v -> {
            collapsePanel();
            setOverlayVisible(false);
        });
        LinearLayout.LayoutParams hidLp = new LinearLayout.LayoutParams(dp(32), dp(32));
        hidLp.setMarginStart(dp(4));
        panelHeader.addView(hidBtn, hidLp);

        // Allow dragging the expanded panel smoothly by its header
        panelHeader.setOnTouchListener(new View.OnTouchListener() {
            int ix, iy;
            float tx, ty;
            boolean drag;

            @Override
            public boolean onTouch(View v, MotionEvent e) {
                switch (e.getActionMasked()) {
                    case MotionEvent.ACTION_DOWN:
                        ix = lp.x;
                        iy = lp.y;
                        tx = e.getRawX();
                        ty = e.getRawY();
                        drag = false;
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        int dx = (int) (e.getRawX() - tx);
                        int dy = (int) (e.getRawY() - ty);
                        if (!drag && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) drag = true;
                        if (drag) {
                            int maxW = panelCard.getWidth() > 0 ? panelCard.getWidth() : dp(330);
                            int maxH = panelCard.getHeight() > 0 ? panelCard.getHeight() : dp(320);
                            lp.x = Math.max(dp(8), Math.min(sw - maxW - dp(8), ix + dx));
                            lp.y = Math.max(dp(24), Math.min(sh - maxH - dp(24), iy + dy));
                            safeUpdateLayout();
                        }
                        return true;
                    default:
                        return false;
                }
            }
        });

        panelContent.addView(panelHeader);

        // 2. Active Dhikr Text Box (rounded-2xl, p-3)
        dhikrBox = new LinearLayout(this);
        dhikrBox.setOrientation(LinearLayout.VERTICAL);
        dhikrBox.setGravity(Gravity.CENTER_HORIZONTAL);
        dhikrBox.setPadding(dp(12), dp(12), dp(12), dp(12));

        dhikrArabicView = new TextView(this);
        dhikrArabicView.setTextSize(17);
        dhikrArabicView.setTypeface(Typeface.create(Typeface.SERIF, Typeface.BOLD));
        dhikrArabicView.setGravity(Gravity.CENTER);
        dhikrArabicView.setTextDirection(View.TEXT_DIRECTION_RTL);
        dhikrArabicView.setLineSpacing(dp(4), 1f);
        dhikrBox.addView(dhikrArabicView);

        dhikrMeaningView = new TextView(this);
        dhikrMeaningView.setTextSize(12);
        dhikrMeaningView.setGravity(Gravity.CENTER);
        dhikrMeaningView.setLineSpacing(dp(2), 1f);
        LinearLayout.LayoutParams mLp = new LinearLayout.LayoutParams(-1, -2);
        mLp.topMargin = dp(4);
        dhikrBox.addView(dhikrMeaningView, mLp);

        LinearLayout.LayoutParams dbLp = new LinearLayout.LayoutParams(-1, -2);
        dbLp.topMargin = dp(14);
        panelContent.addView(dhikrBox, dbLp);

        // 3. Select Dhikr Preset
        selectDhikrLabel = new TextView(this);
        selectDhikrLabel.setTextSize(11);
        selectDhikrLabel.setTypeface(Typeface.DEFAULT_BOLD);
        LinearLayout.LayoutParams sdlLp = new LinearLayout.LayoutParams(-1, -2);
        sdlLp.topMargin = dp(14);
        panelContent.addView(selectDhikrLabel, sdlLp);

        presetWrap = new WrapLayout(this, dp(6), dp(6));
        presetChips.clear();
        for (String id : PRESET_IDS) {
            TextView chip = new TextView(this);
            chip.setTextSize(11);
            chip.setTypeface(Typeface.DEFAULT_BOLD);
            chip.setPadding(dp(10), dp(6), dp(10), dp(6));
            chip.setSingleLine(true);
            chip.setOnClickListener(v -> {
                presetId = id;
                prefs.edit().putString("floating_preset_id", id).apply();
                updateDhikrBox();
                updatePresetChipStyles();
            });
            presetChips.add(chip);
            presetWrap.addView(chip);
        }
        LinearLayout.LayoutParams pwLp = new LinearLayout.LayoutParams(-1, -2);
        pwLp.topMargin = dp(6);
        panelContent.addView(presetWrap, pwLp);

        // 4. Target Selector + Custom Numeric Input
        targetLabel = new TextView(this);
        targetLabel.setTextSize(11);
        targetLabel.setTypeface(Typeface.DEFAULT_BOLD);
        LinearLayout.LayoutParams tlLp = new LinearLayout.LayoutParams(-1, -2);
        tlLp.topMargin = dp(14);
        panelContent.addView(targetLabel, tlLp);

        targetRow = new LinearLayout(this);
        targetRow.setOrientation(LinearLayout.HORIZONTAL);
        targetRow.setLayoutDirection(View.LAYOUT_DIRECTION_LTR);
        targetChips.clear();
        for (int tg : TARGET_PRESETS) {
            TextView chip = new TextView(this);
            chip.setText(tg == 0 ? "∞" : String.valueOf(tg));
            chip.setTextSize(11);
            chip.setTypeface(Typeface.DEFAULT_BOLD);
            chip.setGravity(Gravity.CENTER);
            chip.setPadding(dp(4), dp(6), dp(4), dp(6));
            if (Build.VERSION.SDK_INT >= 21) chip.setFontFeatureSettings("tnum");
            chip.setOnClickListener(v -> {
                target = tg;
                prefs.edit().putInt("floating_target", tg).apply();
                updatingTargetInput = true;
                customTargetInput.setText("");
                updatingTargetInput = false;
                clearKeyboardFocus();
                updateCounterViews();
                updateTargetChipStyles();
                orb.updateProgressSweep(true);
            });
            LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(0, -2, 1f);
            clp.rightMargin = dp(6);
            targetChips.add(chip);
            targetRow.addView(chip, clp);
        }

        customTargetInput = new EditText(this);
        customTargetInput.setInputType(InputType.TYPE_CLASS_NUMBER);
        customTargetInput.setImeOptions(EditorInfo.IME_ACTION_DONE);
        customTargetInput.setTextSize(11);
        customTargetInput.setTypeface(Typeface.DEFAULT_BOLD);
        customTargetInput.setGravity(Gravity.CENTER);
        customTargetInput.setSingleLine(true);
        customTargetInput.setPadding(dp(6), dp(6), dp(6), dp(6));
        if (Build.VERSION.SDK_INT >= 21) customTargetInput.setFontFeatureSettings("tnum");
        if (!isPresetTarget(target) && target > 0) {
            customTargetInput.setText(String.valueOf(target));
        }
        customTargetInput.setOnTouchListener((v, e) -> {
            if (e.getActionMasked() == MotionEvent.ACTION_UP) {
                enableKeyboardFocus();
            }
            return false;
        });
        customTargetInput.setOnEditorActionListener((v, actionId, event) -> {
            if (actionId == EditorInfo.IME_ACTION_DONE) {
                clearKeyboardFocus();
                return true;
            }
            return false;
        });
        customTargetInput.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
            @Override
            public void afterTextChanged(Editable s) {
                if (updatingTargetInput) return;
                try {
                    String raw = s.toString().trim();
                    if (!raw.isEmpty()) {
                        int parsed = Integer.parseInt(raw);
                        if (parsed > 0 && parsed <= 1000000) {
                            target = parsed;
                            prefs.edit().putInt("floating_target", parsed).apply();
                            updateCounterViews();
                            updateTargetChipStyles();
                            orb.updateProgressSweep(true);
                        }
                    }
                } catch (Exception ignored) {
                }
            }
        });
        targetRow.addView(customTargetInput, new LinearLayout.LayoutParams(0, -2, 1f));

        LinearLayout.LayoutParams trLp = new LinearLayout.LayoutParams(-1, -2);
        trLp.topMargin = dp(6);
        panelContent.addView(targetRow, trLp);

        // 5. Actions Footer: Reset + Tap Now
        LinearLayout footerRow = new LinearLayout(this);
        footerRow.setOrientation(LinearLayout.HORIZONTAL);
        footerRow.setGravity(Gravity.CENTER_VERTICAL);

        resetBtn = new LinearLayout(this);
        resetBtn.setOrientation(LinearLayout.HORIZONTAL);
        resetBtn.setGravity(Gravity.CENTER);
        resetBtn.setPadding(dp(14), dp(10), dp(14), dp(10));
        resetIcon = new LucideIconView(this, LucideIconView.ICON_ROTATE_CCW, d);
        LinearLayout.LayoutParams riLp = new LinearLayout.LayoutParams(dp(14), dp(14));
        riLp.setMarginEnd(dp(6));
        resetBtn.addView(resetIcon, riLp);
        resetTextView = new TextView(this);
        resetTextView.setTextSize(12);
        resetTextView.setTypeface(Typeface.DEFAULT_BOLD);
        resetBtn.addView(resetTextView);
        resetBtn.setOnClickListener(v -> {
            count = 0;
            prefs.edit().putInt("floating_count", 0).apply();
            updateCounterViews();
            orb.updateProgressSweep(true);
            orb.triggerTapRipples();
            updateNotification();
            updateTileState();
        });
        LinearLayout.LayoutParams rbLp = new LinearLayout.LayoutParams(-2, -2);
        rbLp.setMarginEnd(dp(8));
        footerRow.addView(resetBtn, rbLp);

        tapCtaBtn = new LinearLayout(this);
        tapCtaBtn.setOrientation(LinearLayout.HORIZONTAL);
        tapCtaBtn.setGravity(Gravity.CENTER);
        tapCtaBtn.setPadding(dp(16), dp(10), dp(16), dp(10));
        tapCtaBtn.setElevation(dp(6));

        tapIcon = new LucideIconView(this, LucideIconView.ICON_CHECK_CIRCLE, d);
        LinearLayout.LayoutParams tiLp = new LinearLayout.LayoutParams(dp(16), dp(16));
        tiLp.setMarginEnd(dp(8));
        tapCtaBtn.addView(tapIcon, tiLp);

        tapTextView = new TextView(this);
        tapTextView.setTextSize(12);
        tapTextView.setTypeface(Typeface.DEFAULT_BOLD);
        tapTextView.setSingleLine(true);
        tapTextView.setEllipsize(TextUtils.TruncateAt.END);
        LinearLayout.LayoutParams ttLp = new LinearLayout.LayoutParams(-2, -2);
        ttLp.setMarginEnd(dp(6));
        tapCtaBtn.addView(tapTextView, ttLp);

        tapCountView = new TextView(this);
        tapCountView.setTextSize(12);
        tapCountView.setTypeface(Typeface.DEFAULT_BOLD);
        tapCountView.setTextDirection(View.TEXT_DIRECTION_LTR);
        if (Build.VERSION.SDK_INT >= 21) tapCountView.setFontFeatureSettings("tnum");
        tapCtaBtn.addView(tapCountView);

        tapCtaBtn.setOnTouchListener((v, e) -> {
            if (e.getActionMasked() == MotionEvent.ACTION_DOWN) {
                v.animate().scaleX(0.95f).scaleY(0.95f).setDuration(80).start();
            } else if (e.getActionMasked() == MotionEvent.ACTION_UP || e.getActionMasked() == MotionEvent.ACTION_CANCEL) {
                v.animate().scaleX(1f).scaleY(1f).setDuration(140).start();
            }
            return false;
        });
        tapCtaBtn.setOnClickListener(v -> recordTap());

        footerRow.addView(tapCtaBtn, new LinearLayout.LayoutParams(0, -2, 1f));

        LinearLayout.LayoutParams frLp = new LinearLayout.LayoutParams(-1, -2);
        frLp.topMargin = dp(14);
        panelContent.addView(footerRow, frLp);

        panelScroll.addView(panelContent, new FrameLayout.LayoutParams(-1, -2));
        panelCard.addView(panelScroll, new FrameLayout.LayoutParams(panelWidth, -2));
        root.addView(panelCard, new FrameLayout.LayoutParams(panelWidth, -2));
    }

    private void enableKeyboardFocus() {
        if (lp == null || wm == null || root == null) return;
        if ((lp.flags & WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE) != 0) {
            lp.flags &= ~WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;
            safeUpdateLayout();
        }
        customTargetInput.requestFocus();
        customTargetInput.post(() -> {
            InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) imm.showSoftInput(customTargetInput, InputMethodManager.SHOW_IMPLICIT);
        });
    }

    private void clearKeyboardFocus() {
        if (customTargetInput != null) {
            InputMethodManager imm = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
            if (imm != null) imm.hideSoftInputFromWindow(customTargetInput.getWindowToken(), 0);
            customTargetInput.clearFocus();
        }
        if (lp != null && (lp.flags & WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE) == 0) {
            lp.flags |= WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;
            safeUpdateLayout();
        }
    }

    private void openExpandedPanel() {
        panelOpen = true;
        orbWasOnRightEdge = (lp.x + orbBoxPx / 2 >= sw / 2);
        savedOrbY = lp.y;
        orbWrap.setVisibility(View.GONE);
        panelCard.setVisibility(View.VISIBLE);

        int panelW = Math.min(dp(330), Math.round(sw * 0.92f));
        lp.x = orbWasOnRightEdge ? Math.max(dp(12), sw - panelW - dp(12)) : dp(12);
        int maxTop = Math.max(dp(72), sh - dp(430));
        lp.y = Math.min(Math.max(dp(72), savedOrbY - dp(120)), maxTop);
        safeUpdateLayout();

        panelCard.setAlpha(0f);
        panelCard.setScaleX(0.90f);
        panelCard.setScaleY(0.90f);
        panelCard.animate()
                .alpha(1f)
                .scaleX(1f)
                .scaleY(1f)
                .setDuration(200)
                .setInterpolator(new PathInterpolator(0.16f, 1f, 0.3f, 1f))
                .start();
    }

    private void collapsePanel() {
        clearKeyboardFocus();
        panelOpen = false;
        panelCard.setVisibility(View.GONE);
        orbWrap.setVisibility(View.VISIBLE);
        lp.x = orbWasOnRightEdge ? Math.max(0, sw - orbBoxPx) : 0;
        lp.y = savedOrbY;
        safeUpdateLayout();
        orbWrap.setAlpha(0f);
        orbWrap.setScaleX(0.78f);
        orbWrap.setScaleY(0.78f);
        orbWrap.animate()
                .alpha(1f)
                .scaleX(1f)
                .scaleY(1f)
                .setDuration(220)
                .setInterpolator(new PathInterpolator(0.16f, 1f, 0.3f, 1f))
                .start();
    }

    private void showCollapsedOrb() {
        panelOpen = false;
        panelCard.setVisibility(View.GONE);
        orbWrap.setVisibility(View.VISIBLE);
    }

    private void persistOrbPosition() {
        if (prefs == null) return;
        prefs.edit()
                .putBoolean("floating_orb_right_edge", orbWasOnRightEdge)
                .putInt("floating_orb_y", savedOrbY)
                .apply();
    }

    private void syncOrbPositionFromPrefs(boolean applyLayout) {
        boolean defaultRtl = isRtlLang(appLang);
        int defaultY = Math.max(dp(72), sh - dp(242) - orbPadPx);
        if (prefs != null) {
            orbWasOnRightEdge = prefs.getBoolean("floating_orb_right_edge", defaultRtl);
            int rawY = prefs.getInt("floating_orb_y", defaultY);
            savedOrbY = Math.max(dp(16), Math.min(sh - orbBoxPx - dp(16), rawY));
        } else {
            orbWasOnRightEdge = defaultRtl;
            savedOrbY = defaultY;
        }
        if (lp != null && !panelOpen) {
            lp.x = orbWasOnRightEdge ? Math.max(0, sw - orbBoxPx) : 0;
            lp.y = savedOrbY;
            if (applyLayout) {
                safeUpdateLayout();
            }
        }
    }

    private void snapOrbToNearestEdge(int currentX) {
        orbWasOnRightEdge = (currentX + orbBoxPx / 2 >= sw / 2);
        savedOrbY = lp.y;
        persistOrbPosition();
        int targetX = orbWasOnRightEdge ? Math.max(0, sw - orbBoxPx) : 0;
        ValueAnimator anim = ValueAnimator.ofInt(lp.x, targetX);
        anim.setDuration(300);
        anim.setInterpolator(new PathInterpolator(0.22f, 1f, 0.36f, 1f));
        anim.addUpdateListener(a -> {
            lp.x = (int) a.getAnimatedValue();
            safeUpdateLayout();
        });
        anim.start();
    }

    private void safeUpdateLayout() {
        if (wm != null && root != null && root.isAttachedToWindow()) {
            try {
                wm.updateViewLayout(root, lp);
            } catch (Exception ignored) {
            }
        }
    }

    private synchronized void attachOrReattachOverlayWindow() {
        if (root == null || lp == null) return;
        boolean wasAttached = root.isAttachedToWindow();
        if (wasAttached && wm != null) {
            try {
                wm.removeView(root);
            } catch (Exception ignored) {
            }
        }

        boolean useAccessibility = HisnAccessibilityService.isRunning();
        WindowManager targetWm = null;
        if (useAccessibility) {
            HisnAccessibilityService a11y = HisnAccessibilityService.getInstance();
            if (a11y != null) {
                targetWm = a11y.getServiceWindowManager();
            }
        }
        if (targetWm == null) {
            targetWm = (WindowManager) getSystemService(WINDOW_SERVICE);
            useAccessibility = false;
        }
        wm = targetWm;

        int targetType = useAccessibility
                ? WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY
                : (Build.VERSION.SDK_INT >= 26
                        ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                        : WindowManager.LayoutParams.TYPE_PHONE);

        lp.type = targetType;

        try {
            wm.addView(root, lp);
        } catch (Exception e) {
            if (useAccessibility) {
                wm = (WindowManager) getSystemService(WINDOW_SERVICE);
                lp.type = Build.VERSION.SDK_INT >= 26
                        ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                        : WindowManager.LayoutParams.TYPE_PHONE;
                try {
                    wm.addView(root, lp);
                } catch (Exception ignored) {
                }
            }
        }
    }

    private void recordTap() {
        boolean reached;
        synchronized (MainActivity.SYNC_LOCK) {
            count++;
            reached = (target > 0 && count % target == 0);
            int pend = prefs.getInt("pending_sync_count", 0) + 1;
            int pendSessions = prefs.getInt("pending_completed_sessions", 0);
            if (reached) {
                pendSessions++;
            }
            prefs.edit()
                    .putInt("floating_count", count)
                    .putInt("pending_sync_count", pend)
                    .putInt("pending_completed_sessions", pendSessions)
                    .commit();
        }
        Intent syncIntent = new Intent(MainActivity.ACTION_TASBIH_SYNC);
        syncIntent.setPackage(getPackageName());
        sendBroadcast(syncIntent);

        updateCounterViews();
        orb.updateProgressSweep(true);
        orb.triggerTapRipples();

        if (prefs.getBoolean("vibration_enabled", true)) {
            Vibrator vb = (Vibrator) getSystemService(VIBRATOR_SERVICE);
            if (vb != null) {
                if (Build.VERSION.SDK_INT >= 26) {
                    if (reached) {
                        vb.vibrate(VibrationEffect.createWaveform(new long[]{0, 22, 35, 24}, -1));
                    } else {
                        vb.vibrate(VibrationEffect.createOneShot(14, VibrationEffect.DEFAULT_AMPLITUDE));
                    }
                } else {
                    vb.vibrate(reached ? 36 : 14);
                }
            }
        }
        updateNotification();
        updateTileState();
    }

    private String getPresetArabicTitle() {
        int idx = indexOfPreset(presetId);
        if (idx > 0 && idx < PRESET_ARABIC.length) {
            return PRESET_ARABIC[idx];
        }
        return "";
    }

    private Notification buildForegroundNotification() {
        String presetTitle = getPresetArabicTitle();
        String title = TextUtils.isEmpty(presetTitle) ? "مسبحة حِصْنُ الْمُسْلِمِ" : "مسبحة: " + presetTitle;
        String contentText = (visible ? "نشطة على الشاشة · العدد: " : "متوقفة مؤقتاً · العدد المحفوظ: ") + count;
        if (target > 0) {
            contentText += " / " + target;
        }

        Intent toggleIntent = new Intent(this, FloatingTasbihService.class).setAction("OPEN_OR_TOGGLE");
        PendingIntent togglePi = PendingIntent.getService(
                this,
                201,
                toggleIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        boolean lockVisible = isLockscreenEnabled();
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            b = new Notification.Builder(this, NOTIF_CHANNEL_ID);
        } else {
            b = new Notification.Builder(this);
        }

        b.setContentTitle(title)
                .setContentText(contentText)
                .setSmallIcon(R.drawable.ic_tasbih_tile)
                .setContentIntent(togglePi)
                .setOngoing(true);

        if (Build.VERSION.SDK_INT >= 21) {
            b.setVisibility(lockVisible ? Notification.VISIBILITY_PUBLIC : Notification.VISIBILITY_PRIVATE);
            b.setPriority(lockVisible ? Notification.PRIORITY_DEFAULT : Notification.PRIORITY_LOW);
        }

        // Action 1: Toggle Play / Pause (Start / Stop) directly from notification shade
        Intent actionToggle = new Intent(this, FloatingTasbihService.class);
        actionToggle.setAction(visible ? "TOGGLE_OFF" : "TOGGLE_ON");
        PendingIntent actionTogglePi = PendingIntent.getService(
                this,
                202,
                actionToggle,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        String toggleBtnText = visible ? "⏸ إيقاف مؤقت" : "▶ تشغيل المسبحة";
        b.addAction(0, toggleBtnText, actionTogglePi);

        // Action 2: Quick Tap (+1) directly from notification shade
        Intent actionTap = new Intent(this, FloatingTasbihService.class).setAction("TAP");
        PendingIntent actionTapPi = PendingIntent.getService(
                this,
                203,
                actionTap,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        b.addAction(0, "➕ تسبيح +1", actionTapPi);

        // Action 3: Reset count directly from notification shade
        Intent actionReset = new Intent(this, FloatingTasbihService.class).setAction("RESET");
        PendingIntent actionResetPi = PendingIntent.getService(
                this,
                204,
                actionReset,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        b.addAction(0, "↺ تصفير", actionResetPi);

        return b.build();
    }

    private boolean isLockscreenEnabled() {
        return prefs == null || prefs.getBoolean("hisn_show_on_lockscreen_v1", true);
    }

    private boolean isKeyguardLockedNow() {
        try {
            KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
            return km != null && (km.isKeyguardLocked()
                    || (Build.VERSION.SDK_INT >= 22 && km.isDeviceLocked()));
        } catch (Exception ignored) {
            return false;
        }
    }

    private void launchLockscreenTasbih(boolean wakeScreen) {
        if (!visible || !isLockscreenEnabled()) return;
        try {
            Intent lockIntent = new Intent(this, LockscreenActivity.class);
            lockIntent.setAction("com.hisn.muslim.app.ACTION_LOCKSCREEN_TASBIH");
            lockIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_SINGLE_TOP
                    | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
                    | Intent.FLAG_ACTIVITY_NO_USER_ACTION);
            lockIntent.putExtra("mode", "tasbih");
            lockIntent.putExtra("wakeScreen", wakeScreen);
            startActivity(lockIntent);
        } catch (Exception ignored) {
        }
    }

    private void closeLockscreenTasbih() {
        try {
            Intent closeIntent = new Intent(MainActivity.ACTION_CLOSE_LOCKSCREEN_TASBIH);
            closeIntent.setPackage(getPackageName());
            sendBroadcast(closeIntent);
        } catch (Exception ignored) {
        }
    }

    private void syncCounterFromPrefs() {
        if (prefs == null) return;
        count = prefs.getInt("floating_count", 0);
        target = prefs.getInt("floating_target", 33);
        String nextPreset = prefs.getString("floating_preset_id", "free");
        if (isValidPresetId(nextPreset)) {
            presetId = nextPreset;
        }
        updateCounterViews();
        updateDhikrBox();
        updatePresetChipStyles();
        updateTargetChipStyles();
        if (orb != null) {
            orb.updateProgressSweep(false);
        }
    }

    private void updateNotification() {
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.notify(NOTIF_ID, buildForegroundNotification());
            }
        } catch (Exception ignored) {
        }
    }

    private void updateTileState() {
        if (Build.VERSION.SDK_INT >= 24) {
            try {
                TileService.requestListeningState(this, new ComponentName(this, TasbihTileService.class));
            } catch (Exception ignored) {
            }
        }
    }

    private void setOverlayVisible(boolean isVisible) {
        visible = isVisible;
        overlayShowing = isVisible;
        boolean lockedNow = isKeyguardLockedNow() && isLockscreenEnabled();
        if (!visible) {
            clearKeyboardFocus();
            closeLockscreenTasbih();
        } else if (lockedNow && !dismissedForCurrentLock && !LockscreenActivity.isCurrentlyVisible()) {
            launchLockscreenTasbih(false);
        }
        if (root != null) {
            boolean showOverlayWindow = visible && !lockedNow;
            root.setVisibility(showOverlayWindow ? View.VISIBLE : View.GONE);
        }
        if (prefs != null) {
            prefs.edit().putBoolean("floating_tasbih_visible", visible).apply();
        }
        Intent stateIntent = new Intent(MainActivity.ACTION_TASBIH_VISIBILITY);
        stateIntent.setPackage(getPackageName());
        stateIntent.putExtra("visible", visible);
        sendBroadcast(stateIntent);

        updateNotification();
        updateTileState();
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

    private void loadThemePalette() {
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
        appLang = prefs.getString("popup_lang", "ar");
    }

    private void applyTheme() {
        int borderLuminous = withAlpha(themeAccent, themeIsLight ? 0x58 : 0x72);
        int borderSubtle = withAlpha(themeTextSecondary, themeIsLight ? 0x28 : 0x26);
        int surfaceStrongBg = withAlpha(themeSurfaceStrong, themeIsLight ? 0xF2 : 0xEB);
        int surfaceBg = withAlpha(themeSurface, themeIsLight ? 0xEB : 0xDD);

        if (panelCard != null) {
            GradientDrawable pbg = new GradientDrawable();
            pbg.setCornerRadius(24 * d);
            pbg.setColor(surfaceStrongBg);
            pbg.setStroke(Math.max(1, Math.round(1f * d)), borderLuminous);
            panelCard.setBackground(pbg);
        }

        if (headerIconBox != null) {
            GradientDrawable hib = new GradientDrawable();
            hib.setCornerRadius(12 * d);
            hib.setColor(withAlpha(themeAccent, 0x24)); // rgba(accent, 0.14)
            hib.setStroke(Math.max(1, Math.round(1f * d)), borderLuminous);
            headerIconBox.setBackground(hib);
        }
        if (headerIcon != null) headerIcon.setIconColor(themeAccent);
        if (pTitle != null) pTitle.setTextColor(themeTextPrimary);
        if (pCount != null) pCount.setTextColor(themeGold);

        if (colBtn != null) {
            GradientDrawable cbg = new GradientDrawable();
            cbg.setCornerRadius(12 * d);
            cbg.setColor(surfaceBg);
            colBtn.setBackground(cbg);
        }
        if (minimizeIcon != null) minimizeIcon.setIconColor(themeTextSecondary);

        if (hidBtn != null) {
            GradientDrawable hbg = new GradientDrawable();
            hbg.setCornerRadius(12 * d);
            hbg.setColor(surfaceBg);
            hidBtn.setBackground(hbg);
        }
        if (hideIcon != null) hideIcon.setIconColor(themeTextMuted);

        if (dhikrBox != null) {
            GradientDrawable dbg = new GradientDrawable();
            dbg.setCornerRadius(16 * d);
            dbg.setColor(withAlpha(themeCanvas, themeIsLight ? 0xF8 : 0xE6));
            dbg.setStroke(Math.max(1, Math.round(1f * d)), borderSubtle);
            dhikrBox.setBackground(dbg);
        }
        if (dhikrArabicView != null) dhikrArabicView.setTextColor(themeTextPrimary);
        if (dhikrMeaningView != null) dhikrMeaningView.setTextColor(themeTextSecondary);

        if (selectDhikrLabel != null) selectDhikrLabel.setTextColor(themeAccent);
        if (targetLabel != null) targetLabel.setTextColor(themeGold);

        updatePresetChipStyles();
        updateTargetChipStyles();

        if (resetBtn != null) {
            GradientDrawable rbg = new GradientDrawable();
            rbg.setCornerRadius(12 * d);
            rbg.setColor(surfaceBg);
            rbg.setStroke(Math.max(1, Math.round(1f * d)), borderSubtle);
            resetBtn.setBackground(rbg);
        }
        if (resetIcon != null) resetIcon.setIconColor(themeTextSecondary);
        if (resetTextView != null) resetTextView.setTextColor(themeTextSecondary);

        if (tapCtaBtn != null) {
            GradientDrawable ctaBg = new GradientDrawable(
                    GradientDrawable.Orientation.TL_BR,
                    new int[]{themeAccent, themeGold}
            );
            ctaBg.setCornerRadius(12 * d);
            tapCtaBtn.setBackground(ctaBg);
        }
        if (tapIcon != null) tapIcon.setIconColor(themeAccentContrast);
        if (tapTextView != null) tapTextView.setTextColor(themeAccentContrast);
        if (tapCountView != null) tapCountView.setTextColor(themeAccentContrast);

        if (badge != null) badge.invalidate();
        if (orb != null) orb.invalidate();
    }

    private void applyLocalizedTexts() {
        int layoutDir = isRtlLang(appLang) ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR;
        if (panelContent != null) panelContent.setLayoutDirection(layoutDir);
        if (pTitle != null) pTitle.setText(getLocTitle(appLang));
        if (selectDhikrLabel != null) selectDhikrLabel.setText(getLocSelectDhikr(appLang));
        if (targetLabel != null) targetLabel.setText(getLocTargetLabel(appLang));
        if (customTargetInput != null) customTargetInput.setHint(getLocCustomHint(appLang));
        if (resetTextView != null) resetTextView.setText(getLocReset(appLang));
        if (tapTextView != null) tapTextView.setText(getLocTapNow(appLang));

        for (int i = 0; i < presetChips.size() && i < PRESET_IDS.length; i++) {
            presetChips.get(i).setText(getPresetShortLabel(i, appLang));
        }
        updateDhikrBox();
    }

    private void updateDhikrBox() {
        int idx = indexOfPreset(presetId);
        String arabic = PRESET_ARABIC[idx];
        if (!arabic.isEmpty()) {
            dhikrArabicView.setVisibility(View.VISIBLE);
            dhikrArabicView.setText(arabic);
            if (!"ar".equals(appLang)) {
                dhikrMeaningView.setVisibility(View.VISIBLE);
                dhikrMeaningView.setText(getPresetMeaning(idx, appLang));
                dhikrMeaningView.setTextDirection(isRtlLang(appLang) ? View.TEXT_DIRECTION_RTL : View.TEXT_DIRECTION_LTR);
            } else {
                dhikrMeaningView.setVisibility(View.GONE);
            }
        } else {
            dhikrArabicView.setVisibility(View.GONE);
            dhikrMeaningView.setVisibility(View.VISIBLE);
            dhikrMeaningView.setText("ar".equals(appLang) ? getLocFreeMode(appLang) : getPresetMeaning(0, appLang));
            dhikrMeaningView.setTextDirection(isRtlLang(appLang) ? View.TEXT_DIRECTION_RTL : View.TEXT_DIRECTION_LTR);
        }
    }

    private void updatePresetChipStyles() {
        int borderSubtle = withAlpha(themeTextSecondary, themeIsLight ? 0x28 : 0x26);
        int surfaceBg = withAlpha(themeSurface, themeIsLight ? 0xEB : 0xDD);
        for (int i = 0; i < presetChips.size() && i < PRESET_IDS.length; i++) {
            TextView chip = presetChips.get(i);
            boolean selected = PRESET_IDS[i].equals(presetId);
            GradientDrawable cbg = new GradientDrawable();
            cbg.setCornerRadius(12 * d);
            if (selected) {
                cbg.setColor(withAlpha(themeAccent, 0x2E)); // 0.18 alpha
                cbg.setStroke(Math.max(1, Math.round(1f * d)), themeAccent);
                chip.setTextColor(themeAccent);
            } else {
                cbg.setColor(surfaceBg);
                cbg.setStroke(Math.max(1, Math.round(1f * d)), borderSubtle);
                chip.setTextColor(themeTextSecondary);
            }
            chip.setBackground(cbg);
        }
    }

    private void updateTargetChipStyles() {
        int borderSubtle = withAlpha(themeTextSecondary, themeIsLight ? 0x28 : 0x26);
        int surfaceBg = withAlpha(themeSurface, themeIsLight ? 0xEB : 0xDD);
        for (int i = 0; i < targetChips.size() && i < TARGET_PRESETS.length; i++) {
            TextView chip = targetChips.get(i);
            boolean active = (target == TARGET_PRESETS[i]);
            GradientDrawable cbg = new GradientDrawable();
            cbg.setCornerRadius(12 * d);
            if (active) {
                cbg.setColor(withAlpha(themeGold, 0x33)); // 0.20 alpha
                cbg.setStroke(Math.max(1, Math.round(1f * d)), themeGold);
                chip.setTextColor(themeGold);
            } else {
                cbg.setColor(surfaceBg);
                cbg.setStroke(Math.max(1, Math.round(1f * d)), borderSubtle);
                chip.setTextColor(themeTextSecondary);
            }
            chip.setBackground(cbg);
        }
        if (customTargetInput != null) {
            boolean customActive = !isPresetTarget(target) && target > 0;
            GradientDrawable ibg = new GradientDrawable();
            ibg.setCornerRadius(12 * d);
            ibg.setColor(withAlpha(themeCanvas, themeIsLight ? 0xF8 : 0xE6));
            ibg.setStroke(Math.max(1, Math.round(1f * d)), customActive ? themeGold : borderSubtle);
            customTargetInput.setBackground(ibg);
            customTargetInput.setTextColor(themeTextPrimary);
            customTargetInput.setHintTextColor(themeTextMuted);
        }
    }

    private void updateCounterViews() {
        if (pCount != null) {
            pCount.setText(target > 0 ? (count + " / " + target) : (count + " · ∞"));
        }
        if (tapCountView != null) {
            tapCountView.setText("(" + count + ")");
        }
    }

    private void registerThemeReceiver() {
        if (themeReceiver != null) return;
        themeReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent == null) return;
                String action = intent.getAction();
                if (MainActivity.ACTION_LOCKSCREEN_TASBIH_DISMISSED.equals(action)) {
                    dismissedForCurrentLock = true;
                } else if (MainActivity.ACTION_LOCKSCREEN_PREF_UPDATED.equals(action)) {
                    boolean enabled = isLockscreenEnabled();
                    updateNotification();
                    if (!enabled) {
                        closeLockscreenTasbih();
                        if (root != null && visible) {
                            root.setVisibility(View.VISIBLE);
                        }
                    } else if (visible && isKeyguardLockedNow() && !LockscreenActivity.isCurrentlyVisible()) {
                        if (root != null) root.setVisibility(View.GONE);
                        launchLockscreenTasbih(false);
                    }
                } else if (MainActivity.ACTION_TASBIH_SYNC.equals(action)) {
                    syncCounterFromPrefs();
                    syncOrbPositionFromPrefs(true);
                    updateNotification();
                } else if (HisnAccessibilityService.ACTION_ACCESSIBILITY_STATE_CHANGED.equals(action)) {
                    attachOrReattachOverlayWindow();
                } else {
                    loadThemePalette();
                    applyTheme();
                    applyLocalizedTexts();
                }
            }
        };
        IntentFilter filter = new IntentFilter();
        filter.addAction(MainActivity.ACTION_THEME_UPDATED);
        filter.addAction(MainActivity.ACTION_LOCKSCREEN_PREF_UPDATED);
        filter.addAction(MainActivity.ACTION_LOCKSCREEN_TASBIH_DISMISSED);
        filter.addAction(MainActivity.ACTION_TASBIH_SYNC);
        filter.addAction(HisnAccessibilityService.ACTION_ACCESSIBILITY_STATE_CHANGED);
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(themeReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(themeReceiver, filter);
        }
    }

    private void registerScreenReceiver() {
        if (screenReceiver != null) return;
        screenReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent == null) return;
                String action = intent.getAction();
                if (Intent.ACTION_SCREEN_OFF.equals(action)) {
                    dismissedForCurrentLock = false;
                    if (visible && isLockscreenEnabled()) {
                        if (root != null) root.setVisibility(View.GONE);
                        if (!LockscreenActivity.isCurrentlyVisible()) {
                            launchLockscreenTasbih(false);
                        }
                    }
                } else if (Intent.ACTION_SCREEN_ON.equals(action)) {
                    boolean keyguardLocked = isKeyguardLockedNow();
                    if (visible && isLockscreenEnabled() && keyguardLocked) {
                        if (root != null) root.setVisibility(View.GONE);
                        if (!dismissedForCurrentLock && !LockscreenActivity.isCurrentlyVisible()) {
                            launchLockscreenTasbih(false);
                        }
                    } else if (!keyguardLocked) {
                        if (root != null) {
                            root.setVisibility(visible ? View.VISIBLE : View.GONE);
                        }
                    }
                } else if (Intent.ACTION_USER_PRESENT.equals(action)) {
                    dismissedForCurrentLock = false;
                    closeLockscreenTasbih();
                    syncCounterFromPrefs();
                    syncOrbPositionFromPrefs(true);
                    if (root != null) {
                        root.setVisibility(visible ? View.VISIBLE : View.GONE);
                    }
                    updateNotification();
                }
            }
        };
        IntentFilter filter = new IntentFilter();
        filter.addAction(Intent.ACTION_SCREEN_OFF);
        filter.addAction(Intent.ACTION_SCREEN_ON);
        filter.addAction(Intent.ACTION_USER_PRESENT);
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(screenReceiver, filter, Context.RECEIVER_EXPORTED);
        } else {
            registerReceiver(screenReceiver, filter);
        }
    }

    // Matches Top-Left Circular Settings Button in FloatingTasbihOrb.tsx (w-7 h-7, border-luminous, SlidersHorizontal w-3.5 h-3.5)
    private class BadgeView extends View {
        private final Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Paint iconPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final float density;

        BadgeView(Context c, float density) {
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

            // Draw Lucide SlidersHorizontal (14dp icon centered inside 28dp badge)
            float iconSize = 14f * density;
            float ox = cx - iconSize / 2f;
            float oy = cy - iconSize / 2f;
            float s = iconSize / 24f;
            drawSlidersHorizontal(canvas, ox, oy, s, iconPaint);
        }
    }

    // Matches FloatingTasbihOrb.tsx Orb (64dp sphere, radial highlight 30% 28%, 5dp stroke ring r=26dp, dual outer golden ripples)
    private class OrbView extends View {
        private final Paint dropShadowPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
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

        private static class TapRipple {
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

        OrbView(Context c, float density) {
            super(c);
            this.density = density;

            edgeStrokePaint.setStyle(Paint.Style.STROKE);
            edgeStrokePaint.setStrokeWidth(0.8f * density);

            // Web SVG: viewBox="0 0 64 64", r=26, strokeWidth=5 -> 5dp ring!
            trackPaint.setStyle(Paint.Style.STROKE);
            trackPaint.setStrokeWidth(5f * density);

            progressPaint.setStyle(Paint.Style.STROKE);
            progressPaint.setStrokeWidth(5f * density);
            progressPaint.setStrokeCap(Paint.Cap.ROUND);

            // Web: text-base font-extrabold leading-none tabular-nums (16dp bold)
            countPaint.setTextSize(16f * density);
            countPaint.setTypeface(Typeface.DEFAULT_BOLD);
            countPaint.setTextAlign(Paint.Align.CENTER);
            if (Build.VERSION.SDK_INT >= 21) countPaint.setFontFeatureSettings("tnum");

            // Web: text-[10px] font-bold leading-none tabular-nums (10dp bold)
            targetPaint.setTextSize(10f * density);
            targetPaint.setTypeface(Typeface.DEFAULT_BOLD);
            targetPaint.setTextAlign(Paint.Align.CENTER);
            if (Build.VERSION.SDK_INT >= 21) targetPaint.setFontFeatureSettings("tnum");

            rippleGlowPaint.setStyle(Paint.Style.STROKE);
            rippleCorePaint.setStyle(Paint.Style.STROKE);

            currentSweep = computeTargetSweep();
        }

        private float computeTargetSweep() {
            if (target <= 0) return 360f;
            if (count == 0) return 0f;
            int mod = count % target;
            if (mod == 0) return 360f;
            return (mod / (float) target) * 360f;
        }

        void updateProgressSweep(boolean animate) {
            float targetSweep = computeTargetSweep();
            if (sweepAnimator != null) sweepAnimator.cancel();
            if (!animate) {
                currentSweep = targetSweep;
                invalidate();
                return;
            }
            float startSweep = (targetSweep < currentSweep && count > 0 && target > 0 && (count % target == 1))
                    ? 0f
                    : currentSweep;
            sweepAnimator = ValueAnimator.ofFloat(startSweep, targetSweep);
            sweepAnimator.setDuration(200); // Web: stroke-dashoffset 200ms ease-out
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

        // Matches .tasbih-outer-ripple-1 (700ms accent) + .tasbih-outer-ripple-2 (850ms gold +110ms delay)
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
            float orbR = 32f * density; // 64dp diameter matching w-16 h-16

            // 1. Dual Outer Ripples radiating cleanly outside the 64dp orb
            long now = SystemClock.uptimeMillis();
            Iterator<TapRipple> it = ripples.iterator();
            float startR = orbR + 2f * density; // Web: inset: -4px -> 36dp radius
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

            // 2. Ambient shadow & accent aura matching Web boxShadow
            dropShadowPaint.setShader(new RadialGradient(
                    cx, cy + 4f * density, 40f * density,
                    new int[]{Color.argb(92, 0, 0, 0), Color.TRANSPARENT},
                    new float[]{0.55f, 1f},
                    Shader.TileMode.CLAMP
            ));
            canvas.drawCircle(cx, cy + 4f * density, 40f * density, dropShadowPaint);

            auraPaint.setShader(new RadialGradient(
                    cx, cy, 42f * density,
                    new int[]{withAlpha(themeAccent, 0x42), Color.TRANSPARENT},
                    new float[]{0.45f, 1f},
                    Shader.TileMode.CLAMP
            ));
            canvas.drawCircle(cx, cy, 42f * density, auraPaint);

            // 3. Radial frosted background: circle at 30% 28%, rgba(accent, 0.24) -> surface-strong 74%
            int solidBase = withAlpha(themeSurfaceStrong, themeIsLight ? 0xF2 : 0xEB);
            int highlightTint = blendColors(solidBase, themeAccent, 0.24f);
            float hx = cx - orbR * 0.40f; // 30% of width
            float hy = cy - orbR * 0.44f; // 28% of height
            bgPaint.setShader(new RadialGradient(
                    hx, hy, orbR * 1.48f,
                    new int[]{highlightTint, solidBase},
                    new float[]{0f, 1f},
                    Shader.TileMode.CLAMP
            ));
            canvas.drawCircle(cx, cy, orbR, bgPaint);

            edgeStrokePaint.setColor(withAlpha(themeAccent, themeIsLight ? 0x35 : 0x42));
            canvas.drawCircle(cx, cy, orbR - 0.4f * density, edgeStrokePaint);

            // 4. Progress Ring (radius = 26dp, strokeWidth = 5dp)
            boolean reached = (target > 0 && count > 0 && count % target == 0);
            float ringR = 26f * density;
            trackPaint.setColor(withAlpha(themeAccent, 0x38)); // rgba(accent, 0.22)
            canvas.drawCircle(cx, cy, ringR, trackPaint);

            progressPaint.setColor(reached ? themeGold : themeAccent);
            arcRect.set(cx - ringR, cy - ringR, cx + ringR, cy + ringR);
            if (currentSweep > 0.5f) {
                canvas.drawArc(arcRect, -90f, currentSweep, false, progressPaint);
            }

            // 5. Centered stack: Count (16dp bold) + mt-0.5 (2dp) + Sub-label (10dp bold)
            countPaint.setColor(reached ? themeGold : themeTextPrimary);
            targetPaint.setColor(themeAccent);

            String countStr = String.valueOf(count);
            String targetStr = (target > 0) ? ("/ " + target) : "∞";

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

    // Crisp Lucide Vector Icons matching Web SVG paths
    private static void drawSlidersHorizontal(Canvas c, float ox, float oy, float s, Paint p) {
        // Line 1: (21,4)-(14,4), (10,4)-(3,4), tick (14,2)-(14,6)
        c.drawLine(ox + 21 * s, oy + 4 * s, ox + 14 * s, oy + 4 * s, p);
        c.drawLine(ox + 10 * s, oy + 4 * s, ox + 3 * s, oy + 4 * s, p);
        c.drawLine(ox + 14 * s, oy + 2 * s, ox + 14 * s, oy + 6 * s, p);
        // Line 2: (21,12)-(12,12), (8,12)-(3,12), tick (8,10)-(8,14)
        c.drawLine(ox + 21 * s, oy + 12 * s, ox + 12 * s, oy + 12 * s, p);
        c.drawLine(ox + 8 * s, oy + 12 * s, ox + 3 * s, oy + 12 * s, p);
        c.drawLine(ox + 8 * s, oy + 10 * s, ox + 8 * s, oy + 14 * s, p);
        // Line 3: (21,20)-(16,20), (12,20)-(3,20), tick (16,18)-(16,22)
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
                    // Minimize2: (4,14)-(10,14)-(10,20), (20,10)-(14,10)-(14,4), diagonals (14,10)-(21,3), (3,21)-(10,14)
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
                    // Eye shape + slash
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

    // Flex-wrap container matching CSS `flex flex-wrap gap-1.5`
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

            int childCount = getChildCount();
            for (int i = 0; i < childCount; i++) {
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

            int childCount = getChildCount();
            for (int i = 0; i < childCount; i++) {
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

    private int dp(int val) {
        return Math.round(val * d);
    }

    private static boolean isRtlLang(String lang) {
        return "ar".equals(lang) || "ur".equals(lang);
    }

    private static boolean isPresetTarget(int tg) {
        for (int p : TARGET_PRESETS) {
            if (p == tg) return true;
        }
        return false;
    }

    private static boolean isValidPresetId(String id) {
        for (String p : PRESET_IDS) {
            if (p.equals(id)) return true;
        }
        return false;
    }

    private static int indexOfPreset(String id) {
        for (int i = 0; i < PRESET_IDS.length; i++) {
            if (PRESET_IDS[i].equals(id)) return i;
        }
        return 0;
    }

    private static String getLocTitle(String lang) {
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

    private static String getLocCustomHint(String lang) {
        switch (lang) {
            case "en": return "Custom";
            case "fr": return "Autre";
            case "es": return "Otro";
            case "tr": return "Özel";
            case "ur": return "مخصوص";
            case "id": return "Lain";
            default: return "رقم مخصص";
        }
    }

    private static String getLocReset(String lang) {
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

    private static String getLocFreeMode(String lang) {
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

    private static String getPresetShortLabel(int idx, String lang) {
        switch (idx) {
            case 0: return getLocFreeMode(lang);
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
            case 0:
                if ("fr".equals(lang)) return "Récitez librement toute évocation et appuyez pour compter.";
                if ("es".equals(lang)) return "Recita cualquier recuerdo libremente y pulsa para contar.";
                if ("tr".equals(lang)) return "Dilediğiniz zikri okuyun ve saymak için dokunun.";
                if ("ur".equals(lang)) return "اپنی پسند کا کوئی بھی ذکر پڑھیں اور گنتی کے لیے دبائیں۔";
                if ("id".equals(lang)) return "Baca dzikir apa saja secara bebas dan ketuk untuk menghitung.";
                return "Recite any remembrance freely and tap to count.";
            case 1:
                if ("fr".equals(lang)) return "Gloire à Allah.";
                if ("es".equals(lang)) return "Gloria a Allah.";
                if ("tr".equals(lang)) return "Allah tüm noksanlıklardan münezzehtir.";
                if ("ur".equals(lang)) return "اللہ پاک ہے۔";
                if ("id".equals(lang)) return "Mahasuci Allah.";
                return "Glory be to Allah.";
            case 2:
                if ("fr".equals(lang)) return "Louange à Allah.";
                if ("es".equals(lang)) return "Alabado sea Allah.";
                if ("tr".equals(lang)) return "Hamd Allah’a mahsustur.";
                if ("ur".equals(lang)) return "تمام تعریفیں اللہ کے لیے ہیں۔";
                if ("id".equals(lang)) return "Segala puji bagi Allah.";
                return "All praise is due to Allah.";
            case 3:
                if ("fr".equals(lang)) return "Allah est le Plus Grand.";
                if ("es".equals(lang)) return "Allah es el Más Grande.";
                if ("tr".equals(lang)) return "Allah en büyüktür.";
                if ("ur".equals(lang)) return "اللہ سب سے بڑا ہے۔";
                if ("id".equals(lang)) return "Allah Mahabesar.";
                return "Allah is the Greatest.";
            case 4:
                if ("fr".equals(lang)) return "Il n’y a de divinité digne d’adoration qu’Allah.";
                if ("es".equals(lang)) return "No hay más divinidad que Allah.";
                if ("tr".equals(lang)) return "Allah’tan başka ilah yoktur.";
                if ("ur".equals(lang)) return "اللہ کے سوا کوئی معبود نہیں۔";
                if ("id".equals(lang)) return "Tiada tuhan selain Allah.";
                return "There is no deity worthy of worship except Allah.";
            case 5:
                if ("fr".equals(lang)) return "Je demande pardon à Allah le Tout-Puissant et je me repens à Lui.";
                if ("es".equals(lang)) return "Pido perdón a Allah el Grandioso y me arrepiento ante Él.";
                if ("tr".equals(lang)) return "Yüce Allah’tan bağışlanma diler ve O’na tövbe ederim.";
                if ("ur".equals(lang)) return "میں عظمت والے اللہ سے مغفرت مانگتا ہوں اور توبہ کرتا ہوں۔";
                if ("id".equals(lang)) return "Aku memohon ampun kepada Allah Yang Maha Agung dan bertobat kepada-Nya.";
                return "I seek the forgiveness of Allah, the Almighty, and repent to Him.";
            case 6:
                if ("fr".equals(lang)) return "Ô Allah, accorde Ta grâce et Ta paix à notre Prophète Mouhammad.";
                if ("es".equals(lang)) return "Oh Allah, bendice y concede paz a nuestro Profeta Muhammad.";
                if ("tr".equals(lang)) return "Allah’ım, Peygamberimiz Muhammed’e salat ve selam eyle.";
                if ("ur".equals(lang)) return "اے اللہ! ہمارے نبی محمد ﷺ پر درود و سلام نازل فرما۔";
                if ("id".equals(lang)) return "Ya Allah, limpahkan shalawat dan salam kepada Nabi kami Muhammad.";
                return "O Allah, send blessings and peace upon our Prophet Muhammad.";
            case 7:
                if ("fr".equals(lang)) return "Il n’y a de force ni de puissance qu’en Allah.";
                if ("es".equals(lang)) return "No hay poder ni fuerza sino con Allah.";
                if ("tr".equals(lang)) return "Güç ve kuvvet yalnızca Allah’tandır.";
                if ("ur".equals(lang)) return "اللہ کے سوا کوئی طاقت اور قوت نہیں۔";
                if ("id".equals(lang)) return "Tiada daya dan upaya melainkan dengan Allah.";
                return "There is no might nor power except with Allah.";
            default: return "";
        }
    }

    @Override
    public int onStartCommand(Intent i, int f, int id) {
        loadThemePalette();
        applyTheme();
        applyLocalizedTexts();

        String act = i != null ? i.getAction() : null;
        if ("OPEN_OR_TOGGLE".equals(act)) {
            justCreated = false;
            if (isKeyguardLockedNow() && isLockscreenEnabled()) {
                dismissedForCurrentLock = false;
                if (!visible) setOverlayVisible(true);
                launchLockscreenTasbih(true);
            } else if (!visible) {
                setOverlayVisible(true);
            } else {
                setOverlayVisible(false);
            }
        } else if ("SYNC_LOCK_STATE".equals(act)) {
            justCreated = false;
            syncCounterFromPrefs();
        } else if ("TOGGLE".equals(act)) {
            if (justCreated) {
                justCreated = false;
                setOverlayVisible(true);
            } else {
                setOverlayVisible(!visible);
            }
        } else if ("TOGGLE_ON".equals(act)) {
            justCreated = false;
            setOverlayVisible(true);
        } else if ("TOGGLE_OFF".equals(act)) {
            justCreated = false;
            setOverlayVisible(false);
        } else if ("TAP".equals(act)) {
            justCreated = false;
            recordTap();
        } else if ("RESET".equals(act)) {
            justCreated = false;
            count = 0;
            if (prefs != null) {
                prefs.edit().putInt("floating_count", 0).apply();
            }
            updateCounterViews();
            if (orb != null) {
                orb.updateProgressSweep(true);
                orb.triggerTapRipples();
            }
            updateNotification();
            updateTileState();
        } else if ("STOP_SERVICE".equals(act)) {
            justCreated = false;
            setOverlayVisible(false);
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        } else {
            justCreated = false;
            setOverlayVisible(true);
        }

        updateNotification();
        updateTileState();
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        overlayShowing = false;
        serviceRunning = false;
        setOverlayVisible(false);
        if (themeReceiver != null) {
            try {
                unregisterReceiver(themeReceiver);
            } catch (Exception ignored) {
            }
            themeReceiver = null;
        }
        if (screenReceiver != null) {
            try {
                unregisterReceiver(screenReceiver);
            } catch (Exception ignored) {
            }
            screenReceiver = null;
        }
        super.onDestroy();
        if (root != null && wm != null && root.isAttachedToWindow()) {
            try {
                wm.removeView(root);
            } catch (Exception ignored) {
            }
        }
    }
}
