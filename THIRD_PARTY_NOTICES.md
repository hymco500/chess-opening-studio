# 第三方组件

本项目原创代码采用 GPL-3.0-only，完整条款见 [LICENSE](LICENSE)。以下组件及图形保留各自的原始版权和许可声明。

## 棋子 SVG 图形

- 文件：`dist/pieces.svg`
- 除马头外，其余棋子图形为本项目原创绘制。
- 白马与黑马采用 Font Awesome Free 6.7.2 的 `horse-head` 图标（Fonticons, Inc.），按本项目配色、描边和棋子底座进行了改编。
- 来源：https://github.com/FortAwesome/Font-Awesome/blob/6.x/svgs/solid/horse-head.svg
- 许可：CC BY 4.0，https://creativecommons.org/licenses/by/4.0/

## chess.js 1.4.0

- 项目：https://github.com/jhlywa/chess.js
- 作者：Jeff Hlywa 及贡献者
- 许可证：BSD-2-Clause
- 本项目文件：`dist/vendor/chess.js`

完整版权与许可声明保留在上述库文件内；再分发时应继续保留。该库在浏览器本地执行，无运行时 CDN 依赖。

## Stockfish.js 17.1.0（Lite single-thread）

- 原始项目：https://github.com/nmrugg/stockfish.js
- 许可：GPLv3，完整文本在 `dist/vendor/stockfish/COPYING.txt`。
- 文件：`stockfish-17.1-lite-single-03e3232.js` 与同名 `.wasm`，均未修改。
- 对应源码与构建脚本：https://github.com/nmrugg/stockfish.js/tree/f9512ef9aff391026813a56855dd086cb72a2d58
- 源码下载：https://github.com/nmrugg/stockfish.js/archive/f9512ef9aff391026813a56855dd086cb72a2d58.tar.gz
- 更多来源、构建说明和校验值见 `dist/vendor/stockfish/SOURCE.md`。

引擎在独立 Worker 中运行，经 UCI 消息与棋盘通信。重新分发时保留许可及对应源码访问说明。
