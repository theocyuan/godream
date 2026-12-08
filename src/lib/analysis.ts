import type {
  ActionPlan,
  ActionStep,
  CorpusAnalysis,
  CorpusPost,
  CorpusStats,
  ExtractedWorkflow,
  Idea,
  SourceKind,
  Theme,
  WorkflowStep,
} from "../types";

interface ThemeDefinition {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  keywords: string[];
}

const themeDefinitions: ThemeDefinition[] = [
  {
    id: "systems",
    label: "工作流与个人系统",
    shortLabel: "工作流",
    description: "把依赖意志力的事，变成可以重复启动、不断变好的顺序。",
    color: "#6c5ce7",
    keywords: [
      "工作流",
      "系统",
      "流程",
      "复盘",
      "模板",
      "自动化",
      "习惯",
      "sop",
      "步骤",
      "顺序",
    ],
  },
  {
    id: "judgment",
    label: "判断与选择",
    shortLabel: "判断",
    description: "在信息过载里建立自己的取舍标准，少做但做对。",
    color: "#2f9e78",
    keywords: [
      "判断",
      "选择",
      "决策",
      "原则",
      "取舍",
      "方向",
      "注意力",
      "身份",
      "重要",
      "价值",
    ],
  },
  {
    id: "creation",
    label: "创作与表达",
    shortLabel: "创作",
    description: "将输入压缩成观点，用内容建立可被识别的判断模型。",
    color: "#d17a43",
    keywords: [
      "写作",
      "内容",
      "表达",
      "读者",
      "选题",
      "创作",
      "文章",
      "作品",
      "品牌",
      "叙事",
    ],
  },
  {
    id: "product",
    label: "AI 与产品",
    shortLabel: "产品",
    description: "让工具放大判断，把被验证过的工作方式交付给更多人。",
    color: "#3878d4",
    keywords: [
      "ai",
      "产品",
      "模型",
      "agent",
      "工具",
      "功能",
      "用户",
      "软件",
      "交付",
      "验证",
    ],
  },
  {
    id: "longgame",
    label: "行动与长期主义",
    shortLabel: "长期",
    description: "用真实作品积累复利，在更长的时间尺度上校准行动。",
    color: "#b98b24",
    keywords: [
      "行动",
      "开始",
      "长期",
      "复利",
      "坚持",
      "结果",
      "输出",
      "项目",
      "成长",
      "时间",
    ],
  },
];

