const { randomBytes, timingSafeEqual } = require("node:crypto");
const fs = require("node:fs/promises");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { Readable } = require("node:stream");

const CODEX_BASE = "https://chatgpt.com/backend-api/codex";
const CODEX_PREFIX = "codex/";
const CODEX_MODELS = [
  "gpt-6-luna",
  "gpt-6.2-sol",
  "gpt-6.2-astra",
  "gpt-6.1-terra",
  "gpt-5.6-luna",
];
const SAFE_MODEL = /^[A-Za-z0-9._:-]+$/;

function codexHome() {
  return process.env.CODEX_HOME || path.join(os.homedir(), ".codex");
}

function authFile() {
  return path.join(codexHome(), "auth.json");
}

function tokenExpiry(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
    return typeof payload.exp === "number" ? payload.exp * 1000 : 0;
  } catch {
    return 0;
  }
}

async function readCodexCredential() {
  try {
    const auth = JSON.parse(await fs.readFile(authFile(), "utf8"));
    const accessToken = auth?.tokens?.access_token;
    const accountId = auth?.tokens?.account_id;
    if (typeof accessToken !== "string" || !accessToken) {
      return { error: "Codex 尚未使用 ChatGPT 登录" };
    }
    if (tokenExpiry(accessToken) && tokenExpiry(accessToken) <= Date.now()) {
      return { error: "Codex 登录已过期，请打开 Codex 续期" };
    }
    return {
      accessToken,
      accountId: typeof accountId === "string" ? accountId : "",
    };
  } catch (error) {
    if (error.code === "ENOENT") return { error: "Codex 尚未使用 ChatGPT 登录" };
    return { error: "无法读取 Codex 登录信息" };
  }
}

function writeJson(response, status, value) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(value));
}

function openAiError(response, status, message, code = "router_error") {
  writeJson(response, status, { error: { message, type: "invalid_request_error", code } });
}

function readBody(request, limit = 32 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let length = 0;
    request.on("data", (chunk) => {
      length += chunk.length;
      if (length > limit) {
        reject(new Error("请求体过大。"));
        request.destroy();
      } else {
        chunks.push(chunk);
      }
    });
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

function authorized(request, token) {
  const value = request.headers.authorization || "";
  const bearer = value.startsWith("Bearer ") ? value.slice(7) : "";
  const left = Buffer.from(bearer);
  const right = Buffer.from(token);
  return left.length === right.length && timingSafeEqual(left, right);
}

function codexHeaders(request, credential, model) {
  const headers = {
    Authorization: `Bearer ${credential.accessToken}`,
    "OpenAI-Beta": "responses=experimental",
    accept: "text/event-stream",
    "content-type": "application/json",
  };
  if (credential.accountId) headers["chatgpt-account-id"] = credential.accountId;

  for (const [name, value] of Object.entries(request.headers)) {
    if (typeof value !== "string") continue;
    const lower = name.toLowerCase();
    if (lower.startsWith("x-openai-") || lower.startsWith("x-codex-") ||
        ["session-id", "thread-id", "session_id", "conversation_id",
          "x-client-request-id", "version", "originator", "user-agent"].includes(lower)) {
      headers[lower] = value;
    }
  }
  headers.originator ||= "Codex Desktop";
  headers["user-agent"] ||= "Codex Desktop";

  const metadata = headers["x-codex-turn-metadata"];
  if (metadata) {
    try {
      const parsed = JSON.parse(metadata);
      parsed.model = model;
      headers["x-codex-turn-metadata"] = JSON.stringify(parsed);
    } catch {
      delete headers["x-codex-turn-metadata"];
    }
  }
  headers["x-codex-routing-hint"] = `model=${model}`;
  return headers;
}

function createModelRouter({
  upstreamBase = CODEX_BASE,
  fetchImpl = globalThis.fetch,
  credentialReader = readCodexCredential,
} = {}) {
  let server;
  let port;
  let token;

  async function status() {
    const credential = await credentialReader();
    return {
      available: !credential.error,
      models: credential.error ? [] : [...CODEX_MODELS.map((model) => `${CODEX_PREFIX}${model}`)],
      note: credential.error || "Codex 订阅已登录 · 经本地路由转发",
    };
  }

  async function forward(request, response) {
    let payload;
    try {
      payload = JSON.parse(await readBody(request));
    } catch {
      return openAiError(response, 400, "请求体不是有效 JSON。", "invalid_json");
    }
    const routedModel = typeof payload?.model === "string" ? payload.model : "";
    if (!routedModel.startsWith(CODEX_PREFIX) || !SAFE_MODEL.test(routedModel.slice(CODEX_PREFIX.length))) {
      return openAiError(response, 400, "这个模型没有经过 Codex 本地路由。", "model_not_routed");
    }
    const model = routedModel.slice(CODEX_PREFIX.length);
    const credential = await credentialReader();
    if (credential.error) return openAiError(response, 401, credential.error, "not_authenticated");
    payload.model = model;

    let upstream;
    try {
      upstream = await fetchImpl(`${upstreamBase}/responses`, {
        method: "POST",
        headers: codexHeaders(request, credential, model),
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5 * 60 * 1000),
      });
    } catch {
      return openAiError(response, 502, "无法连接 Codex 订阅后端。", "upstream_unreachable");
    }
    response.writeHead(upstream.status, {
      "content-type": upstream.headers.get("content-type") || "text/event-stream",
      "cache-control": "no-store",
    });
    if (!upstream.body) return response.end();
    Readable.fromWeb(upstream.body).on("error", () => response.end()).pipe(response);
  }

  async function handle(request, response) {
    const url = new URL(request.url || "/", "http://127.0.0.1");
    if (url.pathname === "/health") {
      return writeJson(response, 200, { ok: true, gateway: "godream", provider: "codex" });
    }
    if (!authorized(request, token)) {
      return openAiError(response, 401, "本地路由鉴权失败。", "unauthorized");
    }
    if (request.method === "GET" && (url.pathname === "/v1/models" || url.pathname === "/models")) {
      const current = await status();
      return writeJson(response, 200, {
        object: "list",
        data: current.models.map((id) => ({ id, object: "model", owned_by: "openai" })),
      });
    }
    if (request.method === "POST" && (url.pathname === "/v1/responses" || url.pathname === "/responses")) {
      return forward(request, response);
    }
    return openAiError(response, 404, "没有这个本地路由。", "not_found");
  }

  return {
    async start() {
      if (server) return { port, token };
      token = randomBytes(32).toString("hex");
      server = http.createServer((request, response) => {
        handle(request, response).catch(() => {
          if (!response.headersSent) openAiError(response, 500, "本地路由处理失败。", "router_failed");
          else response.end();
        });
      });
      server.keepAliveTimeout = 5000;
      await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", () => {
          server.off("error", reject);
          port = server.address().port;
          resolve();
        });
      });
      return { port, token };
    },
    status,
    baseUrl() {
      if (!port) throw new Error("本地模型路由尚未启动。");
      return `http://127.0.0.1:${port}/v1`;
    },
    token() {
      if (!token) throw new Error("本地模型路由尚未启动。");
      return token;
    },
    async close() {
      if (!server) return;
      await new Promise((resolve) => server.close(resolve));
      server = undefined;
      port = undefined;
      token = undefined;
    },
  };
}

module.exports = { authFile, createModelRouter, CODEX_BASE, CODEX_MODELS, CODEX_PREFIX };
