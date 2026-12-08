# 项目规则

- 每次修改代码前，先读取 [`docs/design-principles.md`](docs/design-principles.md)，并遵循与本次改动相关的设计原则。
- `docs/design-principles.md` 由人工维护，AI 只读。禁止修改、追加、重排、格式化或自动生成其内容。
- 其余文件按任务需要正常编辑。
- 每次修改代码后，交付前必须按 [`godream-mac-verify`](.agents/skills/godream-mac-verify/SKILL.md) 打包最新代码、安装到当前 Mac，并用 Computer Use 在已安装的 godream 中验收本次改动。最终回复交代安装位置和实测结果。若某一步受阻，直接报告剩余步骤。
- 用户说「打包发布」时，使用 [`godream-mac-release`](.agents/skills/godream-mac-release/SKILL.md)，从最新的远端 `origin/main` 提交制作并验收对外发布候选包。
