---
name: godream-mac-verify
description: godream 项目每次修改代码后的交付流程。在当前 Mac 打包最新工作树、安装 godream.app，并通过 Computer Use 验收本次改动。
---

# godream Mac 安装与验收

从 godream 仓库根目录执行。需要本机 macOS、Node.js 22.12 或更新版本，以及可操作 Mac 原生窗口的 Codex Computer Use。新检出或依赖未按当前锁文件安装时先运行 `npm ci`。

1. 运行 `npm test`，再运行 `npm run desktop:pack`。打包命令包含类型检查和生产构建。以当次 `Packaged:` 输出为准，产物位于 `release/mac-arm64/godream.app` 或 `release/mac-x64/godream.app`。
2. 如果 godream 正在运行，先正常退出。用 `bash scripts/install-mac.sh "<Packaged: 输出中的绝对路径>"` 安装当次产物，优先使用已有安装的位置，其次使用 `/Applications`，无写权限时使用 `~/Applications`。脚本会检查签名、替换应用包并核对安装包内容。随后用 `open` 启动脚本输出的绝对路径，从这个安装实例开始验收。
3. 用当前会话暴露的 Computer Use 原生应用工具选择「godream」窗口。围绕本次改动从实际入口操作，核对可见结果。改动涉及保存时，用示例数据或临时文件验证关闭重开后的结果，保留用户的个人语料。发现问题就修正，重新打包、安装和验收。
4. 向用户报告安装位置、实际操作过的功能与结果。原生控制未启用时，仍完成可执行的打包和安装，并明确还有哪项原生交互未验收。浏览器预览、代码检查和进程检查不能代替原生验收。
