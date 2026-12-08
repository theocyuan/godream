import { useDeferredValue, useMemo, useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  Heart,
  MessageCircle,
  Repeat2,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import type {
  CorpusAnalysis,
  CorpusPost,
  CorpusState,
  SourceKind,
} from "../types";
import {
  formatCompactNumber,
  formatDate,
  formatMonth,
} from "../lib/analysis";
import {
  ModalShell,
  PageHeader,
  SourceBadge,
  ThemePill,
  sourceMeta,
} from "./common";

type SourceFilter = "all" | SourceKind;

function PostDetail({
  post,
  analysis,
  onClose,
  onCompose,
}: {
  post: CorpusPost;
  analysis: CorpusAnalysis;
  onClose: () => void;
  onCompose: (ideaId?: string) => void;
}) {
  const relatedIdea = analysis.ideas.find((idea) => idea.postId === post.id);
  const theme = analysis.themes.find((item) => item.id === relatedIdea?.themeId);

  return (
    <ModalShell
      title={post.title || "语料原文"}
      subtitle={`${sourceMeta[post.source].label} · ${formatDate(post.createdAt)}`}
      onClose={onClose}
      wide
    >
      <div className="post-detail">
        <div className="post-detail-meta">
          <SourceBadge source={post.source} />
          <span>{formatMonth(post.createdAt)}</span>
          {theme && <ThemePill theme={theme} />}
          {post.tags?.map((tag) => (
            <span className="tag-chip" key={tag}>
              #{tag}
            </span>
          ))}
        </div>
        <div className="post-detail-text">{post.text}</div>
        <div className="post-detail-footer">
          <div className="post-metrics">
            <span>
              <Heart size={14} /> {formatCompactNumber(post.metrics?.likes ?? 0)}
            </span>
            <span>
              <Repeat2 size={14} /> {formatCompactNumber(post.metrics?.reposts ?? 0)}
            </span>
            <span>
              <MessageCircle size={14} /> {formatCompactNumber(post.metrics?.replies ?? 0)}
            </span>
          </div>
          <div className="post-detail-actions">
            {post.url && (
              <a className="ghost-button compact" href={post.url} target="_blank" rel="noreferrer">
                查看原文 <ArrowUpRight size={14} />
              </a>
            )}
            <button
              className="primary-button compact"
              onClick={() => {
                onClose();
                onCompose(relatedIdea?.id);
              }}
            >
              <Sparkles size={14} />
              用它创作
            </button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

export function CorpusView({
  corpus,
  analysis,
  onCompose,
}: {
  corpus: CorpusState;
  analysis: CorpusAnalysis;
  onCompose: (ideaId?: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [source, setSource] = useState<SourceFilter>("all");
  const [visible, setVisible] = useState(12);
  const [selected, setSelected] = useState<CorpusPost | null>(null);
  const deferredQuery = useDeferredValue(query);
  const { stats, themes } = analysis;

  const filtered = useMemo(() => {
    const normalized = deferredQuery.trim().toLowerCase();
    return [...corpus.posts]
      .filter((post) => source === "all" || post.source === source)
      .filter((post) => {
        if (!normalized) return true;
        return `${post.title ?? ""} ${post.text} ${post.tags?.join(" ") ?? ""}`
          .toLowerCase()
          .includes(normalized);
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [corpus.posts, deferredQuery, source]);

  const totalSource = Math.max(1, stats.posts);
  const sourceBars = (Object.keys(stats.sources) as SourceKind[]).map((key) => ({
    key,
    count: stats.sources[key],
    percent: Math.round((stats.sources[key] / totalSource) * 100),
  }));

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="CORPUS LIBRARY"
        title="全部语料"
        description="把公开表达、本地文档与 Codex / Claude Code 会话放在同一个时间尺度里阅读。"
      />

      <div className="corpus-overview-strip">
        <div>
          <span>已读入</span>
          <strong>{stats.posts}</strong>
          <small>条语料</small>
        </div>
        <i />
        <div>
          <span>时间跨度</span>
          <strong>
            {new Date(stats.dateStart).getFullYear()}—
            {new Date(stats.dateEnd).getFullYear()}
          </strong>
          <small>{stats.activeDays} 个活跃日</small>
        </div>
        <i />
        <div>
          <span>总表达量</span>
          <strong>{formatCompactNumber(stats.characters)}</strong>
          <small>个字符</small>
        </div>
        <i />
        <div className="strip-themes">
          <span>主要主题</span>
          <div>
            {themes.slice(0, 3).map((theme) => (
              <ThemePill key={theme.id} theme={theme} />
            ))}
          </div>
        </div>
      </div>

      <div className="corpus-layout">
        <section className="card corpus-feed-card">
          <div className="feed-toolbar">
            <div className="search-field">
              <Search size={15} />
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setVisible(12);
                }}
                placeholder="搜索观点、主题或关键词"
              />
            </div>
            <div className="source-tabs">
              <button
                className={source === "all" ? "is-active" : ""}
                onClick={() => {
                  setSource("all");
                  setVisible(12);
                }}
              >
                全部 <span>{stats.posts}</span>
              </button>
              {(Object.keys(stats.sources) as SourceKind[]).map((key) => (
                <button
                  key={key}
                  className={source === key ? "is-active" : ""}
                  onClick={() => {
                    setSource(key);
                    setVisible(12);
                  }}
                >
                  {sourceMeta[key].label} <span>{stats.sources[key]}</span>
                </button>
              ))}
            </div>
            <button className="filter-button" title="按时间倒序">
              <SlidersHorizontal size={15} />
              最新
            </button>
          </div>

          <div className="feed-count">
            <span>
              {deferredQuery || source !== "all"
                ? `找到 ${filtered.length} 条相关语料`
                : "按时间倒序排列"}
            </span>
            <small>文字与来源均在本机解析</small>
          </div>

          <div className="corpus-feed">
            {filtered.slice(0, visible).map((post) => {
              const idea = analysis.ideas.find((item) => item.postId === post.id);
              const theme = themes.find((item) => item.id === idea?.themeId);
              return (
                <article
                  className="corpus-entry"
                  key={post.id}
                  onClick={() => setSelected(post)}
                >
                  <div className="entry-side">
                    <SourceBadge source={post.source} compact />
                    <span className="entry-line" />
                  </div>
                  <div className="entry-main">
                    <div className="entry-meta">
                      <span>{formatDate(post.createdAt)}</span>
                      {theme && <ThemePill theme={theme} />}
                      {post.title && (
                        <span className="entry-doc-label">
                          {post.source === "codex" || post.source === "claude"
                            ? "会话"
                            : "笔记"}
                        </span>
                      )}
                    </div>
                    {post.title && <h3>{post.title}</h3>}
                    <p>
                      {post.text.length > 280
                        ? `${post.text.replace(/\n+/g, " ").slice(0, 280)}…`
                        : post.text}
                    </p>
                    <div className="entry-footer">
                      <div className="entry-tags">
                        {post.tags?.slice(0, 3).map((tag) => (
                          <span key={tag}>#{tag}</span>
                        ))}
                      </div>
                      {post.metrics?.likes !== undefined && (
                        <div className="entry-metrics">
                          <span>
                            <Heart size={12} /> {formatCompactNumber(post.metrics.likes)}
                          </span>
                          <span>
                            <Repeat2 size={12} />{" "}
                            {formatCompactNumber(post.metrics.reposts ?? 0)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  <button className="entry-open" aria-label="查看语料">
                    <ArrowUpRight size={15} />
                  </button>
                </article>
              );
            })}
          </div>

          {!filtered.length && (
            <div className="feed-empty">
              <Search size={20} />
              <strong>没有找到相关语料</strong>
              <p>换一个更短的关键词，或切回全部来源。</p>
            </div>
          )}

          {visible < filtered.length && (
            <button
              className="load-more"
              onClick={() => setVisible((current) => current + 12)}
            >
              继续展开 <span>{filtered.length - visible} 条</span>
            </button>
          )}
        </section>

        <aside className="corpus-rail">
          <section className="card rail-card">
            <div className="rail-heading">
              <span>来源构成</span>
              <small>{stats.sourceCount} 个来源</small>
            </div>
            <div className="source-bars">
              {sourceBars.map((item) => (
                <div key={item.key} className="source-bar-row">
                  <div>
                    <SourceBadge source={item.key} />
                    <span>{item.percent}%</span>
                  </div>
                  <span className="source-bar-track">
                    <i
                      className={item.key}
                      style={{ width: `${Math.max(item.percent, 2)}%` }}
                    />
                  </span>
                  <small>{item.count} 条</small>
                </div>
              ))}
            </div>
          </section>

          <section className="card rail-card">
            <div className="rail-heading">
              <span>高频标签</span>
              <small>自然出现</small>
            </div>
            <div className="tag-cloud">
              {stats.topTags.map((tag, index) => (
                <button
                  key={tag.label}
                  style={{ fontSize: `${Math.max(11, 15 - index * 0.35)}px` }}
                  onClick={() => {
                    setQuery(tag.label);
                    setVisible(12);
                  }}
                >
                  #{tag.label}
                  <span>{tag.count}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="rail-note">
            <CalendarDays size={17} />
            <div>
              <strong>时间跨度</strong>
              <p>
                {formatDate(stats.dateStart, true)} — {formatDate(stats.dateEnd, true)}
              </p>
            </div>
          </section>
        </aside>
      </div>

      {selected && (
        <PostDetail
          post={selected}
          analysis={analysis}
          onClose={() => setSelected(null)}
          onCompose={onCompose}
        />
      )}
    </div>
  );
}
