import {
  BrainCircuit,
  ChevronRight,
  GitBranch,
  LayoutGrid,
  Library,
  Lightbulb,
  PenLine,
  Settings,
  ShieldCheck,
} from "lucide-react";
import type { CorpusAnalysis, CorpusState, ViewId } from "../types";
import { Avatar } from "./common";

const navItems: {
  id: ViewId;
  label: string;
  hint: string;
  icon: typeof LayoutGrid;
}[] = [
  { id: "overview", label: "概览", hint: "Overview", icon: LayoutGrid },
  { id: "memory", label: "记忆", hint: "Memory", icon: BrainCircuit },
  { id: "corpus", label: "语料库", hint: "Corpus", icon: Library },
  { id: "ideas", label: "重要思想", hint: "Ideas", icon: Lightbulb },
  { id: "workflows", label: "工作流", hint: "Workflows", icon: GitBranch },
  { id: "studio", label: "内容创作", hint: "Studio", icon: PenLine },
];

export function Sidebar({
  corpus,
  analysis,
  view,
  onViewChange,
  onSettings,
}: {
  corpus: CorpusState;
  analysis: CorpusAnalysis;
  view: ViewId;
  onViewChange: (view: ViewId) => void;
  onSettings: () => void;
}) {
  return (
    <aside className="sidebar">
      <div className="sidebar-drag-zone" />
      <div className="brand">
        <div className="brand-mark">
          <i />
          <i />
          <span />
        </div>
        <div>
          <strong>godream</strong>
          <span>GODREAM</span>
        </div>
      </div>

      <div className="persona-card">
        <Avatar profile={corpus.profile} size="medium" />
        <span className="persona-copy">
          <strong>{corpus.profile.name}</strong>
          <small>{corpus.profile.handle}</small>
        </span>
        <span className="persona-status" />
      </div>

      <nav className="nav-group">
        <p className="sidebar-label">探查</p>
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={`nav-item ${view === item.id ? "is-active" : ""}`}
              onClick={() => onViewChange(item.id)}
            >
              <Icon size={17} strokeWidth={1.8} />
              <span>{item.label}</span>
              <small>{item.hint}</small>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-spacer" />

      <div className="sidebar-config">
        <p className="sidebar-label">应用</p>
        <button className="config-item" onClick={onSettings}>
          <span className="config-icon">
            <Settings size={15} />
          </span>
          <span className="config-copy">
            <strong>设置</strong>
            <small>人物、记忆与语料</small>
          </span>
          <ChevronRight size={14} />
        </button>
      </div>

      <div className="local-card">
        <div>
          <ShieldCheck size={15} />
          <span>本地运行</span>
        </div>
        <p>语料与经验保存在这台电脑</p>
      </div>

    </aside>
  );
}
