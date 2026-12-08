package com.local.timetrack;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.provider.Settings;
import android.text.InputFilter;
import android.text.InputType;
import android.view.ViewGroup;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.UUID;

public final class MainActivity extends Activity {
    private Prefs prefs;
    private TextView status;
    private EditText serverInput;
    private EditText codeInput;
    private EditText nameInput;
    private Spinner typeSpinner;
    private Button pairButton;
    private Button syncButton;
    private boolean autoSyncRunning = false;
    private long lastAutoSyncAttempt = 0L;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = new Prefs(this);

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Color.WHITE);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(20), dp(24), dp(20), dp(28));
        scroll.addView(root, new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        setContentView(scroll);

        TextView title = new TextView(this);
        title.setText("时间统计采集器");
        title.setTextSize(22);
        title.setTextColor(Color.rgb(31, 35, 41));
        title.setTypeface(title.getTypeface(), android.graphics.Typeface.BOLD);
        root.addView(title);

        TextView intro = new TextView(this);
        intro.setText("只在本机采集应用使用时长，定期同步到你的 PC。不上传云端。");
        intro.setTextSize(12);
        intro.setTextColor(Color.rgb(107, 114, 128));
        intro.setPadding(0, dp(6), 0, 0);
        root.addView(intro);

        status = new TextView(this);
        status.setTextSize(12);
        status.setTextColor(Color.rgb(31, 35, 41));
        status.setBackgroundColor(Color.rgb(243, 244, 246));
        status.setPadding(dp(12), dp(10), dp(12), dp(10));
        status.setLineSpacing(dp(3), 1f);
        LinearLayout.LayoutParams statusParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        statusParams.topMargin = dp(12);
        root.addView(status, statusParams);

        Button permissionButton = new Button(this);
        permissionButton.setText("授予「使用情况访问」权限");
        permissionButton.setAllCaps(false);
        permissionButton.setOnClickListener(view ->
                startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)));
        LinearLayout.LayoutParams permissionParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        permissionParams.topMargin = dp(10);
        root.addView(permissionButton, permissionParams);

        addLabel(root, "PC 地址（http://，不要 https）");
        serverInput = new EditText(this);
        serverInput.setHint("http://192.168.10.6:43111");
        serverInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        serverInput.setSingleLine(true);
        serverInput.setText(prefs.serverUrl());
        root.addView(serverInput, matchWrap());

        addLabel(root, "配对码");
        codeInput = new EditText(this);
        codeInput.setHint("PC 页面显示的 6 位数字");
        codeInput.setInputType(InputType.TYPE_CLASS_NUMBER);
        codeInput.setSingleLine(true);
        codeInput.setFilters(new InputFilter[]{new InputFilter.LengthFilter(6)});
        root.addView(codeInput, matchWrap());

        addLabel(root, "这台设备是");
        typeSpinner = new Spinner(this);
        ArrayAdapter<String> adapter = new ArrayAdapter<>(this,
                android.R.layout.simple_spinner_item, new String[]{"手机", "平板"});
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        typeSpinner.setAdapter(adapter);
        typeSpinner.setSelection("tablet".equals(prefs.deviceId()) ? 1 : 0);
        root.addView(typeSpinner, matchWrap());

        addLabel(root, "设备名");
        nameInput = new EditText(this);
        nameInput.setHint("手机 / 平板");
        nameInput.setSingleLine(true);
        nameInput.setText(prefs.deviceName());
        if ("手机".equals(nameInput.getText().toString()) && typeSpinner.getSelectedItemPosition() == 1) {
            nameInput.setText("平板");
        }
        root.addView(nameInput, matchWrap());
        typeSpinner.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener() {
            @Override
            public void onItemSelected(android.widget.AdapterView<?> parent, android.view.View view, int position, long id) {
                String current = nameInput.getText().toString().trim();
                if (current.isEmpty() || current.equals("手机") || current.equals("平板")) {
                    nameInput.setText(position == 1 ? "平板" : "手机");
                }
            }

            @Override
            public void onNothingSelected(android.widget.AdapterView<?> parent) {
            }
        });

        pairButton = new Button(this);
        pairButton.setText("配对并保存");
        pairButton.setAllCaps(false);
        pairButton.setOnClickListener(view -> pair());
        LinearLayout.LayoutParams pairParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        pairParams.topMargin = dp(16);
        root.addView(pairButton, pairParams);

        syncButton = new Button(this);
        syncButton.setText("立即采集并同步");
        syncButton.setAllCaps(false);
        syncButton.setOnClickListener(view -> sync());
        LinearLayout.LayoutParams syncParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        syncParams.topMargin = dp(8);
        root.addView(syncButton, syncParams);

        TextView footer = new TextView(this);
        footer.setText("省电：App 不常驻前台，每 15 分钟由系统批量查询一次使用事件；在厂商的电池/自启动设置里允许后台运行，可以减少记录缺口。\n\n打开 App 会自动补传一次，下面也会显示上次同步时间和待同步段数。\n\n换 Wi-Fi：PC 地址会变，改上面的地址后直接点同步即可，不用重新配对；换电脑才需要重新配对。");
        footer.setTextSize(11);
        footer.setTextColor(Color.rgb(107, 114, 128));
        footer.setLineSpacing(dp(3), 1f);
        LinearLayout.LayoutParams footerParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        footerParams.topMargin = dp(18);
        root.addView(footer, footerParams);
    }

    @Override
    protected void onResume() {
        super.onResume();
        refreshStatus();
        SyncJobService.schedule(this);
        autoSync();
    }

    private void autoSync() {
        if (autoSyncRunning || prefs.token().isEmpty() || !UsageCollector.hasUsageAccess(this)) return;
        long now = System.currentTimeMillis();
        if (now - lastAutoSyncAttempt < 60_000L) return;
        if (prefs.lastSync() > 0L && now - prefs.lastSync() < 60_000L) return;
        String server = normalizeServer(prefs.serverUrl());
        if (server.isEmpty()) return;
        if (!server.equals(prefs.serverUrl())) prefs.setServerUrl(server);
        lastAutoSyncAttempt = now;
        autoSyncRunning = true;
        new Thread(() -> {
            String message = SyncJobService.syncNow(MainActivity.this);
            runOnUiThread(() -> {
                autoSyncRunning = false;
                refreshStatus();
                status.setText(status.getText() + "\n\n自动同步：" + message);
            });
        }, "timetrack-auto-sync").start();
    }

    private void pair() {
        String server = normalizeServer(serverInput.getText().toString());
        String code = codeInput.getText().toString().trim();
        String type = typeSpinner.getSelectedItemPosition() == 1 ? "tablet" : "phone";
        String deviceId;
        if (prefs.token().isEmpty()) {
            String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 6);
            deviceId = type + "-" + suffix;
        } else {
            deviceId = prefs.deviceId();
        }
        String name = nameInput.getText().toString().trim();
        if (name.isEmpty()) name = type.equals("tablet") ? "平板" : "手机";
        if (server.isEmpty()) {
            toast("请填写 PC 地址");
            return;
        }
        if (code.length() != 6) {
            toast("配对码是 6 位数字");
            return;
        }
        pairButton.setEnabled(false);
        status.setText("正在配对…");
        String finalName = name;
        new Thread(() -> {
            SyncClient.Result result = SyncClient.pair(server, code, deviceId, finalName);
            runOnUiThread(() -> {
                pairButton.setEnabled(true);
                if (result.ok) {
                    prefs.setServerUrl(server);
                    prefs.setToken(result.token);
                    prefs.setDeviceId(deviceId);
                    prefs.setDeviceName(finalName);
                    prefs.setLastError("");
                    toast("配对成功");
                    refreshStatus();
                    SyncJobService.schedule(MainActivity.this);
                } else {
                    prefs.setLastError(result.error);
                    refreshStatus();
                    status.setText(status.getText() + "\n\n配对失败：" + friendlyError(result.error));
                }
            });
        }, "timetrack-pair").start();
    }

    private void sync() {
        if (prefs.token().isEmpty()) {
            toast("先配对再同步");
            return;
        }
        String server = normalizeServer(serverInput.getText().toString());
        if (server.isEmpty()) server = normalizeServer(prefs.serverUrl());
        if (server.isEmpty()) {
            toast("请填写 PC 地址");
            return;
        }
        if (!server.equals(prefs.serverUrl())) {
            prefs.setServerUrl(server);
        }
        syncButton.setEnabled(false);
        status.setText("正在采集并同步…");
        new Thread(() -> {
            String message = SyncJobService.syncNow(MainActivity.this);
            runOnUiThread(() -> {
                syncButton.setEnabled(true);
                refreshStatus();
                status.setText(status.getText() + "\n\n" + message);
            });
        }, "timetrack-sync-now").start();
    }

    private String normalizeServer(String raw) {
        String value = raw == null ? "" : raw.trim();
        if (value.startsWith("https://") && value.contains(":43111")) {
            value = "http://" + value.substring("https://".length());
            serverInput.setText(value);
            toast("局域网同步使用 http://，已自动修正");
        }
        return value;
    }

    private String friendlyError(String error) {
        if (error != null && (error.contains("TLS") || error.contains("SSL"))) {
            return "地址要用 http://，不是 https://";
        }
        return error == null ? "未知错误" : error;
    }

    private void refreshStatus() {
        boolean access = UsageCollector.hasUsageAccess(this);
        LocalDb db = new LocalDb(this);
        int unsynced = db.countUnsynced();
        db.close();
        boolean paired = !prefs.token().isEmpty();
        String last = prefs.lastSync() == 0L ? "从未" : formatTime(prefs.lastSync());
        String error = prefs.lastError();
        StringBuilder builder = new StringBuilder();
        builder.append("使用情况访问：").append(access ? "已授权" : "未授权").append('\n');
        builder.append("配对：").append(paired ? "已配对" : "未配对").append('\n');
        builder.append("待同步：").append(unsynced).append(" 段\n");
        builder.append("上次同步：").append(last);
        if (!error.isEmpty()) builder.append('\n').append("错误：").append(error);
        status.setText(builder.toString());
        status.setTextColor(access && paired ? Color.rgb(31, 35, 41) : Color.rgb(185, 28, 28));
    }

    private void addLabel(LinearLayout parent, String text) {
        TextView label = new TextView(this);
        label.setText(text);
        label.setTextSize(12);
        label.setTextColor(Color.rgb(107, 114, 128));
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.topMargin = dp(12);
        parent.addView(label, params);
    }

    private LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private String formatTime(long ms) {
        return new SimpleDateFormat("MM-dd HH:mm", Locale.getDefault()).format(new Date(ms));
    }

    private void toast(String text) {
        Toast.makeText(this, text, Toast.LENGTH_SHORT).show();
    }
}
