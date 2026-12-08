import { useEffect, useMemo, useState } from "react";
import { Check, X } from "lucide-react";
import { demoCorpus } from "./data/demo";
import { analyzeCorpus } from "./lib/analysis";
import { parseImportedFiles } from "./lib/importers";
import { loadCorpus, saveCorpus } from "./lib/storage";
import type {
  CorpusState,
  ImportedFile,
  MemoryProviderStatus,
  MemorySettings,
  MemoryState,
  MemoryStatus,
  PersonaProfile,
  SettingsPage,
  ViewId,
} from "./types";
import { Sidebar } from "./components/Sidebar";
import { Topbar } from "./components/Topbar";
import { Overview } from "./components/Overview";
import { CorpusView } from "./components/CorpusView";
import { IdeasView } from "./components/IdeasView";
import { WorkflowsView } from "./components/WorkflowsView";
import { StudioView } from "./components/StudioView";
import { SettingsModal } from "./components/SettingsModal";
import { MemoryView } from "./components/MemoryView";

type Toast = { id: number; message: string; tone?: "success" | "error" };

function importedProfile(): PersonaProfile {
  return {
    name: "我的语料",
    handle: "@local.corpus",
    bio: "在本机配置的个人表达、笔记、工作记录与 Agent 会话。",
    location: "仅本机",
    joinedAt: new Date().getFullYear().toString(),
    avatarText: "我",
  };
}

