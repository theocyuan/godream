import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Clock3,
  GitBranch,
  Lightbulb,
  Quote,
  Sparkles,
  Target,
} from "lucide-react";
import type { CorpusAnalysis, CorpusState, ViewId } from "../types";
import {
  formatCompactNumber,
  formatDate,
  formatMonth,
} from "../lib/analysis";
import { Avatar, ScoreRing, SourceBadge, ThemePill } from "./common";

export function Overview({
  corpus,
  analysis,
  onViewChange,
  onCompose,
}: {
  corpus: CorpusState;
  analysis: CorpusAnalysis;
  onViewChange: (view: ViewId) => void;
  onCompose: (ideaId?: string) => void;
}) {
  const { stats, themes, ideas, action, workflows, postById } = analysis;
  const maxMonth = Math.max(...stats.monthly.map((month) => month.count), 1);
  const recent = [...corpus.posts]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 3);
  const startYear = new Date(stats.dateStart).getFullYear();
  const endYear = new Date(stats.dateEnd).getFullYear();
  const actionTheme = themes.find((theme) => theme.id === action.themeId);

  return (
    <div className="page-stack overview-page">
      <section className="overview-hero">
        <div className="hero-copy">
          <div className="hero-kicker">
            <span>
              <i />
              PERSONAL CORPUS
            </span>
            <span>更新于 {formatDate(corpus.importedAt, false)}</span>
          </div>
          <h1>
            你留下的痕迹，
            <br />
            <em>正在形成一套方法。</em>
          </h1>
          <p>{corpus.profile.bio}</p>
          <div className="hero-meta">
            <span>
              {startYear}—{endYear}
            </span>
            <i />
            <span>{stats.posts} 条语料</span>
            <i />
            <span>{stats.sourceCount} 个来源</span>
            <i />
            <span>{stats.activeDays} 个活跃日</span>
          </div>
        </div>

        <div className="hero-portrait">
          <div className="portrait-orbit orbit-a" />
          <div className="portrait-orbit orbit-b" />
          <div className="portrait-note note-a">
            <span>核心命题</span>
            <strong>{themes[0]?.shortLabel ?? "判断"}</strong>
          </div>
          <div className="portrait-note note-b">
            <span>工作流</span>
            <strong>{workflows.length} 套</strong>
          </div>
          <Avatar profile={corpus.profile} size="large" />
          <span className="portrait-caption">
            {corpus.profile.name} · {corpus.profile.location}
          </span>
        </div>
      </section>

      <section className="card pulse-card">
        <div className="card-heading">
          <div>
            <p className="eyebrow">语料脉搏</p>
            <h2>你的表达，正在向少数主题收拢</h2>
          </div>
          <div className="range-switch" aria-label="时间范围">
            <button>全部</button>
            <button className="is-active">近两年</button>
          </div>
        </div>

        <div className="pulse-grid">
          <div className="pulse-metric">
            <span>语料密度</span>
            <strong>{stats.posts}</strong>
            <small>条有效内容</small>
          </div>
          <div className="pulse-metric">
            <span>核心主题</span>
            <strong>{themes.length}</strong>
            <small>{themes[0]?.postCount ?? 0} 条指向「{themes[0]?.shortLabel}」</small>
          </div>
          <div className="pulse-metric">
            <span>平均表达</span>
            <strong>{stats.avgLength}</strong>
            <small>字 / 条</small>
          </div>
          <div className="pulse-metric">
            <span>有效互动</span>
            <strong>{formatCompactNumber(stats.engagement)}</strong>
            <small>赞、转、评加权</small>
          </div>
        </div>

        <div className="corpus-chart">
          <div className="chart-bars">
            {stats.monthly.map((month, index) => (
              <div
                className="chart-column"
                key={`${month.label}-${index}`}
                title={`${month.label} · ${month.count} 条`}
              >
                <i
                  style={{
                    height: `${Math.max(8, (month.count / maxMonth) * 100)}%`,
                    animationDelay: `${index * 24}ms`,
                  }}
                />
              </div>
            ))}
          </div>
          <div className="chart-axis">
            <span>{formatMonth(stats.dateStart)}</span>
            <span>中期</span>
            <span>近期</span>
            <span>{formatMonth(stats.dateEnd)}</span>
          </div>
        </div>
      </section>

      <section className="now-card">
        <div className="now-glow" />
        <div className="now-main">
          <div className="now-topline">
            <span className="now-badge">
              <Target size={13} />
              NOW · 最重要的事
            </span>
            <ThemePill theme={actionTheme} />
          </div>
          <h2>{action.title}</h2>
          <p>{action.summary}</p>
          <div className="now-evidence">
            <div className="evidence-avatars">
              {action.evidenceIds.slice(0, 4).map((id, index) => {
                const post = postById.get(id);
                return post ? (
                  <span
                    key={id}
                    className={`mini-source ${post.source}`}
                    style={{ zIndex: 4 - index }}
                    title={post.text}
                  >
                    {post.source === "x" ? "X" : post.source === "jike" ? "即" : "文"}
                  </span>
                ) : null;
              })}
            </div>
            <span>{action.evidenceIds.length} 条语料共同指向</span>
            <i />
            <span>{action.confidence}% 置信度</span>
          </div>
          <div className="now-actions">
            <button
              className="dark-button"
              onClick={() => onViewChange("ideas")}
            >
              查看判断依据
              <ArrowUpRight size={15} />
            </button>
            <button className="text-button" onClick={() => onCompose(ideas[0]?.id)}>
              先写一条内容
              <ChevronRight size={14} />
            </button>
          </div>
        </div>

        <div className="now-plan">
          <div className="now-plan-head">
            <div>
              <span>建议路径</span>
              <strong>从判断到交付</strong>
            </div>
            <ScoreRing value={action.confidence} size={54} />
          </div>
          <div className="mini-steps">
            {action.steps.map((step, index) => (
              <div className="mini-step" key={step.title}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <div>
                  <strong>{step.title}</strong>
                  <p>{step.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="overview-grid">
        <section className="card ideas-card">
          <div className="card-heading compact-heading">
            <div className="heading-icon lilac">
              <Lightbulb size={16} />
            </div>
            <div>
              <h2>重要思想</h2>
              <p>反复出现，并且能影响下一步行动</p>
            </div>
            <button className="link-button" onClick={() => onViewChange("ideas")}>
              查看全部 <ArrowRight size={14} />
            </button>
          </div>
          <div className="idea-list">
            {ideas.slice(0, 4).map((idea, index) => {
              const theme = themes.find((item) => item.id === idea.themeId);
              return (
                <button
                  className="idea-row"
                  key={idea.id}
                  onClick={() => onCompose(idea.id)}
                >
                  <span className="idea-rank">{String(index + 1).padStart(2, "0")}</span>
                  <span className="idea-body">
                    <strong>{idea.text}</strong>
                    <span>
                      <ThemePill theme={theme} />
                      <small>{idea.rationale}</small>
                    </span>
                  </span>
                  <span className="idea-score">{idea.score}</span>
                  <ArrowUpRight className="idea-arrow" size={15} />
                </button>
              );
            })}
          </div>
        </section>

        <section className="card workflows-preview">
          <div className="card-heading compact-heading">
            <div className="heading-icon mint">
              <GitBranch size={16} />
            </div>
            <div>
              <h2>工作流提取</h2>
              <p>已经在真实场景里重复使用的方法</p>
            </div>
            <button className="link-button" onClick={() => onViewChange("workflows")}>
              全部 {workflows.length} 套 <ArrowRight size={14} />
            </button>
          </div>
          <div className="workflow-mini-list">
            {workflows.slice(0, 4).map((workflow, index) => (
              <button
                key={workflow.id}
                className="workflow-mini"
                onClick={() => onViewChange("workflows")}
              >
                <span className="workflow-index">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="workflow-copy">
                  <strong>{workflow.title}</strong>
                  <small>
                    {workflow.steps.length} 个步骤 · 重复 {workflow.repeatCount} 次
                  </small>
                </span>
                <span className="workflow-progress">
                  <i style={{ width: `${workflow.maturity}%` }} />
                </span>
                <span className="workflow-score">{workflow.maturity}</span>
                <ChevronRight size={15} />
              </button>
            ))}
          </div>
        </section>
      </div>

      <section className="card recent-card">
        <div className="card-heading compact-heading">
          <div className="heading-icon sand">
            <Clock3 size={16} />
          </div>
          <div>
            <h2>最近留下的痕迹</h2>
            <p>从最新表达里，寻找正在形成的方向</p>
          </div>
          <button className="link-button" onClick={() => onViewChange("corpus")}>
            打开语料库 <ArrowRight size={14} />
          </button>
        </div>
        <div className="recent-grid">
          {recent.map((post) => (
            <article className="recent-item" key={post.id}>
              <div className="recent-meta">
                <SourceBadge source={post.source} />
                <span>{formatDate(post.createdAt)}</span>
              </div>
              <p>{post.text.split("\n").filter(Boolean)[0]}</p>
              <div className="recent-foot">
                <span>
                  <Quote size={13} />
                  {post.metrics?.likes
                    ? `${formatCompactNumber(post.metrics.likes)} 次共鸣`
                    : post.tags?.[0] ?? "私人笔记"}
                </span>
                <button onClick={() => onViewChange("corpus")}>
                  查看原文 <ArrowUpRight size={13} />
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {corpus.isDemo && (
        <div className="demo-footer">
          <span className="demo-footer-icon">
            <Sparkles size={16} />
          </span>
          <span>
            <strong>这是示例人物「周屿」的 {stats.posts} 条语料</strong>
            <small>在侧栏的「设置 → 语料配置」中导入自己的语料。</small>
          </span>
        </div>
      )}
    </div>
  );
}
