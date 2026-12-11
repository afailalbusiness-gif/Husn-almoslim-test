package com.hisn.muslim.app;

import android.animation.ValueAnimator;
import android.app.*;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.os.*;
import android.view.*;
import android.view.animation.*;
import android.widget.*;

public class FloatingTasbihService extends Service {
    private WindowManager wm;
    private FrameLayout root, orbWrap;
    private LinearLayout panel;
    private OrbView orb;
    private TextView pCount;
    private int count = 0, target = 33, sw = 1080;
    private boolean visible = true;
    private SharedPreferences prefs;

    @Override
    public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(new NotificationChannel("hisn_t", "المسبحة", NotificationManager.IMPORTANCE_MIN));
            PendingIntent pi = PendingIntent.getService(this, 2, new Intent(this, FloatingTasbihService.class).setAction("TOGGLE"), PendingIntent.FLAG_IMMUTABLE);
            startForeground(7711, new Notification.Builder(this, "hisn_t").setContentTitle("مسبحة حِصْنُ الْمُسْلِمِ").setSmallIcon(R.drawable.ic_tasbih_tile).setContentIntent(pi).setOngoing(true).build());
        }
        wm = (WindowManager) getSystemService(WINDOW_SERVICE);
        sw = getResources().getDisplayMetrics().widthPixels;
        float d = getResources().getDisplayMetrics().density;
        int type = Build.VERSION.SDK_INT >= 26 ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY : WindowManager.LayoutParams.TYPE_PHONE;
        prefs = getSharedPreferences("hisn_floating_prefs", MODE_PRIVATE);
        count = prefs.getInt("floating_count", 0);
        target = prefs.getInt("floating_target", 33);

        WindowManager.LayoutParams p = new WindowManager.LayoutParams(-2, -2, type, 40 | 524288, PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.TOP | Gravity.START;
        p.x = (int) (12 * d);
        p.y = (int) (260 * d);

        root = new FrameLayout(this);
        orbWrap = new FrameLayout(this);
        int box = (int) (84 * d);
        orb = new OrbView(this, d);
        orbWrap.addView(orb, new FrameLayout.LayoutParams(box, box));

        BadgeView badge = new BadgeView(this, d);
        FrameLayout.LayoutParams bp = new FrameLayout.LayoutParams((int) (22 * d), (int) (22 * d));
        bp.setMargins((int) (6 * d), (int) (6 * d), 0, 0);
        orbWrap.addView(badge, bp);
        root.addView(orbWrap);

        panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setPadding((int) (12 * d), (int) (10 * d), (int) (12 * d), (int) (10 * d));
        panel.setVisibility(View.GONE);
        GradientDrawable pbg = new GradientDrawable();
        pbg.setCornerRadius(20 * d);
        pbg.setColor(Color.parseColor("#B314120F"));
        pbg.setStroke((int) (1.5f * d), Color.parseColor("#80F59E0B"));
        panel.setBackground(pbg);

        LinearLayout hdr = new LinearLayout(this);
        hdr.setGravity(Gravity.CENTER_VERTICAL);
        pCount = new TextView(this);
        pCount.setTextColor(Color.parseColor("#F59E0B"));
        pCount.setTextSize(13);
        pCount.setTypeface(Typeface.DEFAULT_BOLD);
        hdr.addView(pCount, new LinearLayout.LayoutParams(0, -2, 1f));

        TextView rst = mBtn("↺", "#26231D", "#FFFFFF", d), col = mBtn("⤡", "#26231D", "#F59E0B", d), hid = mBtn("✕", "#3F1515", "#F87171", d);
        LinearLayout.LayoutParams mb = new LinearLayout.LayoutParams((int) (26 * d), (int) (26 * d));
        mb.setMargins((int) (5 * d), 0, 0, 0);
        hdr.addView(rst, mb);
        hdr.addView(col, mb);
        hdr.addView(hid, mb);
        panel.addView(hdr);

        LinearLayout trow = new LinearLayout(this);
        trow.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(-1, -2);
        tp.setMargins(0, (int) (8 * d), 0, 0);
        for (int tg : new int[]{0, 33, 100}) {
            TextView c = new TextView(this);
            c.setText(tg == 0 ? "∞" : String.valueOf(tg));
            c.setTextColor(Color.WHITE);
            c.setTextSize(12);
            c.setPadding((int) (12 * d), (int) (4 * d), (int) (12 * d), (int) (4 * d));
            GradientDrawable cbg = new GradientDrawable();
            cbg.setCornerRadius(12 * d);
            cbg.setColor(Color.parseColor("#26231D"));
            c.setBackground(cbg);
            LinearLayout.LayoutParams clp = new LinearLayout.LayoutParams(-2, -2);
            clp.setMargins((int) (4 * d), 0, (int) (4 * d), 0);
            c.setOnClickListener(v -> { target = tg; prefs.edit().putInt("floating_target", tg).apply(); upd(); orb.invalidate(); });
            trow.addView(c, clp);
        }
        panel.addView(trow, tp);
        root.addView(panel, new FrameLayout.LayoutParams((int) (210 * d), -2));
        upd();

        badge.setOnClickListener(v -> { orbWrap.setVisibility(View.GONE); panel.setVisibility(View.VISIBLE); });
        col.setOnClickListener(v -> { panel.setVisibility(View.GONE); orbWrap.setVisibility(View.VISIBLE); });
        hid.setOnClickListener(v -> { visible = false; root.setVisibility(View.GONE); });
        rst.setOnClickListener(v -> { count = 0; prefs.edit().putInt("floating_count", 0).apply(); upd(); orb.ripple(); });

        orb.setOnTouchListener(new View.OnTouchListener() {
            int ix, iy; float tx, ty; boolean drag;
            public boolean onTouch(View v, MotionEvent e) {
                if (e.getAction() == 0) { ix = p.x; iy = p.y; tx = e.getRawX(); ty = e.getRawY(); drag = false; orbWrap.animate().scaleX(0.92f).scaleY(0.92f).setDuration(70).start(); return true; }
                if (e.getAction() == 2) { int dx = (int) (e.getRawX() - tx), dy = (int) (e.getRawY() - ty); if (Math.abs(dx) > 10 || Math.abs(dy) > 10) { drag = true; p.x = ix + dx; p.y = iy + dy; wm.updateViewLayout(root, p); } return true; }
                if (e.getAction() == 1) {
                    orbWrap.animate().scaleX(1f).scaleY(1f).setDuration(200).setInterpolator(new OvershootInterpolator(1.5f)).start();
                    if (drag) { p.x = (p.x + box / 2 < sw / 2) ? (int) (6 * d) : (sw - box - (int) (6 * d)); wm.updateViewLayout(root, p); }
                    else { count++; int pend = prefs.getInt("pending_sync_count", 0) + 1; prefs.edit().putInt("floating_count", count).putInt("pending_sync_count", pend).apply(); upd(); orb.ripple(); Vibrator vb = (Vibrator) getSystemService(VIBRATOR_SERVICE); if (vb != null && Build.VERSION.SDK_INT >= 26) vb.vibrate(VibrationEffect.createOneShot(18, -1)); }
                    return true;
                }
                return false;
            }
        });
        wm.addView(root, p);
    }

    private void upd() { if (pCount != null) pCount.setText(target > 0 ? (count + " / " + target) : (count + " / ∞")); }

    private TextView mBtn(String t, String bg, String tc, float d) {
        GradientDrawable g = new GradientDrawable(); g.setShape(GradientDrawable.OVAL); g.setColor(Color.parseColor(bg));
        TextView b = new TextView(this); b.setText(t); b.setTextColor(Color.parseColor(tc)); b.setTextSize(12); b.setGravity(Gravity.CENTER); b.setBackground(g); return b;
    }

    private static class BadgeView extends View {
        Paint bg = new Paint(1), ln = new Paint(1); float d;
        BadgeView(Context c, float d) { super(c); this.d = d; bg.setColor(Color.parseColor("#E61C1B1A")); ln.setColor(Color.WHITE); ln.setStrokeWidth(1.3f * d); }
        protected void onDraw(Canvas c) { float cx = getWidth() / 2f, cy = getHeight() / 2f; c.drawCircle(cx, cy, cx - d, bg); float w = 4.5f * d; c.drawLine(cx - w, cy - 3 * d, cx + w, cy - 3 * d, ln); c.drawLine(cx - w, cy, cx + w, cy, ln); c.drawLine(cx - w, cy + 3 * d, cx + w, cy + 3 * d, ln); }
    }

    private class OrbView extends View {
        Paint bg = new Paint(1), rip = new Paint(1), trk = new Paint(1), prg = new Paint(1), tx = new Paint(1), sb = new Paint(1); RectF arc = new RectF(); float d, rp = 1f;
        OrbView(Context c, float d) { super(c); this.d = d; bg.setColor(Color.parseColor("#B314120F")); rip.setStyle(Paint.Style.STROKE); rip.setStrokeWidth(2 * d); trk.setStyle(Paint.Style.STROKE); trk.setStrokeWidth(2.6f * d); trk.setColor(Color.parseColor("#2EF59E0B")); prg.setStyle(Paint.Style.STROKE); prg.setStrokeWidth(2.6f * d); prg.setStrokeCap(Paint.Cap.ROUND); prg.setColor(Color.parseColor("#F59E0B")); tx.setColor(Color.WHITE); tx.setTextSize(15 * d); tx.setTypeface(Typeface.DEFAULT_BOLD); tx.setTextAlign(Paint.Align.CENTER); sb.setColor(Color.parseColor("#F59E0B")); sb.setTextSize(9.5f * d); sb.setTextAlign(Paint.Align.CENTER); }
        void ripple() { ValueAnimator a = ValueAnimator.ofFloat(0f, 1f); a.setDuration(450); a.setInterpolator(new DecelerateInterpolator()); a.addUpdateListener(v -> { rp = (float) v.getAnimatedValue(); invalidate(); }); a.start(); }
        protected void onDraw(Canvas c) { float cx = getWidth() / 2f, cy = getHeight() / 2f, r = 28 * d; if (rp < 1f) { rip.setColor(Color.argb((int) ((1f - rp) * 180), 245, 158, 11)); c.drawCircle(cx, cy, r + 12 * d * rp, rip); } c.drawCircle(cx, cy, r, bg); float ins = r - 3.5f * d; arc.set(cx - ins, cy - ins, cx + ins, cy + ins); c.drawCircle(cx, cy, ins, trk); if (target == 0) c.drawCircle(cx, cy, ins, prg); else { int m = count % target; c.drawArc(arc, -90f, (count > 0 && m == 0) ? 360f : (m / (float) target) * 360f, false, prg); } c.drawText(String.valueOf(count), cx, cy + 2 * d, tx); c.drawText(target == 0 ? "∞" : ("/ " + target), cx, cy + 13 * d, sb); }
    }

        @Override
    public int onStartCommand(Intent i, int f, int id) {
        if (root != null) {
            visible = (i != null && "TOGGLE".equals(i.getAction())) ? !visible : true;
            root.setVisibility(visible ? View.VISIBLE : View.GONE);
        }
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        if (root != null) wm.removeView(root);
    }
}
