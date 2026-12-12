package com.hisn.muslim.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
import com.getcapacitor.BridgeActivity;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    public static final String PREFS_NAME = "hisn_floating_prefs";
    public static final Object SYNC_LOCK = new Object();
    public static final String ACTION_TASBIH_SYNC = "com.hisn.muslim.app.ACTION_TASBIH_SYNC";
    public static final String ACTION_TASBIH_VISIBILITY = "com.hisn.muslim.app.ACTION_TASBIH_VISIBILITY";
    public static final String ACTION_THEME_UPDATED = "com.hisn.muslim.app.ACTION_THEME_UPDATED";

    private BroadcastReceiver overlaySyncReceiver;

    private boolean hasOverlayPermission() {
        return Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(this);
    }

    private boolean hasNotificationsPermission() {
        boolean runtimeGranted = Build.VERSION.SDK_INT < 33
                || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        if (!runtimeGranted) return false;
        if (Build.VERSION.SDK_INT >= 24) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && !nm.areNotificationsEnabled()) return false;
        }
        return true;
    }

    private boolean hasExactAlarmPermission() {
        if (Build.VERSION.SDK_INT < 31) return true;
        AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
        return am != null && am.canScheduleExactAlarms();
    }

    private boolean isBatteryOptimizationIgnored() {
        if (Build.VERSION.SDK_INT < 23) return true;
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        return pm != null && pm.isIgnoringBatteryOptimizations(getPackageName());
    }

    private void dispatchJsEvent(String jsExpression) {
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().post(() -> {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    getBridge().getWebView().evaluateJavascript(jsExpression, null);
                }
            });
        }
    }

    private void dispatchPermissionsChangedEvent() {
        dispatchJsEvent("window.dispatchEvent(new CustomEvent('hisn-permissions-changed'));");
    }

    private void dispatchFloatingTasbihStateEvent(boolean visible) {
        dispatchJsEvent("window.dispatchEvent(new CustomEvent('hisn-floating-tasbih-state', { detail: " + (visible ? "true" : "false") + " }));");
    }

    private void dispatchPendingTasbihEvent() {
        int pendingCount;
        int pendingSessions;
        synchronized (SYNC_LOCK) {
            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
            pendingCount = prefs.getInt("pending_sync_count", 0);
            pendingSessions = prefs.getInt("pending_completed_sessions", 0);
        }
        if (pendingCount > 0 || pendingSessions > 0) {
            dispatchJsEvent("window.dispatchEvent(new CustomEvent('hisn-native-tasbih', { detail: " + Math.max(0, pendingCount) + " }));");
        }
    }

    private void registerOverlaySyncReceiver() {
        if (overlaySyncReceiver != null) return;
        overlaySyncReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (intent == null) return;
                String action = intent.getAction();
                if (ACTION_TASBIH_SYNC.equals(action)) {
                    dispatchPendingTasbihEvent();
                } else if (ACTION_TASBIH_VISIBILITY.equals(action)) {
                    boolean visible = intent.getBooleanExtra("visible", false);
                    dispatchFloatingTasbihStateEvent(visible);
                }
            }
        };
        IntentFilter filter = new IntentFilter();
        filter.addAction(ACTION_TASBIH_SYNC);
        filter.addAction(ACTION_TASBIH_VISIBILITY);
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(overlaySyncReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(overlaySyncReceiver, filter);
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        }

        registerOverlaySyncReceiver();

        getBridge().getWebView().addJavascriptInterface(new Object() {
            @JavascriptInterface
            public String checkPermissionsStatus() {
                try {
                    JSONObject obj = new JSONObject();
                    obj.put("overlay", hasOverlayPermission());
                    obj.put("notifications", hasNotificationsPermission());
                    obj.put("exactAlarm", hasExactAlarmPermission());
                    obj.put("battery", isBatteryOptimizationIgnored());
                    return obj.toString();
                } catch (Exception e) {
                    return "{\"overlay\":true,\"notifications\":true,\"exactAlarm\":true,\"battery\":true}";
                }
            }

            @JavascriptInterface
            public void openOverlaySettings() {
                runOnUiThread(() -> {
                    if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(MainActivity.this)) {
                        try {
                            startActivity(new Intent(
                                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                                    Uri.parse("package:" + getPackageName())
                            ));
                        } catch (Exception e) {
                            startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION));
                        }
                    }
                });
            }

            @JavascriptInterface
            public void openBatterySettings() {
                runOnUiThread(() -> {
                    if (Build.VERSION.SDK_INT >= 23) {
                        try {
                            Intent intent = new Intent(
                                    Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                                    Uri.parse("package:" + getPackageName())
                            );
                            startActivity(intent);
                        } catch (Exception e) {
                            try {
                                startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
                            } catch (Exception ignored) {
                            }
                        }
                    }
                });
            }

            @JavascriptInterface
            public void openAppSettings() {
                runOnUiThread(() -> {
                    try {
                        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                        intent.setData(Uri.parse("package:" + getPackageName()));
                        startActivity(intent);
                    } catch (Exception e) {
                        try {
                            startActivity(new Intent(Settings.ACTION_SETTINGS));
                        } catch (Exception ignored) {}
                    }
                });
            }

            @JavascriptInterface
            public void launchTasbih() {
                toggleTasbih();
            }

            @JavascriptInterface
            public void toggleTasbih() {
                if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(MainActivity.this)) {
                    runOnUiThread(() -> Toast.makeText(
                            MainActivity.this,
                            "اختر (حِصْنُ الْمُسْلِمِ) وفعّل الظهور فوق التطبيقات",
                            Toast.LENGTH_LONG
                    ).show());
                    startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
                    return;
                }
                Intent i = new Intent(MainActivity.this, FloatingTasbihService.class);
                i.setAction("TOGGLE");
                if (Build.VERSION.SDK_INT >= 26) startForegroundService(i);
                else startService(i);
            }

            @JavascriptInterface
            public void stopTasbih() {
                Intent i = new Intent(MainActivity.this, FloatingTasbihService.class);
                i.setAction("TOGGLE_OFF");
                if (Build.VERSION.SDK_INT >= 26) startForegroundService(i);
                else startService(i);
            }

            @JavascriptInterface
            public void setPopupConfig(String template, String animation) {
                setPopupConfig(template, animation, null);
            }

            @JavascriptInterface
            public void setPopupConfig(String template, String animation, String lang) {
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                SharedPreferences.Editor editor = prefs.edit()
                        .putString("popup_template", template != null ? template : "dynamic-island")
                        .putString("popup_animation", animation != null ? animation : "slide-top");
                if (lang != null && !lang.trim().isEmpty()) {
                    editor.putString("popup_lang", lang.trim());
                }
                editor.commit();
                Intent refreshIntent = new Intent(ACTION_THEME_UPDATED);
                refreshIntent.setPackage(getPackageName());
                sendBroadcast(refreshIntent);
            }

            @JavascriptInterface
            public void setVibrationEnabled(boolean enabled) {
                synchronized (SYNC_LOCK) {
                    SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                    prefs.edit().putBoolean("vibration_enabled", enabled).commit();
                }
                if (enabled) {
                    Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                    if (v != null) {
                        if (Build.VERSION.SDK_INT >= 26) {
                            v.vibrate(VibrationEffect.createOneShot(40, VibrationEffect.DEFAULT_AMPLITUDE));
                        } else {
                            v.vibrate(40);
                        }
                    }
                }
            }

            @JavascriptInterface
            public void setShowOnLockscreen(boolean enabled) {
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                prefs.edit().putBoolean("hisn_show_on_lockscreen_v1", enabled).commit();
            }

            @JavascriptInterface
            public boolean isShowOnLockscreen() {
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                return prefs.getBoolean("hisn_show_on_lockscreen_v1", true);
            }

            @JavascriptInterface
            public void setThemeConfig(String jsonConfig) {
                if (jsonConfig == null || jsonConfig.trim().isEmpty()) return;
                try {
                    JSONObject obj = new JSONObject(jsonConfig);
                    boolean isLight = obj.optBoolean("isLight", false);
                    String canvasHex = obj.optString("canvasHex", "#0B0F13");
                    String surfaceHex = obj.optString("surfaceHex", "#121821");
                    String surfaceStrongHex = obj.optString("surfaceStrongHex", "#141B24");
                    String textPrimaryHex = obj.optString("textPrimaryHex", "#FAFAFA");
                    String textSecondaryHex = obj.optString("textSecondaryHex", "#D4D4D8");
                    String accentHex = obj.optString("accentHex", "#F59E0B");
                    String goldHex = obj.optString("goldHex", "#FBBF24");
                    String accentContrastHex = obj.optString("accentContrastHex", "#141008");

                    synchronized (SYNC_LOCK) {
                        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                        prefs.edit()
                                .putBoolean("theme_is_light", isLight)
                                .putString("theme_canvas", canvasHex)
                                .putString("theme_surface", surfaceHex)
                                .putString("theme_surface_strong", surfaceStrongHex)
                                .putString("theme_text_primary", textPrimaryHex)
                                .putString("theme_text_secondary", textSecondaryHex)
                                .putString("theme_accent", accentHex)
                                .putString("theme_gold", goldHex)
                                .putString("theme_accent_contrast", accentContrastHex)
                                .commit();
                    }

                    Intent themeIntent = new Intent(ACTION_THEME_UPDATED);
                    themeIntent.setPackage(getPackageName());
                    sendBroadcast(themeIntent);
                } catch (Exception ignored) {
                }
            }

            @JavascriptInterface
            public int consumePendingTasbih() {
                synchronized (SYNC_LOCK) {
                    SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                    int pending = prefs.getInt("pending_sync_count", 0);
                    if (pending > 0) {
                        prefs.edit().putInt("pending_sync_count", 0).commit();
                    }
                    return Math.max(0, pending);
                }
            }

            @JavascriptInterface
            public int consumePendingCompletedSessions() {
                synchronized (SYNC_LOCK) {
                    SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                    int sessions = prefs.getInt("pending_completed_sessions", 0);
                    if (sessions > 0) {
                        prefs.edit().putInt("pending_completed_sessions", 0).commit();
                    }
                    return Math.max(0, sessions);
                }
            }

            @JavascriptInterface
            public void showCapsule(String title) {
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                String lang = prefs.getString("popup_lang", "ar");
                showStyledPopup("dynamic-island", title, "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ", 10, lang);
            }

            @JavascriptInterface
            public void showStyledPopup(String template, String title, String body, int target) {
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                String lang = prefs.getString("popup_lang", "ar");
                showStyledPopup(template, title, body, target, lang);
            }

            @JavascriptInterface
            public void showStyledPopup(String template, String title, String body, int target, String lang) {
                if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(MainActivity.this)) {
                    runOnUiThread(() -> Toast.makeText(
                            MainActivity.this,
                            "اختر (حِصْنُ الْمُسْلِمِ) وفعّل الظهور فوق التطبيقات",
                            Toast.LENGTH_LONG
                    ).show());
                    startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
                    return;
                }
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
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
                        return;
                    }
                    if (!hasNotificationsPermission() && Build.VERSION.SDK_INT >= 26) {
                        try {
                            Intent intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                                    .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                            startActivity(intent);
                            return;
                        } catch (Exception ignored) {
                        }
                    }
                    if (Build.VERSION.SDK_INT >= 31) {
                        AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                        if (am != null && !am.canScheduleExactAlarms()) {
                            startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName())));
                            return;
                        }
                    }
                    Toast.makeText(MainActivity.this, "المنبهات الدقيقة والإشعارات مفعّلة ✓", Toast.LENGTH_SHORT).show();
                    dispatchPermissionsChangedEvent();
                });
            }

            @JavascriptInterface
            public void scheduleExactCapsule(int id, long triggerAtMillis, String title) {
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                String lang = prefs.getString("popup_lang", "ar");
                scheduleExactPopup(id, triggerAtMillis, "dynamic-island", title, "", 0, lang);
            }

            @JavascriptInterface
            public void scheduleExactPopup(int id, long triggerAtMillis, String template, String title, String body, int target) {
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                String lang = prefs.getString("popup_lang", "ar");
                scheduleExactPopup(id, triggerAtMillis, template, title, body, target, lang);
            }

            @JavascriptInterface
            public void scheduleExactPopup(int id, long triggerAtMillis, String template, String title, String body, int target, String lang) {
                AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                if (am == null) return;
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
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
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == 101) {
            if (Build.VERSION.SDK_INT >= 31 && !hasExactAlarmPermission()) {
                try {
                    startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName())));
                } catch (Exception ignored) {
                }
            }
            dispatchPermissionsChangedEvent();
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        dispatchPermissionsChangedEvent();
        dispatchPendingTasbihEvent();
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        dispatchFloatingTasbihStateEvent(prefs.getBoolean("floating_tasbih_visible", false));
    }

    @Override
    public void onDestroy() {
        if (overlaySyncReceiver != null) {
            try {
                unregisterReceiver(overlaySyncReceiver);
            } catch (Exception ignored) {
            }
            overlaySyncReceiver = null;
        }
        super.onDestroy();
    }
}
