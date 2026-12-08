const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("corpusDesktop", {
  load: () => ipcRenderer.invoke("corpus:load"),
  save: (payload) => ipcRenderer.invoke("corpus:save", payload),
  importFiles: () => ipcRenderer.invoke("corpus:import"),
  importDirectory: () => ipcRenderer.invoke("corpus:import-directory"),
  importAgentSessions: (provider) =>
    ipcRenderer.invoke("corpus:import-agent-sessions", provider),
  revealData: () => ipcRenderer.invoke("app:reveal-data"),
});
