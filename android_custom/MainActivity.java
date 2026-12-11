package com.hisn.muslim.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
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
                    Toast.makeText(MainActivity.this, "اختر (حِصْنُ الْمُسْلِمِ) وفعّل الظهور فوق التطبيقات", Toast.LENGTH_LONG).show();
                    startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
                    return;
                }
                Intent i = new Intent(MainActivity.this, FloatingTasbihService.class);
                if (Build.VERSION.SDK_INT >= 26) startForegroundService(i);
                else startService(i);
            }

            @JavascriptInterface
            public void setPopupConfig(String template, String animation) {
                setPopupConfig(template, animation, null);
            }

            @JavascriptInterface
            public void setPopupConfig(String template, String animation, String lang) {
                SharedPreferences prefs = getSharedPreferences("hisn_floating_prefs", MODE_PRIVATE);
                SharedPreferences.Editor editor = prefs.edit()
                        .putString("popup_template", template != null ? template : "dynamic-island")
                        .putString("popup_animation", animation != null ? animation : "slide-top");
                if (lang != null && !lang.trim().isEmpty()) {
                    editor.putString("popup_lang", lang.trim());
                }
                editor.apply();
            }

            @JavascriptInterface
            public int consumePendingTasbih() {
                synchronized (MainActivity.this) {
                    SharedPreferences prefs = getSharedPreferences("hisn_floating_prefs", MODE_PRIVATE);
                    int pending = prefs.getInt("pending_sync_count", 0);
                    if (pending > 0) {
                        prefs.edit().putInt("pending_sync_count", 0).commit();
                    }
                    return pending;
                }
            }

            @JavascriptInterface
            public void showCapsule(String title) {
                SharedPreferences prefs = getSharedPreferences("hisn_floating_prefs", MODE_PRIVATE);
                String lang = prefs.getString("popup_lang", "ar");
                showStyledPopup("dynamic-island", title, "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ", 10, lang);
            }

            @JavascriptInterface
            public void showStyledPopup(String template, String title, String body, int target) {
                SharedPreferences prefs = getSharedPreferences("hisn_floating_prefs", MODE_PRIVATE);
                String lang = prefs.getString("popup_lang", "ar");
                showStyledPopup(template, title, body, target, lang);
            }

            @JavascriptInterface
            public void showStyledPopup(String template, String title, String body, int target, String lang) {
                if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(MainActivity.this)) {
                    Toast.makeText(MainActivity.this, "اختر (حِصْنُ الْمُسْلِمِ) وفعّل الظهور فوق التطبيقات", Toast.LENGTH_LONG).show();
                    startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
                    return;
                }
                SharedPreferences prefs = getSharedPreferences("hisn_floating_prefs", MODE_PRIVATE);
                String anim = prefs.getString("popup_animation", "slide-top");
                String resolvedLang = (lang != null && !lang.trim().isEmpty())
                        ? lang.trim()
                        : prefs.getString("popup_lang", "ar");
                prefs.edit().putString("popup_lang", resolvedLang).apply();

                Intent i = new Intent(MainActivity.this, FloatingCapsuleService.class);
                i.putExtra("template", template);
                i.putExtra("animation", anim);
                i.putExtra("title", title);
                i.putExtra("body", body);
                i.putExtra("target", target);
                i.putExtra("lang", resolvedLang);
                if (Build.VERSION.SDK_INT >= 26) startForegroundService(i);
                else startService(i);
            }

            @JavascriptInterface
            public void requestExactAlarm() {
                runOnUiThread(() -> {
                    if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                        requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 101);
                    }
                    if (Build.VERSION.SDK_INT >= 31) {
                        AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                        if (am != null && !am.canScheduleExactAlarms()) {
                            startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName())));
                            return;
                        }
                    }
                    Toast.makeText(MainActivity.this, "المنبهات الدقيقة والإشعارات مفعّلة ✓", Toast.LENGTH_SHORT).show();
                });
            }

            @JavascriptInterface
            public void scheduleExactCapsule(int id, long triggerAtMillis, String title) {
                SharedPreferences prefs = getSharedPreferences("hisn_floating_prefs", MODE_PRIVATE);
                String lang = prefs.getString("popup_lang", "ar");
                scheduleExactPopup(id, triggerAtMillis, "dynamic-island", title, "", 0, lang);
            }

            @JavascriptInterface
            public void scheduleExactPopup(int id, long triggerAtMillis, String template, String title, String body, int target) {
                SharedPreferences prefs = getSharedPreferences("hisn_floating_prefs", MODE_PRIVATE);
                String lang = prefs.getString("popup_lang", "ar");
                scheduleExactPopup(id, triggerAtMillis, template, title, body, target, lang);
            }

            @JavascriptInterface
            public void scheduleExactPopup(int id, long triggerAtMillis, String template, String title, String body, int target, String lang) {
                AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                if (am == null) return;
                SharedPreferences prefs = getSharedPreferences("hisn_floating_prefs", MODE_PRIVATE);
                String anim = prefs.getString("popup_animation", "slide-top");
                String resolvedLang = (lang != null && !lang.trim().isEmpty())
                        ? lang.trim()
                        : prefs.getString("popup_lang", "ar");

                Intent i = new Intent(MainActivity.this, ExactAlarmReceiver.class);
                i.putExtra("template", template);
                i.putExtra("animation", anim);
                i.putExtra("title", title);
                i.putExtra("body", body);
                i.putExtra("target", target);
                i.putExtra("lang", resolvedLang);
                PendingIntent pi = PendingIntent.getBroadcast(MainActivity.this, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
                if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
                else if (Build.VERSION.SDK_INT >= 23) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
                else am.setExact(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
            }
        }, "HisnNative");
    }

    @Override
    public void onResume() {
        super.onResume();
        SharedPreferences prefs = getSharedPreferences("hisn_floating_prefs", MODE_PRIVATE);
        int pending = prefs.getInt("pending_sync_count", 0);
        if (pending > 0 && getBridge() != null && getBridge().getWebView() != null) {
            String js = "window.dispatchEvent(new CustomEvent('hisn-native-tasbih', { detail: " + pending + " }));";
            getBridge().getWebView().evaluateJavascript(js, null);
        }
    }
}
