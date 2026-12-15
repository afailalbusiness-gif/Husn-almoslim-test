package com.hisn.muslim.app;

import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.IBinder;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.service.quicksettings.TileService;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * Floating Tasbih overlay service rendered without any persistent app notification.
 * Maintains live visibility and count sync with MainActivity and Quick Settings Tile.
 */
public class FloatingTasbihService extends Service {
    private static final String PREFS_NAME = MainActivity.PREFS_NAME;
    private static volatile boolean serviceRunning = false;
    private static volatile boolean currentlyActive = false;

    private WindowManager wm;
    private View floatingView;
    private WindowManager.LayoutParams windowParams;
    private TextView tvCount;
    private TextView tvDhikr;
    private BroadcastReceiver themeReceiver;

    private int currentCount = 0;
    private int targetCount = 33;
    private String activeDhikr = "سُبْحَانَ اللَّهِ";
    private boolean vibrationEnabled = true;

    private int windowX = 60;
    private int windowY = 260;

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
        loadPreferences();
        registerThemeReceiver();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        serviceRunning = true;
        loadPreferences();

        String action = intent != null ? intent.getAction() : null;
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

        showOrRefreshFloatingWidget();
        setVisibleState(true);
        return START_STICKY;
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
        removeFloatingWidget();
        setVisibleState(false);
        stopSelf();
    }

    private void loadPreferences() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        currentCount = prefs.getInt("floating_count", prefs.getInt("floating_tasbih_count", 0));
        targetCount = prefs.getInt("floating_tasbih_target", 33);
        String dhikr = prefs.getString("floating_tasbih_dhikr", "سُبْحَانَ اللَّهِ");
        if (dhikr != null && !dhikr.trim().isEmpty()) {
            activeDhikr = dhikr;
        }
        vibrationEnabled = prefs.getBoolean("vibration_enabled", true);
        windowX = prefs.getInt("floating_tasbih_x", 60);
        windowY = prefs.getInt("floating_tasbih_y", 260);
    }

    private void savePreferences() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        prefs.edit()
                .putInt("floating_count", currentCount)
                .putInt("floating_tasbih_count", currentCount)
                .putInt("floating_tasbih_target", targetCount)
                .putString("floating_tasbih_dhikr", activeDhikr)
                .putInt("floating_tasbih_x", windowX)
                .putInt("floating_tasbih_y", windowY)
                .apply();
    }

    private void registerThemeReceiver() {
        if (themeReceiver != null) return;
        themeReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (floatingView != null && currentlyActive) {
                    removeFloatingWidget();
                    showOrRefreshFloatingWidget();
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

    private void showOrRefreshFloatingWidget() {
        if (floatingView != null) {
            if (tvCount != null) {
                tvCount.setText(String.valueOf(currentCount));
            }
            if (tvDhikr != null) {
                tvDhikr.setText(activeDhikr);
            }
            return;
        }

        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        if (wm == null) return;

        float d = getResources().getDisplayMetrics().density;
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        boolean isLight = prefs.getBoolean("theme_is_light", false);
        int surfaceColor = parseHexSafe(
                prefs.getString("theme_surface_strong", isLight ? "#F8FAFC" : "#121821"),
                isLight ? Color.parseColor("#F8FAFC") : Color.parseColor("#121821")
        );
        int primaryText = parseHexSafe(
                prefs.getString("theme_text_primary", isLight ? "#0F172A" : "#FAFAFA"),
                isLight ? Color.parseColor("#0F172A") : Color.parseColor("#FAFAFA")
        );
        int secondaryText = parseHexSafe(
                prefs.getString("theme_text_secondary", isLight ? "#475569" : "#94A3B8"),
                isLight ? Color.parseColor("#475569") : Color.parseColor("#94A3B8")
        );
        int accentColor = parseHexSafe(prefs.getString("theme_accent", "#F59E0B"), Color.parseColor("#F59E0B"));
        int goldColor = parseHexSafe(prefs.getString("theme_gold", "#FBBF24"), Color.parseColor("#FBBF24"));

        LinearLayout rootLayout = new LinearLayout(this);
        rootLayout.setOrientation(LinearLayout.VERTICAL);
        rootLayout.setGravity(Gravity.CENTER);
        int padH = Math.round(14 * d);
        int padV = Math.round(10 * d);
        rootLayout.setPadding(padH, padV, padH, padV);

        GradientDrawable bg = new GradientDrawable();
        bg.setShape(GradientDrawable.RECTANGLE);
        bg.setCornerRadius(24f * d);
        bg.setColor(Color.argb(238, Color.red(surfaceColor), Color.green(surfaceColor), Color.blue(surfaceColor)));
        bg.setStroke(Math.max(2, Math.round(1.4f * d)), Color.argb(140, Color.red(goldColor), Color.green(goldColor), Color.blue(goldColor)));
        rootLayout.setBackground(bg);

        LinearLayout headerRow = new LinearLayout(this);
        headerRow.setOrientation(LinearLayout.HORIZONTAL);
        headerRow.setGravity(Gravity.CENTER_VERTICAL);

        TextView closeBtn = new TextView(this);
        closeBtn.setText("×");
        closeBtn.setTextColor(secondaryText);
        closeBtn.setTextSize(15f);
        closeBtn.setTypeface(null, Typeface.BOLD);
        closeBtn.setGravity(Gravity.CENTER);
        closeBtn.setPadding(Math.round(6 * d), 0, Math.round(6 * d), 0);
        closeBtn.setOnClickListener(v -> hideAndStop());
        headerRow.addView(closeBtn);

        tvDhikr = new TextView(this);
        tvDhikr.setText(activeDhikr);
        tvDhikr.setTextColor(accentColor);
        tvDhikr.setTextSize(12f);
        tvDhikr.setTypeface(null, Typeface.BOLD);
        tvDhikr.setGravity(Gravity.CENTER);
        tvDhikr.setPadding(Math.round(4 * d), 0, Math.round(4 * d), 0);
        headerRow.addView(tvDhikr);

        rootLayout.addView(headerRow);

        tvCount = new TextView(this);
        tvCount.setText(String.valueOf(currentCount));
        tvCount.setTextColor(primaryText);
        tvCount.setTextSize(24f);
        tvCount.setTypeface(null, Typeface.BOLD);
        tvCount.setGravity(Gravity.CENTER);
        rootLayout.addView(tvCount);

        TextView targetLabel = new TextView(this);
        targetLabel.setText(targetCount > 0 ? ("/ " + targetCount) : "∞");
        targetLabel.setTextColor(secondaryText);
        targetLabel.setTextSize(10.5f);
        targetLabel.setGravity(Gravity.CENTER);
        rootLayout.addView(targetLabel);

        int layoutFlag = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;

        windowParams = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.WRAP_CONTENT,
                layoutFlag,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT
        );
        windowParams.gravity = Gravity.TOP | Gravity.START;
        windowParams.x = windowX;
        windowParams.y = windowY;

        rootLayout.setOnTouchListener(new View.OnTouchListener() {
            private int initialX;
            private int initialY;
            private float initialTouchX;
            private float initialTouchY;
            private boolean isMoved = false;

            @Override
            public boolean onTouch(View v, MotionEvent event) {
                switch (event.getAction()) {
                    case MotionEvent.ACTION_DOWN:
                        initialX = windowParams.x;
                        initialY = windowParams.y;
                        initialTouchX = event.getRawX();
                        initialTouchY = event.getRawY();
                        isMoved = false;
                        return true;
                    case MotionEvent.ACTION_MOVE:
                        int deltaX = (int) (event.getRawX() - initialTouchX);
                        int deltaY = (int) (event.getRawY() - initialTouchY);
                        if (Math.abs(deltaX) > 10 || Math.abs(deltaY) > 10) {
                            isMoved = true;
                        }
                        windowParams.x = initialX + deltaX;
                        windowParams.y = initialY + deltaY;
                        windowX = windowParams.x;
                        windowY = windowParams.y;
                        try {
                            wm.updateViewLayout(floatingView, windowParams);
                        } catch (Exception ignored) {
                        }
                        return true;
                    case MotionEvent.ACTION_UP:
                        savePreferences();
                        if (!isMoved) {
                            performTasbihClick();
                        }
                        return true;
                }
                return false;
            }
        });

        floatingView = rootLayout;
        try {
            wm.addView(floatingView, windowParams);
        } catch (Exception ignored) {
            floatingView = null;
        }
    }

    private void performTasbihClick() {
        currentCount++;
        boolean completedRound = targetCount > 0 && currentCount >= targetCount;
        if (targetCount > 0 && currentCount > targetCount) {
            currentCount = 1;
            completedRound = false;
        }
        if (tvCount != null) {
            tvCount.setText(String.valueOf(currentCount));
        }

        synchronized (MainActivity.SYNC_LOCK) {
            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
            int pendingCount = prefs.getInt("pending_sync_count", 0) + 1;
            int pendingSessions = prefs.getInt("pending_completed_sessions", 0) + (completedRound ? 1 : 0);
            prefs.edit()
                    .putInt("floating_count", currentCount)
                    .putInt("floating_tasbih_count", currentCount)
                    .putInt("pending_sync_count", pendingCount)
                    .putInt("pending_completed_sessions", pendingSessions)
                    .commit();
        }

        if (vibrationEnabled) {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v != null) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        v.vibrate(VibrationEffect.createOneShot(completedRound ? 60 : 32, VibrationEffect.DEFAULT_AMPLITUDE));
                    } else {
                        v.vibrate(completedRound ? 60 : 32);
                    }
                }
            } catch (Exception ignored) {
            }
        }

        Intent syncIntent = new Intent(MainActivity.ACTION_TASBIH_SYNC);
        syncIntent.setPackage(getPackageName());
        sendBroadcast(syncIntent);

        if (Build.VERSION.SDK_INT >= 24) {
            try {
                TileService.requestListeningState(this, new ComponentName(this, TasbihTileService.class));
            } catch (Exception ignored) {
            }
        }
    }

    private void removeFloatingWidget() {
        if (floatingView != null && wm != null) {
            try {
                wm.removeView(floatingView);
            } catch (Exception ignored) {
            }
        }
        floatingView = null;
        tvCount = null;
        tvDhikr = null;
    }

    @Override
    public void onDestroy() {
        serviceRunning = false;
        currentlyActive = false;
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

        if (Build.VERSION.SDK_INT >= 24) {
            try {
                TileService.requestListeningState(this, new ComponentName(this, TasbihTileService.class));
            } catch (Exception ignored) {
            }
        }
        super.onDestroy();
    }
}
