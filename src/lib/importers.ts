import type { CorpusPost, ImportedFile, PostMetrics, SourceKind } from "../types";

type UnknownRecord = Record<string, unknown>;

const textKeys = [
  "full_text",
  "fullText",
  "text",
  "content",
  "body",
  "bodyText",
  "note",
  "post",
  "description",
] as const;

const dateKeys = [
  "createdAt",
  "created_at",
  "postedAt",
  "posted_at",
  "publishedAt",
  "published_at",
  "time",
  "date",
  "timestamp",
] as const;

function asRecord(value: unknown): UnknownRecord | null {
  return value !== null && typeof value === "object"
    ? (value as UnknownRecord)
    : null;
}

function firstString(record: UnknownRecord, keys: readonly string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number") return String(value);
  }
  return "";
}

function firstNumber(record: UnknownRecord, keys: readonly string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() && !Number.isNaN(Number(value))) {
      return Number(value);
    }
  }
  return undefined;
}

function normalizeDate(value: string) {
  if (!value) return new Date().toISOString();
  if (/^\d{10,13}$/.test(value)) {
    const number = Number(value);
    return new Date(value.length === 10 ? number * 1000 : number).toISOString();
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

function stableId(text: string, index: number) {
  let hash = 2166136261;
  for (let cursor = 0; cursor < text.length; cursor += 1) {
    hash ^= text.charCodeAt(cursor);
    hash = Math.imul(hash, 16777619);
  }
  return `import-${(hash >>> 0).toString(36)}-${index}`;
}

function inferSource(fileName: string, record?: UnknownRecord): SourceKind {
  const lower = fileName.toLowerCase();
  if (lower.includes("codex/") || lower.includes("/.codex/")) return "codex";
  if (lower.includes("claude/") || lower.includes("/.claude/")) return "claude";
  if (lower.includes("tweet") || lower.includes("twitter") || lower.includes("/x/")) {
    return "x";
  }
  if (lower.includes("jike") || lower.includes("即刻")) return "jike";
  if (lower.endsWith(".md") || lower.endsWith(".markdown") || lower.endsWith(".txt")) {
    return "notes";
  }

  const sourceValue = record
    ? firstString(record, ["source", "platform", "network"]).toLowerCase()
    : "";
  if (sourceValue.includes("jike") || sourceValue.includes("即刻")) return "jike";
  if (
    sourceValue.includes("twitter") ||
    sourceValue.includes("tweet") ||
    sourceValue === "x"
  ) {
    return "x";
  }
  return "notes";
}

function extractContentText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((item) => {
        if (typeof item === "string") return item;
        const record = asRecord(item);
        if (!record) return "";
        if (typeof record.text === "string") return record.text;
        if (record.content) return extractContentText(record.content);
        return "";
      })
      .filter(Boolean)
      .join("\n");
  }
  const record = asRecord(content);
  if (!record) return "";
  if (typeof record.text === "string") return record.text;
  if (record.content) return extractContentText(record.content);
  return "";
}