const thoughtSignals = [
  "真正",
  "本质",
  "核心",
  "其实",
  "意味着",
  "唯一的",
  "最重要",
  "最贵",
  "越来越",
  "不是",
  "而是",
  "只有",
  "应该",
  "值得",
];

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function normalizeWhitespace(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function sourceCounts(posts: CorpusPost[]): Record<SourceKind, number> {
  return posts.reduce<Record<SourceKind, number>>(
    (result, post) => {
      result[post.source] += 1;
      return result;
    },
    { x: 0, jike: 0, notes: 0, codex: 0, claude: 0 },
  );
}

export function buildStats(posts: CorpusPost[]): CorpusStats {
  if (!posts.length) {
    const today = new Date().toISOString();
    return {
      posts: 0,
      characters: 0,
      sources: { x: 0, jike: 0, notes: 0, codex: 0, claude: 0 },
      sourceCount: 0,
      activeDays: 0,
      dateStart: today,
      dateEnd: today,
      avgLength: 0,
      engagement: 0,
      monthly: [],
      topTags: [],
    };
  }

  const sorted = [...posts].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
  const sourceMap = sourceCounts(posts);
  const tagMap = new Map<string, number>();
  const daySet = new Set<string>();
  const monthMap = new Map<string, number>();
  let characters = 0;
  let engagement = 0;

  posts.forEach((post) => {
    characters += post.text.length;
    daySet.add(post.createdAt.slice(0, 10));
    post.tags?.forEach((tag) => tagMap.set(tag, (tagMap.get(tag) ?? 0) + 1));
    const date = new Date(post.createdAt);
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    monthMap.set(monthKey, (monthMap.get(monthKey) ?? 0) + 1);
    engagement +=
      (post.metrics?.likes ?? 0) +
      (post.metrics?.reposts ?? 0) * 2 +
      (post.metrics?.replies ?? 0) * 1.5;
  });

  const monthly = [...monthMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-24)
    .map(([label, count]) => ({
      label: `${label.slice(5)}月`,
      count,
    }));

  const topTags = [...tagMap.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 10)
    .map(([label, count]) => ({ label, count }));

  return {
    posts: posts.length,
    characters,
    sources: sourceMap,
    sourceCount: Object.values(sourceMap).filter(Boolean).length,
    activeDays: daySet.size,
    dateStart: sorted[0].createdAt,
    dateEnd: sorted.at(-1)!.createdAt,
    avgLength: Math.round(characters / posts.length),
    engagement: Math.round(engagement),
    monthly,
    topTags,
  };
}

function matchesKeyword(text: string, keyword: string) {
  const lower = text.toLowerCase();
  if (/^[a-z0-9]+$/i.test(keyword)) {
    return new RegExp(`(^|[^a-z])${keyword}([^a-z]|$)`, "i").test(lower);
  }
  return lower.includes(keyword.toLowerCase());
}

function themeScore(post: CorpusPost, definition: ThemeDefinition) {
  const text = `${post.title ?? ""}\n${post.text}\n${post.tags?.join(" ") ?? ""}`;
  return definition.keywords.reduce(
    (score, keyword) => score + (matchesKeyword(text, keyword) ? 1 : 0),
    0,
  );
}

export function detectThemeId(text: string) {
  const winner = themeDefinitions
    .map((theme) => ({
      id: theme.id,
      score: theme.keywords.reduce(
        (total, keyword) => total + (matchesKeyword(text, keyword) ? 1 : 0),
        0,
      ),
    }))
    .sort((a, b) => b.score - a.score)[0];
  return winner?.score ? winner.id : "judgment";
}

function buildThemes(posts: CorpusPost[]): Theme[] {
  const now = Date.now();
  const recentBoundary = now - 1000 * 60 * 60 * 24 * 365;
  const raw = themeDefinitions.map((definition) => {
    const relevant = posts.filter((post) => themeScore(post, definition) > 0);
    const weighted = relevant.reduce((total, post) => {
      const keywordScore = themeScore(post, definition);
      const engagement =
        (post.metrics?.likes ?? 0) +
        (post.metrics?.reposts ?? 0) * 2 +
        (post.metrics?.replies ?? 0);
      return total + 10 + keywordScore * 3 + Math.log1p(engagement) * 1.8;
    }, 0);
    const recentRatio = relevant.length
      ? relevant.filter((post) => new Date(post.createdAt).getTime() > recentBoundary)
          .length / relevant.length
      : 0;
    return {
      ...definition,
      score: weighted,
      postCount: relevant.length,
      postIds: relevant.map((post) => post.id),
      trend: Math.round(recentRatio * 100),
    };
  });

  const maxScore = Math.max(...raw.map((theme) => theme.score), 1);
  return raw
    .filter((theme) => theme.postCount > 0)
    .map((theme) => ({
      ...theme,
      score: Math.round(clamp((theme.score / maxScore) * 96 + 4, 12, 98)),
    }))
    .sort((a, b) => b.score - a.score);
}

function splitSentences(text: string) {
  return text
    .replace(/\r/g, "")
    .split(/(?<=[。！？!?；;])\s*|\n+/)
    .map((sentence) =>
      sentence
        .replace(/^\s*(?:[-•·]|\d+[.、)）])\s*/, "")
        .replace(/^#+\s*/, "")
        .trim(),
    )
    .filter(Boolean);
}

function sentenceScore(sentence: string, post: CorpusPost) {
  let score = 1;
  if (/不是[^。！？]{1,30}而是/.test(sentence)) score += 2.8;
  if (/真正|本质|核心|唯一|最贵|最重要/.test(sentence)) score += 2.2;
  if (/意味着|其实|只有|应该|值得/.test(sentence)) score += 1.1;
  if (/我(越来越|现在|一直|始终|开始)/.test(sentence)) score += 0.7;
  if (sentence.length >= 20 && sentence.length <= 78) score += 1.3;
  if (sentence.length > 120) score -= 1.4;
  if (/^(https?|www|@|#)/.test(sentence)) score -= 2;
  if ((post.tags?.length ?? 0) > 0) score += 0.2;
  const engagement =
    (post.metrics?.likes ?? 0) +
    (post.metrics?.reposts ?? 0) * 2 +
    (post.metrics?.replies ?? 0);
  score += Math.log1p(engagement) * 0.16;
  return score;
}

function buildIdeas(posts: CorpusPost[], themes: Theme[]): Idea[] {
  const rawCandidates: Array<Omit<Idea, "score"> & { rawScore: number }> = [];

  posts.forEach((post) => {
    splitSentences(post.text).forEach((sentence, index) => {
      const clean = normalizeWhitespace(sentence);
      if (clean.length < 16 || clean.length > 105) return;
      if (/^(\d+[.、]|第[一二三四五六七八九十]步)/.test(clean)) return;
      const chineseCharacters = (clean.match(/[\u4e00-\u9fff]/g) ?? []).length;
      if (chineseCharacters < Math.min(10, clean.length * 0.45)) return;
      const rawScore = sentenceScore(clean, post);
      if (rawScore < 2.5) return;
      const themeId = detectThemeId(`${clean} ${post.tags?.join(" ") ?? ""}`);
      rawCandidates.push({
        id: `idea-${post.id}-${index}`,
        text: clean,
        postId: post.id,
        themeId,
        rationale: thoughtSignals.some((signal) => clean.includes(signal))
          ? "包含明确判断与取舍结构"
          : "与整个人的长期关注高度一致",
        rawScore,
      });
    });
  });

  const unique = new Map<string, (typeof rawCandidates)[number]>();
  rawCandidates
    .sort((a, b) => b.rawScore - a.rawScore)
    .forEach((candidate) => {
      const fingerprint = candidate.text.replace(/[，。！？、；：\s]/g, "").slice(0, 28);
      if (!unique.has(fingerprint)) unique.set(fingerprint, candidate);
    });

  const selected = [...unique.values()].slice(0, 12);
  const sortedScores = selected.map((candidate) => candidate.rawScore).sort((a, b) => b - a);
  const topScore = sortedScores[0] ?? 1;

  return selected
    .map((candidate) => {
      const theme = themes.find((item) => item.id === candidate.themeId);
      return {
        id: candidate.id,
        text: candidate.text,
        postId: candidate.postId,
        themeId: candidate.themeId,
        rationale: theme
          ? `${candidate.rationale} · ${theme.postCount} 篇语料同频`
          : candidate.rationale,
        score: Math.round(clamp((candidate.rawScore / topScore) * 70 + 26, 30, 98)),
      };
    })
    .sort((a, b) => b.score - a.score);
}

function titleFromAction(anchor: string, mainTheme?: Theme) {
  if (/捕捉[\s\S]{0,20}判断[\s\S]{0,20}输出/.test(anchor)) {
    return "把「捕捉 → 判断 → 输出」做成公开产品";
  }
  const match = anchor.match(/把(.{4,36}?)(?:，|,)?做成/);
  if (match) {
    const subject = match[1]
      .replace(/过去[一二三四五六七八九十\d]+年(?:反复|持续)?(?:使用|实践|积累)的?/, "")
      .replace(/^[「『]|[」』]$/g, "")
      .trim();
    if (subject) return `把「${subject}」变成可交付产品`;
  }
  return mainTheme
    ? `把「${mainTheme.shortLabel}」从个人实践变成公开产品`
    : "把最反复出现的能力，做成一个公开产品";
}

function buildAction(
  posts: CorpusPost[],
  themes: Theme[],
  workflows: ExtractedWorkflow[],
  stats: CorpusStats,
): ActionPlan {
  const anchors = posts
    .map((post) => {
      const sentences = splitSentences(post.text);
      const anchor = sentences.find((sentence) =>
        /只做一件事|最应该|接下来|下一步|我决定|真正要做|唯一重要|最值得/.test(
          sentence,
        ),
      );
      if (!anchor) return null;
      const engagement =
        (post.metrics?.likes ?? 0) +
        (post.metrics?.reposts ?? 0) * 2 +
        (post.metrics?.replies ?? 0);
      return { post, anchor, score: engagement + new Date(post.createdAt).getTime() / 1e12 };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => b.score - a.score);

  const mainTheme = themes[0];
  const anchor = anchors[0];
  const title = anchor ? titleFromAction(anchor.anchor, mainTheme) : titleFromAction("", mainTheme);
  const selectedSteps = workflows.slice(0, 2);
  const evidenceIds = [
    ...(anchor ? [anchor.post.id] : []),
    ...(mainTheme?.postIds.slice(0, 3) ?? []),
    ...selectedSteps.map((workflow) => workflow.postId),
  ].filter((id, index, list) => list.indexOf(id) === index);

  const steps: ActionStep[] = [
    {
      title: "固化判断顺序",
      detail: selectedSteps[0]
        ? `从「${selectedSteps[0].title}」中提炼 4 个不可跳过的判断节点。`
        : "把已经反复执行的输入、判断、删减和输出写成一条最短路径。",
    },
    {
      title: "先交付一个可见结果",
      detail: "用文档、模板或一次现场服务交付，不从界面和功能开始。",
    },
    {
      title: "用真实案例换反馈",
      detail: "找 5 位正在经历问题的人，观察他们在哪一步卡住，把例外写成规则。",
    },
    {
      title: "建立每周迭代回路",
      detail: "每次只改变一个变量，并公开一次过程和结果，让市场进入反馈回路。",
    },
  ];

  const startYear = new Date(stats.dateStart).getFullYear();
  const endYear = new Date(stats.dateEnd).getFullYear();
  const span = Math.max(1, endYear - startYear + 1);
  const evidenceThemeCount = mainTheme?.postCount ?? 0;
  const confidence = Math.round(
    clamp(72 + Math.log1p(evidenceIds.length) * 6 + Math.min(span, 6), 76, 94),
  );

  return {
    title,
    summary: anchor
      ? normalizeWhitespace(anchor.anchor)
      : "你的语料已经反复指向一套可复用的方法。下一步不是继续积累，而是把它交付给一个真实的人。",
    whyNow: `过去 ${span} 年、${stats.posts} 条语料里，「${mainTheme?.shortLabel ?? "判断"}」相关表达出现 ${evidenceThemeCount} 次。近期内容已经从记录转向构建，说明这件事具备连续性，也到了需要公开验证的阶段。`,
    confidence,
    themeId: mainTheme?.id ?? "systems",
    steps,
    evidenceIds: evidenceIds.slice(0, 5),
    outcome: "一个不依赖你持续在线、能被别人独立使用，并持续带回真实反馈的个人方法产品。",
  };
}

function parseListSteps(text: string): WorkflowStep[] {
  const lines = text.replace(/\r/g, "").split("\n");
  const steps: WorkflowStep[] = [];

  lines.forEach((line) => {
    const match = line.match(/^\s*(?:\d+[.、)）]|[-•·])\s+(.{4,})$/);
    if (!match) return;
    const content = match[1].trim();
    const colonIndex = content.search(/[：:]/);
    let title = colonIndex > 0 ? content.slice(0, colonIndex).trim() : "";
    let detail = colonIndex > 0 ? content.slice(colonIndex + 1).trim() : content;
    if (!title) {
      const commaIndex = detail.search(/[，,]/);
      title =
        commaIndex > 2 && commaIndex < 20
          ? detail.slice(0, commaIndex).trim()
          : detail.length > 18
            ? `${detail.slice(0, 17)}…`
            : detail;
    }
    if (title.length > 24) title = `${title.slice(0, 23)}…`;
    steps.push({ title, detail });
  });

  return steps;
}

function parseSequentialParagraph(text: string): WorkflowStep[] {
  const line = text.split("\n").find((item) => item.length > 35) ?? "";
  const matches = [...line.matchAll(/(?:先|首先|然后|接着|再|最后)([^，。；！？]{4,42})/g)];
  if (matches.length < 3) return [];
  return matches.slice(0, 6).map((match, index) => {
    const detail = match[1].trim();
    return {
      title: `第 ${index + 1} 步 · ${detail.slice(0, 12)}${detail.length > 12 ? "…" : ""}`,
      detail,
    };
  });
}

function buildWorkflows(posts: CorpusPost[]): ExtractedWorkflow[] {
  return posts
    .map((post) => {
      const listSteps = parseListSteps(post.text);
      const steps = listSteps.length >= 3 ? listSteps : parseSequentialParagraph(post.text);
      if (steps.length < 3) return null;
      const firstLine = post.text.split("\n").find(Boolean)?.trim() ?? "";
      const title =
        post.title ||
        (firstLine.length <= 32 && !/[。！？]$/.test(firstLine)
          ? firstLine
          : `${post.tags?.[0] ?? "个人"}的可复用流程`);
      const intro =
        post.text
          .split("\n")
          .find(
            (line, index) =>
              index > 0 &&
              line.trim().length > 20 &&
              !/^\s*(?:\d+[.、)）]|[-•·])/.test(line),
          )
          ?.trim() ?? `从 ${post.source === "notes" ? "个人笔记" : "公开表达"}中还原的 ${steps.length} 步工作流。`;
      const themeId = detectThemeId(post.text);
      const relatedCount = posts.filter(
        (candidate) =>
          detectThemeId(candidate.text) === themeId &&
          themeScore(
            candidate,
            themeDefinitions.find((theme) => theme.id === themeId) ?? themeDefinitions[0],
          ) > 0,
      ).length;
      const maturity = Math.round(
        clamp(
          58 +
            steps.length * 5 +
            Math.log1p(post.metrics?.likes ?? 0) * 2 +
            (post.source === "notes" ? 6 : 0),
          62,
          97,
        ),
      );
      return {
        id: `workflow-${post.id}`,
        title,
        summary: intro,
        steps,
        postId: post.id,
        maturity,
        repeatCount: relatedCount,
        tags: [...(post.tags ?? []), themeDefinitions.find((item) => item.id === themeId)?.shortLabel ?? ""]
          .filter(Boolean)
          .slice(0, 4),
      };
    })
    .filter((workflow): workflow is ExtractedWorkflow => workflow !== null)
    .sort((a, b) => b.maturity - a.maturity || b.steps.length - a.steps.length);
}

export function analyzeCorpus(posts: CorpusPost[]): CorpusAnalysis {
  const sorted = [...posts].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const stats = buildStats(sorted);
  const themes = buildThemes(sorted);
  const ideas = buildIdeas(sorted, themes);
  const workflows = buildWorkflows(sorted);
  const action = buildAction(sorted, themes, workflows, stats);
  return {
    stats,
    themes,
    ideas,
    action,
    workflows,
    postById: new Map(sorted.map((post) => [post.id, post])),
  };
}

export function formatCompactNumber(value: number) {
  if (value >= 10000) return `${(value / 10000).toFixed(1).replace(/\.0$/, "")}w`;
  if (value >= 1000) return `${(value / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(value);
}

export function formatDate(value: string, withYear = true) {
  const date = new Date(value);
  return new Intl.DateTimeFormat("zh-CN", {
    year: withYear ? "numeric" : undefined,
    month: "short",
    day: "numeric",
  }).format(date);
}

export function formatMonth(value: string) {
  const date = new Date(value);
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, "0")}`;
}
