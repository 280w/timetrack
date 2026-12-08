# 上传到 GitHub

这个目录是**已经清理过的上传副本**，不包含数据库、APK、构建产物、密钥和个人路径。

## 推荐：GitHub Desktop

1. 安装 GitHub Desktop：<https://desktop.github.com/>
2. 打开后登录 GitHub 账号（`280w`）。
3. 菜单 **File → Add local repository**，选择：
   ```
   <仓库目录>
   ```
4. 如果提示不是 Git 仓库，点 **create a repository**：
   - Name：`timetrack`
   - 勾选 **Private**（推荐）
   - 不要勾选初始化 README（目录里已有）
5. 在 Changes 里确认只有源码、README、`.gitignore`，没有 `data/`、`*.db`、`*.apk`、`local.properties`。
6. 填写提交信息，例如 `Initial commit`，点 **Commit to main**。
7. 点右上角 **Publish repository**；如果没看到，用 **Repository → Publish repository**。

发布后仓库地址形如：

```
https://github.com/280w/timetrack
```

## 命令行方式

先安装 Git for Windows，然后在 `github-upload` 目录执行：

```powershell
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/280w/timetrack.git
git push -u origin main
```

先在 GitHub 网页创建一个**空仓库**（不要勾选 Add README / .gitignore / license），再执行 `git remote add`。认证用浏览器登录或 Personal Access Token，不要用账号密码。

## 发布 APK

不要把 APK 提交进源码仓库。用 GitHub Releases：

1. 仓库页面 → **Releases → Draft a new release**
2. Tag：`v0.3.1`
3. 标题：`TimeTrack 0.3.1`
4. 附加 `TimeTrack-debug.apk`
5. 发布

debug APK 是调试签名，适合个人侧载；公开分发请用自己的 release keystore 重新签名。

## 上传前检查

```powershell
Get-ChildItem -Recurse -File | Where-Object {
  $_.Name -match '\.(db|db-wal|db-shm|apk|aab|jks|keystore|p12|pem|exe|log|jsonl)$'
}
```

应该没有输出。

绝对不要上传：

- `data/timetrack.db`：包含窗口标题、URL、设备令牌
- `collector/data/samples.jsonl`：包含窗口标题
- `*.apk` / `*.aab`
- `android/local.properties`
- `*.jks` / `*.keystore`
- `tailscale/`、`icon-export/`、`pen-export/`
## 让 DSH 能直接安装插件

APK 不是 DSH 插件。DSH 安装的是 `plugin/` 这个 Cordis bundle。

### 方式一：npm 发布（可被 DSH 按包名安装）

插件包名已经改成 `dsh-timetrack-280w`，版本 `0.3.1`，并且内置了 `assets/TimeTrack-debug.apk`。需要一个 npm 账号：

```powershell
cd .\plugin
npm login
npm publish --access public
```

发布后，在 DSH 的 Plugins 里按包名 `dsh-timetrack-280w` 安装，或让 Agent 用 `plugin_manager` 的 `install_bundle` 安装。

装好插件后，打开「时间统计 → 多设备」：

- 点「下载 Android APK」；
- 或手机打开 PC 的 `http://<PC地址>:43111/apk`。

APK 已经随插件包分发，不需要再去 GitHub 下载。

### 方式二：本地安装（不发布 npm）

1. 从 GitHub 下载仓库 ZIP 并解压；
2. DSH → Plugins → Add plugin；
3. 选择解压目录里的 `plugin/` 文件夹；
4. 在插件配置里设置 `dataDir` / `collectorDir`。

这种方式不需要 npm 账号，但别人要手动下载和解压，不能按包名自动更新。


