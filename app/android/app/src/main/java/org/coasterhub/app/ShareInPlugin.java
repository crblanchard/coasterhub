package org.coasterhub.app;

import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.Parcelable;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

// Photos shared to Coaster Hub from another app's share sheet (Carter,
// 2026-12-20: "add a button to upload to coaster hub here? Then when you open
// the app you select the roller coaster/park"). MainActivity's intent filters
// take image/* sends; this keeps their addresses and hands each photo to the
// page (app.js shareWire) one at a time, upright, shrunk to 2048px as a JPEG,
// with the date and place read from its EXIF first (the JPEG made here has
// none). The same three calls as the iPhone's ShareInPlugin.swift.
@CapacitorPlugin(name = "ShareIn")
public class ShareInPlugin extends Plugin {
    private static final int MAX = 10, EDGE = 2048;
    private final List<Uri> uris = new ArrayList<>();

    @Override
    public void load() {
        take(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (take(intent)) {
            JSObject r = new JSObject();
            r.put("count", uris.size());
            notifyListeners("shared", r);
        }
    }

    private synchronized boolean take(Intent in) {
        if (in == null || in.getType() == null || !in.getType().startsWith("image/")) return false;
        List<Uri> got = new ArrayList<>();
        if (Intent.ACTION_SEND.equals(in.getAction())) {
            Parcelable p = in.getParcelableExtra(Intent.EXTRA_STREAM);
            if (p instanceof Uri) got.add((Uri) p);
        } else if (Intent.ACTION_SEND_MULTIPLE.equals(in.getAction())) {
            ArrayList<Parcelable> ps = in.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (ps != null) for (Parcelable p : ps) if (p instanceof Uri) got.add((Uri) p);
        }
        if (got.isEmpty()) return false;
        uris.clear();
        uris.addAll(got.subList(0, Math.min(MAX, got.size())));
        // Handled: a rotation or a return to the app must not offer them again.
        in.setAction(Intent.ACTION_MAIN);
        return true;
    }

    @PluginMethod
    public synchronized void check(PluginCall call) {
        JSObject r = new JSObject();
        r.put("count", uris.size());
        call.resolve(r);
    }

    @PluginMethod
    public synchronized void clear(PluginCall call) {
        uris.clear();
        call.resolve();
    }

    @PluginMethod
    public void read(PluginCall call) {
        Uri u;
        synchronized (this) {
            int i = call.getInt("index", 0);
            if (i < 0 || i >= uris.size()) { call.reject("No shared photo " + i); return; }
            u = uris.get(i);
        }
        try {
            JSObject r = new JSObject();
            int turn = 0;
            try (InputStream s = getContext().getContentResolver().openInputStream(u)) {
                ExifInterface x = new ExifInterface(s);
                float[] ll = new float[2];
                if (x.getLatLong(ll) && (ll[0] != 0 || ll[1] != 0)) { r.put("lat", ll[0]); r.put("lon", ll[1]); }
                String d = x.getAttribute(ExifInterface.TAG_DATETIME_ORIGINAL);
                if (d == null) d = x.getAttribute(ExifInterface.TAG_DATETIME);
                if (d != null && d.matches("^\\d{4}:\\d\\d:\\d\\d.*")) r.put("taken", d.substring(0, 10).replace(':', '-'));
                int o = x.getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL);
                turn = o == ExifInterface.ORIENTATION_ROTATE_90 ? 90 : o == ExifInterface.ORIENTATION_ROTATE_180 ? 180 : o == ExifInterface.ORIENTATION_ROTATE_270 ? 270 : 0;
            } catch (Exception e) { /* no EXIF: no date or place */ }
            BitmapFactory.Options b = new BitmapFactory.Options();
            b.inJustDecodeBounds = true;
            try (InputStream s = getContext().getContentResolver().openInputStream(u)) { BitmapFactory.decodeStream(s, null, b); }
            int side = Math.max(b.outWidth, b.outHeight), sample = 1;
            while (side / (sample * 2) >= EDGE) sample *= 2;
            BitmapFactory.Options o2 = new BitmapFactory.Options();
            o2.inSampleSize = sample;
            Bitmap bm;
            try (InputStream s = getContext().getContentResolver().openInputStream(u)) { bm = BitmapFactory.decodeStream(s, null, o2); }
            if (bm == null) { call.reject("Not a photo"); return; }
            float k = Math.min(1f, (float) EDGE / Math.max(bm.getWidth(), bm.getHeight()));
            if (k < 1f || turn != 0) {
                Matrix m = new Matrix();
                m.postScale(k, k);
                m.postRotate(turn);
                Bitmap t = Bitmap.createBitmap(bm, 0, 0, bm.getWidth(), bm.getHeight(), m, true);
                if (t != bm) bm.recycle();
                bm = t;
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            bm.compress(Bitmap.CompressFormat.JPEG, 90, out);
            bm.recycle();
            r.put("data", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP));
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Could not read the photo", e);
        }
    }
}
