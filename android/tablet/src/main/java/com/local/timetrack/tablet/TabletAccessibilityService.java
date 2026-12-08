package com.local.timetrack.tablet;

import android.accessibilityservice.AccessibilityService;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import android.provider.Settings;
import android.view.accessibility.AccessibilityEvent;

/**
 * Tablet-only collector.
 *
 * Privacy contract:
 * - canRetrieveWindowContent=false in the service config;
 * - never reads event text, page content, inputs, clipboard or screenshots;
 * - stores only package name, app label and start/end timestamps in app-private SQLite.
 */
public final class TabletAccessibilityService extends AccessibilityService {
    private LocalDb db;
    private String currentPackage;
    private long currentStart;

    private final BroadcastReceiver screenReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (Intent.ACTION_SCREEN_OFF.equals(intent.getAction())) {
                closeCurrent(System.currentTimeMillis());
            }
        }
    };

    @Override
    public void onServiceConnected() {
        super.onServiceConnected();
        if (db == null) db = new LocalDb(this);
        try {
            registerReceiver(screenReceiver, new IntentFilter(Intent.ACTION_SCREEN_OFF));
        } catch (Exception ignored) {
            // already registered
        }
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event == null || db == null) return;
        int type = event.getEventType();
        if (type != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED
                && type != AccessibilityEvent.TYPE_WINDOWS_CHANGED) {
            return;
        }
        CharSequence packageName = event.getPackageName();
        if (packageName == null) return;
        String pkg = packageName.toString();
        if (pkg.isEmpty() || pkg.equals(currentPackage)) return;

        long now = System.currentTimeMillis();
        closeCurrent(now);
        if (shouldIgnore(pkg)) return;
        currentPackage = pkg;
        currentStart = now;
    }

    private void closeCurrent(long end) {
        String pkg = currentPackage;
        long start = currentStart;
        currentPackage = null;
        if (pkg == null || db == null) return;
        long safeEnd = Math.max(start, end);
        if (safeEnd - start < 1000L) return;
        try {
            String id = "tablet:" + start + ":" + pkg;
            db.insertSegment(new Segment(id, start, safeEnd, pkg, label(pkg), ""));
        } catch (Exception ignored) {
            // a failed write must never crash the accessibility service
        }
    }

    private boolean shouldIgnore(String pkg) {
        if (pkg.equals(getPackageName())) return true;
        if (pkg.equals("com.android.systemui")) return true;
        if (pkg.equals("com.android.permissioncontroller")) return true;
        if (pkg.equals("com.android.packageinstaller")) return true;
        if (pkg.equals("com.android.settings")) return true;
        if (pkg.toLowerCase().contains("launcher")) return true;
        // Sensitive categories are not recorded at all by the tablet build.
        String lower = pkg.toLowerCase();
        return lower.contains("password") || lower.contains("authenticator")
                || lower.contains("keystore") || lower.contains("bank");
    }

    private String label(String pkg) {
        try {
            PackageManager manager = getPackageManager();
            ApplicationInfo info = manager.getApplicationInfo(pkg, 0);
            return manager.getApplicationLabel(info).toString();
        } catch (Exception ignored) {
            return pkg;
        }
    }

    public static boolean isEnabled(Context context) {
        try {
            String enabled = Settings.Secure.getString(
                    context.getContentResolver(),
                    Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
            if (enabled == null) return false;
            String full = context.getPackageName() + "/" + TabletAccessibilityService.class.getName();
            String shortName = context.getPackageName() + "/.TabletAccessibilityService";
            return enabled.contains(full) || enabled.contains(shortName);
        } catch (Exception ignored) {
            return false;
        }
    }

    @Override
    public void onInterrupt() {
        closeCurrent(System.currentTimeMillis());
    }

    @Override
    public void onDestroy() {
        closeCurrent(System.currentTimeMillis());
        try {
            unregisterReceiver(screenReceiver);
        } catch (Exception ignored) {
            // never registered
        }
        if (db != null) {
            db.close();
            db = null;
        }
        super.onDestroy();
    }
}
