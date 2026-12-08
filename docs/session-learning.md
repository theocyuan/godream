# 经验记忆

godream 从 Codex 和 Claude Code 的开发会话里提炼下次还能用的经验。一条经验要说明什么情况下适用、下一次怎么做，并带上可以核对的会话摘录。用户决定保留之后，就能搜索并复制到下一次协作里。

例如，用户在排序问题上明确要求先写最小反例，助手随后报告用例验证结果。godream 可以建议「遇到排序回归，先固定一个失败的最小用例，再改比较器」，并标出当时的用户要求和验证结论。

## 用户流程

1. 在「设置 → 经验记忆」选择 Codex 订阅模型、7 天或 30 天的回看范围，并编辑提炼提示词。当前默认 `codex/gpt-6-luna`。
2. 在「记忆」点「读取并提炼」，或让默认开启的自动学习在后台检查。状态栏显示两种来源的会话数、选定模型和本轮处理结果。
3. 在「待确认」展开会话依据，选择保留或忽略。保留的经验可以按关键词搜索，也可以复制到新的 Agent 会话。

Magpie 的记忆设计提供了三个参考点：由用户开启学习、从已完成对话逐个提炼、先查看候选再保留。godream 采用现有桌面端的统一设置弹窗，记忆页用来查看来源、提炼进度和经验。Magpie 的共享记忆 MCP 和指令摘要是后续可参考的复用入口。 [Magpie 记忆设计](https://github.com/yetone/magpie/blob/main/docs/subsystems/memory.md#distillation)

## 会话和模型

| 部分 | 实现 |
| --- | --- |
| Codex 会话 | 扫描 `$CODEX_HOME/sessions` 和 `$CODEX_HOME/archived_sessions`，默认在 `~/.codex`。读取用户与助手文字，跳过仍在执行的回合和子代理会话。 |
| Claude Code 会话 | 扫描 `$CLAUDE_CONFIG_DIR/projects`，默认在 `~/.claude`。根据最近写入时间和最后可见回复判断会话可读，跳过子任务、工具结果和推理块。 |
| Codex 模型 | Codex Harness 把请求发给 `127.0.0.1` 上的本地 Responses 路由。路由读取本机 Codex 登录态，把 `codex/gpt-6-luna` 改写成订阅模型名，再转发到 ChatGPT 的 Codex 后端。它保留 Codex 的会话、版本和路由头，并用本机订阅凭据替换请求鉴权。 [Codex 非交互模式](https://developers.openai.com/codex/noninteractive) · [Magpie 本地网关](https://github.com/yetone/magpie/blob/main/docs/subsystems/gateway-routing.md#runtime-path) |
| OpenCode Go | 当前版本不接通 OpenCode Go 订阅，也不读取 OpenCode 凭据。 |

自动学习默认开启，可在设置中关闭。手动读取或自动学习时，Codex Harness 会收到有限的用户和助手文字摘录。发送前剔除工具输出、内部上下文和推理，并遮盖常见密钥格式。文件路径等来源元数据用于本机追溯。订阅认证由 Codex 管理。

提炼提示词保存在设置中，从「设置 → 经验记忆」编辑，可一键恢复默认。模板中的 `{{session_json}}` 会替换成当前会话的用户/助手片段；若删掉占位符，片段会自动追加到模板末尾。保存后从下一次会话提炼开始生效。

## 保存和增量读取

Electron 主进程负责扫描、模型调用和写入，页面只接收候选、来源和运行状态。每次自动或手动读取最多处理 6 个会话，每个会话最多生成 3 条候选。模型引用必须指向摘录中的具体行，且引用文字与该行一致。偏好和决定必须有用户消息作依据。

`userData/memory.json` 保存开关、会话处理进度和候选经验。经验带有类别、适用条件、做法和来源。每处理完一个会话，godream 同时提交经验和该会话的处理进度。下次跳过大小和更新时间都没变的文件。停止或失败之后，未提交的会话留待下次处理。已保留的经验在重新启动之后可继续使用。
