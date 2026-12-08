const { app, BrowserWindow, dialog, ipcMain, shell } = require("electron");
const fs = require("node:fs/promises");
const path = require("node:path");
const { createMemoryService } = require("./memory.cjs");
const { sessionLocations } = require("./memory-sessions.cjs");
const { createModelRouter } = require("./model-router.cjs");

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);
const corpusFile = () => path.join(app.getPath("userData"), "corpus.json");
const router = createModelRouter();
const memory = createMemoryService({
  filePath: () => path.join(app.getPath("userData"), "memory.json"),
  router,
  onChange: (state) => {
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.webContents.isDestroyed()) window.webContents.send("memory:changed", state);
    }
  },
});

async function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 1040,
    minHeight: 720,
    show: false,
    title: "godream",
    backgroundColor: "#f3f3f0",
    titleBarStyle: "hiddenInset",
    trafficLightPosition: { x: 18, y: 18 },
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  window.once("ready-to-show", () => window.show());

  if (isDev) {
    await window.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    await window.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  }

  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) shell.openExternal(url);
    return { action: "deny" };
  });
}

ipcMain.handle("corpus:load", async () => {
  try {
    const raw = await fs.readFile(corpusFile(), "utf8");
    return JSON.parse(raw);
  } catch (error) {
    if (error && error.code === "ENOENT") return null;
    throw error;
  }
});

ipcMain.handle("corpus:save", async (_event, payload) => {
  await fs.mkdir(path.dirname(corpusFile()), { recursive: true });
  await fs.writeFile(corpusFile(), JSON.stringify(payload, null, 2), "utf8");
  return { ok: true };
});

ipcMain.handle("memory:load", () => memory.get());
ipcMain.handle("memory:settings", (_event, settings) => memory.saveSettings(settings));
ipcMain.handle("memory:providers", () => memory.providers());
ipcMain.handle("memory:run", () => memory.run());
ipcMain.handle("memory:stop", () => memory.stop());
ipcMain.handle("memory:review", (_event, id, status) => memory.review(id, status));

ipcMain.handle("corpus:import", async () => {
  const result = await dialog.showOpenDialog({
    title: "导入个人语料",
    buttonLabel: "导入",
    properties: ["openFile", "multiSelections"],
    filters: [
      {
        name: "语料文件",
        extensions: ["js", "json", "csv", "md", "markdown", "txt"],
      },
      { name: "全部文件", extensions: ["*"] },
    ],
  });

  if (result.canceled) return [];

  return Promise.all(
    result.filePaths.map(async (filePath) => ({
      name: path.basename(filePath),
      path: filePath,
      content: await fs.readFile(filePath, "utf8"),
    })),
  );
});

const textExtensions = new Set([
  ".md",
  ".mdx",
  ".markdown",
  ".txt",
  ".org",
  ".rst",
  ".json",
  ".jsonl",
  ".csv",
  ".html",
  ".htm",
  ".yaml",
  ".yml",
  ".tex",
]);

const ignoredDirectories = new Set([
  ".git",
  ".svn",
  "node_modules",
  "dist",
  "build",
  "release",
  "target",
  ".next",
  ".cache",
  "__pycache__",
]);

async function collectFiles(
  root,
  {
    provider,
    extensions,
    maxFiles = 1600,
    maxBytesPerFile = 4 * 1024 * 1024,
  },
) {
  const collected = [];
  let totalBytes = 0;

  async function walk(directory) {
    if (collected.length >= maxFiles || totalBytes >= 90 * 1024 * 1024) return;
    const entries = await fs.readdir(directory, { withFileTypes: true });
    for (const entry of entries) {
      if (collected.length >= maxFiles || totalBytes >= 90 * 1024 * 1024) break;
      if (entry.name.startsWith(".")) continue;
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        if (ignoredDirectories.has(entry.name)) continue;
        await walk(absolute);
        continue;
      }
      if (!entry.isFile()) continue;
      if (!extensions.has(path.extname(entry.name).toLowerCase())) continue;
      const stat = await fs.stat(absolute);
      if (stat.size > maxBytesPerFile) continue;
      const content = await fs.readFile(absolute, "utf8");
      totalBytes += stat.size;
      collected.push({
        name: path.relative(root, absolute),
        path: absolute,
        content,
        provider,
      });
    }
  }

  try {
    await walk(root);
  } catch (error) {
    if (error && error.code === "ENOENT") return [];
    throw error;
  }
  return collected;
}

ipcMain.handle("corpus:import-directory", async () => {
  const result = await dialog.showOpenDialog({
    title: "选择要读入的本地目录",
    buttonLabel: "读取此目录",
    properties: ["openDirectory"],
  });
  if (result.canceled || !result.filePaths[0]) return [];
  return collectFiles(result.filePaths[0], {
    provider: "notes",
    extensions: textExtensions,
  });
});

ipcMain.handle("corpus:import-agent-sessions", async (_event, provider) => {
  if (provider !== "codex" && provider !== "claude") return [];
  const locations = sessionLocations().filter((location) => location.source === provider);

  const files = [];
  for (const { root } of locations) {
    files.push(
      ...(await collectFiles(root, {
        provider,
        extensions: new Set([".jsonl"]),
        maxFiles: 2400,
      })),
    );
  }
  return files;
});

ipcMain.handle("app:reveal-data", async () => {
  await fs.mkdir(path.dirname(corpusFile()), { recursive: true });
  shell.showItemInFolder(corpusFile());
});

app.whenReady().then(async () => {
  await router.start().catch((error) => {
    console.warn("Local model router failed to start", error.message);
  });
  memory.startScheduler();
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("before-quit", () => {
  memory.dispose();
  void router.close();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
