# 开局研习室 · Chess Opening Studio

本仓库 `chess` 用于国际象棋练习题与开局训练。

一个中文国际象棋开局练习项目，使用原生 HTML、CSS、JavaScript，规则由随项目附带的 chess.js 1.4.0 处理，无需安装第三方依赖。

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

1. 选择一种开局，选择「跟练」「测验」或「自由探索」。
2. 点击当前行棋方的棋子。虚线显示它在当前局面的合法目标格，红圈表示可吃子；马用折线表示跳跃。
3. 点击目标格走子。虚线是合法候选，不是未来应手预测。
4. 跟练模式可主动查看提示或演示；测验模式先作答再核对，错误着法不会推进。合法但不属于示例主线的走法，可切换自由探索研究。
5. 支持悔棋、重置、翻转棋盘、复制 PGN；进度保存在当前浏览器的 localStorage 中。

本项目由用户轮流操作双方，不包含电脑对手或棋力分析引擎。

## 内置开局

意大利开局、西班牙开局、西西里防御（纳伊多夫入口）、法兰西防御（推进变例）、卡罗康防御（推进变例）、后翼弃兵（拒后翼弃兵）、王印度防御、伦敦体系。

每种开局提供一条典型示例主线，不代表唯一正确走法。

## 验证

```sh
npm test
```

也可直接运行 `node verify.mjs`。

检查应用与本地服务器语法，并验证 8 条主线可合法走完、悔棋恢复初始局面、棋子合法走法、牵制限制、王车易位、吃过路兵和四种升变。

另外验证 PWA 清单、PNG 图标尺寸、缓存安装、断网重开与资源读取、缓存失败处理、更新确认与缓存隔离。Service Worker 行为通过 Node.js 模拟环境检查；真实 Safari 安装、触摸操作和视觉布局仍需设备验收。

## 目录结构

```text
chess-opening-studio/
├── dist/
│   ├── index.html        # 页面结构
│   ├── style.css         # 响应式样式
│   ├── app.js            # 棋盘、模式、提示与状态保存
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
├── package.json
└── THIRD_PARTY_NOTICES.md
```

## 发布与更新

将 `dist/` 目录托管到支持 Service Worker 的 HTTPS 静态站点。修改页面、脚本或开局资源时，需要同步增加 `dist/sw.js` 中的 `CACHE` 版本；新增资源也要加入 `ASSETS`。已安装用户联网打开后，会收到更新提示。请保留同一域名和路径，才能沿用设备上的进度。

本仓库不包含 App Store / TestFlight 原生安装包，也不需要 Apple 开发者签名。

## 添加开局

编辑 `dist/openings.js`，添加包含唯一 `id`、`name`、`tag`、空格分隔的 SAN 着法 `moves`、简介 `intro` 和可选讲解 `notes` 的条目。运行 `npm test` 验证棋谱合法。

## 数据与许可

不收集或上传棋局。复制 PGN 需要浏览器允许剪贴板访问。源码目前未授予开源许可；第三方 chess.js 按其 BSD-2-Clause 许可证使用，详见 `THIRD_PARTY_NOTICES.md` 和库文件内的完整许可。
