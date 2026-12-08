const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("corpusDesktop", {
  load: () => ipcRenderer.invoke("corpus:load"),
  save: (payload) => ipcRenderer.invoke("corpus:save", payload),
  importFiles: () => ipcRenderer.invoke("corpus:import"),
  importDirectory: () => ipcRenderer.invoke("corpus:import-directory"),
  importAgentSessions: (provider) =>
    ipcRenderer.invoke("corpus:import-agent-sessions", provider),
  revealData: () => ipcRenderer.invoke("app:reveal-data"),
  loadMemory: () => ipcRenderer.invoke("memory:load"),
  saveMemorySettings: (settings) => ipcRenderer.invoke("memory:settings", settings),
  memoryProviders: () => ipcRenderer.invoke("memory:providers"),
  runMemory: () => ipcRenderer.invoke("memory:run"),
  stopMemory: () => ipcRenderer.invoke("memory:stop"),
  reviewMemory: (id, status) => ipcRenderer.invoke("memory:review", id, status),
  onMemoryChanged: (listener) => {
    const handle = (_event, state) => listener(state);
    ipcRenderer.on("memory:changed", handle);
    return () => ipcRenderer.removeListener("memory:changed", handle);
  },
});
