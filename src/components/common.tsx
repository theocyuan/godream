import { useEffect, type CSSProperties, type ReactNode } from "react";
import { FileText, X } from "lucide-react";
import type { PersonaProfile, SourceKind, Theme } from "../types";

export const sourceMeta: Record<
  SourceKind,
  { label: string; short: string; className: string }
> = {
  x: { label: "X", short: "X", className: "source-x" },
  jike: { label: "即刻", short: "即", className: "source-jike" },
  notes: { label: "笔记", short: "文", className: "source-notes" },
  codex: { label: "Codex", short: "Cx", className: "source-codex" },
  claude: { label: "Claude Code", short: "Cl", className: "source-claude" },
};

export function SourceBadge({
  source,
  compact = false,
}: {
  source: SourceKind;
  compact?: boolean;
}) {
  const meta = sourceMeta[source];
  return (
    <span className={`source-badge ${meta.className} ${compact ? "is-compact" : ""}`}>
      {source === "notes" ? (
        <FileText size={compact ? 10 : 11} strokeWidth={2.1} />
      ) : (
        <span>{meta.short}</span>
      )}
      {!compact && meta.label}
    </span>
  );
}

export function Avatar({
  profile,
  size = "medium",
}: {
  profile: PersonaProfile;
  size?: "small" | "medium" | "large";
}) {
  return (
    <div className={`avatar avatar-${size}`} aria-hidden="true">
      <span>{profile.avatarText.slice(0, 1)}</span>
      <i />
    </div>
  );
}

export function ThemePill({ theme }: { theme?: Theme }) {
  if (!theme) return null;
  return (
    <span className="theme-pill">
      <i style={{ background: theme.color }} />
      {theme.shortLabel}
    </span>
  );
}

export function ScoreRing({
  value,
  size = 52,
  label,
}: {
  value: number;
  size?: number;
  label?: string;
}) {
  return (
    <div
      className="score-ring"
      style={
        {
          "--score": `${value * 3.6}deg`,
          "--ring-size": `${size}px`,
        } as CSSProperties
      }
      title={label ?? `置信度 ${value}%`}
    >
      <div>
        <strong>{value}</strong>
        <span>%</span>
      </div>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="page-description">{description}</p>
      </div>
      {action && <div className="page-header-action">{action}</div>}
    </header>
  );
}

export function ModalShell({
  title,
  subtitle,
  onClose,
  children,
  wide = false,
  className = "",
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  className?: string;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className={`modal-card ${wide ? "modal-wide" : ""} ${className}`.trim()}
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="modal-header">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="icon-button" onClick={onClose} aria-label="关闭">
            <X size={17} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function InlineEmpty({
  title,
  detail,
  action,
}: {
  title: string;
  detail: string;
  action?: ReactNode;
}) {
  return (
    <div className="inline-empty">
      <span className="empty-orbit">
        <i />
      </span>
      <h3>{title}</h3>
      <p>{detail}</p>
      {action}
    </div>
  );
}
