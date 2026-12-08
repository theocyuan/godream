import { Command, Search } from "lucide-react";
import type { ViewId } from "../types";

const viewNames: Record<ViewId, string> = {
  overview: "个人语料概览",
  memory: "经验记忆",
  corpus: "语料库",
  ideas: "重要思想",
  workflows: "工作流图谱",
  studio: "内容创作",
};

export function Topbar({
  view,
  isDemo,
  saving,
  onSearch,
}: {
  view: ViewId;
  isDemo: boolean;
  saving: boolean;
  onSearch: () => void;
}) {
  return (
    <header className="topbar">
      <div className="topbar-path">
        <span>godream</span>
        <i>/</i>
        <strong>{viewNames[view]}</strong>
        {isDemo && <span className="demo-chip">示例人物</span>}
      </div>

      <div className="topbar-actions">
        <span className={`save-state ${saving ? "is-saving" : ""}`}>
          <i />
          {saving ? "正在保存" : "已存于本机"}
        </span>
        <button className="search-trigger" onClick={onSearch}>
          <Search size={14} />
          <span>搜索语料</span>
          <kbd>
            <Command size={10} /> K
          </kbd>
        </button>
      </div>
    </header>
  );
}
