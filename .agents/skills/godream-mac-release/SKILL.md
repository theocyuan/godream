---
name: godream-mac-release
description: godream 桌面端对外发布。用户说「打包发布」或要求制作对外发布包时触发，从最新 origin/main 提交生成签名公证的 macOS DMG，在本机验收后按用户确认的范围发布。
---

# godream macOS 打包发布

本流程用于对外分发。日常改动后的本机打包安装仍按 `godream-mac-verify` 执行。

## 锁定发布源码

1. 在 godream 仓库运行 `git fetch origin refs/heads/main`，立即用 `git rev-parse --verify 'FETCH_HEAD^{commit}'` 记录发布提交。拉取失败则停止。以这次拉取结果为准，即使当前检出的是 `main`，也不使用本地未推送提交或工作区改动。
2. 从这个提交创建独立的 detached checkout，并确认 `HEAD` 等于记录的 SHA。在独立目录完成测试和构建，保留原工作区、暂存区和分支。使用该提交的 `package.json` 版本和对应的 `v<版本>` 标签，核对远端标签及已有 Release。版本已发布则报告已有版本。标签指向其他提交则停止，等版本变更进入 `main` 后再构建。

## 制作并验收候选包

1. 在 macOS 发布机使用仓库要求的 Node.js、Xcode 命令行工具、`Developer ID Application` 签名身份及 Apple 公证凭据。使用已配置的钥匙串或秘密存储。签名身份或公证凭据缺失时报告阻塞。
2. 在发布 checkout 执行 `npm ci` 和 `npm test`。使用 `npm run desktop:dist -- --publish never` 生成 DMG。启用 Hardened Runtime 和 Apple 公证，等待公证成功并附加票据。默认构建本机芯片架构，只宣布已验收的架构与系统范围。检查最终 DMG 中 `.app` 的签名和证书身份、票据及 Gatekeeper 评估，记录 DMG 的 SHA-256。参考 [Apple 公证流程](https://developer.apple.com/documentation/security/customizing-the-notarization-workflow/) 和 [electron-builder v26 公证配置](https://www.electron.build/v26/docs/features/code-signing/notarization/)。
3. 在**本机 Mac**挂载并安装最终 DMG，正常退出旧版后再覆盖。用 Computer Use 验证首次启动、语料导入、设置保存、重启回读，以及用已有样例语料验证覆盖安装可保留数据。用测试资料验证写入和导入，保留用户的实际语料。签名、公证、安装或原生交互有任何一步未通过，候选包不进入发布。

## 发布同一份产物

1. 给用户发候选包路径、版本、提交 SHA、验收结果及发布说明。邀请试用和公开下载按用户确认的范围推进，公开前由用户确认最终包和发布渠道。
2. 发布时上传验收通过的原始 DMG，并复核 SHA-256。通过 GitHub Releases 发布时，将版本标签明确指向锁定的 SHA，先准备草稿和附件，再公开。发布说明包含支持的 macOS 与芯片、安装方式、主要改动、已知问题和反馈入口。验证远端标签、版本和下载附件后，向用户交付下载链接。
3. 如果试用或验收发现问题，修复进入远端 `main` 后重新从第一个阶段开始。保留已验收的候选包和记录，直到本次发布结束。
