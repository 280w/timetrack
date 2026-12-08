# 时间统计

自动记录 Windows 前台应用与窗口时间，写入本地 SQLite，并在 DSH 桌面应用侧边栏提供「今天 / 多设备 / 规则与模型」三个视图。

## 功能

- 每 5 秒采样前台窗口：进程名、窗口标题、空闲秒数。
- 空闲超过 5 分钟自动切段，不把挂机时间算进记录。
- 规则分类：应用名、域名、标题正则、URL 正则，可在页面里新增/删除/启停。
- 三种分类方式：
  - **纯本地规则**（默认）：完全离线。
  - **规则 + 模型**：只对未分类或低置信度的段调用 DSH 默认模型。
  - **仅手动**：只有点某段的 AI 分类时才调用一次。
- 多设备数据模型：`pc` / `phone` / `tablet` 独立记录；页面已经能显示三条设备轨、并集、并行和「分类 × 设备」表。
- Edge 扩展把当前标签页 URL/标题发到本机，用来区分同一浏览器里的不同内容；不装扩展也能用，只是分类只能看窗口标题。
- Agent 工具：`timetrack_summary`、`timetrack_timeline`、`timetrack_set_category`、`timetrack_rules`、`timetrack_classify`、`timetrack_devices`、`timetrack_status`。

## 数据与隐私

- 数据库：`D:\time-track\data\timetrack.db`（SQLite，WAL 模式）。
- 本地接口：`http://127.0.0.1:43110`，只监听回环。
- 不采集键盘、剪贴板、截图；不上传历史数据。
- 模型分类只发送「应用名 + 窗口标题 + 去参数 URL」，结果按标题哈希缓存；关闭模型后完全离线。
- 模型参与度（仅「规则+模型」）：保守 = 只处理未分类/低置信度；平衡 = 应用级规则也交模型复核，模型置信度足够才覆盖；积极 = 所有新段都复核。默认平衡，适合 WPS 这类多用途应用。

## Edge 扩展

目录：`D:\time-track\edge-extension`

1. 打开 `edge://extensions`，开启「开发人员模式」。
2. 点「加载解压缩的扩展」，选择上面的目录。
3. 点扩展的「扩展选项」，端口保持 `43110`，保存并测试。
4. 之后切换标签页时，URL 会自动出现在时间线里。

扩展只把数据发到 `127.0.0.1`，不需要任何云端账号。

## 总结与 AI

「时间统计 → 总结」页签支持周 / 月 / 年：

- 周从周一开始；可以上一期、下一期、回到本期。
- 显示总记录、日均、学习/工作/娱乐、每日或每月趋势、类别环比、应用排行、学习/工作明细、目标完成度。
- **重叠口径**：总记录/日均按墙钟并集去重，一天最多 24 小时；分类和应用时长按同类/同应用去重。设备时长仍按单设备相加，所以可能包含并行时间、超过 24h/天，页面会单独标注。
- 「目标与标准」可设置学习目标、工作目标、娱乐上限（分钟/天）、作息起点、评价倾向；保存在本地 `settings`。

「AI 分析」：

- 入口在「总结」页右上角的「AI 分析」卡片，页面顶部也有一个「AI 分析」按钮。
- 点「生成分析」后是**后台任务**：请求立即返回，可以先切页签或关掉面板；结果保存在本地 `ai_jobs` 表，回来时自动加载最近一次结果。
- 聊天记录、已应用/已忽略的提议也会写回同一个 `ai_jobs` 记录；重新打开页面不会把对话和标记重置。
- 如果某条规则已经存在且类别相同，再点「应用」会直接标记为已应用，不再报 `rule_exists`；只有同条件但类别不同时才提示去规则页修改。
- 生成期间卡片显示「后台生成中」，不会锁住页面；DSH 桌面应用退出时任务会中断，下次启动标记为 interrupted，需要重新生成。
- AI 可以提议修改分类规则、时间目标、作息、评价倾向；必须点「应用」才生效。
- 只把聚合统计和应用名/包名发给模型，不发标题、URL、正文。
- 每次调用显示 token 和费用估算，并计入「规则与模型」的模型用量。
- 对话追问仍是同步等待；目前只有周期总结是后台任务。

相关接口：

