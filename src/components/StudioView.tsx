import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Hash,
  MessageCircle,
  PenLine,
  RefreshCw,
  Repeat2,
  Sparkles,
} from "lucide-react";
import type {
  CorpusAnalysis,
  CorpusState,
  DraftOptions,
  Idea,
} from "../types";
import { formatCompactNumber, formatDate } from "../lib/analysis";
import {
  countPostLength,
  generateDraft,
} from "../lib/generator";
import {
  Avatar,
  PageHeader,
  SourceBadge,
  ThemePill,
} from "./common";

const platformOptions = [
  { id: "x" as const, name: "X", detail: "短、锋利、可转发" },
  { id: "jike" as const, name: "即刻", detail: "具体、真诚、有过程" },
];

const toneOptions = [
  { id: "observe" as const, name: "观察" },
  { id: "sharp" as const, name: "锋利" },
  { id: "story" as const, name: "叙事" },
];

const lengthOptions = [
  { id: "short" as const, name: "短" },
  { id: "medium" as const, name: "中" },
  { id: "long" as const, name: "长" },
];

export function StudioView({
  corpus,
  analysis,
  initialIdeaId,
  onNotify,
}: {
  corpus: CorpusState;
  analysis: CorpusAnalysis;
  initialIdeaId: string | null;
  onNotify: (message: string, tone?: "success" | "error") => void;
}) {
  const [ideaId, setIdeaId] = useState(
    initialIdeaId ?? analysis.ideas[0]?.id ?? "",
  );
  const [options, setOptions] = useState<DraftOptions>({
    platform: "x",
    tone: "observe",
    length: "medium",
  });
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState(false);

  const selectedIdea =
    analysis.ideas.find((idea) => idea.id === ideaId) ?? analysis.ideas[0];
  const selectedPost = selectedIdea
    ? analysis.postById.get(selectedIdea.postId)
    : undefined;
  const selectedTheme = analysis.themes.find(
    (theme) => theme.id === selectedIdea?.themeId,
  );
  const relatedIdeas = analysis.ideas
    .filter(
      (idea) =>
        idea.id !== selectedIdea?.id && idea.themeId === selectedIdea?.themeId,
    )
    .slice(0, 3);

  const generated = useMemo(() => {
    if (!selectedIdea || !selectedPost) return "";
    return generateDraft(
      selectedIdea,
      selectedPost,
      selectedTheme,
      corpus.profile,
      options,
    );
  }, [corpus.profile, options, selectedIdea, selectedPost, selectedTheme]);

  useEffect(() => {
    setDraft(generated);
    setCopied(false);
  }, [generated]);

  const characterCount = countPostLength(draft);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      onNotify("内容已复制，可以直接发布");
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      onNotify("复制失败，请手动选择文本", "error");
    }
  };

  const chooseIdea = (idea: Idea) => {
    setIdeaId(idea.id);
  };

  return (
    <div className="page-stack studio-page">
      <PageHeader
        eyebrow="CONTENT STUDIO"
        title="内容工作台"
        description="从已经验证过的判断出发，把一条重要思想压缩成适合发布的内容。"
        action={
          <button className="ghost-button" onClick={handleCopy}>
            {copied ? <Check size={15} /> : <Copy size={15} />}
            {copied ? "已复制" : "复制内容"}
          </button>
        }
      />

      <div className="studio-layout">
        <section className="studio-main">
          <div className="card idea-picker-card">
            <div className="studio-section-heading">
              <div>
                <span className="section-kicker">
                  <Sparkles size={13} />
                  01 · 选择观点
                </span>
                <h2>这次要说什么？</h2>
              </div>
              <ThemePill theme={selectedTheme} />
            </div>
            <div className="idea-picker-quote">
              <span>“</span>
              <p>{selectedIdea?.text ?? "还没有可用于创作的观点。"}</p>
              <small>{selectedIdea?.rationale}</small>
            </div>
            <div className="idea-options">
              {analysis.ideas.slice(0, 6).map((idea, index) => (
                <button
                  key={idea.id}
                  className={idea.id === selectedIdea?.id ? "is-active" : ""}
                  onClick={() => chooseIdea(idea)}
                  title={idea.text}
                >
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <p>{idea.text}</p>
                  <i>{idea.score}</i>
                </button>
              ))}
            </div>
          </div>

          <div className="card studio-editor-card">
            <div className="studio-section-heading">
              <div>
                <span className="section-kicker">
                  <PenLine size={13} />
                  02 · 调整表达
                </span>
                <h2>把它写出来</h2>
              </div>
              <button
                className="ghost-button compact"
                onClick={() => {
                  setDraft(generated);
                  onNotify("已按当前设置重新生成");
                }}
              >
                <RefreshCw size={13} />
                重新生成
              </button>
            </div>

            <div className="editor-controls">
              <div className="control-group">
                <span>平台</span>
                <div className="platform-control">
                  {platformOptions.map((platform) => (
                    <button
                      key={platform.id}
                      className={options.platform === platform.id ? "is-active" : ""}
                      onClick={() =>
                        setOptions((current) => ({
                          ...current,
                          platform: platform.id,
                        }))
                      }
                    >
                      <strong>{platform.name}</strong>
                      <small>{platform.detail}</small>
                    </button>
                  ))}
                </div>
              </div>

              <div className="control-inline">
                <div className="control-group">
                  <span>语气</span>
                  <div className="segmented-control">
                    {toneOptions.map((tone) => (
                      <button
                        key={tone.id}
                        className={options.tone === tone.id ? "is-active" : ""}
                        onClick={() =>
                          setOptions((current) => ({
                            ...current,
                            tone: tone.id,
                          }))
                        }
                      >
                        {tone.name}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="control-group">
                  <span>长度</span>
                  <div className="segmented-control">
                    {lengthOptions.map((length) => (
                      <button
                        key={length.id}
                        className={options.length === length.id ? "is-active" : ""}
                        onClick={() =>
                          setOptions((current) => ({
                            ...current,
                            length: length.id,
                          }))
                        }
                      >
                        {length.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="editor-shell">
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                spellCheck={false}
                aria-label="内容草稿"
              />
              <div className="editor-foot">
                <span>
                  {options.platform === "x" ? "X · 280 字建议" : "即刻 · 完整表达"}
                </span>
                <span className={characterCount > 280 && options.platform === "x" ? "over-limit" : ""}>
                  {characterCount} 字
                </span>
              </div>
            </div>

            <div className="editor-actions">
              <span>
                内容由本地观点模板生成，最后一步判断仍然属于你。
              </span>
              <button className="primary-button" onClick={handleCopy}>
                {copied ? <Check size={15} /> : <Copy size={15} />}
                {copied ? "已复制" : "复制并发布"}
              </button>
            </div>
          </div>
        </section>

        <aside className="studio-rail">
          <div className="preview-label">
            <span>LIVE PREVIEW</span>
            <i />
          </div>
          <section className={`social-preview ${options.platform}`}>
            <div className="preview-account">
              <Avatar profile={corpus.profile} size="medium" />
              <div>
                <strong>{corpus.profile.name}</strong>
                <span>{corpus.profile.handle}</span>
              </div>
              <span className="preview-network">
                {options.platform === "x" ? "X" : "即刻"}
              </span>
            </div>
            <div className="preview-content">
              {draft.split("\n").map((line, index) =>
                line ? (
                  <p key={`${line}-${index}`}>{line}</p>
                ) : (
                  <span className="preview-space" key={`space-${index}`} />
                ),
              )}
            </div>
            <div className="preview-time">
              <span>刚刚 · 来自网页端</span>
            </div>
            <div className="preview-actions">
              <span>
                <MessageCircle size={15} /> 0
              </span>
              <span>
                <Repeat2 size={15} /> 0
              </span>
              <span>
                <Hash size={15} /> 0
              </span>
              <span className="preview-share">
                <ExternalLink size={14} />
              </span>
            </div>
          </section>

          {selectedPost && (
            <section className="card source-context-card">
              <div className="rail-heading">
                <span>这条内容的依据</span>
                <SourceBadge source={selectedPost.source} />
              </div>
              <blockquote>{selectedPost.text}</blockquote>
              <div className="source-context-foot">
                <span>{formatDate(selectedPost.createdAt)}</span>
                {selectedPost.metrics?.likes !== undefined && (
                  <span>
                    {formatCompactNumber(selectedPost.metrics.likes)} 次共鸣
                  </span>
                )}
              </div>
            </section>
          )}

          {relatedIdeas.length > 0 && (
            <section className="card studio-related-card">
              <div className="rail-heading">
                <span>还可以从这些角度写</span>
              </div>
              {relatedIdeas.map((idea) => (
                <button key={idea.id} onClick={() => setIdeaId(idea.id)}>
                  <span>{idea.text}</span>
                  <i>{idea.score}</i>
                </button>
              ))}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
