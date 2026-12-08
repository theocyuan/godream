import { demoCorpus } from "../data/demo";
import type {
  CorpusState,
  ImportedFile,
  MemoryProviderStatus,
  MemorySettings,
  MemoryState,
  MemoryStatus,
} from "../types";

declare global {
  interface Window {
    corpusDesktop?: {
      load: () => Promise<CorpusState | null>;
      save: (payload: CorpusState) => Promise<{ ok: boolean }>;
      importFiles: () => Promise<ImportedFile[]>;
      importDirectory: () => Promise<ImportedFile[]>;
      importAgentSessions: (provider: "codex" | "claude") => Promise<ImportedFile[]>;
      revealData: () => Promise<void>;
      loadMemory: () => Promise<MemoryState>;
      saveMemorySettings: (settings: MemorySettings) => Promise<MemoryState>;
      memoryProviders: () => Promise<MemoryProviderStatus[]>;
      runMemory: () => Promise<MemoryState>;
      stopMemory: () => Promise<void>;
      reviewMemory: (id: string, status: Exclude<MemoryStatus, "pending">) => Promise<MemoryState>;
      onMemoryChanged: (listener: (state: MemoryState) => void) => () => void;
    };
  }
}

const localKey = "godream-state-v1";

export async function loadCorpus(): Promise<CorpusState> {
  try {
    if (window.corpusDesktop) {
      const stored = await window.corpusDesktop.load();
      return stored ?? demoCorpus;
    }
    const stored = window.localStorage.getItem(localKey);
    return stored ? (JSON.parse(stored) as CorpusState) : demoCorpus;
  } catch (error) {
    console.warn("Unable to load corpus", error);
    return demoCorpus;
  }
}

export async function saveCorpus(state: CorpusState) {
  if (window.corpusDesktop) {
    await window.corpusDesktop.save(state);
    return;
  }
  window.localStorage.setItem(localKey, JSON.stringify(state));
}

export async function chooseFiles(): Promise<ImportedFile[]> {
  if (window.corpusDesktop) return window.corpusDesktop.importFiles();

  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.accept = ".js,.json,.csv,.md,.markdown,.txt";
    input.onchange = async () => {
      if (!input.files) {
        resolve([]);
        return;
      }
      const files = await Promise.all(
        Array.from(input.files).map(async (file) => ({
          name: file.name,
          content: await file.text(),
        })),
      );
      resolve(files);
    };
    input.click();
  });
}

export async function chooseDirectory(): Promise<ImportedFile[]> {
  if (!window.corpusDesktop?.importDirectory) return [];
  return window.corpusDesktop.importDirectory();
}

export async function chooseAgentSessions(
  provider: "codex" | "claude",
): Promise<ImportedFile[]> {
  if (!window.corpusDesktop?.importAgentSessions) return [];
  return window.corpusDesktop.importAgentSessions(provider);
}

export async function revealLocalData() {
  if (window.corpusDesktop) {
    await window.corpusDesktop.revealData();
    return true;
  }
  return false;
}
