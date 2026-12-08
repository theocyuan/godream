# godream

一个本地优先的个人语料探查桌面端。把一个人留下的表达、文档与 Agent 会话收进同一个时间尺度，提炼可追溯的重要思想、下一步行动和可复用工作流。

## 已实现

- 本地目录：递归读取 Markdown、TXT、JSON、JSONL、CSV、YAML、HTML 等文本资产
- Codex 会话：读取 `~/.codex/sessions` 与 `~/.codex/archived_sessions`，只提取用户自己的消息
- Claude Code 会话：读取 `~/.claude/projects` 中 JSONL 的用户消息
- 归档文件：支持 X `tweets.js`、即刻 JSON / CSV、Markdown / TXT
- 分析产出：主题分布、重要思想、最重要行动、可复用工作流、对应原始证据
- 内容创作：基于观点生成 X / 即刻草稿，支持语气、长度与实时预览
- 数据保持在本机，桌面端默认写入 Electron `userData/corpus.json`

研究文档：

- [五种有实证依据的语料探查策略](docs/exploration-strategies.md)

## 本地运行

```bash
npm install
npm run dev
```

桌面开发模式：

```bash
npm run desktop:dev
```

构建与测试：

```bash
npm test
npm run build
npm run desktop:pack
```

打包后的 macOS 应用位于 `release/mac-arm64/godream.app`（Apple 芯片）或 `release/mac-x64/godream.app`（Intel）。将 `Packaged:` 输出的路径传给 `bash scripts/install-mac.sh` 即可安装。

在另一台 Mac 拿到包含 Skill 的项目后，用本机 Codex 打开项目根目录，即可按 `AGENTS.md` 执行安装验收，也可以手动调用 `$godream-mac-verify`。