- `GET /api/summary?period=week|month|year&anchor=YYYY-MM-DD`
- `GET /api/standards` / `PUT /api/standards`
- `POST /api/ai/jobs` / `GET /api/ai/jobs/:id` / `PATCH /api/ai/jobs/:id` / `GET /api/ai/jobs/latest`
- `POST /api/ai/summary` / `POST /api/ai/chat`（同步接口，保留给工具/调试）

## 独立 PC 采集器

目录：`D:\time-track\collector`（文件全部可见，没有隐藏属性）

- `TimeTrackCollector.exe`：绿色单文件，无窗口、单实例；不需要安装包/服务/管理员；
- 登录时通过当前用户「启动」文件夹的快捷方式自启；`安装开机启动.cmd` / `卸载开机启动.cmd` 可切换；
- 只在 DSH 关闭期间写 `data/samples.jsonl`；DSH 打开时插件写 `active.flag`，采集器自动暂停，避免和插件自带采集器重复；
- DSH 启动时先导入 `samples.jsonl` 里尚未导入的行，再启动自己的采集器；导入进度记在 `data/import-state.json`；
- 采集进程名 + 窗口标题 + 时间 + 空闲秒数；标题按你的选择保留，只在本机，不联网；
- DSH 不在时没有 Edge 扩展的 URL，只能按窗口标题分类；DSH 打开后扩展恢复。

实测采集器工作集约 16 MB。

## Android 手机 / 平板

APK：`D:\time-track\TimeTrack-debug.apk`

1. 手机上安装 APK，打开后授予「使用情况访问」权限。
2. PC 的「时间统计 → 多设备」页签显示 6 位配对码和局域网地址（例如 `http://192.168.10.6:43111`）。
3. App 里填这个地址和配对码，选择「手机」或「平板」，点「配对并保存」。
4. 点「立即采集并同步」，PC 的设备轨就会出现手机/平板的数据；之后每 15 分钟自动同步。

手机和 PC 需要在同一 Wi-Fi；Windows 防火墙要放行 43111。Android 目前只到应用级，内容级识别要等后续的无障碍/通知监听。

### 平板特供版（无障碍）

APK：`D:\time-track\TimeTrack-Tablet-debug.apk`（包名 `com.local.timetrack.tablet`，与普通版可共存）。

- 不申请 `PACKAGE_USAGE_STATS`，改用 `AccessibilityService` 读取前台应用包名和切换时间；
- `canRetrieveWindowContent=false`，不读取窗口文字/网页/输入；不截图、不读剪贴板；
- 只记录包名、应用名、起止时间；跳过密码/认证器/银行类包名；
- 本地库 `allowBackup=false`；同步载荷 AES-256-GCM 加密，密钥由配对 token 派生；
- 仍需手动填 PC 地址 + 配对码；自动发现是下一步。

如果 ZUI 对侧载应用的无障碍也提示「受限」，没有 adb 就无法开启，只能改用 PC 端补记。

## 配置

在 profile 的补丁里修改 `timetrack` 行的 `config`：

```yaml
- insert:
    - id: timetrack
      name: '@local/dsh-timetrack'
      config:
        dataDir: 'D:\time-track\data'
        collectorDir: 'D:\time-track\collector'
        port: 43110
        syncPort: 43111
        syncHost: '0.0.0.0'
        sampleSeconds: 5
        idleSeconds: 300
```

## 已知限制

- 只支持 Windows 桌面版 DSH。
- Android 只到应用级，标题是应用名；B 站手机端默认归「娱乐」。
- 手机和 PC 需要在同一 Wi-Fi；外网要等 Tailscale。
- 模型分类的准确率取决于标题/URL 的信息量；长尾内容仍需人工纠正。
- AI 分析看不到标题/URL，只能提议应用级规则；修改规则只影响之后的新记录。
- 同一类别/同一应用的重叠已去重；不同类别同时重叠（例如 PC 工作 + 手机娱乐）仍分别计入各自类别，分类合计可能略高于墙钟并集。
- AI 后台任务完成没有系统通知，要回到「总结」页看结果；对话追问仍同步等待。
- 目前数据量少，周/月/年的长期趋势要等积累；导出、周报提醒还没做。
- Edge 扩展需要手动加载；不支持 Firefox。

