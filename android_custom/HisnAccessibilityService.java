package com.hisn.muslim.app;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.AccessibilityServiceInfo;
import android.content.Context;
import android.content.Intent;
import android.view.WindowManager;
import android.view.accessibility.AccessibilityEvent;

/**
 * Dedicated accessibility service that allows Hisn al-Muslim to display the floating Tasbih
 * using TYPE_ACCESSIBILITY_OVERLAY so it stays visible and interactive even inside Android
 * system applications, MIUI security panels, and device Settings without being hidden.
 */
public class HisnAccessibilityService extends AccessibilityService {
    public static final String ACTION_ACCESSIBILITY_STATE_CHANGED = "com.hisn.muslim.app.ACTION_ACCESSIBILITY_STATE_CHANGED";
    private static volatile HisnAccessibilityService instance = null;

    public static HisnAccessibilityService getInstance() {
        return instance;
    }

    public static boolean isRunning() {
        return instance != null;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
    }

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        instance = this;

        // Configure as a lightweight non-intrusive service dedicated solely to overlay stability
        try {
            AccessibilityServiceInfo info = new AccessibilityServiceInfo();
            info.eventTypes = 0; // Does not intercept or log user UI events
            info.feedbackType = AccessibilityServiceInfo.FEEDBACK_GENERIC;
            info.flags = AccessibilityServiceInfo.FLAG_INCLUDE_NOT_IMPORTANT_VIEWS;
            setServiceInfo(info);
        } catch (Exception ignored) {
        }

        notifyStateChanged(true);
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        // No-op: Not listening to user screen events
    }

    @Override
    public void onInterrupt() {
        // No-op
    }

    @Override
    public boolean onUnbind(Intent intent) {
        instance = null;
        notifyStateChanged(false);
        return super.onUnbind(intent);
    }

    @Override
    public void onDestroy() {
        instance = null;
        notifyStateChanged(false);
        super.onDestroy();
    }

    public WindowManager getServiceWindowManager() {
        try {
            return (WindowManager) getSystemService(Context.WINDOW_SERVICE);
        } catch (Exception ignored) {
            return null;
        }
    }

    private void notifyStateChanged(boolean running) {
        try {
            Intent intent = new Intent(ACTION_ACCESSIBILITY_STATE_CHANGED);
            intent.setPackage(getPackageName());
            intent.putExtra("running", running);
            sendBroadcast(intent);
        } catch (Exception ignored) {
        }
    }
}
