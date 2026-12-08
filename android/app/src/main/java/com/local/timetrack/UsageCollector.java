package com.local.timetrack;

import android.app.AppOpsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.os.Process;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public final class UsageCollector {
    private static final Set<String> IGNORED = new HashSet<>(Arrays.asList(
            "android",
            "com.android.systemui",
            "com.android.settings",
            "com.android.permissioncontroller"
    ));

    private UsageCollector() {
    }

    public static boolean hasUsageAccess(Context context) {
        AppOpsManager appOps = (AppOpsManager) context.getSystemService(Context.APP_OPS_SERVICE);
        if (appOps != null) {
            int mode = appOps.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS,
                    Process.myUid(), context.getPackageName());
            if (mode == AppOpsManager.MODE_ALLOWED) return true;
        }
        UsageStatsManager manager = (UsageStatsManager) context.getSystemService(Context.USAGE_STATS_SERVICE);
        if (manager == null) return false;
        long now = System.currentTimeMillis();
        List<UsageStats> stats = manager.queryUsageStats(UsageStatsManager.INTERVAL_DAILY, now - 86_400_000L, now);
        return stats != null && !stats.isEmpty();
    }

    public static List<Segment> collect(Context context, long from, long to, String deviceId) {
        List<Segment> result = new ArrayList<>();
        UsageStatsManager manager = (UsageStatsManager) context.getSystemService(Context.USAGE_STATS_SERVICE);
        if (manager == null) return result;
        UsageEvents events = manager.queryEvents(from, to);
        if (events == null) return result;

        String currentPackage = null;
        long currentStart = 0L;
        UsageEvents.Event event = new UsageEvents.Event();

        while (events.hasNextEvent()) {
            events.getNextEvent(event);
            int type = event.getEventType();
            String pkg = event.getPackageName() == null ? "" : event.getPackageName();
            long ts = event.getTimeStamp();

            boolean foreground = type == UsageEvents.Event.MOVE_TO_FOREGROUND
                    || type == UsageEvents.Event.ACTIVITY_RESUMED;
            boolean background = type == UsageEvents.Event.MOVE_TO_BACKGROUND
                    || type == UsageEvents.Event.ACTIVITY_PAUSED;
            boolean screenOff = type == UsageEvents.Event.SCREEN_NON_INTERACTIVE
                    || type == UsageEvents.Event.KEYGUARD_SHOWN;

            if (foreground) {
                if (currentPackage != null && !currentPackage.equals(pkg)) {
                    add(result, context, deviceId, currentPackage, currentStart, ts);
                }
                if (currentPackage == null || !currentPackage.equals(pkg)) {
                    currentPackage = pkg;
                    currentStart = ts;
                }
            } else if (background) {
                if (currentPackage != null && currentPackage.equals(pkg)) {
                    add(result, context, deviceId, currentPackage, currentStart, ts);
                    currentPackage = null;
                }
            } else if (screenOff) {
                if (currentPackage != null) {
                    add(result, context, deviceId, currentPackage, currentStart, ts);
                    currentPackage = null;
                }
            }
        }

        if (currentPackage != null) {
            add(result, context, deviceId, currentPackage, currentStart, to);
        }
        return result;
    }

    private static void add(List<Segment> result, Context context, String deviceId,
                            String pkg, long start, long end) {
        if (pkg == null || pkg.isEmpty()) return;
        if (end - start < 1000L) return;
        if (pkg.equals(context.getPackageName())) return;
        if (IGNORED.contains(pkg)) return;
        if (pkg.toLowerCase().contains("launcher")) return;
        String label = label(context, pkg);
        String id = deviceId + ":" + start + ":" + pkg;
        result.add(new Segment(id, start, end, pkg, label, ""));
    }

    private static String label(Context context, String pkg) {
        try {
            PackageManager pm = context.getPackageManager();
            ApplicationInfo info = pm.getApplicationInfo(pkg, 0);
            return pm.getApplicationLabel(info).toString();
        } catch (Exception ignored) {
            return pkg;
        }
    }
}
