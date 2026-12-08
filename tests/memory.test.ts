import { mkdtemp, mkdir, rm, stat, utimes, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const require = createRequire(import.meta.url);
const { buildPrompt, normalizeCandidates } = require("../electron/memory-harness.cjs");
const { readSession } = require("../electron/memory-sessions.cjs");
const { createMemoryService } = require("../electron/memory.cjs");

const correction = "以后排查排序回归，先用最小反例稳定复现。";
let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(path.join(os.tmpdir(), "godream-memory-test-"));
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(directory, { recursive: true, force: true });
});

function codexRecords(text: string, completed = true) {
  return [
    { type: "session_meta", payload: { id: "sample-codex", cwd: "/Users/demo/example" } },
    { type: "event_msg", payload: { type: "task_started" } },
    { type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text }] } },
    { type: "response_item", payload: { type: "function_call_output", output: "console log to keep local" } },
    { type: "response_item", payload: { type: "message", role: "assistant", content: [{ type: "output_text", text: "已用最小反例验证修复。" }] } },
    ...(completed ? [{ type: "event_msg", payload: { type: "task_complete" } }] : []),
  ];
}

async function writeTranscript(relativePath: string, records: unknown[], minutesOld = 0) {
  const file = path.join(directory, relativePath);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, records.map((record) => JSON.stringify(record)).join("\n"));
  if (minutesOld) {
    const timestamp = new Date(Date.now() - minutesOld * 60_000);
    await utimes(file, timestamp, timestamp);
  }
  const fileStat = await stat(file);
  return { path: file, mtime: fileStat.mtimeMs, size: fileStat.size };
}

describe("experience memory", () => {
  it("keeps conversation roles and line numbers and leaves tool output and obvious credentials out of the prompt", async () => {
    const sampleCredential = ["synthetic", "credential", "value"].join("-");
    const file = await writeTranscript("rollout-test.jsonl", codexRecords(
      `<environment_context>injected context</environment_context>${correction}\nAPI_KEY=${sampleCredential}`,
    ));
    const session = await readSession({ ...file, source: "codex" });
    expect(session.excerpts[0]).toMatchObject({ line: 3, role: "user" });
    const prompt = buildPrompt(session.excerpts);
    expect(prompt).toContain(correction);
    expect(prompt).toContain("已用最小反例验证修复");
    for (const privateText of ["console log to keep local", "injected context", sampleCredential, "/Users/demo"]) {
      expect(prompt).not.toContain(privateText);
    }
    const custom = buildPrompt(
      session.excerpts,
      "只提炼用户偏好。\n{{session_json}}\n输出 JSON。",
    );
    expect(custom).toContain("只提炼用户偏好");
    expect(custom).toContain('"line":3');
    expect(custom).toContain("输出 JSON");
    expect(custom).not.toContain("{{session_json}}");
    const withoutPlaceholder = buildPrompt(session.excerpts, "只提炼踩坑。");
    expect(withoutPlaceholder).toContain("只提炼踩坑");
    expect(withoutPlaceholder).toContain("会话片段（JSON 数据）：");
  });

  it("defers active sessions and reads Claude text without tool or subagent records", async () => {
    const active = await writeTranscript("rollout-active.jsonl", codexRecords(correction, false));
    expect(await readSession({ ...active, source: "codex" })).toBeNull();

    const file = await writeTranscript("claude.jsonl", [
      { type: "user", sessionId: "sample-claude", message: { role: "user", content: [{ type: "text", text: correction }] } },
      { type: "user", isSidechain: true, message: { role: "user", content: "subagent text" } },
      { type: "user", message: { role: "user", content: [{ type: "tool_result", content: "tool output" }] } },
      { type: "assistant", message: { role: "assistant", content: [{ type: "thinking", thinking: "private thinking" }, { type: "text", text: "最小用例通过。" }] } },
    ], 5);
    const session = await readSession({ ...file, source: "claude" });
    expect(session.excerpts.map(({ text }: { text: string }) => text)).toEqual([correction, "最小用例通过。"]);
  });

  it("requires exact evidence and user evidence for decisions and preferences", async () => {
    const file = await writeTranscript("rollout-test.jsonl", codexRecords(correction));
    const session = await readSession({ ...file, source: "codex" });
    const base = { kind: "preference", title: "先做最小复现", condition: "排序回归", summary: correction, steps: [] };
    const candidates = normalizeCandidates(JSON.stringify({ memories: [
      { ...base, evidence: [{ line: 3, quote: correction }] },
      { ...base, evidence: [{ line: 3, quote: "用模拟服务会更快" }] },
      { ...base, evidence: [{ line: 5, quote: "已用最小反例验证修复。" }] },
    ] }), session, { provider: "codex", model: "" });
    expect(candidates).toHaveLength(1);
    expect(candidates[0]).toMatchObject({
      status: "pending",
      evidence: [{ sessionId: "sample-codex", line: 3, role: "user", quote: correction }],
    });
    expect(() => normalizeCandidates(JSON.stringify({ memories: [
      { ...base, evidence: [{ line: 3, quote: "模型编造的依据" }] },
    ] }), session, { provider: "codex", model: "" })).toThrow("原文引用校验没有通过");
  });

  it("keeps reviewed experience and scan progress after reopening", async () => {
    vi.stubEnv("CODEX_HOME", path.join(directory, "codex"));
    vi.stubEnv("CLAUDE_CONFIG_DIR", path.join(directory, "claude"));
    await writeTranscript("codex/sessions/rollout-test.jsonl", codexRecords(correction));
    const router = {
      status: async () => ({ available: true, models: ["codex/gpt-6-luna"], note: "" }),
    };
    const createService = () => createMemoryService({
      filePath: () => path.join(directory, "memory.json"),
      onChange: () => {},
      router,
      extract: async (session: { excerpts: Array<{ line: number; role: string; text: string }> }) => {
        const evidence = session.excerpts.find((excerpt) => excerpt.role === "user")!;
        return [{
          id: "test-memory",
          kind: "preference",
          title: "先做最小复现",
          condition: "排序回归",
          summary: evidence.text,
          steps: [],
          status: "pending",
          evidence: [{ sessionId: "sample-codex", source: "codex", title: "test", line: evidence.line, role: "user", occurredAt: new Date().toISOString(), quote: evidence.text }],
          model: "codex/gpt-6-luna",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }];
      },
    });
    const service = createService();
    expect((await service.get()).settings.autoLearn).toBe(true);
    const customPrompt = "只从用户明确纠正中提炼。\n{{session_json}}";
    await service.saveSettings({
      autoLearn: false,
      provider: "codex",
      model: "codex/gpt-6-luna",
      scanDays: 7,
      prompt: customPrompt,
    });
    const learned = await service.run();
    expect(learned.lastRun).toMatchObject({ processed: 1, added: 1 });
    await service.review(learned.memories[0].id, "accepted");

    const reopened = createService();
    expect((await reopened.get()).memories[0].status).toBe("accepted");
    expect((await reopened.get()).settings.prompt).toBe(customPrompt);
    expect((await reopened.run()).lastRun).toMatchObject({ processed: 0, added: 0 });
    expect((await reopened.get()).processedCount).toBe(1);
  });
});
