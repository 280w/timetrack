# 时间统计采集器

独立于 DSH 的 PC 前台窗口采集器。DSH 不开机时也能采集，DSH 打开后再导入。

## 文件

- `TimeTrackCollector.exe`：采集器本体，无窗口，单实例。
- `TimeTrackCollector.cs`：源码，可重新编译。
- `build.ps1`：用 Windows 自带的 .NET Framework 编译器重新生成 exe。
- `启动采集器.cmd`：手动启动一次。
- `安装开机启动.cmd` / `卸载开机启动.cmd`：在当前用户启动文件夹创建/删除快捷方式，不需要管理员。
- `data/samples.jsonl`：原始采样，每 5 秒一行，JSONL。
- `data/status.txt`：最后状态。
- `data/collector.log`：错误日志，不记录窗口标题。

## 隐私

- 只在本机写文件，不联网、不上传。
- 采集 `进程名 + 窗口标题 + 时间 + 空闲秒数`；窗口标题可能包含文档名/网页名。
- DSH 打开时，插件会写 `active.flag`，采集器自动暂停，避免和 DSH 自带的采集器重复记录。
- DSH 关闭后自动恢复采集。

## 使用

1. 双击 `启动采集器.cmd`（或直接双击 exe）。
2. 需要开机自动采集：双击 `安装开机启动.cmd`。
3. DSH 打开后会自动导入 `data/samples.jsonl` 里尚未导入的采样。

## 卸载

1. 双击 `卸载开机启动.cmd`。
2. 在任务管理器结束 `TimeTrackCollector.exe`。
3. 删除整个 `采集器` 文件夹（或保留 `data` 里的历史采样）。

采集器文件不使用隐藏属性，全部放在这个文件夹里。
