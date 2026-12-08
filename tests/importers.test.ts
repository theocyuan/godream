import { describe, expect, it } from "vitest";
import { parseImportedFiles } from "../src/lib/importers";
import type { ImportedFile } from "../src/types";

describe("parseImportedFiles", () => {
  it("reads an X archive wrapper", () => {
    const file: ImportedFile = {
      name: "tweets.js",
      content: `window.YTD.tweets.part0 = [
        {
          "tweet": {
            "id_str": "123",
            "full_text": "真正值得记录的不是信息，而是判断发生变化的那一刻。",
            "created_at": "Wed Dec 01 20:00:00 +0000 2021",
            "favorite_count": "42",
            "retweet_count": "7"
          }
        }
      ];`,
    };

    const posts = parseImportedFiles([file]);
    expect(posts).toHaveLength(1);
    expect(posts[0].source).toBe("x");
    expect(posts[0].text).toContain("判断发生变化");
    expect(posts[0].metrics?.likes).toBe(42);
    expect(posts[0].url).toContain("/123");
  });

  it("extracts only user messages from a Codex rollout", () => {
    const file: ImportedFile = {
      name: "2026/12/01/rollout-test.jsonl",
      provider: "codex",
      content: [
        JSON.stringify({
          timestamp: "2026-12-01T10:00:00Z",
          type: "session_meta",
          payload: { cwd: "/Users/demo/project-atlas" },
        }),
        JSON.stringify({
          timestamp: "2026-12-01T10:01:00Z",
          type: "response_item",
          payload: {
            type: "message",
            role: "user",
            content: [
              {
                type: "input_text",
                text: "<codex_internal_context>system instructions</codex_internal_context>\n这个产品的核心不是问答，而是把判断结构可视化。",
              },
            ],
          },
        }),
        JSON.stringify({
          timestamp: "2026-12-01T10:02:00Z",
          type: "response_item",
          payload: {
            type: "message",
            role: "assistant",
            content: [{ type: "text", text: "assistant response" }],
          },
        }),
      ].join("\n"),
    };

    const posts = parseImportedFiles([file]);
    expect(posts).toHaveLength(1);
    expect(posts[0].source).toBe("codex");
    expect(posts[0].text).toBe("这个产品的核心不是问答，而是把判断结构可视化。");
    expect(posts[0].title).toBe("Codex · project-atlas");
  });

  it("extracts user messages from Claude Code JSONL", () => {
    const file: ImportedFile = {
      name: "project/session.jsonl",
      provider: "claude",
      content: [
        JSON.stringify({
          type: "user",
          timestamp: "2026-11-20T08:00:00Z",
          cwd: "/Users/demo/local-first",
          message: {
            role: "user",
            content: [{ type: "text", text: "先做本地优先，因为用户必须先相信原始语料没有被上传。" }],
          },
        }),
        JSON.stringify({
          type: "assistant",
          timestamp: "2026-11-20T08:01:00Z",
          message: { role: "assistant", content: "好的" },
        }),
      ].join("\n"),
    };

    const posts = parseImportedFiles([file]);
    expect(posts).toHaveLength(1);
    expect(posts[0].source).toBe("claude");
    expect(posts[0].tags).toContain("Claude Code");
    expect(posts[0].text).toContain("本地优先");
  });

  it("keeps local markdown title and path context", () => {
    const file: ImportedFile = {
      name: "notes/2026-04-02-weekly-review.md",
      provider: "notes",
      content: "# 每周复盘\n\n只保留改变判断的信号。",
    };
    const posts = parseImportedFiles([file]);
    expect(posts).toHaveLength(1);
    expect(posts[0].source).toBe("notes");
    expect(posts[0].title).toBe("每周复盘");
    expect(posts[0].createdAt.startsWith("2026-04-02")).toBe(true);
  });
});
