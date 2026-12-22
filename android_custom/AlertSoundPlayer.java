package com.hisn.muslim.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.Random;

/**
 * Offline non-musical alert sound synthesizer and custom audio player.
 * Contains strictly zero musical melodies and zero piano/instrument timbres.
 */
public final class AlertSoundPlayer {
    public static final String CUSTOM_SOUND_FILENAME = "custom_alert_sound.dat";
    private static final int SAMPLE_RATE = 22050;

    private static final Object LOCK = new Object();
    private static final Handler MAIN_HANDLER = new Handler(Looper.getMainLooper());
    private static AudioTrack activeTrack;
    private static MediaPlayer activeMediaPlayer;
    private static Runnable stopTimerRunnable;
    private static long playbackToken = 0L;
    private static String lastPlayedSoundId = null;
    private static long lastPlayedAtMs = 0L;

    private AlertSoundPlayer() {}

    public static void playConfigured(Context context) {
        if (context == null) return;
        SharedPreferences prefs = context.getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE);
        boolean enabled = prefs.getBoolean("alert_sound_enabled", true);
        if (!enabled) return;
        String soundId = prefs.getString("alert_sound_id", "waterdrop");
        playSound(context.getApplicationContext(), soundId);
    }

    public static String getCategoryCustomFileName(String soundId) {
        if ("special-custom".equals(soundId)) return "special_custom.dat";
        if ("last-third-custom".equals(soundId)) return "last_third_custom.dat";
        if ("friday-hour-custom".equals(soundId)) return "friday_hour_custom.dat";
        if ("witr-custom".equals(soundId)) return "witr_custom.dat";
        if ("duha-custom".equals(soundId)) return "duha_custom.dat";
        if ("rawatib-custom".equals(soundId)) return "rawatib_custom.dat";
        return null;
    }

    public static boolean hasCustomAudioFile(Context context, String keyOrSoundId) {
        if (context == null || keyOrSoundId == null) return false;
        String filename = "custom".equals(keyOrSoundId)
                ? CUSTOM_SOUND_FILENAME
                : getCategoryCustomFileName(keyOrSoundId);
        if (filename == null) return false;
        File f = new File(context.getApplicationContext().getFilesDir(), filename);
        return f.exists() && f.length() > 0;
    }

    private static String getDefaultFallbackForCustom(String soundId) {
        if ("special-custom".equals(soundId)) return "special";
        if ("last-third-custom".equals(soundId)) return "last-third-1";
        if ("friday-hour-custom".equals(soundId)) return "friday-hour-1";
        if ("witr-custom".equals(soundId)) return "witr-1";
        if ("duha-custom".equals(soundId)) return "duha-1";
        if ("rawatib-custom".equals(soundId)) return "rawatib-1";
        return "waterdrop";
    }

    private static String getAssetSoundFileName(String soundId) {
        if ("special".equals(soundId)) return "special_reminder.wav";
        if ("special2".equals(soundId)) return "special_reminder_2.wav";
        if ("special3".equals(soundId)) return "special_reminder_3.wav";
        if ("last-third-1".equals(soundId)) return "last_third_1.wav";
        if ("last-third-2".equals(soundId)) return "last_third_2.wav";
        if ("last-third-3".equals(soundId)) return "last_third_3.wav";
        if ("last-third-4".equals(soundId)) return "last_third_4.wav";
        if ("friday-hour-1".equals(soundId)) return "friday_hour_1.wav";
        if ("friday-hour-2".equals(soundId)) return "friday_hour_2.wav";
        if ("friday-hour-3".equals(soundId)) return "friday_hour_3.wav";
        if ("friday-hour-4".equals(soundId)) return "friday_hour_4.wav";
        if ("witr-1".equals(soundId)) return "witr_1.wav";
        if ("witr-2".equals(soundId)) return "witr_2.wav";
        if ("duha-1".equals(soundId)) return "duha_1.wav";
        if ("duha-2".equals(soundId)) return "duha_2.wav";
        if ("rawatib-1".equals(soundId)) return "rawatib_1.wav";
        if ("rawatib-2".equals(soundId)) return "rawatib_2.wav";
        if ("rawatib-3".equals(soundId)) return "rawatib_3.wav";
        if ("rawatib-4".equals(soundId)) return "rawatib_4.wav";
        return null;
    }

    public static void playSound(Context context, String soundId) {
        if (context == null || soundId == null) return;
        long nowMs = SystemClock.elapsedRealtime();
        synchronized (LOCK) {
            if (soundId.equals(lastPlayedSoundId) && (nowMs - lastPlayedAtMs) < 450L) {
                return;
            }
            lastPlayedSoundId = soundId;
            lastPlayedAtMs = nowMs;
        }
        stop();
        if ("silent".equals(soundId) || soundId.endsWith("-silent")) return;

        final long token;
        synchronized (LOCK) {
            token = ++playbackToken;
        }

        Context appCtx = context.getApplicationContext();

        if ("custom".equals(soundId)) {
            if (playCustomFile(appCtx, CUSTOM_SOUND_FILENAME, token)) {
                return;
            }
            soundId = "waterdrop";
        } else if (soundId.endsWith("-custom")) {
            String customFile = getCategoryCustomFileName(soundId);
            if (customFile != null && playCustomFile(appCtx, customFile, token)) {
                return;
            }
            soundId = getDefaultFallbackForCustom(soundId);
        }

        String assetFile = getAssetSoundFileName(soundId);
        if (assetFile != null && playAssetSound(appCtx, assetFile, token)) {
            return;
        }

        final String resolvedId = soundId;
        new Thread(() -> playSynthesizedPcm(resolvedId, token), "HisnAlertAudio").start();
    }

    public static void stop() {
        synchronized (LOCK) {
            playbackToken++;
            if (stopTimerRunnable != null) {
                MAIN_HANDLER.removeCallbacks(stopTimerRunnable);
                stopTimerRunnable = null;
            }
            if (activeMediaPlayer != null) {
                try {
                    if (activeMediaPlayer.isPlaying()) {
                        activeMediaPlayer.stop();
                    }
                } catch (Exception ignored) {
                }
                try {
                    activeMediaPlayer.release();
                } catch (Exception ignored) {
                }
                activeMediaPlayer = null;
            }
            if (activeTrack != null) {
                try {
                    activeTrack.pause();
                    activeTrack.flush();
                } catch (Exception ignored) {
                }
                try {
                    activeTrack.release();
                } catch (Exception ignored) {
                }
                activeTrack = null;
            }
        }
    }

    private static void scheduleMediaStopTimeout(final MediaPlayer created, final long token) {
        synchronized (LOCK) {
            if (token != playbackToken || activeMediaPlayer != created) {
                return;
            }
            if (stopTimerRunnable != null) {
                MAIN_HANDLER.removeCallbacks(stopTimerRunnable);
            }
            stopTimerRunnable = () -> {
                synchronized (LOCK) {
                    if (token == playbackToken && activeMediaPlayer == created) {
                        stop();
                    }
                }
            };
            MAIN_HANDLER.postDelayed(stopTimerRunnable, 12000L);
        }
    }

    private static boolean playCustomFile(Context context, String filename, long token) {
        File audioFile = new File(context.getFilesDir(), filename);
        if (!audioFile.exists() || audioFile.length() <= 0) {
            return false;
        }
        MediaPlayer mp = null;
        try {
            mp = new MediaPlayer();
            if (Build.VERSION.SDK_INT >= 21) {
                mp.setAudioAttributes(
                        new AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                                .build()
                );
            } else {
                mp.setAudioStreamType(AudioManager.STREAM_NOTIFICATION);
            }
            mp.setDataSource(audioFile.getAbsolutePath());
            mp.setLooping(false);
            mp.prepare();

            final MediaPlayer created = mp;
            created.setLooping(false);
            created.setOnCompletionListener(player -> {
                synchronized (LOCK) {
                    if (activeMediaPlayer == created) {
                        activeMediaPlayer = null;
                        if (stopTimerRunnable != null) {
                            MAIN_HANDLER.removeCallbacks(stopTimerRunnable);
                            stopTimerRunnable = null;
                        }
                    }
                }
                try {
                    player.release();
                } catch (Exception ignored) {
                }
            });
            created.setOnErrorListener((player, what, extra) -> {
                synchronized (LOCK) {
                    if (activeMediaPlayer == created) {
                        activeMediaPlayer = null;
                        if (stopTimerRunnable != null) {
                            MAIN_HANDLER.removeCallbacks(stopTimerRunnable);
                            stopTimerRunnable = null;
                        }
                    }
                }
                try {
                    player.release();
                } catch (Exception ignored) {
                }
                return true;
            });

            synchronized (LOCK) {
                if (token != playbackToken) {
                    try {
                        created.release();
                    } catch (Exception ignored) {
                    }
                    return true;
                }
                activeMediaPlayer = created;
            }
            created.start();
            scheduleMediaStopTimeout(created, token);
            return true;
        } catch (Exception ignored) {
            if (mp != null) {
                try {
                    mp.release();
                } catch (Exception ignoredRelease) {
                }
            }
            return false;
        }
    }

    private static File ensureCachedAssetAudioFile(Context context, String assetFileName) {
        File outFile = new File(context.getCacheDir(), "hisn_asset_" + assetFileName);
        if (outFile.exists() && outFile.length() > 0) {
            return outFile;
        }
        String[] candidatePaths = new String[] {
                "public/sounds/" + assetFileName,
                "sounds/" + assetFileName
        };
        for (String path : candidatePaths) {
            File tempFile = new File(context.getCacheDir(), "hisn_asset_" + assetFileName + ".tmp");
            InputStream in = null;
            FileOutputStream out = null;
            try {
                in = context.getAssets().open(path);
                out = new FileOutputStream(tempFile, false);
                byte[] buffer = new byte[8192];
                int read;
                while ((read = in.read(buffer)) != -1) {
                    out.write(buffer, 0, read);
                }
                out.flush();
                out.close();
                out = null;
                in.close();
                in = null;
                if (tempFile.length() > 0) {
                    if (outFile.exists()) {
                        outFile.delete();
                    }
                    if (tempFile.renameTo(outFile) && outFile.exists() && outFile.length() > 0) {
                        return outFile;
                    }
                    return tempFile;
                }
            } catch (Exception ignored) {
                if (tempFile.exists()) {
                    tempFile.delete();
                }
            } finally {
                if (in != null) {
                    try {
                        in.close();
                    } catch (Exception ignoredClose) {
                    }
                }
                if (out != null) {
                    try {
                        out.close();
                    } catch (Exception ignoredClose) {
                    }
                }
            }
        }
        return null;
    }

    private static boolean playAssetSound(Context context, String assetFileName, long token) {
        MediaPlayer mp = null;
        AssetFileDescriptor afd = null;
        try {
            mp = new MediaPlayer();
            if (Build.VERSION.SDK_INT >= 21) {
                mp.setAudioAttributes(
                        new AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                                .build()
                );
            } else {
                mp.setAudioStreamType(AudioManager.STREAM_NOTIFICATION);
            }

            boolean dataSourceSet = false;
            try {
                try {
                    afd = context.getAssets().openFd("public/sounds/" + assetFileName);
                } catch (Exception ignoredFirst) {
                    afd = context.getAssets().openFd("sounds/" + assetFileName);
                }
                mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
                afd.close();
                afd = null;
                dataSourceSet = true;
            } catch (Exception openFdException) {
                if (afd != null) {
                    try {
                        afd.close();
                    } catch (Exception ignoredClose) {
                    }
                    afd = null;
                }
                File cachedAsset = ensureCachedAssetAudioFile(context, assetFileName);
                if (cachedAsset != null && cachedAsset.exists() && cachedAsset.length() > 0) {
                    mp.setDataSource(cachedAsset.getAbsolutePath());
                    dataSourceSet = true;
                }
            }

            if (!dataSourceSet) {
                mp.release();
                return false;
            }

            mp.setLooping(false);
            mp.prepare();

            final MediaPlayer created = mp;
            created.setLooping(false);
            created.setOnCompletionListener(player -> {
                synchronized (LOCK) {
                    if (activeMediaPlayer == created) {
                        activeMediaPlayer = null;
                        if (stopTimerRunnable != null) {
                            MAIN_HANDLER.removeCallbacks(stopTimerRunnable);
                            stopTimerRunnable = null;
                        }
                    }
                }
                try {
                    player.release();
                } catch (Exception ignored) {
                }
            });
            created.setOnErrorListener((player, what, extra) -> {
                synchronized (LOCK) {
                    if (activeMediaPlayer == created) {
                        activeMediaPlayer = null;
                        if (stopTimerRunnable != null) {
                            MAIN_HANDLER.removeCallbacks(stopTimerRunnable);
                            stopTimerRunnable = null;
                        }
                    }
                }
                try {
                    player.release();
                } catch (Exception ignored) {
                }
                return true;
            });

            synchronized (LOCK) {
                if (token != playbackToken) {
                    try {
                        created.release();
                    } catch (Exception ignored) {
                    }
                    return true;
                }
                activeMediaPlayer = created;
            }
            created.start();
            scheduleMediaStopTimeout(created, token);
            return true;
        } catch (Exception ignored) {
            if (afd != null) {
                try {
                    afd.close();
                } catch (Exception ignoredClose) {
                }
            }
            if (mp != null) {
                try {
                    mp.release();
                } catch (Exception ignoredRelease) {
                }
            }
            return false;
        }
    }

    private static void playSynthesizedPcm(String soundId, long token) {
        synchronized (LOCK) {
            if (token != playbackToken) return;
        }
        short[] samples = synthesizeSamples(soundId);
        if (samples == null || samples.length == 0) return;

        int bufferBytes = samples.length * 2;
        AudioTrack track = null;
        try {
            if (Build.VERSION.SDK_INT >= 21) {
                AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build();
                AudioFormat format = new AudioFormat.Builder()
                        .setSampleRate(SAMPLE_RATE)
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                        .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                        .build();
                track = new AudioTrack(
                        attrs,
                        format,
                        bufferBytes,
                        AudioTrack.MODE_STATIC,
                        AudioManager.AUDIO_SESSION_ID_GENERATE
                );
            } else {
                track = new AudioTrack(
                        AudioManager.STREAM_NOTIFICATION,
                        SAMPLE_RATE,
                        AudioFormat.CHANNEL_OUT_MONO,
                        AudioFormat.ENCODING_PCM_16BIT,
                        bufferBytes,
                        AudioTrack.MODE_STATIC
                );
            }

            track.write(samples, 0, samples.length);
            synchronized (LOCK) {
                if (token != playbackToken) {
                    try {
                        track.release();
                    } catch (Exception ignored) {
                    }
                    return;
                }
                activeTrack = track;
            }
            track.play();

            final AudioTrack playedTrack = track;
            long durationMs = Math.max(150L, (samples.length * 1000L) / SAMPLE_RATE + 120L);
            MAIN_HANDLER.postDelayed(() -> {
                synchronized (LOCK) {
                    if (activeTrack == playedTrack) {
                        activeTrack = null;
                    }
                }
                try {
                    playedTrack.release();
                } catch (Exception ignored) {
                }
            }, durationMs);
        } catch (Exception ignored) {
            if (track != null) {
                try {
                    track.release();
                } catch (Exception ignoredRelease) {
                }
            }
        }
    }

    private static short[] synthesizeSamples(String soundId) {
        if ("double-dew".equals(soundId)) {
            int n = (int) (SAMPLE_RATE * 0.25f);
            short[] buf = new short[n];
            double p1 = 0;
            double p2 = 0;
            for (int i = 0; i < n; i++) {
                double t = (double) i / SAMPLE_RATE;
                double val = 0;
                if (t < 0.105) {
                    double r = Math.min(1.0, t / 0.06);
                    double f = 520.0 * Math.pow(1220.0 / 520.0, r);
                    p1 += 2.0 * Math.PI * f / SAMPLE_RATE;
                    double env = Math.min(1.0, t / 0.008) * Math.exp(-Math.max(0, t - 0.008) * 44.0);
                    val = Math.sin(p1) * env * 0.68;
                } else if (t >= 0.115) {
                    double lt = t - 0.115;
                    double r = Math.min(1.0, lt / 0.06);
                    double f = 660.0 * Math.pow(1480.0 / 660.0, r);
                    p2 += 2.0 * Math.PI * f / SAMPLE_RATE;
                    double env = Math.min(1.0, lt / 0.008) * Math.exp(-Math.max(0, lt - 0.008) * 44.0);
                    val = Math.sin(p2) * env * 0.76;
                }
                buf[i] = clampSample(val);
            }
            return buf;
        }

        if ("wood-tap".equals(soundId)) {
            int n = (int) (SAMPLE_RATE * 0.095f);
            short[] buf = new short[n];
            double phase = 0;
            for (int i = 0; i < n; i++) {
                double t = (double) i / SAMPLE_RATE;
                double freq = 480.0 * Math.pow(270.0 / 480.0, Math.min(1.0, t / 0.05));
                phase += 2.0 * Math.PI * freq / SAMPLE_RATE;
                double env = Math.min(1.0, t / 0.004) * Math.exp(-t * 50.0);
                double wave = Math.sin(phase) * 0.85 + Math.sin(phase * 1.9) * 0.15;
                buf[i] = clampSample(wave * env * 0.74);
            }
            return buf;
        }

        if ("bamboo-knock".equals(soundId)) {
            int n = (int) (SAMPLE_RATE * 0.19f);
            short[] buf = new short[n];
            double p1 = 0;
            double p2 = 0;
            for (int i = 0; i < n; i++) {
                double t = (double) i / SAMPLE_RATE;
                double val = 0;
                if (t < 0.085) {
                    double f = 560.0 * Math.pow(350.0 / 560.0, Math.min(1.0, t / 0.045));
                    p1 += 2.0 * Math.PI * f / SAMPLE_RATE;
                    double env = Math.min(1.0, t / 0.004) * Math.exp(-t * 52.0);
                    double wave = Math.sin(p1) * 0.82 + Math.sin(p1 * 1.85) * 0.18;
                    val = wave * env * 0.72;
                } else if (t >= 0.095) {
                    double lt = t - 0.095;
                    double f = 640.0 * Math.pow(410.0 / 640.0, Math.min(1.0, lt / 0.045));
                    p2 += 2.0 * Math.PI * f / SAMPLE_RATE;
                    double env = Math.min(1.0, lt / 0.004) * Math.exp(-lt * 52.0);
                    double wave = Math.sin(p2) * 0.82 + Math.sin(p2 * 1.85) * 0.18;
                    val = wave * env * 0.78;
                }
                buf[i] = clampSample(val);
            }
            return buf;
        }

        if ("soft-pulse".equals(soundId)) {
            int n = (int) (SAMPLE_RATE * 0.24f);
            short[] buf = new short[n];
            double phase1 = 0;
            double phase2 = 0;
            for (int i = 0; i < n; i++) {
                double t = (double) i / SAMPLE_RATE;
                double val = 0;
                if (t < 0.085) {
                    phase1 += 2.0 * Math.PI * 410.0 / SAMPLE_RATE;
                    double env = Math.min(1.0, t / 0.012) * Math.exp(-Math.max(0, t - 0.01) * 48.0);
                    val = Math.sin(phase1) * env;
                } else if (t >= 0.13 && t < 0.22) {
                    double lt = t - 0.13;
                    phase2 += 2.0 * Math.PI * 450.0 / SAMPLE_RATE;
                    double env = Math.min(1.0, lt / 0.012) * Math.exp(-Math.max(0, lt - 0.01) * 48.0);
                    val = Math.sin(phase2) * env;
                }
                buf[i] = clampSample(val * 0.72);
            }
            return buf;
        }

        if ("crisp-signal".equals(soundId)) {
            int n = (int) (SAMPLE_RATE * 0.17f);
            short[] buf = new short[n];
            double phase = 0;
            for (int i = 0; i < n; i++) {
                double t = (double) i / SAMPLE_RATE;
                phase += 2.0 * Math.PI * 760.0 / SAMPLE_RATE;
                double fadeIn = Math.min(1.0, t / 0.014);
                double fadeOut = Math.exp(-Math.max(0, t - 0.014) * 28.0);
                buf[i] = clampSample(Math.sin(phase) * fadeIn * fadeOut * 0.68);
            }
            return buf;
        }

        if ("clear-ping".equals(soundId)) {
            int n = (int) (SAMPLE_RATE * 0.24f);
            short[] buf = new short[n];
            double p1 = 0;
            double p2 = 0;
            for (int i = 0; i < n; i++) {
                double t = (double) i / SAMPLE_RATE;
                double val = 0;
                if (t < 0.095) {
                    p1 += 2.0 * Math.PI * 920.0 / SAMPLE_RATE;
                    double env = Math.min(1.0, t / 0.008) * Math.exp(-Math.max(0, t - 0.008) * 44.0);
                    val = Math.sin(p1) * env;
                } else if (t >= 0.125) {
                    double lt = t - 0.125;
                    p2 += 2.0 * Math.PI * 920.0 / SAMPLE_RATE;
                    double env = Math.min(1.0, lt / 0.008) * Math.exp(-Math.max(0, lt - 0.008) * 44.0);
                    val = Math.sin(p2) * env;
                }
                buf[i] = clampSample(val * 0.68);
            }
            return buf;
        }

        if ("breeze".equals(soundId)) {
            int n = (int) (SAMPLE_RATE * 0.32f);
            short[] buf = new short[n];
            Random rng = new Random(1446L);
            double lp = 0;
            double hpPrev = 0;
            double hpOut = 0;
            for (int i = 0; i < n; i++) {
                double t = (double) i / SAMPLE_RATE;
                double white = rng.nextDouble() * 2.0 - 1.0;
                lp = lp + 0.22 * (white - lp);
                hpOut = 0.86 * (hpOut + lp - hpPrev);
                hpPrev = lp;
                double norm = t / 0.32;
                double env = Math.sin(Math.PI * Math.min(1.0, norm));
                buf[i] = clampSample(hpOut * env * 0.96);
            }
            return buf;
        }

        if ("rain-stream".equals(soundId)) {
            int n = (int) (SAMPLE_RATE * 0.28f);
            short[] buf = new short[n];
            double p1 = 0;
            double p2 = 0;
            double p3 = 0;
            for (int i = 0; i < n; i++) {
                double t = (double) i / SAMPLE_RATE;
                double val = 0;
                if (t < 0.08) {
                    double f = 680.0 * Math.pow(1320.0 / 680.0, Math.min(1.0, t / 0.045));
                    p1 += 2.0 * Math.PI * f / SAMPLE_RATE;
                    double env = Math.min(1.0, t / 0.006) * Math.exp(-Math.max(0, t - 0.006) * 52.0);
                    val = Math.sin(p1) * env * 0.56;
                } else if (t >= 0.085 && t < 0.168) {
                    double lt = t - 0.085;
                    double f = 820.0 * Math.pow(1580.0 / 820.0, Math.min(1.0, lt / 0.045));
                    p2 += 2.0 * Math.PI * f / SAMPLE_RATE;
                    double env = Math.min(1.0, lt / 0.006) * Math.exp(-Math.max(0, lt - 0.006) * 52.0);
                    val = Math.sin(p2) * env * 0.66;
                } else if (t >= 0.175) {
                    double lt = t - 0.175;
                    double f = 610.0 * Math.pow(1240.0 / 610.0, Math.min(1.0, lt / 0.045));
                    p3 += 2.0 * Math.PI * f / SAMPLE_RATE;
                    double env = Math.min(1.0, lt / 0.006) * Math.exp(-Math.max(0, lt - 0.006) * 48.0);
                    val = Math.sin(p3) * env * 0.72;
                }
                buf[i] = clampSample(val);
            }
            return buf;
        }

        // Default: waterdrop
        int n = (int) (SAMPLE_RATE * 0.135f);
        short[] buf = new short[n];
        double phase = 0;
        for (int i = 0; i < n; i++) {
            double t = (double) i / SAMPLE_RATE;
            double ratio = Math.min(1.0, t / 0.065);
            double freq = 520.0 * Math.pow(1280.0 / 520.0, ratio);
            phase += 2.0 * Math.PI * freq / SAMPLE_RATE;
            double env = Math.min(1.0, t / 0.009) * Math.exp(-Math.max(0, t - 0.009) * 42.0);
            buf[i] = clampSample(Math.sin(phase) * env * 0.76);
        }
        return buf;
    }

    private static short clampSample(double v) {
        double clamped = Math.max(-1.0, Math.min(1.0, v));
        return (short) Math.round(clamped * 32767.0);
    }
}
