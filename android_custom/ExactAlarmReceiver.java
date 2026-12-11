package com.hisn.muslim.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.provider.Settings;

public class ExactAlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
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
