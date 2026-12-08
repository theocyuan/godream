# godream

一个本地优先的个人语料探查桌面端。把一个人留下的表达、文档与 Agent 会话收进同一个时间尺度，提炼可追溯的重要思想、下一步行动和可复用工作流。

## 已实现

- 本地目录：递归读取 Markdown、TXT、JSON、JSONL、CSV、YAML、HTML 等文本资产
- Codex 会话：读取 `~/.codex/sessions` 与 `~/.codex/archived_sessions`，只提取用户自己的消息
- Claude Code 会话：读取 `~/.claude/projects` 中 JSONL 的用户消息
- 经验记忆：从 Codex、Claude Code 会话中增量提炼带证据的候选经验，提示词可在页面配置，确认后可搜索和复制
- 归档文件：支持 X `tweets.js`、即刻 JSON / CSV、Markdown / TXT
- 分析产出：主题分布、重要思想、最重要行动、可复用工作流、对应原始证据
- 内容创作：基于观点生成 X / 即刻草稿，支持语气、长度与实时预览
- 数据保存在本机。桌面端将语料和经验分别写入 Electron `userData/corpus.json` 和 `userData/memory.json`

桌面端的「设置 → 经验记忆」默认用 `codex/gpt-6-luna`：Codex Harness 经本地 Responses 路由使用本机 Codex 订阅。当前不接通 OpenCode Go。点「读取并提炼」或开启自动学习后，godream 将选取的会话文字摘录交给该模型。见[经验记忆设计](docs/session-learning.md)。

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
