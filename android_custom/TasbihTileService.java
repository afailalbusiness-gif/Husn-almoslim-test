package com.hisn.muslim.app;

import android.app.PendingIntent;
import android.content.Intent;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

public class TasbihTileService extends TileService {
    public void onStartListening() {
        Tile t = getQsTile();
        if (t != null) {
            t.setLabel("مسبحة");
            t.setIcon(Icon.createWithResource(this, R.drawable.ic_tasbih_tile));
            t.setState(Tile.STATE_ACTIVE);
            t.updateTile();
        }
    }

    public void onClick() {
        if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(this)) {
            Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if (Build.VERSION.SDK_INT >= 34) startActivityAndCollapse(PendingIntent.getActivity(this, 1, i, PendingIntent.FLAG_IMMUTABLE));
            else startActivityAndCollapse(i);
            return;
        }
        startService(new Intent(this, FloatingTasbihService.class));
    }
}
