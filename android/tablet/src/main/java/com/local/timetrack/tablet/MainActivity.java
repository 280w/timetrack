package com.local.timetrack.tablet;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.provider.Settings;
import android.text.InputFilter;
import android.text.InputType;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public final class MainActivity extends Activity {
    private Prefs prefs;
    private TextView status;
    private EditText serverInput;
    private EditText codeInput;
    private EditText nameInput;
    private Button pairButton;
    private Button syncButton;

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
        title.setText("时间统计 · 平板版");
        title.setTextSize(22);
        title.setTextColor(Color.rgb(31, 35, 41));
        title.setTypeface(title.getTypeface(), android.graphics.Typeface.BOLD);
        root.addView(title);

        TextView intro = new TextView(this);
        intro.setText("平板特供版：用无障碍服务采集前台应用，只记录包名、应用名和起止时间。不读取窗口文字、不截图、不记录输入内容；数据只存本机并同步到你的 PC。");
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

        Button accessibilityButton = new Button(this);
        accessibilityButton.setText("开启无障碍服务");
        accessibilityButton.setAllCaps(false);
        accessibilityButton.setOnClickListener(view ->
                startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)));
        LinearLayout.LayoutParams accessibilityParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        accessibilityParams.topMargin = dp(10);
        root.addView(accessibilityButton, accessibilityParams);

        TextView accessibilityHint = new TextView(this);
        accessibilityHint.setText("在「无障碍 → 已下载的应用」里找到「时间统计·平板版」并开启。如果开关被系统限制，需要先在应用信息右上角解除受限设置；ZUI 没有这个入口时，系统不允许侧载应用使用无障碍，只能改用 PC 端补记。");
        accessibilityHint.setTextSize(10);
        accessibilityHint.setTextColor(Color.rgb(107, 114, 128));
        accessibilityHint.setLineSpacing(dp(2), 1f);
        LinearLayout.LayoutParams hintParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        hintParams.topMargin = dp(4);
        root.addView(accessibilityHint, hintParams);

        addLabel(root, "PC 地址");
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

        addLabel(root, "设备名");
        nameInput = new EditText(this);
        nameInput.setHint("平板");
        nameInput.setSingleLine(true);
        nameInput.setText(prefs.deviceName());
        root.addView(nameInput, matchWrap());

        pairButton = new Button(this);
        pairButton.setText("配对并保存");
        pairButton.setAllCaps(false);
        pairButton.setOnClickListener(view -> pair());
        LinearLayout.LayoutParams pairParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        pairParams.topMargin = dp(16);
        root.addView(pairButton, pairParams);

        syncButton = new Button(this);
        syncButton.setText("立即同步");
        syncButton.setAllCaps(false);
        syncButton.setOnClickListener(view -> sync());
        LinearLayout.LayoutParams syncParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        syncParams.topMargin = dp(8);
        root.addView(syncButton, syncParams);

        TextView footer = new TextView(this);
        footer.setText("隐私：无障碍服务不读取窗口内容，只记录应用包名和时长；不保存截图、文字、剪贴板。同步时数据用配对 token 派生的密钥加密，PC 解密后只存本地。\n\n耗电：不常驻前台，无障碍事件只在应用切换时触发，后台每 15 分钟同步一次。");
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
    }

    private void pair() {
        String server = normalizeServer(serverInput.getText().toString());
        String code = codeInput.getText().toString().trim();
        String name = nameInput.getText().toString().trim();
        if (name.isEmpty()) name = "平板";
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
            SyncClient.Result result = SyncClient.pair(server, code, "tablet", finalName);
            runOnUiThread(() -> {
                pairButton.setEnabled(true);
                if (result.ok) {
                    prefs.setServerUrl(server);
                    prefs.setToken(result.token);
                    prefs.setDeviceId("tablet");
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
        }, "timetrack-tablet-pair").start();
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
        if (!server.equals(prefs.serverUrl())) prefs.setServerUrl(server);
        syncButton.setEnabled(false);
        status.setText("正在同步…");
        new Thread(() -> {
            String message = SyncJobService.syncNow(MainActivity.this);
            runOnUiThread(() -> {
                syncButton.setEnabled(true);
                refreshStatus();
                status.setText(status.getText() + "\n\n" + message);
            });
        }, "timetrack-tablet-sync-now").start();
    }

    private void refreshStatus() {
        boolean accessibility = TabletAccessibilityService.isEnabled(this);
        LocalDb db = new LocalDb(this);
        int unsynced = db.countUnsynced();
        db.close();
        boolean paired = !prefs.token().isEmpty();
        String last = prefs.lastSync() == 0L ? "从未" : formatTime(prefs.lastSync());
        String error = prefs.lastError();
        StringBuilder builder = new StringBuilder();
        builder.append("无障碍服务：").append(accessibility ? "已开启" : "未开启").append('\n');
        builder.append("配对：").append(paired ? "已配对" : "未配对").append('\n');
        builder.append("待同步：").append(unsynced).append(" 段\n");
        builder.append("上次同步：").append(last);
        if (!error.isEmpty()) builder.append('\n').append("错误：").append(error);
        status.setText(builder.toString());
        status.setTextColor(accessibility && paired ? Color.rgb(31, 35, 41) : Color.rgb(185, 28, 28));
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

    private String normalizeServer(String raw) {
        String value = raw == null ? "" : raw.trim();
        if (value.isEmpty()) return "";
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

    private String formatTime(long ms) {
        return new SimpleDateFormat("MM-dd HH:mm", Locale.getDefault()).format(new Date(ms));
    }

    private void toast(String text) {
        Toast.makeText(this, text, Toast.LENGTH_SHORT).show();
    }
}
