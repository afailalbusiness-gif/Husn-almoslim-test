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
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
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

    private boolean isXiaomiMiuiDevice() {
        String manu = Build.MANUFACTURER != null ? Build.MANUFACTURER.toLowerCase() : "";
        String brand = Build.BRAND != null ? Build.BRAND.toLowerCase() : "";
        if (manu.contains("xiaomi") || manu.contains("redmi") || manu.contains("poco")
                || brand.contains("xiaomi") || brand.contains("redmi") || brand.contains("poco")) {
            return true;
        }
        try {
            Intent test = new Intent("miui.intent.action.APP_PERM_EDITOR");
            return test.resolveActivity(getPackageManager()) != null;
        } catch (Exception ignored) {
            return false;
        }
    }

    private void openMiuiOrAppDetailsSettings() {
        try {
            Intent miui1 = new Intent("miui.intent.action.APP_PERM_EDITOR");
            miui1.setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.PermissionsEditorActivity");
            miui1.putExtra("extra_pkgname", getPackageName());
            startActivity(miui1);
            Toast.makeText(
                    MainActivity.this,
                    "فعّل: العرض على شاشة القفل + عرض النوافذ المنبثقة في الخلفية",
                    Toast.LENGTH_LONG
            ).show();
            return;
        } catch (Exception ignored) {
        }
        try {
            Intent miui2 = new Intent("miui.intent.action.APP_PERM_EDITOR");
            miui2.setClassName("com.miui.securitycenter", "com.miui.permcenter.permissions.AppPermissionsEditorActivity");
            miui2.putExtra("extra_pkgname", getPackageName());
            startActivity(miui2);
            Toast.makeText(
                    MainActivity.this,
                    "فعّل: العرض على شاشة القفل + عرض النوافذ المنبثقة في الخلفية",
                    Toast.LENGTH_LONG
            ).show();
            return;
        } catch (Exception ignored) {
        }
        try {
            Intent miui3 = new Intent("miui.intent.action.APP_PERM_EDITOR");
            miui3.putExtra("extra_pkgname", getPackageName());
            if (miui3.resolveActivity(getPackageManager()) != null) {
                startActivity(miui3);
                return;
            }
        } catch (Exception ignored) {
        }
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.parse("package:" + getPackageName()));
            startActivity(intent);
        } catch (Exception e) {
            try {
                startActivity(new Intent(Settings.ACTION_SETTINGS));
            } catch (Exception ignored) {
            }
        }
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

    private void handleTileLaunchIntent(Intent intent) {
        if (intent != null && intent.getBooleanExtra("hisn_tile_launch_tasbih", false)) {
            intent.removeExtra("hisn_tile_launch_tasbih");
            if (Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(this)) {
                Intent svc = new Intent(this, FloatingTasbihService.class);
                svc.setAction("TOGGLE_ON");
                try {
                    startService(svc);
                } catch (Exception ignored) {
                }
                moveTaskToBack(true);
            }
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        registerOverlaySyncReceiver();
        handleTileLaunchIntent(getIntent());

        if (getBridge() != null && getBridge().getWebView() != null) {
            try {
                android.webkit.WebSettings ws = getBridge().getWebView().getSettings();
                if (ws != null) {
                    ws.setJavaScriptCanOpenWindowsAutomatically(true);
                    ws.setSupportMultipleWindows(true);
                }
            } catch (Exception ignored) {
            }
        }

        getBridge().getWebView().addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void openExternalUrl(String url) {
                if (url == null || url.trim().isEmpty()) return;
                runOnUiThread(() -> {
                    try {
                        Intent browserIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(url.trim()));
                        browserIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(browserIntent);
                    } catch (Exception ignored) {
                    }
                });
            }

            @JavascriptInterface
            public String checkPermissionsStatus() {
                try {
                    JSONObject obj = new JSONObject();
                    obj.put("overlay", hasOverlayPermission());
                    obj.put("notifications", hasNotificationsPermission());
                    obj.put("exactAlarm", hasExactAlarmPermission());
                    obj.put("battery", isBatteryOptimizationIgnored());
                    obj.put("isMiui", isXiaomiMiuiDevice());
                    return obj.toString();
                } catch (Exception e) {
                    return "{\"overlay\":true,\"notifications\":true,\"exactAlarm\":true,\"battery\":true,\"isMiui\":false}";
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
                runOnUiThread(() -> openMiuiOrAppDetailsSettings());
            }

            @JavascriptInterface
            public void openOverlayNoticeSettings() {
                runOnUiThread(() -> {
                    if (Build.VERSION.SDK_INT >= 26) {
                        try {
                            Intent chIntent = new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
                                    .putExtra(Settings.EXTRA_APP_PACKAGE, "android")
                                    .putExtra(Settings.EXTRA_CHANNEL_ID, "ALERT_WINDOW");
                            startActivity(chIntent);
                            Toast.makeText(
                                    MainActivity.this,
                                    "أوقِف خيار (العرض فوق التطبيقات الأخرى) لإخفاء إشعار النظام",
                                    Toast.LENGTH_LONG
                            ).show();
                            return;
                        } catch (Exception ignored) {
                        }
                        try {
                            Intent sysNotif = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                                    .putExtra(Settings.EXTRA_APP_PACKAGE, "android");
                            startActivity(sysNotif);
                            Toast.makeText(
                                    MainActivity.this,
                                    "اختر (العرض فوق التطبيقات الأخرى) وأوقفه لإخفاء إشعار النظام",
                                    Toast.LENGTH_LONG
                            ).show();
                            return;
                        } catch (Exception ignored) {
                        }
                    }
                    try {
                        Intent sysDetails = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:android"));
                        startActivity(sysDetails);
                        Toast.makeText(
                                MainActivity.this,
                                "افتح الإشعارات ← أوقف (العرض فوق التطبيقات الأخرى)",
                                Toast.LENGTH_LONG
                        ).show();
                    } catch (Exception e) {
                        Toast.makeText(
                                MainActivity.this,
                                "اضغط مطوّلاً على إشعار النظام نفسه ثم اختر إيقاف الإشعارات",
                                Toast.LENGTH_LONG
                        ).show();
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
                startService(i);
            }

            @JavascriptInterface
            public void stopTasbih() {
                Intent i = new Intent(MainActivity.this, FloatingTasbihService.class);
                stopService(i);
                getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
                        .edit()
                        .putBoolean("floating_tasbih_visible", false)
                        .apply();
                dispatchFloatingTasbihStateEvent(false);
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
            public void setAlertSoundConfig(boolean enabled, String soundId, String customBase64Action, String customName) {
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                SharedPreferences.Editor editor = prefs.edit()
                        .putBoolean("alert_sound_enabled", enabled)
                        .putString("alert_sound_id", soundId != null && !soundId.trim().isEmpty() ? soundId.trim() : "waterdrop");
                if (customName != null) {
                    editor.putString("alert_sound_custom_name", customName);
                }
                editor.commit();

                if ("__CLEAR__".equals(customBase64Action)) {
                    try {
                        File f = new File(getFilesDir(), AlertSoundPlayer.CUSTOM_SOUND_FILENAME);
                        if (f.exists()) {
                            f.delete();
                        }
                    } catch (Exception ignored) {
                    }
                } else if (customBase64Action != null && !customBase64Action.isEmpty() && !"__KEEP__".equals(customBase64Action)) {
                    try {
                        byte[] decoded = Base64.decode(customBase64Action, Base64.DEFAULT);
                        File f = new File(getFilesDir(), AlertSoundPlayer.CUSTOM_SOUND_FILENAME);
                        try (FileOutputStream fos = new FileOutputStream(f, false)) {
                            fos.write(decoded);
                            fos.flush();
                        }
                    } catch (Exception ignored) {
                    }
                }
            }

            @JavascriptInterface
            public void previewAlertSound(String soundId) {
                AlertSoundPlayer.playSound(MainActivity.this, soundId);
            }

            @JavascriptInterface
            public void stopAlertSoundPreview() {
                AlertSoundPlayer.stop();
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

                    boolean changed;
                    synchronized (SYNC_LOCK) {
                        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                        changed = prefs.getBoolean("theme_is_light", false) != isLight
                                || !canvasHex.equals(prefs.getString("theme_canvas", ""))
                                || !surfaceHex.equals(prefs.getString("theme_surface", ""))
                                || !surfaceStrongHex.equals(prefs.getString("theme_surface_strong", ""))
                                || !textPrimaryHex.equals(prefs.getString("theme_text_primary", ""))
                                || !textSecondaryHex.equals(prefs.getString("theme_text_secondary", ""))
                                || !accentHex.equals(prefs.getString("theme_accent", ""))
                                || !goldHex.equals(prefs.getString("theme_gold", ""))
                                || !accentContrastHex.equals(prefs.getString("theme_accent_contrast", ""));
                        if (changed) {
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
                    }

                    if (changed) {
                        Intent themeIntent = new Intent(ACTION_THEME_UPDATED);
                        themeIntent.setPackage(getPackageName());
                        sendBroadcast(themeIntent);
                    }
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
                i.putExtra("isPreview", true);
                i.putExtra("requireForeground", false);
                startService(i);
            }

            @JavascriptInterface
            public void previewPopupAnimation(String template, String animation, String title, String body, int target, String lang) {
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
                String resolvedTemplate = (template != null && !template.trim().isEmpty())
                        ? template.trim()
                        : prefs.getString("popup_template", "dynamic-island");
                String resolvedAnim = (animation != null && !animation.trim().isEmpty())
                        ? animation.trim()
                        : prefs.getString("popup_animation", "slide-top");
                String resolvedLang = (lang != null && !lang.trim().isEmpty())
                        ? lang.trim()
                        : prefs.getString("popup_lang", "ar");

                prefs.edit()
                        .putString("popup_template", resolvedTemplate)
                        .putString("popup_animation", resolvedAnim)
                        .putString("popup_lang", resolvedLang)
                        .apply();

                Intent i = new Intent(MainActivity.this, FloatingCapsuleService.class);
                i.putExtra("template", resolvedTemplate);
                i.putExtra("animation", resolvedAnim);
                i.putExtra("title", title);
                i.putExtra("body", body);
                i.putExtra("target", target);
                i.putExtra("lang", resolvedLang);
                i.putExtra("isPreview", true);
                i.putExtra("previewAutoCloseMs", 1850L);
                i.putExtra("requireForeground", false);
                startService(i);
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
            public void setCategoryCustomAudio(String categoryKey, String base64Data) {
                String filename = AlertSoundPlayer.getCategoryCustomFileName(categoryKey);
                if (filename == null || base64Data == null || base64Data.isEmpty()) return;
                try {
                    byte[] decoded = Base64.decode(base64Data, Base64.DEFAULT);
                    File f = new File(getFilesDir(), filename);
                    try (FileOutputStream fos = new FileOutputStream(f, false)) {
                        fos.write(decoded);
                        fos.flush();
                    }
                } catch (Exception ignored) {
                }
            }

            @JavascriptInterface
            public void scheduleExactPopup(int id, long triggerAtMillis, String template, String title, String body, int target, String lang) {
                scheduleExactPopupWithSound(id, triggerAtMillis, template, title, body, target, lang, null);
            }

            @JavascriptInterface
            public void scheduleExactPopupWithSound(int id, long triggerAtMillis, String template, String title, String body, int target, String lang, String soundId) {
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
                if (soundId != null && !soundId.trim().isEmpty()) {
                    i.putExtra("soundId", soundId.trim());
                }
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
    public void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleTileLaunchIntent(intent);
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
