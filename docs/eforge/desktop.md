# Eforge 桌面版（M9）

《集成工造》Windows 桌面发行版。基于上游 DSPONLINE 1.3.19 的 `eforge.core` 独占内容包构建，
Electron 封装，**纯单机、全部计算在本机完成、不联网**（云账号、云存档、排行榜、自动更新、
公开站页、管理后台、PWA、Android 入口全部裁掉）。

## 1. 构建

```bash
npm install
npm run icon:eforge        # 可选：重新生成 512×512 图标（build/icon.png）
npm run pack:eforge        # 产出 release-eforge/eforge-<version>-x64.zip
npm run pack:eforge:nsis   # 追加 NSIS 安装包
```

产物：

| 文件 | 说明 |
| --- | --- |
| `release-eforge/win-unpacked/集成工造.exe` | 免安装可执行文件 |
| `release-eforge/eforge-1.3.19-x64.zip` | 便携压缩包（验收上限 140 MB） |
| `release-eforge/eforge-1.3.19-x64-setup.exe` | NSIS 安装包（`--nsis` 时产出） |

`pack:eforge` 的完整链路：`buildDesktopPreload()` → `vite build`（`VITE_APP_PLATFORM=desktop`、
`VITE_API_BASE_URL=""`、`VITE_RELEASE_CHANNEL=stable`）→ `electron-builder --config eforge-builder.yml --x64 --win zip`。

### 不写 C 盘

打包与运行期的可写路径都落在仓库或 exe 同目录：

- `ELECTRON_BUILDER_CACHE=<repo>/.cache/electron-builder`（electron-builder 缓存与 7za/nsis 二进制）
- `ELECTRON_BUILDER_BINARIES_MIRROR=https://cdn.npmmirror.com/binaries/electron-builder-binaries/`（GitHub 直连不可用）
- Electron 二进制复用 `node_modules/electron/dist`，不重复下载 239 MB
- 运行时 `userData` / `sessionData` / `logs` 全部重定向到 `<exe 同目录>/data{,/session,/logs}`

## 2. 数据目录约定

`desktop/eforge-desktop-identity.cjs` 的 `resolveEforgePortableRoot()` 优先读
`PORTABLE_EXECUTABLE_DIR`，其次 `dirname(process.execPath)`，然后
`initializeEforgeDesktopIdentity()` 把三个 Chromium 路径指到便携根下：

```
<exe 所在目录>/
  data/          存档、设置（卸载/升级时保留）
  data/session/  Chromium sessionData
  data/logs/     主进程日志
```

`data/` **只会在 exe 同目录出现**，不会写到 `%APPDATA%`。卸载时 NSIS 会先把 `data/` 挪到
`$PLUGINSDIR`、删完程序再挪回（`build/eforge-installer.nsh` 的 `customRemoveFiles`）。

## 3. 验收口径

| 项目 | 门槛 | 当前状态 |
| --- | --- | --- |
| zip 体积 | ≤ 140 MB | ✅ 132.4 MB |
| 冷启动到开始菜单 | ≤ 3.5 s | ⏳ 待实测 |
| 断网可玩 | 全流程无网络请求 | ⏳ 待验证 |
| `data/` 位置 | 仅在 exe 同目录 | ✅ |
| 窗口缩放 | 1024–2560 无重叠、无裁切 | ✅ 四档实测重叠面积 0 |

## 4. 已知限制

- **字号设置（fontScale）在桌面版不生效**。`setZoomFactor(≠1)` 在 Windows 150% 缩放 +
  `devicePixelRatio 1.875` 下会让合成层坐标与布局坐标错位（实测偏移 `(448,36)`），
  表现为浮层飘位、元素不可见、面板互相压住。因此 eforge 分支固定 `zoomFactor = 1`，
  界面自适应完全交给 CSS 响应式（媒体查询 + 弹性布局）。详见 `docs/eforge/placeholder-list.md`。
- **不自动更新**。`configureAutoUpdater()` 在 `editionId === "eforge-v1"` 时直接 return，
  `electron-updater` 模块保留但不初始化。
- **无云功能**。云账号、云存档、排行榜、公开站页、管理后台全部不渲染、不初始化、不联网；
  相关模块代码保留，只做门控。
- **无玩家自定义内容包**。桌面版用空注册表，legacy 内容包管理器与作者工具不生效。

## 5. 冒烟测试

```bash
npm run smoke:eforge
```

覆盖：冷启动 3 次取中位数（超 3.5 s 只告警不失败）、窗口标题必须为「集成工造」、
主流程（开始游戏 → 放置协议核心 → 区域图建采集站与电力线 → 接入港 → 物流干线 → 正常关窗退出码 0）、
退出后 `data/` 非空。运行期用 `PORTABLE_EXECUTABLE_DIR` 隔离到临时目录，不污染真实存档。

## 6. 相关文件

| 文件 | 职责 |
| --- | --- |
| `eforge-builder.yml` | electron-builder 配置（独立于 `package.json` 的 `build.*`） |
| `scripts/pack-eforge.mjs` | 打包入口 |
| `scripts/generate-eforge-icon.mjs` | 图标生成 |
| `scripts/smoke-eforge.mjs` | 冒烟测试 |
| `build/eforge-installer.nsh` | NSIS 自定义段（安装目录、卸载保留 data） |
| `desktop/eforge-desktop-identity.cjs` | 便携根解析、身份初始化 |
| `src/eforge/desktopTrim.ts` | 渲染层裁剪门控 |
| `src/styles/eforge-hud.css` | Eforge HUD 布局样式 |
