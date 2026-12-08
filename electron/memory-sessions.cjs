const { createReadStream } = require("node:fs");
const { readdir, stat } = require("node:fs/promises");
const { homedir } = require("node:os");
const path = require("node:path");
const { createInterface } = require("node:readline");

const DAY = 24 * 60 * 60 * 1000;
const QUIET_PERIOD = 2 * 60 * 1000;
const HEAD_CHARS = 4000;
const TAIL_CHARS = 12000;
const codexFile = /^rollout-.*\.jsonl$/i;
const claudeFile = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\.jsonl$/i;

function sessionLocations() {
  const codex = process.env.CODEX_HOME || path.join(homedir(), ".codex");
  const claude = process.env.CLAUDE_CONFIG_DIR || path.join(homedir(), ".claude");
  return [
    { source: "codex", root: path.join(codex, "sessions"), depth: 3 },
    { source: "codex", root: path.join(codex, "archived_sessions"), depth: 0 },
    { source: "claude", root: path.join(claude, "projects"), depth: 1 },
  ];
}

async function listFiles({ source, root, depth }, cutoff) {
  let entries;
  try {
    entries = await readdir(root, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }

  const matches = source === "codex" ? codexFile : claudeFile;
  const files = [];
  for (const entry of entries) {
    const filePath = path.join(root, entry.name);
    if (entry.isDirectory() && depth > 0) {
      files.push(...await listFiles({ source, root: filePath, depth: depth - 1 }, cutoff));
    } else if (entry.isFile() && matches.test(entry.name)) {
      try {
        const fileStat = await stat(filePath);
        if (fileStat.mtimeMs >= cutoff) {
          files.push({
            key: `${source}:${entry.name}`,
            source,
            path: filePath,
            size: fileStat.size,
            mtime: fileStat.mtimeMs,
          });
        }
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }
  }
  return files;
}

async function discoverSessions(days) {
  const cutoff = Date.now() - days * DAY;
  const files = (
    await Promise.all(sessionLocations().map((location) => listFiles(location, cutoff)))
  ).flat().sort((left, right) => right.mtime - left.mtime);
  const unique = new Map();
  for (const file of files) {
    if (!unique.has(file.key)) unique.set(file.key, file);
  }
  const sessions = [...unique.values()];
  return {
    sessions,
    sources: ["codex", "claude"].map((source) => {
      const matching = sessions.filter((file) => file.source === source);
      return {
        source,
        sessionCount: matching.length,
        lastSessionAt: matching.length
          ? new Date(matching[0].mtime).toISOString()
          : undefined,
      };
    }),
  };
}

function scrubText(text) {
  return text
    .replace(/<(codex_internal_context|environment_context|skills_instructions|app-context|permissions instructions|developer_instructions|system-reminder)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/^Referenced image files:\n(?:- .*\n?)+/gim, "")
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, "[私钥已隐藏]")
    .replace(/\b(?:sk-[A-Za-z0-9_-]{12,}|(?:gh[pousr]_|github_pat_|xox[baprs]-)[A-Za-z0-9_-]{12,}|(?:AKIA|ASIA)[A-Z0-9]{16})\b/g, "[密钥已隐藏]")
    .replace(/\b(Bearer\s+)[A-Za-z0-9._~+/=-]{8,}/gi, "$1[凭据已隐藏]")
    .replace(/(\b(?:[\w-]*(?:api[_-]?key|access[_-]?token|client[_-]?secret)|password)\b["']?\s*[:=]\s*)(?:"[^"\n]+"|'[^'\n]+'|[^\s`"',;]+)/gi, "$1[凭据已隐藏]")
    .replace(/\/(?:Users|home)\/[^/\s"'`]+/g, "~")
    .trim();
}

function textBlocks(content, types) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .filter((part) => types.includes(part?.type) && typeof part.text === "string")
    .map((part) => part.text)
    .join("\n");
}

function codexEvent(record, state) {
  const payload = record.payload;
  if (!payload) return;
  if (record.type === "session_meta") {
    state.id = payload.id ?? state.id;
    state.project = payload.cwd ?? state.project;
    if (payload.source?.subagent || payload.source?.sub_agent) state.isSubagent = true;
  } else if (record.type === "event_msg") {
    if (payload.type === "task_started" || payload.type === "turn_started") state.active = true;
    if (["task_complete", "turn_completed", "turn_aborted"].includes(payload.type)) state.active = false;
    if (payload.type === "user_message" && typeof payload.message === "string") {
      return { role: "user", text: payload.message };
    }
    if (payload.type === "agent_message" && typeof payload.message === "string" &&
        payload.phase !== "commentary") {
      return { role: "assistant", text: payload.message };
    }
  } else if (record.type === "response_item" && payload.type === "message") {
    if (payload.role === "user" || (payload.role === "assistant" && payload.phase !== "commentary")) {
      return { role: payload.role, text: textBlocks(payload.content, ["text", "input_text", "output_text"]) };
    }
  }
}

function claudeEvent(record, state) {
  if (record.isSidechain || record.isMeta || record.isCompactSummary) return;
  if (record.type !== "user" && record.type !== "assistant") return;
  const message = record.message;
  if ((message?.role && message.role !== record.type) || message?.model === "<synthetic>") return;
  state.id = record.sessionId ?? state.id;
  state.project = record.cwd ?? state.project;
  const text = textBlocks(message?.content, ["text"]);
  if (Array.isArray(message?.content) && message.content.some((part) => part?.type === "tool_result" || part?.type === "tool_use")) {
    state.waitingForReply = true;
  } else if (record.type === "assistant" && text && message?.stop_reason !== "tool_use") {
    state.waitingForReply = false;
  }
  return { role: record.type, text };
}

async function readSession(file) {
  if (!file.size) return null;
  const head = [];
  const tail = [];
  let headChars = 0;
  let tailChars = 0;
  let lineNumber = 0;
  let previous;
  let userTitle;
  const metadata = { id: path.basename(file.path, ".jsonl") };
  const stream = createReadStream(file.path, { encoding: "utf8", end: file.size - 1 });
  const lines = createInterface({ input: stream, crlfDelay: Infinity });
  for await (const line of lines) {
    lineNumber += 1;
    let record;
    try {
      record = JSON.parse(line);
    } catch {
      continue;
    }
    if (!record || typeof record !== "object") continue;
    const event = file.source === "codex" ? codexEvent(record, metadata) : claudeEvent(record, metadata);
    if (metadata.isSubagent) {
      stream.destroy();
      return null;
    }
    if (!event?.text || /^(?:#?\s*AGENTS\.md instructions|System message from the application|Developer instructions|<local-command-)/i.test(event.text.trim())) continue;
    const text = scrubText(event.text).slice(0, 2400);
    if (!text || (event.role === previous?.role && text === previous.text)) continue;
    if (event.role === "user" && !userTitle) userTitle = text.split("\n")[0].slice(0, 80);
    const date = new Date(record.timestamp ?? file.mtime);
    const excerpt = {
      line: lineNumber,
      role: event.role,
      text,
      time: (Number.isNaN(date.getTime()) ? new Date(file.mtime) : date).toISOString(),
    };
    previous = excerpt;
    if (headChars + text.length <= HEAD_CHARS && !tail.length) {
      head.push(excerpt);
      headChars += text.length;
      continue;
    }
    tail.push(excerpt);
    tailChars += text.length;
    while (tailChars > TAIL_CHARS) tailChars -= tail.shift().text.length;
  }

  if (!userTitle || previous?.role !== "assistant" || metadata.active || metadata.waitingForReply) return null;
  if (metadata.active === undefined && Date.now() - file.mtime < QUIET_PERIOD) return null;
  const after = await stat(file.path);
  if (after.size !== file.size || after.mtimeMs !== file.mtime) return null;
  return {
    id: metadata.id,
    source: file.source,
    title: userTitle,
    project: typeof metadata.project === "string" ? metadata.project : undefined,
    excerpts: [...head, ...tail],
  };
}

module.exports = { discoverSessions, readSession, sessionLocations };
