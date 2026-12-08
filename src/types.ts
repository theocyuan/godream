export type SourceKind = "x" | "jike" | "notes" | "codex" | "claude";

export type ViewId =
  | "overview"
  | "memory"
  | "corpus"
  | "ideas"
  | "workflows"
  | "studio";

export type SettingsPage = "profile" | "memory" | "corpus" | "data";

export interface PostMetrics {
  likes?: number;
  reposts?: number;
  replies?: number;
}

export interface CorpusPost {
  id: string;
  source: SourceKind;
  text: string;
  createdAt: string;
  title?: string;
  url?: string;
  tags?: string[];
  metrics?: PostMetrics;
  origin?: string;
}

export interface PersonaProfile {
  name: string;
  handle: string;
  bio: string;
  location: string;
  joinedAt: string;
  avatarText: string;
}

export interface CorpusState {
  profile: PersonaProfile;
  posts: CorpusPost[];
  isDemo: boolean;
  importedAt: string;
}

export interface ImportedFile {
  name: string;
  path?: string;
  content: string;
  provider?: SourceKind;
}

export interface Theme {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  score: number;
  postCount: number;
  postIds: string[];
  keywords: string[];
  trend: number;
}

export interface Idea {
  id: string;
  text: string;
  postId: string;
  themeId: string;
  score: number;
  rationale: string;
}

export interface ActionStep {
  title: string;
  detail: string;
}

export interface ActionPlan {
  title: string;
  summary: string;
  whyNow: string;
  confidence: number;
  themeId: string;
  steps: ActionStep[];
  evidenceIds: string[];
  outcome: string;
}

export interface WorkflowStep {
  title: string;
  detail: string;
}

export interface ExtractedWorkflow {
  id: string;
  title: string;
  summary: string;
  steps: WorkflowStep[];
  postId: string;
  maturity: number;
  repeatCount: number;
  tags: string[];
}

export interface CorpusStats {
  posts: number;
  characters: number;
  sources: Record<SourceKind, number>;
  sourceCount: number;
  activeDays: number;
  dateStart: string;
  dateEnd: string;
  avgLength: number;
  engagement: number;
  monthly: { label: string; count: number }[];
  topTags: { label: string; count: number }[];
}

export interface CorpusAnalysis {
  stats: CorpusStats;
  themes: Theme[];
  ideas: Idea[];
  action: ActionPlan;
  workflows: ExtractedWorkflow[];
  postById: Map<string, CorpusPost>;
}

export interface DraftOptions {
  platform: "x" | "jike";
  tone: "observe" | "sharp" | "story";
  length: "short" | "medium" | "long";
}

export type MemoryKind =
  | "workflow"
  | "decision"
  | "pitfall"
  | "preference";

export type MemoryStatus = "pending" | "accepted" | "ignored";

export type MemoryProvider = "codex" | "opencode";

export interface MemoryEvidence {
  sessionId: string;
  source: "codex" | "claude";
  title: string;
  project?: string;
  line?: number;
  role?: "user" | "assistant";
  occurredAt: string;
  quote: string;
}

export interface ExperienceMemory {
  id: string;
  kind: MemoryKind;
  title: string;
  summary: string;
  condition?: string;
  steps: string[];
  status: MemoryStatus;
  evidence: MemoryEvidence[];
  model: string;
  createdAt: string;
  updatedAt: string;
}

export interface MemorySettings {
  autoLearn: boolean;
  provider: MemoryProvider;
  model: string;
  scanDays: 7 | 30;
  prompt: string;
}

export interface MemoryRunRecord {
  at: string;
  processed: number;
  added: number;
  stopped: boolean;
  error?: string;
}

export interface MemorySourceStatus {
  source: "codex" | "claude";
  sessionCount: number;
  lastSessionAt?: string;
}

export interface MemoryState {
  settings: MemorySettings;
  memories: ExperienceMemory[];
  processedCount: number;
  defaultPrompt: string;
  sources: MemorySourceStatus[];
  lastRun?: MemoryRunRecord;
  progress?: {
    phase: "scanning" | "extracting";
    processed: number;
    added: number;
  };
}

export interface MemoryProviderStatus {
  id: MemoryProvider;
  available: boolean;
  models: string[];
  note: string;
}
