# TimeTrack Bridge（Edge 扩展）

把当前 Edge 标签页的 URL 和标题发给本机的时间统计插件，用于区分同一个浏览器里的不同内容。

## 安装

1. 打开 `edge://extensions`，开启左下角「开发人员模式」。
2. 点「加载解压缩的扩展」，选择本目录：`D:\time-track\edge-extension`。
3. 点扩展的「扩展选项」，端口保持 `43110`，点「保存并测试」。
4. 看到「连接成功」即可。

## 行为

- 标签页切换、导航完成、窗口重新获得焦点时，发送 `{url, title}` 到 `http://127.0.0.1:43110/api/browser/active`。
- 每分钟兜底重发一次当前标签页。
- 只发 HTTP/HTTPS 页面；不读取页面正文、不截图、不联网。
- 插件不在运行时请求失败，下一次事件自动重试。

## 隐私

- 数据只到 `127.0.0.1`，没有第三方服务器。
- 扩展只申请 `tabs`、`storage`、`alarms` 和 localhost 权限。
- 卸载扩展即停止发送。

## 局限

- 只支持 Chromium 系浏览器（Edge / Chrome）；Firefox 需要单独改 manifest。
- 只拿得到 URL 和标签页标题，拿不到视频分区等页面内元数据；后续可以加 content script。

