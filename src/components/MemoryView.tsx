import { useState } from "react";
import {
  AlertTriangle,
  BrainCircuit,
  Check,
  ChevronDown,
  Copy,
  Search,
  Square,
} from "lucide-react";
import type { ExperienceMemory, MemoryProviderStatus, MemoryState, MemoryStatus } from "../types";
import { formatDate } from "../lib/analysis";
import { SourceBadge } from "./common";
import "./memory.css";

const tabs: { id: MemoryStatus; label: string }[] = [
  { id: "pending", label: "待确认" },
  { id: "accepted", label: "已保留" },
  { id: "ignored", label: "已忽略" },
];

const kinds: Record<ExperienceMemory["kind"], string> = {
  workflow: "工作流",
  decision: "决策",
  pitfall: "踩坑",
  preference: "偏好",
};

function MemoryCard({
  memory,
  onReview,
  onNotify,
}: {
  memory: ExperienceMemory;
  onReview: (status: Exclude<MemoryStatus, "pending">) => void;
  onNotify: (message: string, tone?: "success" | "error") => void;
}) {
  const copy = async () => {
    const steps = memory.steps.map((step, index) => `${index + 1}. ${step}`).join("\n");
    const text = [memory.title, memory.condition, memory.summary, steps].filter(Boolean).join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      onNotify("已复制经验");
    } catch {
      onNotify("无法复制经验", "error");
    }
  };

  return (
    <article className="memory-card">
      <span className={`memory-kind ${memory.kind}`}>{kinds[memory.kind]}</span>
      <h3>{memory.title}</h3>
      <p>{memory.summary}</p>
      {memory.condition && <p className="memory-condition">适用场景 · {memory.condition}</p>}
      {memory.steps.length > 0 && (
        <ol className="memory-steps">
          {memory.steps.map((step, index) => <li key={index}>{step}</li>)}
        </ol>
      )}
      <div className="memory-card-actions">
        <details className="memory-evidence">
          <summary>
            <ChevronDown size={13} />
            会话依据 <span>{memory.evidence.length}</span>
          </summary>
          {memory.evidence.map((evidence, index) => (
            <blockquote key={`${evidence.sessionId}-${index}`} title={evidence.sessionId}>
              <p>{evidence.quote}</p>
              <footer>
                <SourceBadge source={evidence.source} />
                <span>{evidence.project?.split("/").at(-1)}</span>
                <span>{formatDate(evidence.occurredAt, false)}</span>
                {evidence.role && <span>{evidence.role === "user" ? "用户" : "助手"}</span>}
                {evidence.line && <span>第 {evidence.line} 行</span>}
              </footer>
              <small>{evidence.title}</small>
            </blockquote>
          ))}
        </details>
        <div className="memory-review">
          {memory.status !== "ignored" && (
            <button className="ghost-button compact" onClick={() => onReview("ignored")}>
              {memory.status === "accepted" ? "移至忽略" : "忽略"}
            </button>
          )}
          {memory.status === "accepted" ? (
            <button className="ghost-button compact" onClick={copy}><Copy size={13} />复制经验</button>
          ) : (
            <button className="primary-button compact" onClick={() => onReview("accepted")}>
              <Check size={13} />
              保留
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function MemoryView({
  state,
  provider,
  onLearn,
  onStop,
  onStatusChange,
  onNotify,
}: {
  state: MemoryState;
  provider?: MemoryProviderStatus;
  onLearn: () => void;
  onStop: () => void;
  onStatusChange: (memoryId: string, status: Exclude<MemoryStatus, "pending">) => void;
  onNotify: (message: string, tone?: "success" | "error") => void;
}) {
  const [tab, setTab] = useState<MemoryStatus>("pending");
  const [query, setQuery] = useState("");
  const keyword = query.trim().toLowerCase();
  const selected = state.memories.filter((memory) => memory.status === tab &&
    [memory.title, memory.summary, memory.condition, ...memory.steps]
      .filter(Boolean).join(" ").toLowerCase().includes(keyword));
  const { settings, progress, lastRun } = state;
  const providerName = settings.provider === "codex" ? "Codex" : "OpenCode Go";
  const runLabel = progress
    ? progress.phase === "scanning" ? "正在扫描会话" : `正在提炼 · 已处理 ${progress.processed} 个会话`
    : lastRun
      ? lastRun.stopped
        ? `已停止 · 保留本轮新增 ${lastRun.added} 条候选`
        : lastRun.error
          ? "本轮提炼中断"
          : `本轮处理 ${lastRun.processed} 个会话，新增 ${lastRun.added} 条候选`
      : "尚未读取";

  return (
    <div className="page-stack memory-page">
      <header className="memory-header">
        <div>
          <h1>经验记忆</h1>
          <p>从 Codex 和 Claude Code 会话提炼做法、取舍与踩坑记录。</p>
        </div>
        {progress ? (
          <button className="ghost-button" onClick={onStop}><Square size={13} />停止读取</button>
        ) : (
          <button className="primary-button" onClick={onLearn}><BrainCircuit size={16} />读取并提炼</button>
        )}
      </header>

      <section className="memory-activity card" aria-label="会话学习状态">
        <div>
          <span>会话来源 · 近 {settings.scanDays} 天</span>
          {(["codex", "claude"] as const).map((source) => (
            <div className="memory-source" key={source}>
              <SourceBadge source={source} />
              <span>{state.sources.find((item) => item.source === source)?.sessionCount ?? "—"}</span>
            </div>
          ))}
        </div>
        <div>
          <span>模型</span>
          <strong>{settings.model || providerName}</strong>
          <small>{provider?.note ?? "正在检查 CLI"}</small>
        </div>
        <div>
          <span>自动学习</span>
          <strong>{settings.autoLearn ? "已开启" : "已关闭"}</strong>
          <small>在「设置 → 经验记忆」中调整</small>
        </div>
        <div aria-live="polite">
          <span>读取结果</span>
          <strong>{runLabel}</strong>
          <small>已处理 {state.processedCount} 个会话{lastRun ? ` · ${formatDate(lastRun.at, false)}` : ""}</small>
        </div>
      </section>
      <p className="memory-disclosure">
        读取并提炼将把会话文字摘录交给 Codex Harness，并经受控本地路由转发给 Codex 订阅。
        当前未接通 OpenCode Go。保留的经验存储在本机。
      </p>

      {lastRun?.error && !progress && (
        <div className="memory-error" role="alert"><AlertTriangle size={16} />{lastRun.error}</div>
      )}

      <section className="card memory-inbox" aria-label="经验列表">
        <div className="memory-toolbar">
          <div className="memory-tabs" aria-label="经验状态">
            {tabs.map(({ id, label }) => (
              <button key={id} aria-pressed={tab === id} className={tab === id ? "is-active" : ""} onClick={() => setTab(id)}>
                {label} <span>{state.memories.filter((item) => item.status === id).length}</span>
              </button>
            ))}
          </div>
          <label className="memory-search">
            <Search size={15} />
            <input aria-label="搜索经验" placeholder="搜索经验" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
        </div>
        {selected.length ? (
          <div className="memory-list">
            {selected.map((memory) => (
              <MemoryCard key={memory.id} memory={memory} onNotify={onNotify} onReview={(status) => onStatusChange(memory.id, status)} />
            ))}
          </div>
        ) : (
          <div className="memory-empty">
            <BrainCircuit size={25} strokeWidth={1.5} />
            <strong>{keyword ? "未找到匹配的经验" : tab === "accepted" ? "暂无已保留的经验" : tab === "ignored" ? "暂无已忽略的经验" : "暂无待确认的经验"}</strong>
            {!keyword && tab === "pending" && <p>提炼完成后，可以在这里查看依据并选择保留。</p>}
          </div>
        )}
      </section>
    </div>
  );
}
