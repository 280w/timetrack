# TimeTrack / 时间统计

本地优先的跨设备时间统计：Windows 前台窗口、Android 使用情况、DSH Desktop 插件、AI 周报。

数据默认只保存在自己的电脑上，不经过云端；手机/平板通过局域网或 Tailscale 同步到 PC。

## 功能

- **Windows**：前台窗口 + 空闲采样，独立采集器可在 DSH 关闭时继续记录；DSH 插件负责入库、分类、统计和同步。
- **Android**：UsageStats 采集（不常驻前台），打开 App 自动补传，JobScheduler 每 15 分钟尝试同步；支持手机/平板。
- **多设备**：每台设备独立时间线，同时计算并集/并行时长；支持设备改名、归档、恢复，归档不删除历史。
- **分类**：本地应用/域名/标题/URL 规则 + 可选模型分类；模型参与度可调。
- **总结**：周/月/年趋势、分类、应用排行、目标标准；独立 AI 分析页。
- **同步**：PC 本地 HTTP 服务，手机/平板配对后上传；支持 Tailscale 远程访问。
- **周报**：DSH 定时任务每周日生成 AI 周报。

## 目录

```
plugin/          DSH Desktop 插件（Host + Client）
android/         Android 采集 App（UsageStats）
collector/       独立 Windows 采集器（.NET Framework / C#）
edge-extension/  Edge 扩展，补充浏览器 URL
```

## 构建

### Android

需要 JDK 17+ 和 Android SDK。

```bash
cd android
./gradlew :app:assembleDebug
```

Windows：

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
.\gradlew.bat :app:assembleDebug
```

输出在 `android/app/build/outputs/apk/debug/app-debug.apk`。

### 独立 PC 采集器

```powershell
cd collector
.\build.ps1
```

需要 Windows 自带的 .NET Framework 4.x 编译器；生成 `TimeTrackCollector.exe`。开机启动脚本只创建当前用户启动文件夹快捷方式，不需要管理员。

### DSH 插件

把 `plugin/` 注册到 DSH Desktop 的 profile。默认数据目录是当前用户的：

```
%LOCALAPPDATA%\TimeTrack\data
%LOCALAPPDATA%\TimeTrack\collector
```

需要改路径时在 plugin 配置中填写绝对值：

```yaml
dataDir: 'D:\time-track\data'
collectorDir: 'D:\time-track\collector'
port: 43110
syncPort: 43111
```

默认端口：本地 API `43110`，设备同步 `43111`。

插件包名是 `dsh-timetrack-280w`。发布到 npm 后可以在 DSH 的 Plugins 里按包名安装；不发布时，用 **Plugins → Add plugin** 选择本地 `plugin/` 目录也可以。

插件包内置 Android APK：安装插件后打开「时间统计 → 多设备」，可以直接下载 APK，或让手机打开 PC 的 `/apk` 下载页，不需要再去 GitHub 找 APK。

### Edge 扩展

Edge → 扩展 → 开发人员模式 → 加载解压缩的扩展 → 选择 `edge-extension/`。

## 配对

1. PC 上打开 DSH 的时间统计 → 多设备，得到配对码和地址；
2. Android App 填 `http://<PC地址>:43111` 和 6 位配对码；
3. 同一 Wi-Fi 可直接连；不同网络建议用 Tailscale，地址填 `http://100.x.x.x:43111`。

## 隐私

- `data/timetrack.db`、`collector/data/samples.jsonl` 会包含窗口标题、URL、设备名和配对令牌，**不要提交到 Git**。
- 仓库的 `.gitignore` 已排除数据库、APK、构建产物、密钥和采集器原始数据。
- 模型分类只发送应用名、标题、去参数 URL；不发送正文、截图或历史库。
- 上传 GitHub 前请确认 `git status` 中没有 `*.db`、`*.apk`、`local.properties`、`*.jks`。

## 发布 APK

不建议把 APK 直接提交进仓库。使用 GitHub Releases：

1. 打开仓库 → Releases → Draft a new release；
2. tag 例如 `v0.3.1`；
3. 附加 `TimeTrack-debug.apk`；
4. 发布。

debug APK 使用调试签名，适合个人侧载；正式分发请使用自己的 release keystore。