function cleanAgentText(text: string) {
  return text
    .replace(/<codex_internal_context[\s\S]*?<\/codex_internal_context>/gi, "")
    .replace(/<environment_context[\s\S]*?<\/environment_context>/gi, "")
    .replace(/<skills_instructions[\s\S]*?<\/skills_instructions>/gi, "")
    .replace(/<app-context[\s\S]*?<\/app-context>/gi, "")
    .replace(/<permissions instructions[\s\S]*?<\/permissions instructions>/gi, "")
    .replace(
      /(?:^|\n)System message from the application, not from the user:[\s\S]*?(?=\n\n|$)/gi,
      "",
    )
    .replace(/^Referenced image files:\n(?:- .*\n?)+/gim, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function isUsefulAgentText(text: string) {
  if (text.length < 8 || text.length > 30000) return false;
  if (
    /^(?:#?\s*AGENTS\.md instructions|#?\s*System message|#?\s*Developer instructions)/i.test(
      text,
    )
  ) {
    return false;
  }
  if (/You are a coding agent running in the Codex CLI/i.test(text)) return false;
  return !/^<[^>]+>$/.test(text);
}

function parseAgentSession(
  file: ImportedFile,
  provider: "codex" | "claude",
): CorpusPost[] {
  const directMessages: { text: string; createdAt: string }[] = [];
  const fallbackMessages: { text: string; createdAt: string }[] = [];
  let project = "";

  file.content
    .replace(/\r/g, "")
    .split("\n")
    .forEach((line) => {
      if (!line.trim()) return;
      let record: UnknownRecord | null = null;
      try {
        record = asRecord(JSON.parse(line));
      } catch {
        return;
      }
      if (!record) return;
      const payload = asRecord(record.payload);
      const timestamp =
        firstString(record, ["timestamp", "createdAt", "created_at"]) || "";
      const createdAt = normalizeDate(timestamp);

      if (provider === "codex") {
        if (record.type === "session_meta" && payload) {
          project =
            project ||
            firstString(payload, ["cwd", "workingDirectory", "project"]) ||
            "";
        }

        if (
          record.type === "response_item" &&
          payload?.type === "message" &&
          payload.role === "user"
        ) {
          const text = cleanAgentText(extractContentText(payload.content));
          if (isUsefulAgentText(text)) directMessages.push({ text, createdAt });
        }

        if (record.type === "event_msg" && payload?.type === "user_message") {
          const text = cleanAgentText(
            extractContentText(payload.message ?? payload.text ?? payload.content),
          );
          if (isUsefulAgentText(text)) fallbackMessages.push({ text, createdAt });
        }
      } else {
        project =
          project ||
          firstString(record, ["cwd", "projectPath", "project"]) ||
          "";
        const message = asRecord(record.message);
        const isUser =
          record.type === "user" &&
          !record.isMeta &&
          (!message?.role || message.role === "user");
        if (isUser) {
          const text = cleanAgentText(
            extractContentText(message?.content ?? record.content ?? record.text),
          );
          if (isUsefulAgentText(text)) directMessages.push({ text, createdAt });
        }
      }
    });

  const messages = directMessages.length ? directMessages : fallbackMessages;
  const unique = new Map<string, { text: string; createdAt: string }>();
  messages.forEach((message) => {
    const fingerprint = message.text.replace(/\s+/g, " ").slice(0, 160);
    if (!unique.has(fingerprint)) unique.set(fingerprint, message);
  });

  const projectName = project ? project.split(/[\\/]/).filter(Boolean).at(-1) : "";
  const sourceName = provider === "codex" ? "Codex" : "Claude Code";
  const fallbackTitle = file.name.replace(/\.jsonl$/i, "").split("/").at(-1);
  return [...unique.values()].slice(-240).map((message, index) => ({
    id: stableId(message.text, index),
    source: provider,
    text: message.text,
    title: `${sourceName}${projectName ? ` · ${projectName}` : ""}`,
    createdAt: message.createdAt,
    tags: [sourceName, projectName].filter(Boolean) as string[],
    origin: file.name || fallbackTitle,
  }));
}

function findRecordArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  const record = asRecord(value);
  if (!record) return [];

  for (const key of ["posts", "tweets", "items", "data", "records", "list"]) {
    const candidate = record[key];
    if (Array.isArray(candidate)) return candidate;
    const nested = asRecord(candidate);
    if (nested) {
      const nestedResult = findRecordArray(nested);
      if (nestedResult.length) return nestedResult;
    }
  }
  return [value];
}

function normalizeRecord(
  raw: unknown,
  fileName: string,
  index: number,
  fallbackSource: SourceKind,
): CorpusPost | null {
  if (typeof raw === "string") {
    if (raw.trim().length < 8) return null;
    return {
      id: stableId(raw, index),
      source: fallbackSource,
      text: raw.trim(),
      createdAt: new Date().toISOString(),
      origin: fileName,
    };
  }

  const outer = asRecord(raw);
  if (!outer) return null;
  const nested = asRecord(outer.tweet);
  const record = nested ?? outer;

  const text = firstString(record, textKeys);
  const title = firstString(record, ["title", "headline"]);
  if (!text && !title) return null;
  if ((text || title).trim().length < 6) return null;

  const metrics: PostMetrics = {};
  const likes = firstNumber(record, [
    "likes",
    "likeCount",
    "like_count",
    "favorite_count",
    "favoriteCount",
  ]);
  const reposts = firstNumber(record, [
    "reposts",
    "repostCount",
    "retweet_count",
    "retweetCount",
  ]);
  const replies = firstNumber(record, [
    "replies",
    "replyCount",
    "reply_count",
    "commentCount",
  ]);
  if (likes !== undefined) metrics.likes = likes;
  if (reposts !== undefined) metrics.reposts = reposts;
  if (replies !== undefined) metrics.replies = replies;

  const rawTags = record.tags ?? record.hashtags ?? outer.tags;
  const tags = Array.isArray(rawTags)
    ? rawTags
        .map((tag) =>
          typeof tag === "string"
            ? tag
            : asRecord(tag)
              ? firstString(asRecord(tag)!, ["tag", "text", "name"])
              : "",
        )
        .filter(Boolean)
        .slice(0, 8)
    : typeof rawTags === "string"
      ? rawTags
          .split(/[,\s#]+/)
          .map((tag) => tag.trim())
          .filter(Boolean)
          .slice(0, 8)
      : [];

  const id = firstString(record, ["id_str", "id", "idStr"]) || stableId(text, index);
  const url =
    firstString(record, ["url", "permalink", "link"]) ||
    (inferSource(fileName, record) === "x" && /^\d+$/.test(id)
      ? `https://x.com/i/web/status/${id}`
      : undefined);

  const dateValue = firstString(record, dateKeys);
  const body = text || title;
  return {
    id: `${fallbackSource}-${id}-${index}`,
    source: inferSource(fileName, record),
    text: body,
    title: title && title !== body ? title : undefined,
    createdAt: normalizeDate(dateValue),
    url,
    tags: tags.length ? tags : undefined,
    metrics:
      Object.keys(metrics).length > 0
        ? metrics
        : undefined,
    origin: fileName,
  };
}

function parseJson(content: string) {
  const trimmed = content.trim().replace(/^\uFEFF/, "");
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    return JSON.parse(trimmed) as unknown;
  }

  const assignment = trimmed.match(/=\s*([\s\S]+);?\s*$/);
  if (assignment) {
    return JSON.parse(assignment[1].trim().replace(/;+\s*$/, "")) as unknown;
  }
  throw new Error("无法识别该 JSON 文件");
}

function parseCsvRows(content: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < content.length; index += 1) {
    const char = content[index];
    const next = content[index + 1];
    if (char === '"' && quoted && next === '"') {
      cell += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

function parseCsv(content: string): UnknownRecord[] {
  const [headerRow, ...bodyRows] = parseCsvRows(content);
  if (!headerRow) return [];
  const headers = headerRow.map((header) =>
    header
      .trim()
      .replace(/^\uFEFF/, "")
      .replace(/\s+/g, "_")
      .replace(/^./, (char) => char.toLowerCase()),
  );

  return bodyRows.map((row) =>
    Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ""])),
  );
}

function cleanNoteText(content: string) {
  return content
    .replace(/^---\n[\s\S]*?\n---\n?/, "")
    .replace(/^#+\s+/gm, "")
    .trim();
}

function dateFromFileName(name: string) {
  const match = name.match(/(20\d{2})[-_.年]?(\d{2})[-_.月]?(\d{2})/);
  if (!match) return new Date().toISOString();
  return new Date(`${match[1]}-${match[2]}-${match[3]}T09:00:00+08:00`).toISOString();
}

function parseNote(file: ImportedFile, startIndex: number): CorpusPost | null {
  const text = cleanNoteText(file.content);
  if (text.length < 8) return null;
  const firstLine = text.split("\n").find(Boolean)?.trim() ?? "";
  const title =
    firstLine.length <= 44 && !/[。！？!?]$/.test(firstLine)
      ? firstLine
      : file.name.replace(/\.(md|markdown|txt)$/i, "");
  return {
    id: stableId(text, startIndex),
    source: "notes",
    text,
    title,
    createdAt: dateFromFileName(file.name),
    origin: file.name,
  };
}

export function parseImportedFiles(files: ImportedFile[]): CorpusPost[] {
  const documents: CorpusPost[] = [];

  files.forEach((file) => {
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    const fallbackSource = file.provider ?? inferSource(file.name);

    if (fallbackSource === "codex" || fallbackSource === "claude") {
      documents.push(...parseAgentSession(file, fallbackSource));
      return;
    }

    if (extension === "md" || extension === "markdown" || extension === "txt") {
      const note = parseNote(file, documents.length);
      if (note) documents.push(note);
      return;
    }

    if (extension === "jsonl") {
      file.content
        .replace(/\r/g, "")
        .split("\n")
        .forEach((line, index) => {
          if (!line.trim()) return;
          try {
            const record = JSON.parse(line) as unknown;
            const post = normalizeRecord(record, file.name, index, fallbackSource);
            if (post) documents.push(post);
          } catch {
            // A malformed event should not invalidate the rest of the session.
          }
        });
      return;
    }

    if (extension === "csv") {
      parseCsv(file.content).forEach((record, index) => {
        const post = normalizeRecord(record, file.name, index, fallbackSource);
        if (post) documents.push(post);
      });
      return;
    }

    if (extension === "json" || extension === "js") {
      const parsed = parseJson(file.content);
      findRecordArray(parsed).forEach((record, index) => {
        const post = normalizeRecord(record, file.name, index, fallbackSource);
        if (post) documents.push(post);
      });
    }
  });

  const seen = new Set<string>();
  return documents.filter((post) => {
    const fingerprint = post.text.replace(/\s+/g, " ").trim().toLowerCase();
    if (seen.has(fingerprint)) return false;
    seen.add(fingerprint);
    return true;
  });
}

export async function filesFromInput(fileList: FileList): Promise<ImportedFile[]> {
  return Promise.all(
    Array.from(fileList).map(async (file) => ({
      name: file.name,
      content: await file.text(),
    })),
  );
}
