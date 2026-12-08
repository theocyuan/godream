import { mkdtemp, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const require = createRequire(import.meta.url);
const { authFile, createModelRouter } = require("../electron/model-router.cjs");

const cleanups: Array<() => Promise<void> | void> = [];

afterEach(async () => {
  vi.unstubAllEnvs();
  await Promise.all(cleanups.splice(0).map((cleanup) => cleanup()));
});

async function listen(server: http.Server) {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return (server.address() as { port: number }).port;
}

describe("Codex local model router", () => {
  it("reads the Codex subscription login and lists routed models", async () => {
    const home = await mkdtemp(path.join(os.tmpdir(), "godream-router-test-"));
    cleanups.push(() => rm(home, { recursive: true, force: true }));
    await writeFile(
      path.join(home, "auth.json"),
      JSON.stringify({ tokens: { access_token: "access-token", account_id: "account-id" } }),
    );
    vi.stubEnv("CODEX_HOME", home);
    expect(authFile()).toBe(path.join(home, "auth.json"));

    const router = createModelRouter();
    const { token, port } = await router.start();
    cleanups.push(() => router.close());
    const denied = await fetch(`http://127.0.0.1:${port}/v1/models`);
    expect(denied.status).toBe(401);
    const listed = await fetch(`http://127.0.0.1:${port}/v1/models`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const models = (await listed.json()) as { data: Array<{ id: string }> };
    expect(models.data.map((model) => model.id)).toEqual([
      "codex/gpt-6-luna",
      "codex/gpt-6.2-sol",
      "codex/gpt-6.2-astra",
      "codex/gpt-6.1-terra",
      "codex/gpt-5.6-luna",
    ]);
    expect((await router.status()).note).toContain("Codex 订阅已登录");
  });

  it("rewrites the routed model and subscription credentials before forwarding", async () => {
    const received: { body?: string; headers?: http.IncomingHttpHeaders } = {};
    const upstream = http.createServer((request, response) => {
      const chunks: Buffer[] = [];
      request.on("data", (chunk) => chunks.push(chunk));
      request.on("end", () => {
        received.body = Buffer.concat(chunks).toString("utf8");
        received.headers = request.headers;
        response.writeHead(200, { "content-type": "text/event-stream" });
        response.end("data: {\"type\":\"response.completed\"}\n\n");
      });
    });
    const upstreamPort = await listen(upstream);
    cleanups.push(() => new Promise<void>((resolve) => upstream.close(() => resolve())));
    const router = createModelRouter({
      upstreamBase: `http://127.0.0.1:${upstreamPort}/backend-api/codex`,
      credentialReader: async () => ({ accessToken: "access-token", accountId: "account-id" }),
    });
    const { token, port } = await router.start();
    cleanups.push(() => router.close());

    const response = await fetch(`http://127.0.0.1:${port}/v1/responses`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "content-type": "application/json",
        originator: "Codex Desktop",
        "user-agent": "Codex Desktop/test",
        "x-codex-turn-metadata": "{\"model\":\"codex/gpt-6-luna\",\"session_id\":\"s1\"}",
      },
      body: JSON.stringify({ model: "codex/gpt-6-luna", input: "测试", stream: true }),
    });

    expect(response.headers.get("content-type")).toContain("text/event-stream");
    expect(await response.text()).toContain("response.completed");
    expect(received.headers?.authorization).toBe("Bearer access-token");
    expect(received.headers?.["chatgpt-account-id"]).toBe("account-id");
    expect(received.headers?.["x-codex-routing-hint"]).toBe("model=gpt-6-luna");
    expect(JSON.parse(received.body!)).toMatchObject({ model: "gpt-6-luna", input: "测试" });
    expect(JSON.parse(received.headers?.["x-codex-turn-metadata"] as string).model).toBe("gpt-6-luna");
  });
});
