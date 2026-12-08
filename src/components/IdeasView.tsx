import { useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  CircleDot,
  Lightbulb,
  PenLine,
  Quote,
  Target,
} from "lucide-react";
import type { CorpusAnalysis, CorpusState, ViewId } from "../types";
import { formatCompactNumber, formatDate } from "../lib/analysis";
import { PageHeader, ScoreRing, SourceBadge, ThemePill } from "./common";

export function IdeasView({
  corpus,
  analysis,
  onCompose,
  onViewChange,
}: {
  corpus: CorpusState;
  analysis: CorpusAnalysis;
  onCompose: (ideaId?: string) => void;
  onViewChange: (view: ViewId) => void;
}) {
  const [selectedId, setSelectedId] = useState(analysis.ideas[0]?.id ?? "");
  const [themeFilter, setThemeFilter] = useState<string>("all");

  const filteredIdeas = useMemo(
    () =>
      analysis.ideas.filter(
        (idea) => themeFilter === "all" || idea.themeId === themeFilter,
      ),
    [analysis.ideas, themeFilter],
  );
  const selected =
    filteredIdeas.find((idea) => idea.id === selectedId) ??
    filteredIdeas[0] ??
    analysis.ideas[0];
  const selectedPost = selected ? analysis.postById.get(selected.postId) : undefined;
  const selectedTheme = analysis.themes.find(
    (theme) => theme.id === selected?.themeId,
  );
  const relatedIdeas = analysis.ideas
    .filter(
      (idea) =>
        idea.id !== selected?.id && idea.themeId === (selected?.themeId ?? ""),
    )
    .slice(0, 2);
  const actionTheme = analysis.themes.find(
    (theme) => theme.id === analysis.action.themeId,
  );

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="SIGNAL MAP"
        title="重要思想"
        description="不是被点赞最多的句子，而是最能解释这个人如何判断、如何行动的那几句。"
        action={
          <button className="dark-button" onClick={() => onCompose(selected?.id)}>
            <PenLine size={15} />
            从这条观点开始写
          </button>
        }
      />

      <div className="theme-strip">
        <button
          className={`theme-card ${themeFilter === "all" ? "is-active" : ""}`}
          onClick={() => setThemeFilter("all")}
        >
          <span className="theme-card-icon">
            <CircleDot size={17} />
          </span>
          <span>
            <small>全部信号</small>
            <strong>{analysis.ideas.length} 个观点</strong>
          </span>
        </button>
        {analysis.themes.slice(0, 4).map((theme) => (
          <button
            className={`theme-card ${themeFilter === theme.id ? "is-active" : ""}`}
            key={theme.id}
            onClick={() => setThemeFilter(theme.id)}
          >
            <span className="theme-dot" style={{ background: theme.color }} />
            <span>
              <small>{theme.label}</small>
              <strong>
                {theme.postCount} 条语料 <i>+{theme.trend}%</i>
              </strong>
            </span>
            <span className="theme-mini-bar">
              <i style={{ width: `${theme.score}%`, background: theme.color }} />
            </span>
          </button>
        ))}
      </div>

      <div className="ideas-layout">
        <section className="card ideas-rank-card">
          <div className="ideas-rank-heading">
            <div>
              <p className="eyebrow">RANKED IDEAS</p>
              <h2>{themeFilter === "all" ? "按思想密度排序" : "该主题下的观点"}</h2>
            </div>
            <span>{filteredIdeas.length}</span>
          </div>
          <div className="ranked-ideas">
            {filteredIdeas.map((idea, index) => {
              const theme = analysis.themes.find((item) => item.id === idea.themeId);
              return (
                <button
                  key={idea.id}
                  className={`ranked-idea ${selected?.id === idea.id ? "is-active" : ""}`}
                  onClick={() => setSelectedId(idea.id)}
                >
                  <span className="ranked-number">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="ranked-content">
                    <strong>{idea.text}</strong>
                    <span>
                      <ThemePill theme={theme} />
                      <small>{idea.rationale}</small>
                    </span>
                  </span>
                  <span className="ranked-score">{idea.score}</span>
                  <ChevronRight size={16} />
                </button>
              );
            })}
          </div>
        </section>

        {selected && (
          <aside className="idea-detail-column">
            <section className="idea-detail-card">
              <div className="idea-detail-top">
                <span className="quote-mark">
                  <Quote size={20} />
                </span>
                <div className="idea-score-block">
                  <span>思想密度</span>
                  <ScoreRing value={selected.score} size={62} />
                </div>
              </div>
              <div className="idea-theme-line">
                <ThemePill theme={selectedTheme} />
                <span>来自 {formatDate(selectedPost?.createdAt ?? "")}</span>
              </div>
              <h2>{selected.text}</h2>
              <div className="why-block">
                <span>
                  <Lightbulb size={14} />
                  为什么是它
                </span>
                <p>
                  {selected.rationale}。它同时具备清晰的判断结构、可迁移的表达方式，
                  并且与近期行动方向一致。
                </p>
              </div>
              <button
                className="primary-button full-width"
                onClick={() => onCompose(selected.id)}
              >
                <PenLine size={15} />
                基于这条观点创作
                <ArrowRight size={15} />
              </button>
            </section>

            {selectedPost && (
              <section className="card evidence-card">
                <div className="rail-heading">
                  <span>原始语境</span>
                  <SourceBadge source={selectedPost.source} />
                </div>
                {selectedPost.title && <h3>{selectedPost.title}</h3>}
                <p>{selectedPost.text}</p>
                <div className="evidence-card-footer">
                  <span>{formatDate(selectedPost.createdAt)}</span>
                  {selectedPost.metrics?.likes !== undefined && (
                    <span>{formatCompactNumber(selectedPost.metrics.likes)} 次共鸣</span>
                  )}
                  <button onClick={() => onViewChange("corpus")}>
                    在语料库中查看 <ArrowUpRight size={13} />
                  </button>
                </div>
              </section>
            )}

            <section className="card action-derive-card">
              <div className="rail-heading">
                <span>由思想推导出的行动</span>
                <ThemePill theme={actionTheme} />
              </div>
              <div className="derive-title">
                <Target size={16} />
                <strong>{analysis.action.title}</strong>
              </div>
              <p>{analysis.action.summary}</p>
              <button className="text-button" onClick={() => onViewChange("workflows")}>
                查看执行路径 <ArrowRight size={14} />
              </button>
            </section>

            {relatedIdeas.length > 0 && (
              <section className="card related-ideas-card">
                <div className="rail-heading">
                  <span>同一主题的另外几条</span>
                </div>
                {relatedIdeas.map((idea) => (
                  <button key={idea.id} onClick={() => setSelectedId(idea.id)}>
                    <span>{idea.text}</span>
                    <span>{idea.score}</span>
                  </button>
                ))}
              </section>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}
