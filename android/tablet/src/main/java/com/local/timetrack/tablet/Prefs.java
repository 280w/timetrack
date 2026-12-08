package com.local.timetrack.tablet;

import android.content.Context;
import android.content.SharedPreferences;

public final class Prefs {
    private static final String NAME = "timetrack_tablet";
    private final SharedPreferences prefs;

    public Prefs(Context context) {
        this.prefs = context.getSharedPreferences(NAME, Context.MODE_PRIVATE);
    }

    public String serverUrl() {
        return prefs.getString("server_url", "");
    }

    public void setServerUrl(String value) {
        prefs.edit().putString("server_url", value).apply();
    }

    public String token() {
        return prefs.getString("token", "");
    }

    public void setToken(String value) {
        prefs.edit().putString("token", value).apply();
    }

    public String deviceId() {
        return prefs.getString("device_id", "tablet");
    }

    public void setDeviceId(String value) {
        prefs.edit().putString("device_id", value).apply();
    }

    public String deviceName() {
        return prefs.getString("device_name", "平板");
    }

    public void setDeviceName(String value) {
        prefs.edit().putString("device_name", value).apply();
    }

    public long lastSync() {
        return prefs.getLong("last_sync", 0L);
    }

    public void setLastSync(long value) {
        prefs.edit().putLong("last_sync", value).apply();
    }

    public String lastError() {
        return prefs.getString("last_error", "");
    }

    public void setLastError(String value) {
        prefs.edit().putString("last_error", value == null ? "" : value).apply();
    }
}
