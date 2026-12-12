package com.hisn.muslim.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

public class ExactAlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        SharedPreferences prefs = ctx.getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE);
        boolean showOnLock = prefs.getBoolean("hisn_show_on_lockscreen_v1", true);

        if (showOnLock) {
            try {
                PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    PowerManager.WakeLock wakeLock = pm.newWakeLock(
                            PowerManager.FULL_WAKE_LOCK |
                            PowerManager.ACQUIRE_CAUSES_WAKEUP |
                            PowerManager.ON_AFTER_RELEASE,
                            "HisnMuslim:AlarmWakeLock"
                    );
                    wakeLock.acquire(10000L);
                }
            } catch (Exception ignored) {}
        }

        if (Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(ctx)) {
            Intent s = new Intent(ctx, FloatingCapsuleService.class);
            s.putExtra("template", intent.getStringExtra("template"));
            s.putExtra("animation", intent.getStringExtra("animation"));
            s.putExtra("title", intent.getStringExtra("title"));
            s.putExtra("body", intent.getStringExtra("body"));
            s.putExtra("target", intent.getIntExtra("target", 0));
            s.putExtra("lang", intent.getStringExtra("lang"));
            if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(s);
            else ctx.startService(s);
        }
    }
}
