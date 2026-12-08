import { useEffect, useRef, useState, type DragEvent } from "react";
import {
  ArrowRight,
  BrainCircuit,
  Check,
  Code2,
  Cpu,
  Database,
  Download,
  FileJson,
  FileText,
  FolderOpen,
  HardDrive,
  Hash,
  History,
  LoaderCircle,
  RotateCcw,
  ShieldCheck,
  SquareTerminal,
  Upload,
  User,
  X,
} from "lucide-react";
import type {
  CorpusState,
  ImportedFile,
  MemoryProviderStatus,
  MemorySettings,
  MemoryState,
  PersonaProfile,
  SettingsPage,
} from "../types";
import { formatDate } from "../lib/analysis";
import { filesFromInput } from "../lib/importers";
import {
  chooseAgentSessions,
  chooseDirectory,
  chooseFiles,
  revealLocalData,
} from "../lib/storage";
import { ModalShell } from "./common";

const settingsPages: {
  id: SettingsPage;
  label: string;
  hint: string;
  icon: typeof User;
}[] = [
  { id: "profile", label: "人物档案", hint: "身份与展示", icon: User },
  { id: "memory", label: "经验记忆", hint: "会话与模型", icon: BrainCircuit },
  { id: "corpus", label: "语料配置", hint: "数据来源", icon: Database },
  { id: "data", label: "本地数据", hint: "导出与存储", icon: HardDrive },
];

