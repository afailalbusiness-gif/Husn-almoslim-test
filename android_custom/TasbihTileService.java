package com.hisn.muslim.app;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

/**
 * Android Quick Settings Tile for the Floating Tasbih.
 * Allows toggling on/off directly from the notification shade / quick settings panel
 * while preserving the user's tasbih count in SharedPreferences.
 */
public class TasbihTileService extends TileService {

    @Override
    public void onStartListening() {
        super.onStartListening();
        updateTileFromPrefs();
    }

    private void updateTileFromPrefs() {
        Tile t = getQsTile();
        if (t == null) return;

        SharedPreferences prefs = getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE);
        boolean isVisible = prefs.getBoolean("floating_tasbih_visible", false);
        int count = prefs.getInt("floating_count", 0);

        try {
            t.setIcon(Icon.createWithResource(this, R.drawable.ic_tasbih_tile));
        } catch (Exception ignored) {}

        if (isVisible) {
            t.setState(Tile.STATE_ACTIVE);
            t.setLabel(count > 0 ? "مسبحة (" + count + ")" : "مسبحة");
            if (Build.VERSION.SDK_INT >= 29) {
                t.setSubtitle("نشطة · " + count);
            }
        } else {
            t.setState(Tile.STATE_INACTIVE);
            t.setLabel(count > 0 ? "مسبحة (" + count + ")" : "مسبحة");
            if (Build.VERSION.SDK_INT >= 29) {
                t.setSubtitle(count > 0 ? "متوقفة (" + count + ")" : "متوقفة");
            }
        }
        t.updateTile();
    }

    @Override
    public void onClick() {
        super.onClick();
        if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(this)) {
            Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if (Build.VERSION.SDK_INT >= 34) {
                startActivityAndCollapse(PendingIntent.getActivity(this, 1, i, PendingIntent.FLAG_IMMUTABLE));
            } else {
                startActivityAndCollapse(i);
            }
            return;
        }

        SharedPreferences prefs = getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE);
        boolean currentVisible = prefs.getBoolean("floating_tasbih_visible", false);
        boolean nextVisible = !currentVisible;
        prefs.edit().putBoolean("floating_tasbih_visible", nextVisible).apply();

        Intent serviceIntent = new Intent(this, FloatingTasbihService.class);
        serviceIntent.setAction(nextVisible ? "TOGGLE_ON" : "TOGGLE_OFF");
        if (Build.VERSION.SDK_INT >= 26) {
            startForegroundService(serviceIntent);
        } else {
            startService(serviceIntent);
        }

        updateTileFromPrefs();
    }
}
