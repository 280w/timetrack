package com.local.timetrack.tablet;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;

import java.util.ArrayList;
import java.util.List;

public final class SyncJobService extends JobService {
    private static final int JOB_ID = 2001;
    private static final long SEVEN_DAYS = 7L * 24L * 60L * 60L * 1000L;

    public static void schedule(Context context) {
        JobScheduler scheduler = (JobScheduler) context.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (scheduler == null) return;
        JobInfo.Builder builder = new JobInfo.Builder(JOB_ID, new ComponentName(context, SyncJobService.class));
        builder.setPeriodic(15L * 60L * 1000L);
        builder.setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY);
        builder.setPersisted(true);
        try {
            scheduler.schedule(builder.build());
        } catch (Exception ignored) {
            // OEMs may reject persisted jobs; manual sync still works
        }
    }

    public static String syncNow(Context context) {
        Prefs prefs = new Prefs(context);
        String server = prefs.serverUrl();
        String token = prefs.token();
        if (server.isEmpty()) return "还没有填 PC 地址";
        if (token.isEmpty()) return "还没有配对";

        LocalDb db = new LocalDb(context);
        try {
            List<Segment> pending = db.unsynced();
            if (pending.isEmpty()) {
                prefs.setLastSync(System.currentTimeMillis());
                prefs.setLastError("");
                return "没有需要同步的数据";
            }
            SyncClient.Result result = SyncClient.sync(server, token, prefs.deviceId(), pending);
            if (!result.ok) {
                prefs.setLastError(result.error);
                return "同步失败：" + result.error;
            }
            List<String> ids = new ArrayList<>(pending.size());
            for (Segment segment : pending) ids.add(segment.id);
            db.markSynced(ids);
            long now = System.currentTimeMillis();
            db.prune(now - SEVEN_DAYS);
            prefs.setLastSync(now);
            prefs.setLastError("");
            return "已同步 " + result.accepted + " 段";
        } catch (Exception error) {
            String message = error.getMessage() == null ? error.getClass().getSimpleName() : error.getMessage();
            prefs.setLastError(message);
            return "同步失败：" + message;
        } finally {
            db.close();
        }
    }

    @Override
    public boolean onStartJob(JobParameters params) {
        Context context = getApplicationContext();
        new Thread(() -> {
            try {
                syncNow(context);
            } finally {
                jobFinished(params, false);
            }
        }, "timetrack-tablet-sync").start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return false;
    }
}
