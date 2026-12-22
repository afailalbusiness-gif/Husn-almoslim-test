package com.hisn.muslim.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.IBinder;
import android.os.SystemClock;
import android.text.TextUtils;

public class MediaPlaybackService extends Service {
    public static final String CHANNEL_ID = "hisn_audio_playback";
    public static final int NOTIFICATION_ID = 8844;

    public static final String ACTION_UPDATE = "com.hisn.muslim.app.MEDIA_UPDATE";
    public static final String ACTION_CLEAR = "com.hisn.muslim.app.MEDIA_CLEAR";
    public static final String ACTION_PREV = "com.hisn.muslim.app.MEDIA_PREV";
    public static final String ACTION_PLAY_PAUSE = "com.hisn.muslim.app.MEDIA_PLAY_PAUSE";
    public static final String ACTION_NEXT = "com.hisn.muslim.app.MEDIA_NEXT";
    public static final String ACTION_STOP = "com.hisn.muslim.app.MEDIA_STOP";

    private MediaSession mediaSession;
    private boolean isPlaying = false;
    private boolean canPrev = false;
    private boolean canNext = false;
    private String currentTitle = "حِصْنُ الْمُسْلِمِ";
    private String currentArtist = "";
    private String currentAlbum = "حِصْنُ الْمُسْلِمِ";
    private long currentPositionMs = 0L;
    private long currentDurationMs = 0L;
    private Bitmap cachedAppIcon = null;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        ensureNotificationChannel();
        try {
            mediaSession = new MediaSession(this, "HisnDhikrAudio");
            mediaSession.setCallback(new MediaSession.Callback() {
                @Override
                public void onPlay() {
                    dispatchControl("play", -1L);
                }

                @Override
                public void onPause() {
                    dispatchControl("pause", -1L);
                }

                @Override
                public void onStop() {
                    dispatchControl("stop", -1L);
                    clearAndStopSelf();
                }

                @Override
                public void onSkipToNext() {
                    dispatchControl("next", -1L);
                }

                @Override
                public void onSkipToPrevious() {
                    dispatchControl("prev", -1L);
                }

                @Override
                public void onSeekTo(long pos) {
                    dispatchControl("seek", Math.max(0L, pos));
                }
            });
            if (Build.VERSION.SDK_INT < 26) {
                @SuppressWarnings("deprecation")
                int flags = MediaSession.FLAG_HANDLES_MEDIA_BUTTONS | MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS;
                mediaSession.setFlags(flags);
            }
            mediaSession.setActive(true);
        } catch (Exception ignored) {
        }

        try {
            int iconRes = getApplicationInfo().icon;
            if (iconRes != 0) {
                cachedAppIcon = BitmapFactory.decodeResource(getResources(), iconRes);
            }
        } catch (Exception ignored) {
            cachedAppIcon = null;
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            return START_NOT_STICKY;
        }
        String action = intent.getAction();
        if (ACTION_CLEAR.equals(action)) {
            clearAndStopSelf();
            return START_NOT_STICKY;
        }
        if (ACTION_PLAY_PAUSE.equals(action)) {
            dispatchControl(isPlaying ? "pause" : "play", -1L);
            isPlaying = !isPlaying;
            updateSessionAndNotification();
            return START_NOT_STICKY;
        }
        if (ACTION_PREV.equals(action)) {
            dispatchControl("prev", -1L);
            return START_NOT_STICKY;
        }
        if (ACTION_NEXT.equals(action)) {
            dispatchControl("next", -1L);
            return START_NOT_STICKY;
        }
        if (ACTION_STOP.equals(action)) {
            dispatchControl("stop", -1L);
            clearAndStopSelf();
            return START_NOT_STICKY;
        }

