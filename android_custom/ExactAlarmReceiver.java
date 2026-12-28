package com.hisn.muslim.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.PowerManager;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.text.TextUtils;

public class ExactAlarmReceiver extends BroadcastReceiver {
    private static final Object RECEIVER_LOCK = new Object();
    private static long lastFiredAtMs = 0L;
    private static String lastFiredKey = "";

    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (ctx == null || intent == null) return;
        SharedPreferences prefs = ctx.getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE);
        boolean vibrateEnabled = prefs.getBoolean("vibration_enabled", true);

        String savedTemplate = prefs.getString("popup_template", "frosted-mist");
        String savedAnim = prefs.getString("popup_animation", "slide-top");
        String savedLang = prefs.getString("popup_lang", "ar");
        String savedColorTheme = prefs.getString("popup_color_theme", "theme");
        String savedIconStyle = prefs.getString("popup_icon_style", "bell");

        String template = !TextUtils.isEmpty(intent.getStringExtra("template"))
                ? intent.getStringExtra("template") : savedTemplate;
        String animation = !TextUtils.isEmpty(intent.getStringExtra("animation"))
                ? intent.getStringExtra("animation") : savedAnim;
        String lang = !TextUtils.isEmpty(intent.getStringExtra("lang"))
                ? intent.getStringExtra("lang") : savedLang;
        String title = !TextUtils.isEmpty(intent.getStringExtra("title"))
                ? intent.getStringExtra("title") : "ذكر وتنبيه";
        String body = !TextUtils.isEmpty(intent.getStringExtra("body"))
                ? intent.getStringExtra("body")
                : "سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.";
        int target = intent.getIntExtra("target", 5);
        if (target <= 0) target = 5;

        String eventKey = title + "|" + body;
        long nowMs = SystemClock.elapsedRealtime();
        boolean dropAsExactDuplicate = false;
        boolean routeSilentlyBecauseConcurrent = false;

        synchronized (RECEIVER_LOCK) {
            if (lastFiredAtMs > 0L) {
                long elapsed = nowMs - lastFiredAtMs;
                if (elapsed < 3500L && eventKey.equals(lastFiredKey)) {
                    dropAsExactDuplicate = true;
                } else if (elapsed < 4000L) {
                    routeSilentlyBecauseConcurrent = true;
                }
            }
            if (!dropAsExactDuplicate && !routeSilentlyBecauseConcurrent) {
                lastFiredAtMs = nowMs;
                lastFiredKey = eventKey;
            }
        }

        if (dropAsExactDuplicate) {
            return;
        }

        if (routeSilentlyBecauseConcurrent || FloatingCapsuleService.isInteractiveSessionActive()) {
            FloatingCapsuleService.postSilentReminderToShade(
                    ctx,
                    template,
                    animation,
                    title,
                    body,
                    target,
                    lang
            );
            return;
        }

        // Wake screen if off so popup appears immediately
        try {
            PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                PowerManager.WakeLock wakeLock = pm.newWakeLock(
                        PowerManager.FULL_WAKE_LOCK |
                        PowerManager.ACQUIRE_CAUSES_WAKEUP |
                        PowerManager.ON_AFTER_RELEASE,
                        "HisnMuslim:ExactAlarmWakeLock"
                );
                wakeLock.acquire(10000L);
            }
        } catch (Exception ignored) {}

        boolean hasOverlay = Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(ctx);

        vibratePulse(ctx, vibrateEnabled, 24);
        String dedicatedSoundId = intent.getStringExtra("soundId");
        if (!TextUtils.isEmpty(dedicatedSoundId)) {
            AlertSoundPlayer.playSound(ctx, dedicatedSoundId);
        } else {
            AlertSoundPlayer.playConfigured(ctx);
        }

        if (hasOverlay) {
            Intent s = new Intent(ctx, FloatingCapsuleService.class);
            s.putExtra("template", template);
            s.putExtra("animation", animation);
            s.putExtra("colorTheme", savedColorTheme);
            s.putExtra("iconStyle", savedIconStyle);
            s.putExtra("title", title);
            s.putExtra("body", body);
            s.putExtra("target", target);
            s.putExtra("lang", lang);
            if (!TextUtils.isEmpty(dedicatedSoundId)) {
                s.putExtra("soundId", dedicatedSoundId);
            }
            s.putExtra("soundHandled", true);

            boolean batteryExempt = false;
            if (Build.VERSION.SDK_INT >= 23) {
                try {
                    PowerManager pmCheck = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
                    batteryExempt = pmCheck != null && pmCheck.isIgnoringBatteryOptimizations(ctx.getPackageName());
                } catch (Exception ignored) {
                }
            }

            try {
                if (Build.VERSION.SDK_INT < 26 || batteryExempt) {
                    s.putExtra("requireForeground", false);
                    ctx.startService(s);
                } else {
                    s.putExtra("requireForeground", true);
                    ctx.startForegroundService(s);
                }
            } catch (Exception fallbackEx) {
                try {
                    if (Build.VERSION.SDK_INT >= 26) {
                        s.putExtra("requireForeground", true);
                        ctx.startForegroundService(s);
                    }
                } catch (Exception ignored) {
                }
            }
        } else {
            FloatingCapsuleService.postSilentReminderToShade(
                    ctx,
                    template,
                    animation,
                    title,
                    body,
                    target,
                    lang
            );
        }
    }

    private void vibratePulse(Context ctx, boolean enabled, int ms) {
        if (!enabled) return;
        try {
            Vibrator vb = (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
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
}
