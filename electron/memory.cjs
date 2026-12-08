const { randomUUID } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const { codexModel, extractCandidates, providerStatus } = require("./memory-harness.cjs");
const { DEFAULT_MEMORY_PROMPT } = require("./memory-prompt.cjs");
const { discoverSessions, readSession } = require("./memory-sessions.cjs");

const CHECK_INTERVAL = 15 * 60 * 1000;
const BATCH_SIZE = 6;
const DEFAULT_SETTINGS = {
  autoLearn: true,
  provider: "codex",
  model: "codex/gpt-6-luna",
  scanDays: 7,
  prompt: DEFAULT_MEMORY_PROMPT,
};

function normalizeSettings(settings) {
  const model = typeof settings?.model === "string" ? settings.model.trim() : "";
  const validModel = codexModel.test(model);
  return {
    autoLearn: settings?.autoLearn !== false,
    provider: "codex",
    model: validModel ? model : DEFAULT_SETTINGS.model,
    scanDays: settings?.scanDays === 30 ? 30 : 7,
    prompt: typeof settings?.prompt === "string" && settings.prompt.trim()
      ? settings.prompt.trim()
      : DEFAULT_MEMORY_PROMPT,
  };
}

function mergeCandidates(memories, candidates) {
  const key = (memory) => JSON.stringify([
    memory.kind,
    memory.evidence[0]?.project,
    memory.title.replace(/\s/g, "").toLowerCase(),
    memory.summary.replace(/\s/g, "").toLowerCase(),
  ]);
  const seen = new Set(memories.map(key));
  const added = candidates.filter((candidate) => {
    const candidateKey = key(candidate);
    if (seen.has(candidateKey)) return false;
    seen.add(candidateKey);
    return true;
  });
  return [...added, ...memories];
}

