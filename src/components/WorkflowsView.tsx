import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Circle,
  GitBranch,
  Layers3,
  Route,
  Target,
} from "lucide-react";
import type { CorpusAnalysis, CorpusState, ExtractedWorkflow, ViewId } from "../types";
import { formatDate } from "../lib/analysis";
import {
  ModalShell,
  PageHeader,
  ScoreRing,
  SourceBadge,
  ThemePill,
} from "./common";

function WorkflowDetailModal({
  workflow,
  analysis,
  onClose,
}: {
  workflow: ExtractedWorkflow;
  analysis: CorpusAnalysis;
  onClose: () => void;
}) {
  const post = analysis.postById.get(workflow.postId);
  if (!post) return null;
  return (
    <ModalShell
      title={workflow.title}
      subtitle="工作流来源 · 原始语料"
      onClose={onClose}
      wide
    >
      <div className="workflow-source-modal">
        <div className="post-detail-meta">
          <SourceBadge source={post.source} />
          <span>{formatDate(post.createdAt)}</span>
          {workflow.tags.map((tag) => (
            <span className="tag-chip" key={tag}>
              #{tag}
            </span>
          ))}
        </div>
        <div className="workflow-source-text">{post.text}</div>
      </div>
    </ModalShell>
  );
}

export function WorkflowsView({
  corpus,
  analysis,
  onViewChange,
}: {
  corpus: CorpusState;
  analysis: CorpusAnalysis;
  onViewChange: (view: ViewId) => void;
}) {
  const [openId, setOpenId] = useState(analysis.workflows[0]?.id ?? "");
  const [sourceWorkflow, setSourceWorkflow] = useState<ExtractedWorkflow | null>(
    null,
  );
  const { action, workflows, themes } = analysis;
  const actionTheme = themes.find((theme) => theme.id === action.themeId);
  const stepCount = workflows.reduce((total, workflow) => total + workflow.steps.length, 0);
  const averageMaturity = workflows.length
    ? Math.round(
        workflows.reduce((total, workflow) => total + workflow.maturity, 0) /
          workflows.length,
      )
    : 0;

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="OPERATING SYSTEM"
        title="工作流图谱"
        description="从反复出现的步骤里，还原这个人真正依赖的工作方式，而不只是他说过的方法。"
        action={
          <button className="dark-button" onClick={() => onViewChange("studio")}>
            把方法写成内容
            <ArrowRight size={15} />
          </button>
        }
      />

      <section className="workflow-overview-card">
        <div className="workflow-overview-copy">
          <span className="section-kicker">
            <GitBranch size={14} />
            EXTRACTED WORKFLOWS
          </span>
          <h2>
            你已经拥有一套
            <em>可被交付的工作系统。</em>
          </h2>
          <p>
            这些流程不是来自一次总结，而是在 {corpus.isDemo ? "五年" : "长期"}的表达与笔记中重复出现。
            其中 {workflows[0]?.title} 的证据最完整。
          </p>
        </div>
        <div className="workflow-overview-metrics">
          <div>
            <span>已识别</span>
            <strong>{workflows.length}</strong>
            <small>套工作流</small>
          </div>
          <div>
            <span>可复用步骤</span>
            <strong>{stepCount}</strong>
            <small>个动作</small>
          </div>
          <div>
            <span>平均成熟度</span>
            <strong>{averageMaturity}</strong>
            <small>/ 100</small>
          </div>
        </div>
        <div className="workflow-orbit" aria-hidden="true">
          <span />
          <span />
          <i />
        </div>
      </section>

      <div className="workflows-layout">
        <section className="workflow-list">
          {workflows.map((workflow, index) => {
            const open = openId === workflow.id;
            const theme = themes.find((item) =>
              workflow.tags.includes(item.shortLabel),
            );
            return (
              <article
                className={`workflow-card ${open ? "is-open" : ""}`}
                key={workflow.id}
              >
                <button
                  className="workflow-card-head"
                  onClick={() => setOpenId(open ? "" : workflow.id)}
                >
                  <span className="workflow-number">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="workflow-title-block">
                    <span className="workflow-tags">
                      <ThemePill theme={theme} />
                      <span>{workflow.steps.length} 步</span>
                      <span>重复 {workflow.repeatCount} 次</span>
                    </span>
                    <strong>{workflow.title}</strong>
                    <p>{workflow.summary}</p>
                  </span>
                  <span className="workflow-maturity">
                    <span>
                      <i style={{ width: `${workflow.maturity}%` }} />
                    </span>
                    <small>成熟度 {workflow.maturity}</small>
                  </span>
                  <span className="workflow-chevron">
                    <ChevronDown size={17} />
                  </span>
                </button>

                {open && (
                  <div className="workflow-expanded">
                    <div className="workflow-step-list">
                      {workflow.steps.map((step, stepIndex) => (
                        <div className="workflow-step" key={`${step.title}-${stepIndex}`}>
                          <span className="step-node">
                            <CheckCircle2 size={15} />
                          </span>
                          <div>
                            <small>STEP {String(stepIndex + 1).padStart(2, "0")}</small>
                            <strong>{step.title}</strong>
                            <p>{step.detail}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="workflow-card-footer">
                      <div>
                        <Layers3 size={14} />
                        <span>可迁移到：产品设计、内容生产、个人复盘</span>
                      </div>
                      <button
                        className="text-button"
                        onClick={() => setSourceWorkflow(workflow)}
                      >
                        查看原始语料 <ArrowUpRight size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </section>

        <aside className="workflow-rail">
          <section className="action-plan-card">
            <div className="action-plan-head">
              <span className="section-kicker">
                <Target size={13} />
                NEXT MOVE
              </span>
              <ScoreRing value={action.confidence} size={58} />
            </div>
            <h3>{action.title}</h3>
            <p>{action.summary}</p>
            <div className="action-plan-tags">
              <ThemePill theme={actionTheme} />
              <span>{action.evidenceIds.length} 条证据</span>
            </div>
            <div className="action-path">
              {action.steps.map((step, index) => (
                <div key={step.title}>
                  <span className={index === 0 ? "is-current" : ""}>
                    {index === 0 ? <Route size={13} /> : <Circle size={9} />}
                  </span>
                  <div>
                    <strong>{step.title}</strong>
                    <p>{step.detail}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="outcome-chip">
              <ArrowRight size={14} />
              <span>{action.outcome}</span>
            </div>
          </section>

          <section className="card workflow-note-card">
            <span className="note-card-label">判断</span>
            <p>
              最值得产品化的，不是你知道最多的部分，而是你反复向别人解释、示范和纠正的那一小段。
            </p>
            <small>来自语料中的重复信号</small>
          </section>
        </aside>
      </div>

      {sourceWorkflow && (
        <WorkflowDetailModal
          workflow={sourceWorkflow}
          analysis={analysis}
          onClose={() => setSourceWorkflow(null)}
        />
      )}
    </div>
  );
}