export default function App() {
  const [corpus, setCorpus] = useState<CorpusState | null>(null);
  const [view, setView] = useState<ViewId>("overview");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsPage, setSettingsPage] = useState<SettingsPage>("profile");
  const [draftIdeaId, setDraftIdeaId] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [saving, setSaving] = useState(false);
  const [memory, setMemory] = useState<MemoryState | null>(null);
  const [memoryProviders, setMemoryProviders] = useState<MemoryProviderStatus[]>([]);
  const [memoryLoadError, setMemoryLoadError] = useState("");
  const desktop = window.corpusDesktop;

  useEffect(() => {
    loadCorpus().then(setCorpus);
  }, []);

  useEffect(() => {
    if (!desktop) return;
    let cancelled = false;
    const unsubscribe = desktop.onMemoryChanged(setMemory);
    desktop.loadMemory().then((state) => {
      if (!cancelled) setMemory(state);
    }).catch(() => {
      if (!cancelled) setMemoryLoadError("无法读取本地经验记忆");
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [desktop]);

  useEffect(() => {
    if (!desktop || (!settingsOpen && view !== "memory")) return;
    let cancelled = false;
    desktop.memoryProviders().then((providers) => {
      if (!cancelled) setMemoryProviders(providers);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [desktop, settingsOpen, view]);

  const analysis = useMemo(
    () => (corpus ? analyzeCorpus(corpus.posts) : null),
    [corpus],
  );

  useEffect(() => {
    if (!corpus) return;
    setSaving(true);
    const timer = window.setTimeout(() => {
      saveCorpus(corpus)
        .catch((error) => console.warn("Unable to save corpus", error))
        .finally(() => setSaving(false));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [corpus]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notify = (message: string, tone: Toast["tone"] = "success") => {
    setToast({ id: Date.now(), message, tone });
  };

  const updateMemorySettings = async (settings: MemorySettings) => {
    if (!desktop) return false;
    try {
      await desktop.saveMemorySettings(settings);
      notify("经验记忆设置已保存");
      return true;
    } catch {
      notify("经验记忆设置保存失败", "error");
      return false;
    }
  };

  const updateMemoryStatus = async (id: string, status: Exclude<MemoryStatus, "pending">) => {
    try {
      await desktop?.reviewMemory(id, status);
      notify(status === "accepted" ? "经验已保留" : "经验已忽略");
    } catch {
      notify("经验状态保存失败", "error");
    }
  };

  const handleImport = async (
    files: ImportedFile[],
    append: boolean,
  ): Promise<boolean> => {
    try {
      const parsed = parseImportedFiles(files);
      if (!parsed.length) {
        notify("没有识别到可用的语料内容", "error");
        return false;
      }

      const basePosts = append && corpus ? corpus.posts : [];
      const seen = new Set(basePosts.map((post) => post.text.replace(/\s/g, "")));
      const unique = parsed.filter((post) => {
        const fingerprint = post.text.replace(/\s/g, "");
        if (seen.has(fingerprint)) return false;
        seen.add(fingerprint);
        return true;
      });

      setCorpus({
        profile:
          append && corpus && !corpus.isDemo ? corpus.profile : importedProfile(),
        posts: [...basePosts, ...unique],
        isDemo: false,
        importedAt: new Date().toISOString(),
      });
      setView("overview");
      notify(`已配置 ${unique.length} 条语料，图谱已重新计算`);
      return true;
    } catch (error) {
      console.error(error);
      notify(
        error instanceof Error
          ? `配置失败：${error.message}`
          : "配置失败，请检查文件格式",
        "error",
      );
      return false;
    }
  };

  const handleProfileUpdate = (profile: PersonaProfile) => {
    if (!corpus) return;
    setCorpus({ ...corpus, profile });
    notify("人物档案已更新");
  };

  const handleResetDemo = () => {
    setCorpus(demoCorpus);
    setSettingsOpen(false);
    setView("overview");
    notify("已恢复示例语料");
  };

  const handleCompose = (ideaId?: string) => {
    setDraftIdeaId(ideaId ?? null);
    setView("studio");
  };

  const openSettings = () => {
    setSettingsPage("profile");
    setSettingsOpen(true);
  };

  if (!corpus || !analysis) {
    return (
      <div className="loading-screen">
        <div className="brand-loader">
          <span />
          <span />
        </div>
        <p>正在展开语料图谱</p>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Sidebar
        corpus={corpus}
        analysis={analysis}
        view={view}
        onViewChange={setView}
        onSettings={openSettings}
      />

      <div className="window-main">
        <Topbar
          view={view}
          isDemo={corpus.isDemo}
          saving={saving}
          onSearch={() => setView("corpus")}
        />

        <main className="main-content" key={view}>
          {view === "overview" && (
            <Overview
              corpus={corpus}
              analysis={analysis}
              onViewChange={setView}
              onCompose={handleCompose}
            />
          )}
          {view === "corpus" && (
            <CorpusView
              corpus={corpus}
              analysis={analysis}
              onCompose={handleCompose}
            />
          )}
          {view === "memory" && (
            memory && desktop ? (
              <MemoryView
                state={memory}
                provider={memoryProviders.find((provider) => provider.id === memory.settings.provider)}
                onLearn={() => desktop.runMemory().catch(() => notify("读取会话失败", "error"))}
                onStop={() => desktop.stopMemory()}
                onStatusChange={updateMemoryStatus}
                onNotify={notify}
              />
            ) : (
              <p>{memoryLoadError || (desktop ? "正在读取经验记忆…" : "请打开 godream 桌面端读取本机会话。")}</p>
            )
          )}
          {view === "ideas" && (
            <IdeasView
              corpus={corpus}
              analysis={analysis}
              onCompose={handleCompose}
              onViewChange={setView}
            />
          )}
          {view === "workflows" && (
            <WorkflowsView
              corpus={corpus}
              analysis={analysis}
              onViewChange={setView}
            />
          )}
          {view === "studio" && (
            <StudioView
              corpus={corpus}
              analysis={analysis}
              initialIdeaId={draftIdeaId}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {settingsOpen && (
        <SettingsModal
          corpus={corpus}
          page={settingsPage}
          onPageChange={setSettingsPage}
          onClose={() => setSettingsOpen(false)}
          onUpdateProfile={handleProfileUpdate}
          onImport={handleImport}
          onResetDemo={handleResetDemo}
          onNotify={notify}
          memory={memory}
          memoryProviders={memoryProviders}
          onUpdateMemorySettings={updateMemorySettings}
        />
      )}

      {toast && (
        <div className={`toast ${toast.tone === "error" ? "is-error" : ""}`}>
          <span className="toast-icon">
            {toast.tone === "error" ? <X size={13} /> : <Check size={13} />}
          </span>
          {toast.message}
        </div>
      )}
    </div>
  );
}
