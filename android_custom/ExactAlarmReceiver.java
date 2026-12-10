package com.hisn.muslim.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.provider.Settings;

public class ExactAlarmReceiver extends BroadcastReceiver {
    public void onReceive(Context ctx, Intent intent) {
        String title = intent.getStringExtra("title");
        if (Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(ctx)) {
            Intent s = new Intent(ctx, FloatingCapsuleService.class);
            s.putExtra("title", title);
            ctx.startService(s);
        }
    }
}
