package com.hisn.muslim.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        }

        getBridge().getWebView().addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void launchTasbih() {
                if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(MainActivity.this)) {
                    startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
                    return;
                }
                startService(new Intent(MainActivity.this, FloatingTasbihService.class));
            }

            @JavascriptInterface
            public void showCapsule(String title) {
                showStyledPopup("capsule", title, "", 0);
            }

            @JavascriptInterface
            public void showStyledPopup(String template, String title, String body, int target) {
                if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(MainActivity.this)) {
                    startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
                    return;
                }
                Intent i = new Intent(MainActivity.this, FloatingCapsuleService.class);
                i.putExtra("template", template);
                i.putExtra("title", title);
                i.putExtra("body", body);
                i.putExtra("target", target);
                startService(i);
            }

            @JavascriptInterface
            public void requestExactAlarm() {
                if (Build.VERSION.SDK_INT >= 31) {
                    AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                    if (am != null && !am.canScheduleExactAlarms()) {
                        startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName())));
                    }
                }
            }

            @JavascriptInterface
            public void scheduleExactCapsule(int id, long triggerAtMillis, String title) {
                scheduleExactPopup(id, triggerAtMillis, "capsule", title, "", 0);
            }

            @JavascriptInterface
            public void scheduleExactPopup(int id, long triggerAtMillis, String template, String title, String body, int target) {
                AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                if (am == null) return;
                Intent i = new Intent(MainActivity.this, ExactAlarmReceiver.class);
                i.putExtra("template", template);
                i.putExtra("title", title);
                i.putExtra("body", body);
                i.putExtra("target", target);
                PendingIntent pi = PendingIntent.getBroadcast(MainActivity.this, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
                } else if (Build.VERSION.SDK_INT >= 23) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
                } else {
                    am.setExact(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
                }
            }
        }, "HisnNative");
    }
}
