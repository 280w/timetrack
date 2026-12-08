# 时间统计 Android 采集器

手机/平板端采集应用使用时长，配对后同步到 PC 上的 DSH 时间统计插件。

## 安装

APK：`D:\time-track\TimeTrack-debug.apk`

1. 把 APK 传到手机/平板（微信文件、USB、网盘均可）。
2. 在文件管理器里点开安装；系统提示「未知来源」时允许本次安装。
3. 打开 App，点「授予『使用情况访问』权限」，在系统列表里找到「时间统计」并允许。
4. 在 PC 的「时间统计 → 多设备」页签里看配对码和局域网地址。
5. App 里填 PC 地址（如 `http://192.168.10.6:43111`）和 6 位配对码，选择「手机」或「平板」，点「配对并保存」。
6. 点「立即采集并同步」，PC 的「多设备」页签会出现对应的设备轨。

也可以用 adb 安装：

```powershell
D:\Android\SDK\platform-tools\adb.exe install -r D:\time-track\TimeTrack-debug.apk
```

## 采集方式

- `UsageStatsManager.queryEvents`：应用前台/后台、亮屏/锁屏事件。
- 每天从 0 点重建当天时间段，写入本地 SQLite。
- `JobScheduler` 每 15 分钟批量同步；开机广播恢复任务。
- 不同包名的应用按 PC 端规则分类；PC 端收到后统一归类、合并、展示。
- 不申请 GPS、通知、无障碍、悬浮窗；没有前台常驻服务。

## 省电

- 不在前台常驻，每 15 分钟由系统调度一次。
- 荣耀 MagicOS / 联想 ZUI 可能限制后台任务：在「应用启动管理 / 电池优化」里允许「时间统计」后台运行、自启动，可减少同步延迟。
- 系统本身保存 UsageStats 事件，任务被延迟后下次运行仍能补上当天数据。

## 已知限制

- 当前只到**应用级**：标题是应用名，没有页面/视频标题；B 站手机端默认归「娱乐」。
- 需要手机/平板和 PC 在同一 Wi-Fi；外网访问要等 Tailscale。
- 一个 APK 同时用于手机和平板；配对时选择设备类型即可。
- 手机端没有手动改类别界面，改类别在 PC 端「时间统计」页做。

## 平板特供版（无障碍）

APK：`D:\time-track\TimeTrack-Tablet-debug.apk`

用于**无法授予「使用情况访问」**的平板（例如 Lenovo Legion Y700 / ZUI）。它不申请 UsageStats，改用无障碍服务读取当前前台应用。

隐私设计：

- 无障碍配置固定 `canRetrieveWindowContent=false`：不读取窗口文字、网页内容、输入框；
- 只记录应用包名、应用名、开始/结束时间；
- 不截图、不读剪贴板、不记录通知正文；
- 密码管理器、认证器、银行类包名直接跳过；
- 本地数据库 `allowBackup=false`，不进入云备份；
- 同步载荷用配对 token 派生的 AES-256-GCM 密钥加密，PC 端解密后才写库；
- 不申请 `PACKAGE_USAGE_STATS`。

开启方式：

1. 安装 APK，打开「时间统计·平板版」；
2. 点「开启无障碍服务」；
3. 在「无障碍 → 已下载的应用」里找到「时间统计·平板版」并开启；
4. 回到 App，填入 PC 地址和配对码，配对后点同步。

Android 13+ 对侧载应用的无障碍也可能显示「受限」；如果 ZUI 没有「允许受限制的设置」入口，系统不会允许侧载应用开启无障碍，这种情况只能改用 PC 端补记，或以后用 adb 授权。

构建：

```powershell
cd D:\time-track\android
.\gradlew.bat :tablet:assembleDebug
```

产物：`tablet\build\outputs\apk\debug\tablet-debug.apk`。

当前这版还需要手动填 PC 地址 + 配对码；局域网自动发现、动态设备、补记是下一步。

## 构建

需要 JDK 17+ 和 Android SDK（本机为 `D:\Android\SDK`）：

```powershell
$env:JAVA_HOME='C:\Program Files\Android\Android Studio\jbr'
cd D:\time-track\android
.\gradlew.bat assembleDebug
```

产物：`app\build\outputs\apk\debug\app-debug.apk`。

