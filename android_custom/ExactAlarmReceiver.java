package com.hisn.muslim.app;

import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.text.TextUtils;

public class ExactAlarmReceiver extends BroadcastReceiver {
    private static final String LOCKSCREEN_CHANNEL_ID = "hisn_lockscreen_alerts_v1";
    private static final String QUIET_CHANNEL_ID = "hisn_popup_alerts_quiet_v1";

    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (ctx == null || intent == null) return;
        SharedPreferences prefs = ctx.getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE);
        boolean showOnLock = prefs.getBoolean("hisn_show_on_lockscreen_v1", true);
        boolean vibrateEnabled = prefs.getBoolean("vibration_enabled", true);

        String savedTemplate = prefs.getString("popup_template", "dynamic-island");
        String savedAnim = prefs.getString("popup_animation", "slide-top");
        String savedLang = prefs.getString("popup_lang", "ar");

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

        KeyguardManager km = (KeyguardManager) ctx.getSystemService(Context.KEYGUARD_SERVICE);
        PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);

        boolean isLocked = km != null && (km.isKeyguardLocked()
                || (Build.VERSION.SDK_INT >= 22 && km.isDeviceLocked()));
        boolean isInteractive = pm == null || (Build.VERSION.SDK_INT >= 20
                ? pm.isInteractive()
                : pm.isScreenOn());

        if (isLocked || !isInteractive) {
            int notifId = 8800 + Math.abs((title + body).hashCode() % 400);
            if (showOnLock) {
                wakeDeviceScreen(pm);
                vibratePulse(ctx, vibrateEnabled, 26);
                AlertSoundPlayer.playConfigured(ctx);

                Intent lockIntent = buildLockscreenDhikrIntent(ctx, title, body, target, lang, notifId, true, false);
                postFullScreenLockAlert(ctx, notifId, title, body, lockIntent);

                // Also start activity directly when BAL exemption exists (e.g. SYSTEM_ALERT_WINDOW / < Android 10)
                if (Build.VERSION.SDK_INT < 29 || Settings.canDrawOverlays(ctx)) {
                    try {
                        ctx.startActivity(lockIntent);
                    } catch (Exception ignored) {
                    }
                }
            } else {
                postQuietNotification(ctx, notifId, title, body,
                        buildLockscreenDhikrIntent(ctx, title, body, target, lang, notifId, false, true));
            }
            return;
        }

        if (Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(ctx)) {
            Intent s = new Intent(ctx, FloatingCapsuleService.class);
            s.putExtra("template", template);
            s.putExtra("animation", animation);
            s.putExtra("title", title);
            s.putExtra("body", body);
            s.putExtra("target", target);
            s.putExtra("lang", lang);
            try {
                if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(s);
                else ctx.startService(s);
            } catch (Exception ignored) {
            }
        } else {
            int notifId = 8800 + Math.abs((title + body).hashCode() % 400);
            vibratePulse(ctx, vibrateEnabled, 24);
            AlertSoundPlayer.playConfigured(ctx);
            Intent openIntent = buildLockscreenDhikrIntent(ctx, title, body, target, lang, notifId, false, true);
            postFullScreenLockAlert(ctx, notifId, title, body, openIntent);
        }
    }

    private Intent buildLockscreenDhikrIntent(
            Context ctx,
            String title,
            String body,
            int target,
            String lang,
            int notifId,
            boolean wakeScreen,
            boolean playAudio
    ) {
        Intent lockIntent = new Intent(ctx, LockscreenActivity.class);
        lockIntent.setAction("com.hisn.muslim.app.ACTION_LOCKSCREEN_DHIKR");
        lockIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                | Intent.FLAG_ACTIVITY_SINGLE_TOP
                | Intent.FLAG_ACTIVITY_CLEAR_TOP
                | Intent.FLAG_ACTIVITY_NO_USER_ACTION);
        lockIntent.putExtra("mode", "dhikr");
        lockIntent.putExtra("wakeScreen", wakeScreen);
        lockIntent.putExtra("playAudio", playAudio);
        lockIntent.putExtra("title", title);
        lockIntent.putExtra("body", body);
        lockIntent.putExtra("target", target);
        lockIntent.putExtra("lang", lang);
        lockIntent.putExtra("notifId", notifId);
        return lockIntent;
    }

    private void postFullScreenLockAlert(Context ctx, int notifId, String title, String body, Intent lockIntent) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(
                    LOCKSCREEN_CHANNEL_ID,
                    "تنبيهات الأذكار فوق شاشة القفل",
                    NotificationManager.IMPORTANCE_HIGH
            );
            ch.setDescription("عرض بطاقة الذكر التفاعلية فوق شاشة القفل وإضاءة الشاشة تلقائياً");
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            ch.setSound(null, null);
            ch.enableVibration(false);
            ch.setBypassDnd(true);
            nm.createNotificationChannel(ch);
        }

        PendingIntent fullScreenPi = PendingIntent.getActivity(
                ctx,
                notifId,
                lockIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(ctx, LOCKSCREEN_CHANNEL_ID)
                : new Notification.Builder(ctx);

        b.setSmallIcon(R.drawable.ic_tasbih_tile)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setAutoCancel(true)
                .setContentIntent(fullScreenPi)
                .setFullScreenIntent(fullScreenPi, true);

        if (Build.VERSION.SDK_INT >= 21) {
            b.setCategory(Notification.CATEGORY_ALARM);
            b.setVisibility(Notification.VISIBILITY_PUBLIC);
            b.setPriority(Notification.PRIORITY_HIGH);
        }

        try {
            nm.notify(notifId, b.build());
        } catch (Exception ignored) {
        }
    }

    private void postQuietNotification(Context ctx, int notifId, String title, String body, Intent openIntent) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(
                    QUIET_CHANNEL_ID,
                    "تنبيهات الأذكار الصامتة",
                    NotificationManager.IMPORTANCE_DEFAULT
            );
            ch.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
            ch.setSound(null, null);
            ch.enableVibration(false);
            nm.createNotificationChannel(ch);
        }

        PendingIntent pi = PendingIntent.getActivity(
                ctx,
                notifId,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(ctx, QUIET_CHANNEL_ID)
                : new Notification.Builder(ctx);

        b.setSmallIcon(R.drawable.ic_tasbih_tile)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setAutoCancel(true)
                .setContentIntent(pi);

        if (Build.VERSION.SDK_INT >= 21) {
            b.setVisibility(Notification.VISIBILITY_PRIVATE);
        }

        try {
            nm.notify(notifId, b.build());
        } catch (Exception ignored) {
        }
    }

    @SuppressWarnings("deprecation")
    private void wakeDeviceScreen(PowerManager pm) {
        if (pm == null) return;
        try {
            PowerManager.WakeLock wakeLock = pm.newWakeLock(
                    PowerManager.FULL_WAKE_LOCK
                            | PowerManager.ACQUIRE_CAUSES_WAKEUP
                            | PowerManager.ON_AFTER_RELEASE,
                    "HisnMuslim:AlarmWakeLock"
            );
            wakeLock.acquire(12000L);
        } catch (Exception ignored) {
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