function createMemoryService({ filePath, onChange, router, extract = extractCandidates }) {
  let loaded;
  let writes = Promise.resolve();
  let state;
  let progress;
  let activeRun;
  let timer;

  function load() {
    loaded ??= fs.readFile(filePath(), "utf8")
      .then((raw) => JSON.parse(raw))
      .catch((error) => {
        if (error.code === "ENOENT") return {};
        throw new Error("无法读取本地经验记忆。");
      })
      .then((stored) => {
        const current = stored.version === 1;
        state = {
          version: 1,
          settings: normalizeSettings({
            ...(stored.settings ?? DEFAULT_SETTINGS),
            autoLearn: current ? stored.settings?.autoLearn : undefined,
          }),
          memories: Array.isArray(stored.memories) ? stored.memories : [],
          processed: current ? stored.processed ?? {} : {},
          sources: current ? stored.sources ?? [] : [],
          lastRun: current ? stored.lastRun : undefined,
        };
        return state;
      });
    return loaded;
  }

  function snapshot() {
    return {
      settings: state.settings,
      memories: state.memories,
      sources: state.sources,
      processedCount: Object.keys(state.processed).length,
      defaultPrompt: DEFAULT_MEMORY_PROMPT,
      lastRun: state.lastRun,
      progress,
    };
  }

  function commit(update) {
    const operation = writes.then(async () => {
      await load();
      const next = update(state);
      const destination = filePath();
      const temporary = `${destination}.${randomUUID()}.tmp`;
      await fs.mkdir(path.dirname(destination), { recursive: true });
      try {
        await fs.writeFile(temporary, JSON.stringify(next, null, 2), { mode: 0o600 });
        await fs.rename(temporary, destination);
      } catch {
        throw new Error("无法保存本地经验记忆。");
      } finally {
        await fs.rm(temporary, { force: true });
      }
      state = next;
      onChange(snapshot());
    });
    writes = operation.catch(() => {});
    return operation;
  }

  async function run(automatic = false) {
    await load();
    if (activeRun || (automatic && !state.settings.autoLearn)) return snapshot();
    const settings = state.settings;
    const controller = new AbortController();
    const { signal } = controller;
    activeRun = controller;
    progress = { phase: "scanning", processed: 0, added: 0 };
    onChange(snapshot());
    let errorMessage;
    try {
      const { sources, sessions } = await discoverSessions(settings.scanDays);
      signal.throwIfAborted();
      await commit((current) => ({ ...current, sources }));
      let provider;
      for (const file of sessions) {
        if (progress.processed >= BATCH_SIZE) break;
        signal.throwIfAborted();
        const known = state.processed[file.key];
        if (!file.size || (known?.mtime === file.mtime && known?.size === file.size)) continue;
        const session = await readSession(file).catch((error) => {
          if (error.code === "ENOENT") return null;
          throw new Error("无法读取一个会话文件。");
        });
        if (!session) continue;
        signal.throwIfAborted();
        provider ??= await providerStatus(settings.provider, router);
        if (!provider.available) throw new Error(provider.note);
        if (provider.models.length && !provider.models.includes(settings.model)) {
          throw new Error("请在设置中选择一个可用的 Codex 订阅模型。");
        }
        progress = { ...progress, phase: "extracting" };
        onChange(snapshot());
        const candidates = await extract(session, settings, signal, router);
        signal.throwIfAborted();
        let added = 0;
        await commit((current) => {
          signal.throwIfAborted();
          const memories = mergeCandidates(current.memories, candidates);
          added = memories.length - current.memories.length;
          return {
            ...current,
            memories,
            processed: { ...current.processed, [file.key]: { mtime: file.mtime, size: file.size } },
          };
        });
        progress = { ...progress, processed: progress.processed + 1, added: progress.added + added };
        onChange(snapshot());
      }
    } catch (error) {
      if (!signal.aborted) errorMessage = error.message;
    } finally {
      const lastRun = {
        at: new Date().toISOString(),
        processed: progress.processed,
        added: progress.added,
        stopped: signal.aborted,
        error: errorMessage,
      };
      try {
        await commit((current) => ({ ...current, lastRun }));
      } finally {
        activeRun = undefined;
        progress = undefined;
        onChange(snapshot());
      }
    }
    return snapshot();
  }

  function stop() {
    activeRun?.abort();
  }

  function checkAutomatically(onStartup = false) {
    void load().then(() => {
      if (state.settings.autoLearn &&
          (!onStartup || !state.lastRun || Date.now() - Date.parse(state.lastRun.at) >= CHECK_INTERVAL)) {
        return run(true);
      }
    }).catch((error) => console.warn("Memory check failed", error.message));
  }

  return {
    async get() {
      await load();
      return snapshot();
    },
    async saveSettings(input) {
      const settings = normalizeSettings(input);
      if (settings.prompt.length > 20000) throw new Error("提示词不能超过 20000 字。");
      if (typeof input?.model === "string" && input.model.trim() && !settings.model) {
        throw new Error("请输入可用的模型名称。");
      }
      await load();
      if (JSON.stringify(settings) === JSON.stringify(state.settings)) return snapshot();
      stop();
      await commit((current) => ({ ...current, settings }));
      if (settings.autoLearn && !activeRun) void run(true).catch(() => {});
      return snapshot();
    },
    async review(id, status) {
      if (typeof id !== "string" || !["accepted", "ignored"].includes(status)) {
        throw new Error("无法更新这条经验。");
      }
      await commit((current) => ({
        ...current,
        memories: current.memories.map((memory) => memory.id === id
          ? { ...memory, status, updatedAt: new Date().toISOString() }
          : memory),
      }));
      return snapshot();
    },
    providers: () => Promise.all([providerStatus("codex", router)]),
    run,
    stop,
    startScheduler() {
      checkAutomatically(true);
      timer = setInterval(checkAutomatically, CHECK_INTERVAL);
      timer.unref();
    },
    dispose() {
      clearInterval(timer);
      stop();
    },
  };
}

module.exports = { createMemoryService };
