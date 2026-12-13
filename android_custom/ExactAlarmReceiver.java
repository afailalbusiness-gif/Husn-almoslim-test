package com.hisn.muslim.app;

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
    private static final String NOTIF_CHANNEL_ID = "hisn_dhikr_reminders_channel_v2";

    @Override
    public void onReceive(Context ctx, Intent intent) {
        if (ctx == null || intent == null) return;
        SharedPreferences prefs = ctx.getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE);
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

        PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
        boolean isInteractive = pm == null || (Build.VERSION.SDK_INT >= 20
                ? pm.isInteractive()
                : pm.isScreenOn());

        boolean hasOverlay = Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(ctx);

        vibratePulse(ctx, vibrateEnabled, 24);
        AlertSoundPlayer.playConfigured(ctx);

        if (isInteractive && hasOverlay) {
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
        }

        // Always post notification so user sees it in notification drawer even if screen was off
        int notifId = 8800 + Math.abs((title + body).hashCode() % 400);
        postReminderNotification(ctx, notifId, title, body);
    }

    private void postReminderNotification(Context ctx, int notifId, String title, String body) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(
                    NOTIF_CHANNEL_ID,
                    "تنبيهات وأذكار حِصْنُ الْمُسْلِمِ",
                    NotificationManager.IMPORTANCE_HIGH
            );
            ch.setDescription("إرسال التنبيهات والأذكار المجدولة والسنن الرواتب في أوقاتها");
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            ch.enableLights(true);
            ch.enableVibration(false);
            nm.createNotificationChannel(ch);
        }

        Intent openAppIntent = new Intent(ctx, MainActivity.class);
        openAppIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(
                ctx,
                notifId,
                openAppIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(ctx, NOTIF_CHANNEL_ID)
                : new Notification.Builder(ctx);

        b.setSmallIcon(R.drawable.ic_tasbih_tile)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setAutoCancel(true)
                .setContentIntent(pi);

        if (Build.VERSION.SDK_INT >= 21) {
            b.setPriority(Notification.PRIORITY_HIGH);
            b.setVisibility(Notification.VISIBILITY_PUBLIC);
        }

        try {
            nm.notify(notifId, b.build());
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
