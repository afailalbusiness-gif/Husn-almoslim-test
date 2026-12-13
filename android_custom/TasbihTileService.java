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
 * Accurately reflects live active/inactive state and toggles Tasbih ON/OFF
 * with immediate tile color and subtitle updates.
 */
public class TasbihTileService extends TileService {

    @Override
    public void onStartListening() {
        super.onStartListening();
        SharedPreferences prefs = getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE);
        boolean liveActive = FloatingTasbihService.isCurrentlyActive();
        if (!FloatingTasbihService.isServiceRunning() && prefs.getBoolean("floating_tasbih_visible", false)) {
            prefs.edit().putBoolean("floating_tasbih_visible", false).apply();
        }
        renderTileState(liveActive, prefs.getInt("floating_count", 0));
    }

    private void renderTileState(boolean isActive, int count) {
        Tile t = getQsTile();
        if (t == null) return;

        try {
            t.setIcon(Icon.createWithResource(this, R.drawable.ic_tasbih_tile));
        } catch (Exception ignored) {
        }

        t.setState(isActive ? Tile.STATE_ACTIVE : Tile.STATE_INACTIVE);
        t.setLabel(count > 0 ? "مسبحة (" + count + ")" : "مسبحة");
        if (Build.VERSION.SDK_INT >= 29) {
            if (isActive) {
                t.setSubtitle(count > 0 ? "قيد التشغيل · " + count : "قيد التشغيل");
            } else {
                t.setSubtitle(count > 0 ? "متوقفة · " + count : "متوقفة");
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
        boolean currentlyActive = FloatingTasbihService.isCurrentlyActive();
        boolean nextActive = !currentlyActive;

        prefs.edit().putBoolean("floating_tasbih_visible", nextActive).commit();
        renderTileState(nextActive, prefs.getInt("floating_count", 0));

        Intent serviceIntent = new Intent(this, FloatingTasbihService.class);
        serviceIntent.setAction(nextActive ? "TOGGLE_ON" : "TOGGLE_OFF");
        try {
            if (Build.VERSION.SDK_INT >= 26) {
                startForegroundService(serviceIntent);
            } else {
                startService(serviceIntent);
            }
        } catch (Exception ignored) {
        }
    }
}