export function SettingsModal({
  corpus,
  page,
  onPageChange,
  onClose,
  onUpdateProfile,
  onImport,
  onResetDemo,
  onNotify,
  memory,
  memoryProviders,
  onUpdateMemorySettings,
}: {
  corpus: CorpusState;
  page: SettingsPage;
  onPageChange: (page: SettingsPage) => void;
  onClose: () => void;
  onUpdateProfile: (profile: PersonaProfile) => void;
  onImport: (files: ImportedFile[], append: boolean) => Promise<boolean>;
  onResetDemo: () => void;
  onNotify: (message: string, tone?: "success" | "error") => void;
  memory: MemoryState | null;
  memoryProviders: MemoryProviderStatus[];
  onUpdateMemorySettings: (settings: MemorySettings) => Promise<boolean>;
}) {
  const [profile, setProfile] = useState(corpus.profile);
  const [profileDirty, setProfileDirty] = useState(false);
  const [files, setFiles] = useState<ImportedFile[]>([]);
  const [dragging, setDragging] = useState(false);
  const [append, setAppend] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [loadingSource, setLoadingSource] = useState<string | null>(null);
  const [memorySettings, setMemorySettings] = useState<MemorySettings>(
    memory?.settings ?? { autoLearn: false, provider: "codex", model: "", scanDays: 7, prompt: "" },
  );
  const [memoryDirty, setMemoryDirty] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profileDirty) setProfile(corpus.profile);
  }, [corpus.profile, profileDirty]);

  useEffect(() => {
    if (!memoryDirty && memory) setMemorySettings(memory.settings);
  }, [memory, memoryDirty]);

  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 });
  }, [page]);

  const update = (field: keyof PersonaProfile, value: string) => {
    setProfileDirty(true);
    setProfile((current) => ({
      ...current,
      [field]: field === "avatarText" ? value.slice(0, 1) : value,
    }));
  };

  const handleSaveProfile = () => {
    if (!profile.name.trim()) {
      onNotify("人物名称不能为空", "error");
      return;
    }
    const nextProfile = {
      ...profile,
      name: profile.name.trim(),
      avatarText: profile.avatarText || profile.name.slice(0, 1),
    };
    setProfile(nextProfile);
    setProfileDirty(false);
    onUpdateProfile(nextProfile);
  };

  const addFiles = (incoming: ImportedFile[]) => {
    setFiles((current) => {
      const names = new Set(current.map((file) => `${file.name}-${file.content.length}`));
      return [
        ...current,
        ...incoming.filter(
          (file) => !names.has(`${file.name}-${file.content.length}`),
        ),
      ];
    });
  };

  const handleDrop = async (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    addFiles(await filesFromInput(event.dataTransfer.files));
  };

  const handleChoose = async () => {
    addFiles(await chooseFiles());
  };

  const handleDirectory = async () => {
    if (!window.corpusDesktop?.importDirectory) {
      setNotice("目录读取需要在 godream 桌面端中使用");
      return;
    }
    setLoadingSource("directory");
    setNotice("");
    try {
      const chosen = await chooseDirectory();
      if (!chosen.length) {
        setNotice("目录中没有找到可读取的文本文件");
        return;
      }
      addFiles(chosen);
      setNotice(`已读入 ${chosen.length} 个文本文件`);
    } finally {
      setLoadingSource(null);
    }
  };

  const handleSessions = async (provider: "codex" | "claude") => {
    if (!window.corpusDesktop?.importAgentSessions) {
      setNotice("会话读取需要在 godream 桌面端中使用");
      return;
    }
    setLoadingSource(provider);
    setNotice("");
    try {
      const chosen = await chooseAgentSessions(provider);
      if (!chosen.length) {
        setNotice(
          provider === "codex"
            ? "没有找到 Codex 会话，请确认本机存在 ~/.codex/sessions"
            : "没有找到 Claude Code 会话，请确认本机存在 ~/.claude/projects",
        );
        return;
      }
      addFiles(chosen);
      setNotice(`已读入 ${chosen.length} 个会话文件`);
    } finally {
      setLoadingSource(null);
    }
  };

  const handleSaveCorpus = async () => {
    if (!files.length) return;
    setBusy(true);
    try {
      const saved = await onImport(files, append);
      if (saved) {
        setFiles([]);
        setNotice("");
      }
    } finally {
      setBusy(false);
    }
  };

  const updateMemory = <K extends keyof MemorySettings>(
    key: K,
    value: MemorySettings[K],
  ) => {
    setMemoryDirty(true);
    setMemorySettings((current) => ({ ...current, [key]: value }));
  };

  const handleSaveMemory = async () => {
    setBusy(true);
    try {
      if (await onUpdateMemorySettings(memorySettings)) setMemoryDirty(false);
    } finally {
      setBusy(false);
    }
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(corpus, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `godream-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    onNotify("已导出当前语料数据");
  };

  const currentPage = settingsPages.find((item) => item.id === page)!;
  const selectedProvider = memoryProviders.find((provider) => provider.id === memorySettings.provider);
  const modelOptions = selectedProvider?.models ?? [];
  const saveLabel =
    page === "profile"
      ? "保存档案"
      : page === "memory"
        ? "保存设置"
        : page === "corpus"
          ? "保存并分析"
          : "完成";
  const saveDisabled =
    busy || (page === "corpus"
      ? !files.length
      : page === "memory"
        ? !memory || !memorySettings.model || !memorySettings.prompt.trim()
        : false);
  const footerHint =
    page === "profile"
      ? "档案保存后立即用于界面展示"
      : page === "memory"
        ? "开启自动学习后，会话摘录将定期发送给所选模型"
        : page === "corpus"
          ? files.length
            ? `准备分析 ${files.length} 个文件`
            : "先选择至少一个数据源"
          : "语料与会话保存在这台电脑";

  const handleFooterSave = () => {
    if (page === "profile") {
      handleSaveProfile();
      return;
    }
    if (page === "memory") {
      void handleSaveMemory();
      return;
    }
    if (page === "corpus") {
      void handleSaveCorpus();
      return;
    }
    onClose();
  };

  return (
    <ModalShell
      title="设置"
      subtitle="在一个入口中管理人物、记忆、语料与本地数据"
      onClose={onClose}
      wide
      className="settings-modal"
    >
      <div className="settings-layout">
        <nav className="settings-nav" aria-label="设置分类">
          <p className="settings-nav-label">设置分类</p>
          <div className="settings-nav-list">
            {settingsPages.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  className={`settings-nav-item ${page === item.id ? "is-active" : ""}`}
                  onClick={() => onPageChange(item.id)}
                >
                  <span className="settings-nav-icon">
                    <Icon size={16} strokeWidth={1.8} />
                  </span>
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.hint}</small>
                  </span>
                  <ArrowRight size={13} />
                </button>
              );
            })}
          </div>
        </nav>

        <div className="settings-content" ref={contentRef}>
          <div className="settings-page-heading">
            <span>{currentPage.hint}</span>
            <h3>{currentPage.label}</h3>
          </div>

          {page === "profile" && (
            <section className="settings-section">
              <div className="settings-heading">
                <div>
                  <span>展示信息</span>
                  <p>这些信息只用于界面展示和内容署名。</p>
                </div>
              </div>
              <div className="profile-form">
                <label className="avatar-field">
                  <span>头像文字</span>
                  <input
                    value={profile.avatarText}
                    onChange={(event) => update("avatarText", event.target.value)}
                    maxLength={1}
                  />
                </label>
                <label>
                  <span>名称</span>
                  <input
                    value={profile.name}
                    onChange={(event) => update("name", event.target.value)}
                  />
                </label>
                <label>
                  <span>账号 / 标识</span>
                  <input
                    value={profile.handle}
                    onChange={(event) => update("handle", event.target.value)}
                  />
                </label>
                <label>
                  <span>所在地</span>
                  <input
                    value={profile.location}
                    onChange={(event) => update("location", event.target.value)}
                  />
                </label>
                <label className="form-wide">
                  <span>一句话介绍</span>
                  <textarea
                    value={profile.bio}
                    onChange={(event) => update("bio", event.target.value)}
                    rows={3}
                  />
                </label>
              </div>
            </section>
          )}

          {page === "memory" && !memory && (
            <section className="settings-section">请在 godream 桌面端配置经验记忆。</section>
          )}
          {page === "memory" && memory && (
            <section className="settings-section">
              <div className="settings-heading">
                <div>
                  <span>从会话中学习</span>
                  <p>
                    从已完成的 Codex 与 Claude Code 会话提炼候选经验。
                  </p>
                </div>
              </div>

              <div className="memory-settings-block">
                <div className="memory-settings-title">
                  <Cpu size={16} />
                  <div>
                    <strong>提炼模型</strong>
                    <p>Codex 负责工具循环，专业模型请求可经本地路由转发。</p>
                  </div>
                </div>
                <div className="provider-picker provider-picker-single">
                  <div className="provider-option is-active">
                    <span className="provider-icon codex">
                      <SquareTerminal size={17} />
                    </span>
                    <span>
                      <strong>Codex 订阅</strong>
                      <small>{selectedProvider?.note ?? "正在检查 Codex 登录"}</small>
                    </span>
                    <i className={selectedProvider?.available ? "is-available" : "is-missing"} />
                  </div>
                </div>
                <label className="memory-model-field">
                  <span>Codex 订阅模型</span>
                  <select value={memorySettings.model} onChange={(event) => updateMemory("model", event.target.value)}>
                    {!modelOptions.includes(memorySettings.model) && <option value={memorySettings.model}>{memorySettings.model}</option>}
                    {modelOptions.map((model) => <option value={model} key={model}>{model}</option>)}
                  </select>
                </label>
                <div className="memory-route-note">
                  <span>Codex Harness</span>
                  <ArrowRight size={12} />
                  <span>127.0.0.1 本地路由</span>
                  <ArrowRight size={12} />
                  <span>Codex 订阅模型</span>
                </div>
              </div>

              <div className="memory-settings-block">
                <div className="memory-settings-title">
                  <FileText size={16} />
                  <div>
                    <strong>提炼提示词</strong>
                    <p>
                      页面保存的完整指令模板。<code>{"{{session_json}}"}</code>
                      会在每次运行时替换为当前会话片段。
                    </p>
                  </div>
                  <button
                    className="ghost-button compact memory-prompt-reset"
                    onClick={() => updateMemory("prompt", memory.defaultPrompt)}
                    disabled={memorySettings.prompt === memory.defaultPrompt}
                  >
                    <RotateCcw size={12} />
                    恢复默认
                  </button>
                </div>
                <label className="memory-prompt-field">
                  <textarea
                    value={memorySettings.prompt}
                    onChange={(event) => updateMemory("prompt", event.target.value)}
                    rows={12}
                    maxLength={20000}
                    spellCheck={false}
                    aria-label="提炼提示词"
                  />
                  <small>
                    {memorySettings.prompt.length} / 20000 字
                    {!memorySettings.prompt.includes("{{session_json}}") &&
                      " · 未包含占位符，会话片段会自动追加到末尾"}
                  </small>
                </label>
              </div>

              <div className="memory-settings-block">
                <div className="memory-settings-title">
                  <BrainCircuit size={16} />
                  <div>
                    <strong>自动学习</strong>
                    <p>godream 运行时每 15 分钟检查会话。已处理且未变化的会话会跳过。</p>
                  </div>
                  <button
                    className={`settings-switch ${
                      memorySettings.autoLearn ? "is-on" : ""
                    }`}
                    onClick={() =>
                      updateMemory("autoLearn", !memorySettings.autoLearn)
                    }
                    role="switch"
                    aria-label="自动学习"
                    aria-checked={memorySettings.autoLearn}
                  >
                    <i />
                  </button>
                </div>

                <div className="memory-range-row">
                  <span>
                    <strong>回看范围</strong>
                    <small>按本地记录最近更新时间计算</small>
                  </span>
                  <div className="memory-range-options">
                    {([7, 30] as const).map((days) => (
                      <button
                        key={days}
                        className={
                          memorySettings.scanDays === days ? "is-active" : ""
                        }
                        aria-pressed={memorySettings.scanDays === days}
                        onClick={() => updateMemory("scanDays", days)}
                      >
                        {days} 天
                      </button>
                    ))}
                  </div>
                </div>

              </div>

              <div className="privacy-strip">
                <ShieldCheck size={17} />
                <div>
                  <strong>模型接收的内容</strong>
                  <p>
                    所选模型会收到有限的用户和助手文字摘录。工具输出与推理内容留在原会话。
                  </p>
                </div>
              </div>
            </section>
          )}

          {page === "corpus" && (
            <section className="settings-section">
              <div className="settings-heading">
                <div>
                  <span>数据来源</span>
                  <p>
                    当前 {corpus.posts.length} 条语料，
                    {corpus.isDemo ? "示例数据" : "个人数据"} · 最后配置于{" "}
                    {formatDate(corpus.importedAt)}
                  </p>
                </div>
                <span className="local-status">
                  <span />
                  本地模式
                </span>
              </div>

              <div className="source-connectors">
                <button className="connector-card" onClick={handleDirectory}>
                  <span className="connector-icon notes">
                    <FolderOpen size={18} />
                  </span>
                  <span>
                    <small>本地目录</small>
                    <strong>指定一个目录</strong>
                    <p>递归读取 Markdown、TXT、JSON、CSV 等文本资产</p>
                  </span>
                  {loadingSource === "directory" ? (
                    <LoaderCircle className="spin" size={15} />
                  ) : (
                    <ArrowRight size={15} />
                  )}
                </button>
                <button
                  className="connector-card"
                  onClick={() => handleSessions("codex")}
                >
                  <span className="connector-icon codex">
                    <SquareTerminal size={17} />
                  </span>
                  <span>
                    <small>CODEX</small>
                    <strong>读取 Codex 会话</strong>
                    <p>提炼你在不同项目里做出的决定、判断与指令</p>
                  </span>
                  {loadingSource === "codex" ? (
                    <LoaderCircle className="spin" size={15} />
                  ) : (
                    <ArrowRight size={15} />
                  )}
                </button>
                <button
                  className="connector-card"
                  onClick={() => handleSessions("claude")}
                >
                  <span className="connector-icon claude">
                    <Code2 size={17} />
                  </span>
                  <span>
                    <small>CLAUDE CODE</small>
                    <strong>读取 Claude 会话</strong>
                    <p>从历史对话中还原反复出现的取舍与工作方式</p>
                  </span>
                  {loadingSource === "claude" ? (
                    <LoaderCircle className="spin" size={15} />
                  ) : (
                    <ArrowRight size={15} />
                  )}
                </button>
              </div>

              {notice && <div className="import-notice">{notice}</div>}

              <div
                className={`dropzone ${dragging ? "is-dragging" : ""}`}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
              >
                <div className="dropzone-icon">
                  <Upload size={21} />
                </div>
                <h3>或者拖入单个语料文件</h3>
                <p>支持多选，也可以读取 X、即刻导出的归档文件。</p>
                <button className="ghost-button compact" onClick={handleChoose}>
                  <FolderOpen size={14} />
                  选择文件
                </button>
                <span className="dropzone-note">
                  .js · .json · .csv · .md · .markdown · .txt
                </span>
              </div>

              {files.length > 0 && (
                <div className="import-file-list">
                  <div className="import-list-heading">
                    <span>已选择 {files.length} 个文件</span>
                    <button onClick={() => setFiles([])}>清空</button>
                  </div>
                  {files.slice(0, 5).map((file) => (
                    <div
                      className="import-file"
                      key={`${file.name}-${file.content.length}`}
                    >
                      <span className="import-file-icon">
                        {/\.(md|txt|markdown)$/i.test(file.name) ? (
                          <FileText size={15} />
                        ) : (
                          <FileJson size={15} />
                        )}
                      </span>
                      <div>
                        <strong>{file.name}</strong>
                        <small>{(file.content.length / 1024).toFixed(1)} KB</small>
                      </div>
                      <Check size={15} className="file-check" />
                      <button
                        className="file-remove"
                        aria-label="移除文件"
                        onClick={() =>
                          setFiles((current) =>
                            current.filter((item) => item !== file),
                          )
                        }
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                  {files.length > 5 && (
                    <div className="import-more-files">
                      另有 {files.length - 5} 个文件会在分析时一起读入
                    </div>
                  )}
                </div>
              )}

              <div className="format-grid">
                <div>
                  <span className="format-icon x-format">X</span>
                  <strong>X 数据归档</strong>
                  <p>选择归档内 data/tweets.js，识别发布时间与互动数据。</p>
                </div>
                <div>
                  <span className="format-icon jike-format">即</span>
                  <strong>即刻导出</strong>
                  <p>支持 JSON / CSV，匹配正文、时间、点赞与标签字段。</p>
                </div>
                <div>
                  <span className="format-icon note-format">
                    <Hash size={12} />
                  </span>
                  <strong>文档与笔记</strong>
                  <p>每个 Markdown / TXT 视为一篇记录，保留原始标题与路径。</p>
                </div>
              </div>

              {!corpus.isDemo && (
                <label className="append-option">
                  <input
                    type="checkbox"
                    checked={append}
                    onChange={(event) => setAppend(event.target.checked)}
                  />
                  <span>
                    <strong>追加到当前语料</strong>
                    <small>关闭时，新配置的内容会替换当前图谱</small>
                  </span>
                </label>
              )}

              <div className="privacy-strip">
                <ShieldCheck size={17} />
                <div>
                  <strong>本地解析，不上传原文</strong>
                  <p>文件在本机读取，语料保存在系统应用数据目录。</p>
                </div>
              </div>
            </section>
          )}

          {page === "data" && (
            <>
              <section className="settings-section">
                <div className="settings-heading">
                  <div>
                    <span>本地数据</span>
                    <p>语料库在本机解析，并保存到应用数据目录。</p>
                  </div>
                  <span className="local-status">
                    <span />
                    本地模式
                  </span>
                </div>
                <div className="storage-card">
                  <span className="storage-icon">
                    <Database size={18} />
                  </span>
                  <div>
                    <strong>{corpus.posts.length} 条语料</strong>
                    <p>
                      最后配置于 {formatDate(corpus.importedAt)} ·{" "}
                      {corpus.isDemo ? "示例数据" : "个人数据"}
                    </p>
                  </div>
                  <button
                    className="ghost-button compact"
                    onClick={async () => {
                      const revealed = await revealLocalData();
                      if (!revealed) onNotify("浏览器模式下数据保存在 localStorage");
                    }}
                  >
                    <FolderOpen size={14} />
                    打开位置
                  </button>
                </div>
                <div className="settings-actions-row">
                  <button className="ghost-button compact" onClick={exportData}>
                    <Download size={14} />
                    导出 JSON
                  </button>
                  <button className="ghost-button compact" onClick={onResetDemo}>
                    <RotateCcw size={14} />
                    恢复示例数据
                  </button>
                </div>
              </section>

              <section className="settings-about">
                <ShieldCheck size={18} />
                <div>
                  <strong>分析方式</strong>
                  <p>
                    当前版本在本地使用语言规则提取主题、观点与工作流。所有结论都附带原始语料证据，
                    可以回到上下文自行判断。
                  </p>
                </div>
                <span className="version-chip">
                  <History size={12} />
                  v0.1
                </span>
              </section>
            </>
          )}
        </div>
      </div>

      <div className="modal-footer">
        <span>{footerHint}</span>
        <div>
          <button className="ghost-button" onClick={onClose}>
            关闭
          </button>
          <button
            className="primary-button"
            disabled={saveDisabled}
            onClick={handleFooterSave}
          >
            {busy ? (
              <LoaderCircle className="spin" size={15} />
            ) : (
              <SettingsSaveIcon />
            )}
            {busy ? (page === "corpus" ? "正在分析" : "正在保存") : saveLabel}
            {!busy && page !== "data" && <ArrowRight size={15} />}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

function SettingsSaveIcon() {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
      <path
        d="M5 4.5h11l3 3V19.5H5v-15Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M8 4.5v5h7v-5M8 19.5v-6h8v6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}
