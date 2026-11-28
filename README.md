# 开局研习室 · Chess Opening Studio

本仓库 `chess-opening-studio` 用于国际象棋练习题与开局训练。

一个中文国际象棋开局与对弈教学项目，使用原生 HTML、CSS、JavaScript。规则由 chess.js 1.4.0 处理，分析由 Stockfish.js 17.1 Lite 提供，无需安装 npm 依赖。首次从 GitHub 源码启动需要联网下载引擎文件。

在线体验：[开局研习室](https://opening-chess-lab-1127.subtlecoil256.chatgpt.site)。GitHub 源码和该站点分开管理，推送此仓库不会自动更新在线站点。

## iPhone / iPad 安装

1. 用 Safari 打开上面的在线体验地址；无需下载 ZIP 或安装 Node.js。
2. 点页面的「安装到手机」查看指引，然后在 Safari 的分享菜单中选择「添加到主屏幕」。某些版本需先展开更多菜单。
3. 若出现「作为 Web App 打开」，保持开启，再点「添加」。iOS 需要用户确认，网页不能自动一键安装。
4. 从新图标打开一次，联网等到「离线已就绪」后，即可断网练习。

已提供应用图标、独立窗口模式、屏幕安全区适配、全部开局与规则库的离线缓存。发现新版本后，点「更新并重新打开」应用更新；走子进度保存在 localStorage 中。

各台设备的进度独立。Safari 与主屏幕应用的存储可能分开，添加后请在主屏幕应用中继续练习。系统清理网站数据或长期未使用导致缓存被回收后，需要重新联网准备。

安装依赖 HTTPS 静态托管。电脑的 `localhost` 用于开发，手机访问电脑局域网 HTTP 地址不能代替正式安装地址。更换托管地址会产生一个独立的安装与存储空间。

Apple 官方说明：[在 iPhone 上把网站变成 App](https://support.apple.com/guide/iphone/iphea86e5236/ios)。目前未完成真实 iPhone/iPad 的安装与离线验收。

## 本地运行

需要 Node.js 20 或更新版本。在项目根目录运行：

```sh
npm start
```

也可不使用 npm，直接运行 `node server.mjs`。

打开 http://127.0.0.1:3000 。自定义端口：`PORT=8080 npm start`。也可使用任意静态 HTTP 服务器托管 `dist/`，不要直接双击 HTML 文件，因为浏览器对本地 ES Modules 有限制。

## 使用方法

1. 选择一种开局，选择「跟练」「测验」「自由探索」或「对弈教学」。
2. 点击当前行棋方的棋子。虚线显示它在当前局面的合法目标格，红圈表示可吃子；马用折线表示跳跃。
3. 点击目标格走子。虚线是合法候选，不是未来应手预测。
4. 跟练模式可主动查看提示或演示；测验模式先作答再核对，错误着法不会推进。合法但不属于示例主线的走法，可切换自由探索研究。
5. 支持悔棋、重置、翻转棋盘、复制 PGN；进度保存在当前浏览器的 localStorage 中。

## 对弈教学

可从当前开局局面切换到「对弈教学」，也可从初始位置开始。

- 执白、执黑对电脑，或选择双方手动，逐步分析。
- 落子前先写下对手威胁和自己的候选（可选）。首次「分步提示」仅显示局面观察，不揭晓引擎走法。
- 落子后才比较你的选择与最多三条候选变化；评分统一为白方视角，正数偏白、负数偏黑，不是胜率。
- 「电脑应手」需主动点击，给你留出阅读反馈的时间。入门、进阶、挑战采用 Stockfish 的不同 Skill Level，不标注未经校准的等级分。
- 「揭晓当前候选」显示当前局面的推荐箭头及 SAN 变化；走后自动显示的候选则对应刚才落子前的局面。
- 悔棋、重置和切换模式会取消旧计算，避免过期结果覆盖新局面。悔棋每次退一个半回合。

计算由 Stockfish.js 17.1 Lite 单线程 WASM 在后台 Worker 执行，通常限时 0.6–0.9 秒，深度受设备影响。它比完整 Stockfish 弱，短时评分会波动；中文观察为规则生成的教学解释，未调用远程大模型，也不保证发现全部战术。用户棋谱与思考文字不上传。

首次在线访问需准备约 7.3 MB 引擎文件，等待「离线已就绪」后再断网。建议使用现代 Safari（引擎上游列出 iOS 16+）。

仓库不存放大型 WASM 二进制。`npm start` / `node server.mjs` 或 `npm test` / `node verify.mjs` 会在首次运行时从固定 npm 版本下载并校验 SHA-256；准备后可离线运行。手动准备可运行 `node scripts/install-engine.mjs`。完整下载 ZIP 和已发布站点包含引擎文件。

部署 GitHub 源码时，先执行 `node scripts/install-engine.mjs` 再上传 `dist/`；否则基本棋盘仍能用，但引擎与完整离线准备会失败。


## 内置开局

意大利开局、西班牙开局、西西里防御（纳伊多夫入口）、法兰西防御（推进变例）、卡罗康防御（推进变例）、后翼弃兵（拒后翼弃兵）、王印度防御、伦敦体系。

每种开局提供一条典型示例主线，不代表唯一正确走法。

## 验证

```sh
npm test
```

也可直接运行 `node verify.mjs`。

检查应用与本地服务器语法，并验证 8 条主线可合法走完、悔棋恢复初始局面、棋子合法走法、牵制限制、王车易位、吃过路兵和四种升变。

另外验证 PWA 清单、PNG 图标尺寸、缓存安装、断网重开与资源读取、缓存失败处理、更新确认与缓存隔离。Service Worker 行为通过 Node.js 模拟环境检查；还会测试真实 Stockfish WASM 的 UCI 初始化及一步将死计算，并检查评分方向、将死分类、提示顺序与取消后过期结果隔离。另在无 Node 全局变量的 Worker 模拟环境中，执行未修改的浏览器引擎入口，验证 WASM 加载、异步消息及黑方将死计算。真实 iPhone/iPad 安装与触摸效果仍需设备验收。

## 目录结构

```text
chess-opening-studio/
├── dist/
│   ├── index.html        # 页面结构
│   ├── style.css         # 响应式样式
│   ├── app.js            # 棋盘、模式、提示与状态保存
│   ├── engine.js         # 异步 Stockfish 消息与取消计算
│   ├── teaching.js       # 教学流程、局面观察及走后反馈
│   ├── openings.js       # 开局主线和讲解
│   ├── vendor/chess.js   # chess.js 1.4.0，保留原始许可证
│   ├── install.js        # 安装指引与离线状态
│   ├── sw.js             # 离线缓存及更新
│   ├── manifest.webmanifest
│   └── icons/            # iPhone / iPad 主屏幕图标
├── server.mjs            # 无依赖的本地静态服务器
├── test.mjs              # 规则与开局验证
├── verify.mjs            # 统一验证入口
├── test-pwa.mjs          # 安装与离线缓存验证
├── test-teaching.mjs     # 教学状态、评分及真实引擎检查
├── test-worker.mjs       # 浏览器 Worker 入口与 WASM 加载
├── scripts/install-engine.mjs # 固定版本引擎准备与校验
├── package.json
└── THIRD_PARTY_NOTICES.md
```

## 发布与更新

将 `dist/` 目录托管到支持 Service Worker 的 HTTPS 静态站点。修改页面、脚本或开局资源时，需要同步增加 `dist/sw.js` 中的 `CACHE` 版本；新增资源也要加入 `ASSETS`。已安装用户联网打开后，会收到更新提示。请保留同一域名和路径，才能沿用设备上的进度。

本仓库不包含 App Store / TestFlight 原生安装包，也不需要 Apple 开发者签名。

## 添加开局

编辑 `dist/openings.js`，添加包含唯一 `id`、`name`、`tag`、空格分隔的 SAN 着法 `moves`、简介 `intro` 和可选讲解 `notes` 的条目。运行 `npm test` 验证棋谱合法。

## 数据与许可

Copyright (C) 2026 hymco500.

本项目原创代码采用 **GNU General Public License v3.0 only（GPL-3.0-only）**，完整条款见 [LICENSE](LICENSE)。允许按许可证条款使用、修改和分发；分发受 GPL 覆盖的程序或修改版本时，应遵守其源码提供与保留声明等要求。本软件不提供担保，具体以许可证全文为准。

第三方代码及图形保留各自的版权和许可，详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)；本项目的许可声明不替代第三方组件的原许可。

不收集或上传棋局。复制 PGN 需要浏览器允许剪贴板访问。chess.js 按 BSD-2-Clause 许可证使用；独立 Stockfish.js 引擎按 GPLv3 使用并保留完整许可。引擎未经修改，通过 UCI 消息与应用通信，相关源码、构建信息和版本见 `THIRD_PARTY_NOTICES.md` 与 `dist/vendor/stockfish/SOURCE.md`。

## 手机端使用更新

已加入窄屏紧凑布局、底部“棋盘／查看分析（提示）／练习设置”快捷导航；点“练习设置”会展开设置区域。手机端点选棋子后，棋盘下方显示颜色和中文名称，无需依赖鼠标悬停。首次进入时设置默认收起，四种模式均支持。分析引擎仍在设备本地运行，计算参数未改变。真实 iPhone 的主屏幕安装、离线与触摸体验仍需实机确认。