        if (ACTION_UPDATE.equals(action)) {
            String title = intent.getStringExtra("title");
            String artist = intent.getStringExtra("artist");
            String album = intent.getStringExtra("album");
            currentTitle = !TextUtils.isEmpty(title) ? title : "حِصْنُ الْمُسْلِمِ";
            currentArtist = artist != null ? artist : "";
            currentAlbum = !TextUtils.isEmpty(album) ? album : "حِصْنُ الْمُسْلِمِ";
            isPlaying = intent.getBooleanExtra("isPlaying", false);
            currentPositionMs = Math.max(0L, intent.getLongExtra("positionMs", 0L));
            currentDurationMs = Math.max(0L, intent.getLongExtra("durationMs", 0L));
            canPrev = intent.getBooleanExtra("canPrev", false);
            canNext = intent.getBooleanExtra("canNext", false);
            updateSessionAndNotification();
        }
        return START_NOT_STICKY;
    }

    private void ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm == null) return;
            NotificationChannel existing = nm.getNotificationChannel(CHANNEL_ID);
            if (existing != null) return;
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "تشغيل الأذكار الصوتية",
                    NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("بطاقة التحكم بصوت الذكر في شريط الإشعارات وشاشة القفل");
            channel.setShowBadge(false);
            channel.setSound(null, null);
            channel.enableVibration(false);
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(channel);
        }
    }

    private void dispatchControl(String controlAction, long positionMs) {
        try {
            Intent broadcast = new Intent(MainActivity.ACTION_MEDIA_CONTROL);
            broadcast.setPackage(getPackageName());
            broadcast.putExtra("action", controlAction);
            if (positionMs >= 0L) {
                broadcast.putExtra("positionMs", positionMs);
            }
            sendBroadcast(broadcast);
        } catch (Exception ignored) {
        }
    }

    private PendingIntent serviceActionIntent(String action, int reqCode) {
        Intent intent = new Intent(this, MediaPlaybackService.class);
        intent.setAction(action);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getService(this, reqCode, intent, flags);
    }

    private void updateSessionAndNotification() {
        try {
            if (mediaSession != null) {
                mediaSession.setActive(true);
                MediaMetadata.Builder metaBuilder = new MediaMetadata.Builder()
                        .putString(MediaMetadata.METADATA_KEY_TITLE, currentTitle)
                        .putString(MediaMetadata.METADATA_KEY_ARTIST, currentArtist)
                        .putString(MediaMetadata.METADATA_KEY_ALBUM, currentAlbum)
                        .putLong(MediaMetadata.METADATA_KEY_DURATION, currentDurationMs);
                if (cachedAppIcon != null) {
                    metaBuilder.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, cachedAppIcon);
                }
                mediaSession.setMetadata(metaBuilder.build());

                long actions = PlaybackState.ACTION_PLAY
                        | PlaybackState.ACTION_PAUSE
                        | PlaybackState.ACTION_PLAY_PAUSE
                        | PlaybackState.ACTION_STOP
                        | PlaybackState.ACTION_SEEK_TO;
                if (canPrev) {
                    actions |= PlaybackState.ACTION_SKIP_TO_PREVIOUS;
                }
                if (canNext) {
                    actions |= PlaybackState.ACTION_SKIP_TO_NEXT;
                }
                int state = isPlaying ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED;
                PlaybackState.Builder pb = new PlaybackState.Builder()
                        .setActions(actions)
                        .setState(state, currentPositionMs, isPlaying ? 1.0f : 0.0f, SystemClock.elapsedRealtime());
                mediaSession.setPlaybackState(pb.build());
            }

            Intent launchIntent = new Intent(this, MainActivity.class);
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int contentFlags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 23) {
                contentFlags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent contentPi = PendingIntent.getActivity(this, 100, launchIntent, contentFlags);

            Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                    ? new Notification.Builder(this, CHANNEL_ID)
                    : new Notification.Builder(this);

            builder.setSmallIcon(R.drawable.ic_tasbih_tile)
                    .setContentTitle(currentTitle)
                    .setContentText(!TextUtils.isEmpty(currentArtist) ? currentArtist : currentAlbum)
                    .setSubText(currentAlbum)
                    .setContentIntent(contentPi)
                    .setVisibility(Notification.VISIBILITY_PUBLIC)
                    .setShowWhen(false)
                    .setOngoing(isPlaying)
                    .setOnlyAlertOnce(true)
                    .setDeleteIntent(serviceActionIntent(ACTION_STOP, 105));

            if (cachedAppIcon != null) {
                builder.setLargeIcon(cachedAppIcon);
            }

            int idx = 0;
            int prevIdx = -1;
            int playPauseIdx;
            int nextIdx = -1;

            if (canPrev) {
                builder.addAction(new Notification.Action.Builder(
                        android.R.drawable.ic_media_previous,
                        "السابق",
                        serviceActionIntent(ACTION_PREV, 101)
                ).build());
                prevIdx = idx++;
            }

            builder.addAction(new Notification.Action.Builder(
                    isPlaying ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                    isPlaying ? "إيقاف مؤقت" : "تشغيل",
                    serviceActionIntent(ACTION_PLAY_PAUSE, 102)
            ).build());
            playPauseIdx = idx++;

            if (canNext) {
                builder.addAction(new Notification.Action.Builder(
                        android.R.drawable.ic_media_next,
                        "التالي",
                        serviceActionIntent(ACTION_NEXT, 103)
                ).build());
                nextIdx = idx++;
            }

            builder.addAction(new Notification.Action.Builder(
                    android.R.drawable.ic_menu_close_clear_cancel,
                    "إغلاق",
                    serviceActionIntent(ACTION_STOP, 104)
            ).build());

            if (Build.VERSION.SDK_INT >= 21 && mediaSession != null) {
                Notification.MediaStyle style = new Notification.MediaStyle()
                        .setMediaSession(mediaSession.getSessionToken());
                if (prevIdx >= 0 && nextIdx >= 0) {
                    style.setShowActionsInCompactView(prevIdx, playPauseIdx, nextIdx);
                } else if (prevIdx >= 0) {
                    style.setShowActionsInCompactView(prevIdx, playPauseIdx);
                } else if (nextIdx >= 0) {
                    style.setShowActionsInCompactView(playPauseIdx, nextIdx);
                } else {
                    style.setShowActionsInCompactView(playPauseIdx);
                }
                builder.setStyle(style);
            }

            Notification notification = builder.build();
            if (isPlaying) {
                try {
                    if (Build.VERSION.SDK_INT >= 29) {
                        startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
                    } else {
                        startForeground(NOTIFICATION_ID, notification);
                    }
                } catch (Exception fgErr) {
                    try {
                        startForeground(NOTIFICATION_ID, notification);
                    } catch (Exception fallbackErr) {
                        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
                        if (nm != null) nm.notify(NOTIFICATION_ID, notification);
                    }
                }
            } else {
                if (Build.VERSION.SDK_INT >= 24) {
                    stopForeground(STOP_FOREGROUND_DETACH);
                } else {
                    stopForeground(false);
                }
                NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
                if (nm != null) {
                    nm.notify(NOTIFICATION_ID, notification);
                }
            }
        } catch (Exception ignored) {
        }
    }

    private void clearAndStopSelf() {
        isPlaying = false;
        try {
            if (mediaSession != null) {
                mediaSession.setActive(false);
            }
        } catch (Exception ignored) {
        }
        try {
            if (Build.VERSION.SDK_INT >= 24) {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } else {
                stopForeground(true);
            }
        } catch (Exception ignored) {
        }
        try {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.cancel(NOTIFICATION_ID);
            }
        } catch (Exception ignored) {
        }
        stopSelf();
    }

    @Override
    public void onDestroy() {
        if (mediaSession != null) {
            try {
                mediaSession.setActive(false);
                mediaSession.release();
            } catch (Exception ignored) {
            }
            mediaSession = null;
        }
        super.onDestroy();
    }
}
