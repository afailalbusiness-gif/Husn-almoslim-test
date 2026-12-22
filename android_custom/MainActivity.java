package com.hisn.muslim.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.widget.Toast;
import com.getcapacitor.BridgeActivity;
import com.google.android.gms.auth.api.signin.GoogleSignIn;
import com.google.android.gms.auth.api.signin.GoogleSignInAccount;
import com.google.android.gms.auth.api.signin.GoogleSignInClient;
import com.google.android.gms.auth.api.signin.GoogleSignInOptions;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.tasks.Task;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.security.MessageDigest;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    public static final String PREFS_NAME = "hisn_floating_prefs";
    public static final Object SYNC_LOCK = new Object();
    public static final String ACTION_TASBIH_SYNC = "com.hisn.muslim.app.ACTION_TASBIH_SYNC";
    public static final String ACTION_TASBIH_VISIBILITY = "com.hisn.muslim.app.ACTION_TASBIH_VISIBILITY";
    public static final String ACTION_TASBIH_CONFIG_CHANGED = "com.hisn.muslim.app.ACTION_TASBIH_CONFIG_CHANGED";
    public static final String ACTION_THEME_UPDATED = "com.hisn.muslim.app.ACTION_THEME_UPDATED";
    public static final String ACTION_MEDIA_CONTROL = "com.hisn.muslim.app.ACTION_MEDIA_CONTROL";

    private BroadcastReceiver overlaySyncReceiver;
    private final Handler noticeUiHandler = new Handler(Looper.getMainLooper());
    private volatile boolean activityPausedForSettings = false;
    private int noticeLaunchAttemptToken = 0;
    private Toast activeNoticeToast;
    private volatile String pendingNativeAuthCallbackUrl = null;
    private static final int REQ_CODE_NATIVE_GOOGLE_AUTH = 9001;
    private static final int REQ_CODE_LEGACY_STORAGE = 102;
    private final ConcurrentHashMap<String, PendingMediaUpload> pendingMediaUploads = new ConcurrentHashMap<>();

    private static final class PendingMediaUpload {
        final File file;
        final String mimeType;
        final String fileName;

        PendingMediaUpload(File file, String mimeType, String fileName) {
            this.file = file;
            this.mimeType = mimeType;
            this.fileName = fileName;
        }
    }

    private String normalizeMediaMimeType(String mimeType, String fileName) {
        String raw = mimeType != null ? mimeType.trim().toLowerCase() : "";
        int semi = raw.indexOf(';');
        if (semi >= 0) {
            raw = raw.substring(0, semi).trim();
        }
        if (!raw.isEmpty() && raw.contains("/")) {
            return raw;
        }
        String lowerName = fileName != null ? fileName.trim().toLowerCase() : "";
        if (lowerName.endsWith(".mp4")) return "video/mp4";
        if (lowerName.endsWith(".webm")) return "video/webm";
        if (lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")) return "image/jpeg";
        if (lowerName.endsWith(".webp")) return "image/webp";
        return "image/png";
    }

    private String sanitizeMediaFileName(String fileName, String normalizedMime) {
        boolean isVideo = normalizedMime.startsWith("video/");
        String defaultExt = isVideo
                ? (normalizedMime.contains("mp4") ? ".mp4" : ".webm")
                : (normalizedMime.contains("jpeg") ? ".jpg" : (normalizedMime.contains("webp") ? ".webp" : ".png"));
        String cleaned = fileName != null ? fileName.trim().replaceAll("[^a-zA-Z0-9._-]", "_") : "";
        if (cleaned.isEmpty() || cleaned.equals(".") || cleaned.equals("..")) {
            return "hisn_dhikr_" + System.currentTimeMillis() + defaultExt;
        }
        if (!cleaned.contains(".")) {
            cleaned = cleaned + defaultExt;
        }
        return cleaned;
    }

    private boolean copyFileToStream(File source, OutputStream out) {
        byte[] buf = new byte[64 * 1024];
        try (InputStream in = new FileInputStream(source)) {
            int n;
            while ((n = in.read(buf)) != -1) {
                out.write(buf, 0, n);
            }
            out.flush();
            return true;
        } catch (Throwable ignored) {
            return false;
        }
    }

    private boolean saveFileToGalleryInternal(File sourceFile, String rawMimeType, String rawFileName) {
        if (sourceFile == null || !sourceFile.exists() || sourceFile.length() == 0L) return false;
        String safeMime = normalizeMediaMimeType(rawMimeType, rawFileName);
        boolean isVideo = safeMime.startsWith("video/");
        String safeName = sanitizeMediaFileName(rawFileName, safeMime);

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = getContentResolver();
                String subDir = (isVideo ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_PICTURES) + "/HisnAlMuslim";
                Uri primaryCollection = isVideo
                        ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                        : MediaStore.Images.Media.EXTERNAL_CONTENT_URI;

                // Attempt 1: Pictures/Movies HisnAlMuslim album
                if (writeMediaStoreItem(resolver, primaryCollection, subDir, safeName, safeMime, sourceFile)) {
                    return true;
                }

                // Attempt 2: Retry with generic mime for problematic WebM/MP4 containers
                String fallbackMime = isVideo
                        ? (safeName.toLowerCase().endsWith(".mp4") ? "video/mp4" : "video/webm")
                        : "image/png";
                if (!fallbackMime.equals(safeMime)
                        && writeMediaStoreItem(resolver, primaryCollection, subDir, safeName, fallbackMime, sourceFile)) {
                    return true;
                }

                // Attempt 3: Save into Downloads/HisnAlMuslim (universally accepted for webm/mp4/png)
                if (writeMediaStoreItem(
                        resolver,
                        MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                        Environment.DIRECTORY_DOWNLOADS + "/HisnAlMuslim",
                        safeName,
                        fallbackMime,
                        sourceFile
                )) {
                    return true;
                }
                return false;
            } else {
                if (Build.VERSION.SDK_INT >= 23
                        && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                    runOnUiThread(() -> {
                        try {
                            requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, REQ_CODE_LEGACY_STORAGE);
                            Toast.makeText(
                                    MainActivity.this,
                                    "يُرجى السماح بصلاحية التخزين ثم إعادة المحاولة لحفظ الملف في المعرض",
                                    Toast.LENGTH_LONG
                            ).show();
                        } catch (Exception ignored) {
                        }
                    });
                    return false;
                }
                File baseDir = Environment.getExternalStoragePublicDirectory(
                        isVideo ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_PICTURES
                );
                File targetDir = new File(baseDir, "HisnAlMuslim");
                if (!targetDir.exists() && !targetDir.mkdirs()) {
                    targetDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                    if (targetDir != null && !targetDir.exists()) {
                        targetDir.mkdirs();
                    }
                }
                if (targetDir == null) return false;
                File outFile = new File(targetDir, safeName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    if (!copyFileToStream(sourceFile, fos)) {
                        return false;
                    }
                }
                MediaScannerConnection.scanFile(
                        MainActivity.this,
                        new String[]{ outFile.getAbsolutePath() },
                        new String[]{ safeMime },
                        null
                );
                return true;
            }
        } catch (Throwable ignored) {
            return false;
        }
    }

    private boolean writeMediaStoreItem(
            ContentResolver resolver,
            Uri collection,
            String relativePath,
            String displayName,
            String mimeType,
            File sourceFile
    ) {
        Uri itemUri = null;
        try {
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, displayName);
            values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                values.put(MediaStore.MediaColumns.RELATIVE_PATH, relativePath);
                values.put(MediaStore.MediaColumns.IS_PENDING, 1);
            }
            itemUri = resolver.insert(collection, values);
            if (itemUri == null) return false;

            try (OutputStream out = resolver.openOutputStream(itemUri)) {
                if (out == null || !copyFileToStream(sourceFile, out)) {
                    try { resolver.delete(itemUri, null, null); } catch (Exception ignored) {}
                    return false;
                }
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues doneValues = new ContentValues();
                doneValues.put(MediaStore.MediaColumns.IS_PENDING, 0);
                resolver.update(itemUri, doneValues, null, null);
            }
            return true;
        } catch (Throwable ignored) {
            if (itemUri != null) {
                try { resolver.delete(itemUri, null, null); } catch (Exception ignored2) {}
            }
            return false;
        }
    }

    private boolean launchNativeFileShare(File sourceFile, String rawMimeType, String rawFileName, String shareTitle) {
        if (sourceFile == null || !sourceFile.exists() || sourceFile.length() == 0L) return false;
        String safeMime = normalizeMediaMimeType(rawMimeType, rawFileName);
        String safeName = sanitizeMediaFileName(rawFileName, safeMime);
        try {
            File shareDir = new File(getCacheDir(), "shared_media");
            if (!shareDir.exists() && !shareDir.mkdirs()) {
                return false;
            }
            // Prune stale shared files older than 1 hour so cache stays lean
            File[] existing = shareDir.listFiles();
            if (existing != null) {
                long cutoff = System.currentTimeMillis() - (60L * 60L * 1000L);
                for (File f : existing) {
                    if (f != null && f.isFile() && f.lastModified() < cutoff) {
                        try { f.delete(); } catch (Exception ignored) {}
                    }
                }
            }
            File shareFile = new File(shareDir, safeName);
            try (FileOutputStream fos = new FileOutputStream(shareFile, false)) {
                if (!copyFileToStream(sourceFile, fos)) {
                    return false;
                }
            }
            final Uri contentUri = FileProvider.getUriForFile(
                    MainActivity.this,
                    getPackageName() + ".fileprovider",
                    shareFile
            );
            final String title = (shareTitle != null && !shareTitle.trim().isEmpty())
                    ? shareTitle.trim()
                    : "مشاركة";
            runOnUiThread(() -> {
                try {
                    Intent sendIntent = new Intent(Intent.ACTION_SEND);
                    sendIntent.setType(safeMime);
                    sendIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
                    sendIntent.putExtra(Intent.EXTRA_TITLE, title);
                    sendIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    Intent chooser = Intent.createChooser(sendIntent, title);
                    chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(chooser);
                } catch (Throwable ignored) {
                    Toast.makeText(MainActivity.this, "تعذر فتح قائمة المشاركة", Toast.LENGTH_SHORT).show();
                }
            });
            return true;
        } catch (Throwable ignored) {
            return false;
        }
    }

    private File writeBytesToTempFile(byte[] bytes, String prefix) {
        try {
            File stageDir = new File(getCacheDir(), "media_staging");
            if (!stageDir.exists() && !stageDir.mkdirs()) {
                return null;
            }
            File tmp = new File(stageDir, prefix + "_" + UUID.randomUUID().toString() + ".tmp");
            try (FileOutputStream fos = new FileOutputStream(tmp, false)) {
                fos.write(bytes);
                fos.flush();
            }
            return tmp;
        } catch (Throwable ignored) {
            return null;
        }
    }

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

    private void showOverlayNoticeToast(String msg) {
        if (activeNoticeToast != null) {
            activeNoticeToast.cancel();
        }
        activeNoticeToast = Toast.makeText(MainActivity.this, msg, Toast.LENGTH_LONG);
        activeNoticeToast.show();
    }

    private void launchOverlayNoticeSettingsCascade() {
        noticeUiHandler.removeCallbacksAndMessages(null);
        final int token = ++noticeLaunchAttemptToken;
        activityPausedForSettings = false;
        boolean miui = isXiaomiMiuiDevice();
        runOverlayNoticeStep(miui ? 1 : 0, token);
    }

    private void runOverlayNoticeStep(final int step, final int token) {
        if (token != noticeLaunchAttemptToken || isFinishing()) return;

        Intent candidate = null;
        String toastMsg = null;

        if (step == 0 && Build.VERSION.SDK_INT >= 26) {
            // Exact AOSP AlertWindowNotification channel for this package
            candidate = new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, "android")
                    .putExtra(Settings.EXTRA_CHANNEL_ID, "com.android.server.wm.AlertWindowNotification - " + getPackageName())
                    .putExtra("app_uid", android.os.Process.SYSTEM_UID);
            toastMsg = "أوقِف خيار (العرض فوق التطبيقات الأخرى) لإخفاء إشعار النظام";
        } else if (step == 1 && Build.VERSION.SDK_INT >= 26) {
            // Android System notifications screen (standard + MIUI UID hint)
            candidate = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, "android")
                    .putExtra("app_package", "android")
                    .putExtra("app_uid", android.os.Process.SYSTEM_UID);
            toastMsg = "اختر (العرض فوق التطبيقات الأخرى) وأوقفه لإخفاء إشعار النظام";
        } else if (step == 2) {
            // Android System App Details screen (reliable on Xiaomi MIUI / HyperOS)
            candidate = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:android"));
            toastMsg = "افتح (الإشعارات) ← أوقِف خيار (العرض فوق التطبيقات الأخرى)";
        } else if (step == 3) {
            // All Apps Notification Settings (Android 10+ / MIUI)
            candidate = new Intent("android.settings.ALL_APPS_NOTIFICATION_SETTINGS");
            toastMsg = "أظهر تطبيقات النظام ← (نظام أندرويد) ← أوقِف (العرض فوق التطبيقات الأخرى)";
        } else if (step == 4) {
            // General Notification Settings fallback
            candidate = new Intent("android.settings.NOTIFICATION_SETTINGS");
            toastMsg = "افتح إشعارات التطبيقات ← (نظام أندرويد) ← أوقِف (العرض فوق التطبيقات الأخرى)";
        } else if (step == 5) {
            candidate = new Intent(Settings.ACTION_SETTINGS);
            toastMsg = "اضغط مطوّلاً على إشعار النظام في لوحة الإشعارات ثم اختر إيقاف الإشعار";
        }

        if (candidate == null) {
            if (step < 5) {
                runOverlayNoticeStep(step + 1, token);
            } else {
                showOverlayNoticeToast("اضغط مطوّلاً على إشعار النظام في لوحة الإشعارات ثم اختر إيقاف الإشعار");
            }
            return;
        }

        activityPausedForSettings = false;
        try {
            startActivity(candidate);
            if (toastMsg != null) {
                showOverlayNoticeToast(toastMsg);
            }
            // Detect OEM Settings activities (such as MIUI) that accept the Intent and finish silently without leaving MainActivity
            if (step < 5) {
                noticeUiHandler.postDelayed(() -> {
                    if (token == noticeLaunchAttemptToken && !isFinishing() && !activityPausedForSettings && hasWindowFocus()) {
                        runOverlayNoticeStep(step + 1, token);
                    }
                }, 420L);
            }
        } catch (Exception ignored) {
            runOverlayNoticeStep(step + 1, token);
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

    private String buildTasbihStateJson() {
        try {
            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
            JSONObject obj = new JSONObject();
            obj.put("visible", FloatingTasbihService.isCurrentlyActive());
            obj.put("count", Math.max(0, prefs.getInt("floating_count", prefs.getInt("floating_tasbih_count", 0))));
            obj.put("target", Math.max(0, prefs.getInt("floating_tasbih_target", 33)));
            obj.put("presetId", prefs.getString("floating_tasbih_preset_id", "free"));
            obj.put("dhikr", prefs.getString("floating_tasbih_dhikr", ""));
            obj.put("shapeStyle", prefs.getString("floating_tasbih_shape", "golden-rosary"));
            return obj.toString();
        } catch (Exception e) {
            return "{\"visible\":false,\"count\":0,\"target\":33,\"presetId\":\"free\",\"dhikr\":\"\",\"shapeStyle\":\"golden-rosary\"}";
        }
    }

    private void dispatchTasbihConfigChangedEvent() {
        dispatchJsEvent("window.dispatchEvent(new CustomEvent('hisn-tasbih-config-changed', { detail: " + buildTasbihStateJson() + " }));");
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
                } else if (ACTION_TASBIH_CONFIG_CHANGED.equals(action)) {
                    dispatchTasbihConfigChangedEvent();
                } else if (ACTION_MEDIA_CONTROL.equals(action)) {
                    String mediaAction = intent.getStringExtra("action");
                    long posMs = intent.getLongExtra("positionMs", -1L);
                    if (mediaAction != null && !mediaAction.isEmpty()) {
                        String detailJson = posMs >= 0L
                                ? ("{ action: " + JSONObject.quote(mediaAction) + ", positionMs: " + posMs + " }")
                                : ("{ action: " + JSONObject.quote(mediaAction) + " }");
                        dispatchJsEvent("window.dispatchEvent(new CustomEvent('hisn-media-action', { detail: " + detailJson + " }));");
                    }
                }
            }
        };
        IntentFilter filter = new IntentFilter();
        filter.addAction(ACTION_TASBIH_SYNC);
        filter.addAction(ACTION_TASBIH_VISIBILITY);
        filter.addAction(ACTION_TASBIH_CONFIG_CHANGED);
        filter.addAction(ACTION_MEDIA_CONTROL);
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

    private void handleAuthCallbackIntent(Intent intent) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data == null) return;
        if ("hisnmuslim".equalsIgnoreCase(data.getScheme()) && "auth".equalsIgnoreCase(data.getHost())) {
            String fullUri = data.toString();
            pendingNativeAuthCallbackUrl = fullUri;
            intent.setData(null);
            dispatchJsEvent("window.dispatchEvent(new CustomEvent('hisn-native-auth-callback', { detail: " + JSONObject.quote(fullUri) + " }));");
        }
    }

    private String getAppSigningSha1() {
        try {
            PackageManager pm = getPackageManager();
            String pkg = getPackageName();
            android.content.pm.Signature[] sigs = null;
            if (Build.VERSION.SDK_INT >= 28) {
                android.content.pm.PackageInfo pi = pm.getPackageInfo(pkg, PackageManager.GET_SIGNING_CERTIFICATES);
                if (pi.signingInfo != null) {
                    sigs = pi.signingInfo.hasMultipleSigners()
                            ? pi.signingInfo.getApkContentsSigners()
                            : pi.signingInfo.getSigningCertificateHistory();
                }
            } else {
                @SuppressWarnings("deprecation")
                android.content.pm.PackageInfo pi = pm.getPackageInfo(pkg, PackageManager.GET_SIGNATURES);
                sigs = pi.signatures;
            }
            if (sigs != null && sigs.length > 0) {
                MessageDigest md = MessageDigest.getInstance("SHA-1");
                byte[] digest = md.digest(sigs[0].toByteArray());
                StringBuilder hex = new StringBuilder();
                for (int i = 0; i < digest.length; i++) {
                    if (i > 0) hex.append(':');
                    String b = Integer.toHexString(digest[i] & 0xFF).toUpperCase();
                    if (b.length() == 1) hex.append('0');
                    hex.append(b);
                }
                return hex.toString();
            }
        } catch (Exception ignored) {
        }
        return "";
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        registerOverlaySyncReceiver();
        handleTileLaunchIntent(getIntent());
        handleAuthCallbackIntent(getIntent());

        if (getBridge() != null && getBridge().getWebView() != null) {
            try {
                android.webkit.WebView wv = getBridge().getWebView();
                android.webkit.WebSettings ws = wv.getSettings();
                if (ws != null) {
                    ws.setJavaScriptCanOpenWindowsAutomatically(true);
                    ws.setSupportMultipleWindows(true);
                }
                wv.setDownloadListener((url, userAgent, contentDisposition, mimetype, contentLength) -> {
                    if (url == null || url.isEmpty()) return;
                    if (url.startsWith("http://") || url.startsWith("https://")) {
                        runOnUiThread(() -> {
                            try {
                                Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                                startActivity(i);
                            } catch (Exception ignored) {
                            }
                        });
                    } else if (url.startsWith("data:")) {
                        new Thread(() -> {
                            try {
                                int commaIdx = url.indexOf(',');
                                if (commaIdx > 0) {
                                    String header = url.substring(5, commaIdx);
                                    String dataMime = mimetype;
                                    if (dataMime == null || dataMime.isEmpty()) {
                                        int semiIdx = header.indexOf(';');
                                        dataMime = semiIdx > 0 ? header.substring(0, semiIdx) : header;
                                    }
                                    String b64 = url.substring(commaIdx + 1);
                                    byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
                                    File tmp = writeBytesToTempFile(bytes, "dl");
                                    if (tmp != null) {
                                        boolean ok = saveFileToGalleryInternal(tmp, dataMime, null);
                                        try { tmp.delete(); } catch (Exception ignored) {}
                                        if (ok) {
                                            runOnUiThread(() -> Toast.makeText(MainActivity.this, "تم حفظ الملف في المعرض", Toast.LENGTH_SHORT).show());
                                        }
                                    }
                                }
                            } catch (Throwable ignored) {
                            }
                        }, "HisnDataDownload").start();
                    }
                });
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
            public String consumePendingNativeAuth() {
                String val = pendingNativeAuthCallbackUrl;
                pendingNativeAuthCallbackUrl = null;
                return val != null ? val : "";
            }

            @JavascriptInterface
            public String getAppSha1() {
                return getAppSigningSha1();
            }

            @JavascriptInterface
            public void signInWithNativeGoogle(String webClientId) {
                if (webClientId == null || webClientId.trim().isEmpty()) {
                    dispatchJsEvent("window.dispatchEvent(new CustomEvent('hisn-native-auth-status', { detail: { ok: false, reason: 'native_not_configured', sha1: " + JSONObject.quote(getAppSigningSha1()) + " } }));");
                    return;
                }
                final String clientId = webClientId.trim();
                runOnUiThread(() -> {
                    try {
                        GoogleSignInOptions gso = new GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
                                .requestIdToken(clientId)
                                .requestEmail()
                                .build();
                        GoogleSignInClient googleClient = GoogleSignIn.getClient(MainActivity.this, gso);
                        googleClient.signOut().addOnCompleteListener(ignored -> {
                            try {
                                Intent signInIntent = googleClient.getSignInIntent();
                                startActivityForResult(signInIntent, REQ_CODE_NATIVE_GOOGLE_AUTH);
                            } catch (Exception launchEx) {
                                dispatchJsEvent("window.dispatchEvent(new CustomEvent('hisn-native-auth-status', { detail: { ok: false, reason: 'native_not_configured', sha1: " + JSONObject.quote(getAppSigningSha1()) + " } }));");
                            }
                        });
                    } catch (Exception ex) {
                        dispatchJsEvent("window.dispatchEvent(new CustomEvent('hisn-native-auth-status', { detail: { ok: false, reason: 'native_not_configured', sha1: " + JSONObject.quote(getAppSigningSha1()) + " } }));");
                    }
                });
            }

            @JavascriptInterface
            public void launchNativeGoogleAuth(String baseUrl) {
                launchNativeGoogleAuthWithOptions(baseUrl, false);
            }

            @JavascriptInterface
            public void launchNativeGoogleAuthDirect(String baseUrl) {
                launchNativeGoogleAuthWithOptions(baseUrl, true);
            }

            private void launchNativeGoogleAuthWithOptions(String baseUrl, boolean skipProbe) {
                if (baseUrl == null || baseUrl.trim().isEmpty()) {
                    dispatchJsEvent("window.dispatchEvent(new CustomEvent('hisn-native-auth-status', { detail: { ok: false, reason: 'not_published', testedUrl: '', sha1: " + JSONObject.quote(getAppSigningSha1()) + " } }));");
                    return;
                }
                final String normalizedBase = baseUrl.trim().replaceAll("/+$", "");
                if (skipProbe) {
                    final String targetAuthUrl = normalizedBase + "/?native_auth=1";
                    runOnUiThread(() -> {
                        try {
                            Intent browserIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(targetAuthUrl));
                            browserIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            startActivity(browserIntent);
                            dispatchJsEvent("window.dispatchEvent(new CustomEvent('hisn-native-auth-status', { detail: { ok: true, status: 'opened', testedUrl: " + JSONObject.quote(normalizedBase) + " } }));");
                        } catch (Exception openEx) {
                            dispatchJsEvent("window.dispatchEvent(new CustomEvent('hisn-native-auth-status', { detail: { ok: false, reason: 'browser_error', testedUrl: " + JSONObject.quote(normalizedBase) + " } }));");
                        }
                    });
                    return;
                }
                new Thread(() -> {
                    java.net.HttpURLConnection conn = null;
                    try {
                        java.net.URL url = new java.net.URL(normalizedBase + "/");
                        conn = (java.net.HttpURLConnection) url.openConnection();
                        conn.setRequestMethod("GET");
                        conn.setInstanceFollowRedirects(false);
                        conn.setConnectTimeout(10000);
                        conn.setReadTimeout(10000);
                        int status = conn.getResponseCode();
                        String location = conn.getHeaderField("Location");
                        boolean cookieGate = location != null && location.contains("__cookie_check");
                        if (status >= 200 && status < 400 && !cookieGate) {
                            final String targetAuthUrl = normalizedBase + "/?native_auth=1";
                            runOnUiThread(() -> {
                                try {
                                    Intent browserIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(targetAuthUrl));
                                    browserIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                                    startActivity(browserIntent);
                                    dispatchJsEvent("window.dispatchEvent(new CustomEvent('hisn-native-auth-status', { detail: { ok: true, status: 'opened', testedUrl: " + JSONObject.quote(normalizedBase) + " } }));");
                                } catch (Exception openEx) {
                                    dispatchJsEvent("window.dispatchEvent(new CustomEvent('hisn-native-auth-status', { detail: { ok: false, reason: 'browser_error', testedUrl: " + JSONObject.quote(normalizedBase) + " } }));");
                                }
                            });
                        } else {
                            String reason = cookieGate ? "cookie_gate" : "not_published";
                            dispatchJsEvent("window.dispatchEvent(new CustomEvent('hisn-native-auth-status', { detail: { ok: false, reason: " + JSONObject.quote(reason) + ", httpStatus: " + status + ", testedUrl: " + JSONObject.quote(normalizedBase) + ", sha1: " + JSONObject.quote(getAppSigningSha1()) + " } }));");
                        }
                    } catch (Exception ex) {
                        dispatchJsEvent("window.dispatchEvent(new CustomEvent('hisn-native-auth-status', { detail: { ok: false, reason: 'network', testedUrl: " + JSONObject.quote(normalizedBase) + ", sha1: " + JSONObject.quote(getAppSigningSha1()) + " } }));");
                    } finally {
                        if (conn != null) {
                            try {
                                conn.disconnect();
                            } catch (Exception ignored) {
                            }
                        }
                    }
                }, "HisnNativeAuthCheck").start();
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
                runOnUiThread(() -> launchOverlayNoticeSettingsCascade());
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
            public String getTasbihState() {
                return buildTasbihStateJson();
            }

            @JavascriptInterface
            public void setTasbihState(int count, int target, String presetId, String dhikr) {
                int safeCount = Math.max(0, count);
                int safeTarget = Math.max(0, target);
                String safePresetId = (presetId != null && !presetId.trim().isEmpty()) ? presetId.trim() : "free";
                String safeDhikr = dhikr != null ? dhikr : "";
                synchronized (SYNC_LOCK) {
                    SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                    prefs.edit()
                            .putInt("floating_count", safeCount)
                            .putInt("floating_tasbih_count", safeCount)
                            .putInt("floating_tasbih_target", safeTarget)
                            .putString("floating_tasbih_preset_id", safePresetId)
                            .putString("floating_tasbih_dhikr", safeDhikr)
                            .commit();
                }
                if (FloatingTasbihService.isCurrentlyActive()) {
                    Intent refresh = new Intent(MainActivity.this, FloatingTasbihService.class);
                    refresh.setAction("REFRESH");
                    try {
                        startService(refresh);
                    } catch (Exception ignored) {
                    }
                }
            }

            @JavascriptInterface
            public void setTasbihShape(String shape) {
                String safeShape = (shape != null && !shape.trim().isEmpty()) ? shape.trim() : "golden-rosary";
                synchronized (SYNC_LOCK) {
                    SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                    prefs.edit()
                            .putString("floating_tasbih_shape", safeShape)
                            .commit();
                }
                if (FloatingTasbihService.isCurrentlyActive()) {
                    Intent refresh = new Intent(MainActivity.this, FloatingTasbihService.class);
                    refresh.setAction("REFRESH");
                    try {
                        startService(refresh);
                    } catch (Exception ignored) {
                    }
                }
            }

            @JavascriptInterface
            public void setTasbihStateWithShape(int count, int target, String presetId, String dhikr, String shape) {
                setTasbihShape(shape);
                setTasbihState(count, target, presetId, dhikr);
            }

            @JavascriptInterface
            public void setPopupConfig(String template, String animation) {
                setPopupConfig(template, animation, null, null, null);
            }

            @JavascriptInterface
            public void setPopupConfig(String template, String animation, String lang) {
                setPopupConfig(template, animation, lang, null, null);
            }

            @JavascriptInterface
            public void setPopupConfig(String template, String animation, String lang, String colorTheme, String iconStyle) {
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                SharedPreferences.Editor editor = prefs.edit()
                        .putString("popup_template", template != null ? template : "glass-card")
                        .putString("popup_animation", animation != null ? animation : "slide-top");
                if (lang != null && !lang.trim().isEmpty()) {
                    editor.putString("popup_lang", lang.trim());
                }
                if (colorTheme != null && !colorTheme.trim().isEmpty()) {
                    editor.putString("popup_color_theme", colorTheme.trim());
                }
                if (iconStyle != null && !iconStyle.trim().isEmpty()) {
                    editor.putString("popup_icon_style", iconStyle.trim());
                }
                editor.commit();
                if (FloatingTasbihService.isCurrentlyActive()) {
                    Intent refresh = new Intent(MainActivity.this, FloatingTasbihService.class);
                    refresh.setAction("REFRESH");
                    try {
                        startService(refresh);
                    } catch (Exception ignored) {
                    }
                }
            }

            @JavascriptInterface
            public void setPopupPosition(String position) {
                String normalized = "top";
                if ("center".equals(position) || "bottom".equals(position)) {
                    normalized = position;
                }
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                prefs.edit()
                        .putString("popup_position", normalized)
                        .putInt("popup_y_px", -1)
                        .apply();
            }

            @JavascriptInterface
            public void updateMediaSession(
                    String title,
                    String artist,
                    String album,
                    boolean isPlaying,
                    long positionMs,
                    long durationMs,
                    boolean canPrev,
                    boolean canNext
            ) {
                try {
                    Intent svc = new Intent(MainActivity.this, MediaPlaybackService.class);
                    svc.setAction(MediaPlaybackService.ACTION_UPDATE);
                    svc.putExtra("title", title != null ? title : "");
                    svc.putExtra("artist", artist != null ? artist : "");
                    svc.putExtra("album", album != null ? album : "");
                    svc.putExtra("isPlaying", isPlaying);
                    svc.putExtra("positionMs", Math.max(0L, positionMs));
                    svc.putExtra("durationMs", Math.max(0L, durationMs));
                    svc.putExtra("canPrev", canPrev);
                    svc.putExtra("canNext", canNext);
                    if (Build.VERSION.SDK_INT >= 26 && isPlaying) {
                        try {
                            startForegroundService(svc);
                        } catch (Exception fgErr) {
                            startService(svc);
                        }
                    } else {
                        startService(svc);
                    }
                } catch (Exception ignored) {
                }
            }

            @JavascriptInterface
            public void clearMediaSession() {
                try {
                    Intent svc = new Intent(MainActivity.this, MediaPlaybackService.class);
                    svc.setAction(MediaPlaybackService.ACTION_CLEAR);
                    startService(svc);
                } catch (Exception ignored) {
                }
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
                showStyledPopup("glass-card", title, "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ", 10, lang);
            }

            @JavascriptInterface
            public void showStyledPopup(String template, String title, String body, int target) {
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                String lang = prefs.getString("popup_lang", "ar");
                showStyledPopup(template, title, body, target, lang);
            }

            @JavascriptInterface
            public void showStyledPopup(String template, String title, String body, int target, String lang) {
                showStyledPopupWithSound(template, title, body, target, lang, null);
            }

            @JavascriptInterface
            public void showStyledPopupWithSound(String template, String title, String body, int target, String lang, String soundId) {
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
                if (soundId != null && !soundId.trim().isEmpty()) {
                    i.putExtra("soundId", soundId.trim());
                }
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
                        : prefs.getString("popup_template", "glass-card");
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
            public void previewStyledPopup(
                    String template,
                    String animation,
                    String colorTheme,
                    String iconStyle,
                    String title,
                    String body,
                    int target,
                    String lang,
                    boolean liveUpdate,
                    long autoCloseMs
            ) {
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
                        : prefs.getString("popup_template", "glass-card");
                String resolvedAnim = (animation != null && !animation.trim().isEmpty())
                        ? animation.trim()
                        : prefs.getString("popup_animation", "slide-top");
                String resolvedColorTheme = (colorTheme != null && !colorTheme.trim().isEmpty())
                        ? colorTheme.trim()
                        : prefs.getString("popup_color_theme", "theme");
                String resolvedIconStyle = (iconStyle != null && !iconStyle.trim().isEmpty())
                        ? iconStyle.trim()
                        : prefs.getString("popup_icon_style", "bell");
                String resolvedLang = (lang != null && !lang.trim().isEmpty())
                        ? lang.trim()
                        : prefs.getString("popup_lang", "ar");

                prefs.edit()
                        .putString("popup_template", resolvedTemplate)
                        .putString("popup_animation", resolvedAnim)
                        .putString("popup_color_theme", resolvedColorTheme)
                        .putString("popup_icon_style", resolvedIconStyle)
                        .putString("popup_lang", resolvedLang)
                        .apply();

                Intent i = new Intent(MainActivity.this, FloatingCapsuleService.class);
                i.putExtra("template", resolvedTemplate);
                i.putExtra("animation", resolvedAnim);
                i.putExtra("colorTheme", resolvedColorTheme);
                i.putExtra("iconStyle", resolvedIconStyle);
                i.putExtra("title", title);
                i.putExtra("body", body);
                i.putExtra("target", target);
                i.putExtra("lang", resolvedLang);
                i.putExtra("isPreview", true);
                i.putExtra("liveUpdate", liveUpdate);
                i.putExtra("soundHandled", liveUpdate);
                if (autoCloseMs > 0L) {
                    i.putExtra("previewAutoCloseMs", autoCloseMs);
                }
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
                scheduleExactPopup(id, triggerAtMillis, "glass-card", title, "", 0, lang);
            }

            @JavascriptInterface
            public void scheduleExactPopup(int id, long triggerAtMillis, String template, String title, String body, int target) {
                SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                String lang = prefs.getString("popup_lang", "ar");
                scheduleExactPopup(id, triggerAtMillis, template, title, body, target, lang);
            }

            @JavascriptInterface
            public boolean hasCustomAudio(String keyOrSoundId) {
                return AlertSoundPlayer.hasCustomAudioFile(MainActivity.this, keyOrSoundId);
            }

            @JavascriptInterface
            public void setCategoryCustomAudio(String categoryKey, String base64Data) {
                String filename = AlertSoundPlayer.getCategoryCustomFileName(categoryKey);
                if (filename == null || base64Data == null || base64Data.isEmpty()) return;
                if ("__CLEAR__".equals(base64Data)) {
                    File existing = new File(getFilesDir(), filename);
                    if (existing.exists()) {
                        existing.delete();
                    }
                    return;
                }
                try {
                    String cleanBase64 = base64Data;
                    int commaIdx = cleanBase64.indexOf(',');
                    if (commaIdx >= 0) {
                        cleanBase64 = cleanBase64.substring(commaIdx + 1);
                    }
                    byte[] decoded = Base64.decode(cleanBase64, Base64.DEFAULT);
                    if (decoded == null || decoded.length == 0) return;
                    File tmpFile = new File(getFilesDir(), filename + ".tmp");
                    try (FileOutputStream fos = new FileOutputStream(tmpFile, false)) {
                        fos.write(decoded);
                        fos.flush();
                    }
                    File targetFile = new File(getFilesDir(), filename);
                    if (targetFile.exists()) {
                        targetFile.delete();
                    }
                    tmpFile.renameTo(targetFile);
                } catch (Exception ignored) {
                }
            }

            @JavascriptInterface
            public void cancelExactAlarmRange(int startId, int count) {
                AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                if (am == null || count <= 0) return;
                int safeCount = Math.min(count, 200);
                int flags = Build.VERSION.SDK_INT >= 23
                        ? (PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE)
                        : PendingIntent.FLAG_NO_CREATE;
                for (int offset = 0; offset < safeCount; offset++) {
                    int reqCode = startId + offset;
                    Intent intent = new Intent(MainActivity.this, ExactAlarmReceiver.class);
                    PendingIntent pi = PendingIntent.getBroadcast(MainActivity.this, reqCode, intent, flags);
                    if (pi != null) {
                        try {
                            am.cancel(pi);
                        } catch (Exception ignored) {
                        }
                        try {
                            pi.cancel();
                        } catch (Exception ignored) {
                        }
                    }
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

            @JavascriptInterface
            public boolean saveMediaToGallery(String base64Data, String mimeType, String fileName) {
                if (base64Data == null || base64Data.isEmpty()) return false;
                File tmp = null;
                try {
                    String clean = base64Data;
                    int commaIdx = clean.indexOf(',');
                    if (commaIdx >= 0) clean = clean.substring(commaIdx + 1);
                    byte[] bytes = Base64.decode(clean, Base64.DEFAULT);
                    if (bytes == null || bytes.length == 0) return false;
                    tmp = writeBytesToTempFile(bytes, "save");
                    if (tmp == null) return false;
                    return saveFileToGalleryInternal(tmp, mimeType, fileName);
                } catch (Throwable ignored) {
                    return false;
                } finally {
                    if (tmp != null) {
                        try { tmp.delete(); } catch (Exception ignored) {}
                    }
                }
            }

            @JavascriptInterface
            public boolean shareMedia(String base64Data, String mimeType, String fileName, String title) {
                if (base64Data == null || base64Data.isEmpty()) return false;
                File tmp = null;
                try {
                    String clean = base64Data;
                    int commaIdx = clean.indexOf(',');
                    if (commaIdx >= 0) clean = clean.substring(commaIdx + 1);
                    byte[] bytes = Base64.decode(clean, Base64.DEFAULT);
                    if (bytes == null || bytes.length == 0) return false;
                    tmp = writeBytesToTempFile(bytes, "share");
                    if (tmp == null) return false;
                    return launchNativeFileShare(tmp, mimeType, fileName, title);
                } catch (Throwable ignored) {
                    return false;
                } finally {
                    if (tmp != null) {
                        try { tmp.delete(); } catch (Exception ignored) {}
                    }
                }
            }

            @JavascriptInterface
            public String beginMediaSave(String mimeType, String fileName) {
                try {
                    String normalizedMime = normalizeMediaMimeType(mimeType, fileName);
                    String safeName = sanitizeMediaFileName(fileName, normalizedMime);
                    File stageDir = new File(getCacheDir(), "media_staging");
                    if (!stageDir.exists() && !stageDir.mkdirs()) {
                        return "";
                    }
                    String sessionId = UUID.randomUUID().toString();
                    File tmpFile = new File(stageDir, sessionId + ".part");
                    if (tmpFile.exists()) tmpFile.delete();
                    if (!tmpFile.createNewFile()) {
                        return "";
                    }
                    pendingMediaUploads.put(sessionId, new PendingMediaUpload(tmpFile, normalizedMime, safeName));
                    return sessionId;
                } catch (Throwable ignored) {
                    return "";
                }
            }

            @JavascriptInterface
            public boolean appendMediaChunk(String sessionId, String base64Chunk) {
                if (sessionId == null || sessionId.isEmpty() || base64Chunk == null || base64Chunk.isEmpty()) {
                    return false;
                }
                PendingMediaUpload session = pendingMediaUploads.get(sessionId);
                if (session == null || !session.file.exists()) return false;
                try {
                    byte[] chunk = Base64.decode(base64Chunk, Base64.DEFAULT);
                    if (chunk == null || chunk.length == 0) return true;
                    try (FileOutputStream fos = new FileOutputStream(session.file, true)) {
                        fos.write(chunk);
                        fos.flush();
                    }
                    return true;
                } catch (Throwable ignored) {
                    return false;
                }
            }

            @JavascriptInterface
            public void cancelMediaSave(String sessionId) {
                if (sessionId == null || sessionId.isEmpty()) return;
                PendingMediaUpload session = pendingMediaUploads.remove(sessionId);
                if (session != null && session.file.exists()) {
                    try { session.file.delete(); } catch (Exception ignored) {}
                }
            }

            @JavascriptInterface
            public boolean commitMediaSaveToGallery(String sessionId) {
                if (sessionId == null || sessionId.isEmpty()) return false;
                PendingMediaUpload session = pendingMediaUploads.remove(sessionId);
                if (session == null) return false;
                try {
                    return saveFileToGalleryInternal(session.file, session.mimeType, session.fileName);
                } finally {
                    if (session.file.exists()) {
                        try { session.file.delete(); } catch (Exception ignored) {}
                    }
                }
            }

            @JavascriptInterface
            public boolean commitMediaShare(String sessionId, String title) {
                if (sessionId == null || sessionId.isEmpty()) return false;
                PendingMediaUpload session = pendingMediaUploads.remove(sessionId);
                if (session == null) return false;
                try {
                    return launchNativeFileShare(session.file, session.mimeType, session.fileName, title);
                } finally {
                    if (session.file.exists()) {
                        try { session.file.delete(); } catch (Exception ignored) {}
                    }
                }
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
    public void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_CODE_NATIVE_GOOGLE_AUTH) {
            Task<GoogleSignInAccount> task = GoogleSignIn.getSignedInAccountFromIntent(data);
            try {
                GoogleSignInAccount account = task.getResult(ApiException.class);
                String idToken = account != null ? account.getIdToken() : null;
                if (idToken != null && !idToken.isEmpty()) {
                    String callbackUri = "hisnmuslim://auth#idToken=" + Uri.encode(idToken);
                    pendingNativeAuthCallbackUrl = callbackUri;
                    dispatchJsEvent("window.dispatchEvent(new CustomEvent('hisn-native-auth-callback', { detail: " + JSONObject.quote(callbackUri) + " }));");
                } else {
                    dispatchJsEvent("window.dispatchEvent(new CustomEvent('hisn-native-auth-status', { detail: { ok: false, reason: 'native_not_configured', sha1: " + JSONObject.quote(getAppSigningSha1()) + " } }));");
                }
            } catch (ApiException e) {
                int code = e.getStatusCode();
                if (code == 12501) {
                    dispatchJsEvent("window.dispatchEvent(new CustomEvent('hisn-native-auth-status', { detail: { ok: false, reason: 'cancelled', statusCode: " + code + " } }));");
                } else {
                    dispatchJsEvent("window.dispatchEvent(new CustomEvent('hisn-native-auth-status', { detail: { ok: false, reason: 'native_not_configured', statusCode: " + code + ", sha1: " + JSONObject.quote(getAppSigningSha1()) + " } }));");
                }
            }
        }
    }

    @Override
    public void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleTileLaunchIntent(intent);
        handleAuthCallbackIntent(intent);
    }

    @Override
    public void onPause() {
        activityPausedForSettings = true;
        super.onPause();
    }

    @Override
    public void onResume() {
        activityPausedForSettings = false;
        super.onResume();
        dispatchPermissionsChangedEvent();
        dispatchPendingTasbihEvent();
        boolean liveActive = FloatingTasbihService.isCurrentlyActive();
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        if (!FloatingTasbihService.isServiceRunning() && prefs.getBoolean("floating_tasbih_visible", false)) {
            prefs.edit().putBoolean("floating_tasbih_visible", false).apply();
        }
        dispatchFloatingTasbihStateEvent(liveActive);
        dispatchTasbihConfigChangedEvent();
    }

    @Override
    public void onDestroy() {
        noticeUiHandler.removeCallbacksAndMessages(null);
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
