// API domain types. No database client is bundled in the frontend.
export interface User {
  id: string;
  name: string;
  email: string;
  username: string | null;
  displayUsername: string | null;
  emailVerified: boolean;
  image: string | null;
  password: string | null;
  bio: string | null;
  theme: string;
  createdAt: Date;
  updatedAt: Date;
  sessions: Session[];
  accounts: Account[];
  plans: Plan[];
  checkins: Checkin[];
  studyRecords: StudyRecord[];
  aiHistories: AIHistory[];
  memories: UserMemory[];
  conversations: Conversation[];
  planTasks: PlanTask[];
  agentRuns: AgentRun[];
  decisions: AgentDecision[];
  notifications: Notification[];
  schedules: AgentSchedule[];
  todos: Todo[];
  docs: Document[];
  documents: DocumentChunk[];
  knowledgeDocs: KnowledgeDoc[];
  courseSchedules: CourseSchedule[];
  chatMessages: ChatMessage[];
  tokenUsages: TokenUsage[];
}
export interface Session {
  id: string;
  userId: string;
  token: string;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
  updatedAt: Date;
  user: User;
}
export interface Account {
  id: string;
  userId: string;
  providerId: string;
  accountId: string;
  provider: string;
  password: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  createdAt: Date;
  updatedAt: Date;
  user: User;
}
export interface Plan {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  goal: string | null;
  document: string | null;
  tasksSourceHash: string | null;
  tasksSplittingAt: Date | null;
  startDate: Date | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  user: User;
  checkins: Checkin[];
  tasks: PlanTask[];
}
export interface PlanTask {
  id: string;
  planId: string;
  userId: string;
  title: string;
  description: string | null;
  dayNumber: number | null;
  weekNumber: number | null;
  category: string;
  status: string;
  priority: string;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  user: User;
  plan: Plan;
}
export interface Todo {
  id: string;
  userId: string;
  title: string;
  completed: boolean;
  createdAt: Date;
  updatedAt: Date;
  user: User;
}
export interface Checkin {
  id: string;
  userId: string;
  planId: string | null;
  sourceTaskId: string | null;
  content: string;
  hours: number;
  subject: string | null;
  mood: string | null;
  screenshot: string | null;
  checkinDate: Date;
  createdAt: Date;
  updatedAt: Date;
  user: User;
  plan: Plan | null;
}
export interface StudyRecord {
  id: string;
  userId: string;
  date: Date;
  totalMinutes: number;
  subject: string | null;
  checkinId: string | null;
  createdAt: Date;
  user: User;
}
export interface AvatarChange {
  id: string;
  userId: string;
  createdAt: Date;
}
export interface Conversation {
  id: string;
  userId: string;
  title: string;
  createdAt: Date;
  updatedAt: Date;
  user: User;
  messages: ConversationMessage[];
}
export interface ConversationMessage {
  id: string;
  conversationId: string;
  role: string;
  content: string;
  createdAt: Date;
  conversation: Conversation;
}
export interface AgentRun {
  id: string;
  userId: string;
  mode: string;
  goal: string;
  status: string;
  currentStep: number;
  maxSteps: number;
  summary: string | null;
  error: string | null;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  user: User;
  steps: AgentStep[];
  approvals: AgentApproval[];
  toolCalls: AgentToolCall[];
  decisions: AgentDecision[];
}
export interface AgentStep {
  id: string;
  runId: string;
  stepNumber: number;
  kind: string;
  status: string;
  title: string;
  detail: string | null;
  input: unknown | null;
  output: unknown | null;
  error: string | null;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  run: AgentRun;
  approvals: AgentApproval[];
  toolCalls: AgentToolCall[];
}
export interface AgentApproval {
  id: string;
  runId: string;
  stepId: string | null;
  action: string;
  status: string;
  payload: unknown | null;
  decisionReason: string | null;
  decidedAt: Date | null;
  createdAt: Date;
  run: AgentRun;
  step: AgentStep | null;
}
export interface AgentToolCall {
  id: string;
  runId: string;
  stepId: string | null;
  toolName: string;
  status: string;
  idempotencyKey: string | null;
  input: unknown | null;
  output: unknown | null;
  error: string | null;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  run: AgentRun;
  step: AgentStep | null;
}
export interface AgentDecision {
  id: string;
  userId: string;
  runId: string | null;
  type: string;
  reason: string;
  action: unknown;
  status: string;
  feedback: string | null;
  createdAt: Date;
  user: User;
  run: AgentRun | null;
}
export interface UserMemory {
  id: string;
  userId: string;
  type: string;
  content: string;
  embedding: unknown;
  importance: number;
  confidence: number;
  lastUsed: Date | null;
  createdAt: Date;
  user: User;
}
export interface AIHistory {
  id: string;
  userId: string;
  message: string;
  response: string;
  createdAt: Date;
  user: User;
}
export interface Document {
  id: string;
  userId: string;
  title: string;
  content: string;
  createdAt: Date;
  updatedAt: Date;
  user: User;
}
export interface DocumentChunk {
  id: string;
  userId: string;
  sourceName: string;
  sourceType: string;
  chunkIndex: number;
  content: string;
  embedding: unknown;
  createdAt: Date;
  user: User;
}
export interface KnowledgeDoc {
  id: string;
  userId: string;
  sourceName: string;
  sourceType: string;
  content: string;
  createdAt: Date;
  user: User;
}
export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  content: string;
  read: boolean;
  actionUrl: string | null;
  createdAt: Date;
  user: User;
}
export interface AgentSchedule {
  id: string;
  userId: string;
  type: string;
  cron: string;
  enabled: boolean;
  lastRunAt: Date | null;
  nextRunAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  user: User;
}
export interface ChatMessage {
  id: string;
  userId: string | null;
  role: string;
  content: string;
  aiRole: string | null;
  createdAt: Date;
  user: User | null;
}
export interface CourseSchedule {
  id: string;
  userId: string;
  weekday: number;
  courseName: string;
  period: string;
  startTime: string;
  endTime: string;
  classroom: string | null;
  teacher: string | null;
  createdAt: Date;
  updatedAt: Date;
  user: User;
}
export interface PlanTemplate {
  id: string;
  name: string;
  description: string | null;
  goal: string | null;
  document: string | null;
  createdAt: Date;
}
export interface DocumentTemplate {
  id: string;
  title: string;
  content: string;
  createdAt: Date;
}
export interface TokenUsage {
  id: string;
  userId: string;
  surface: string;
  tier: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  createdAt: Date;
  user: User;
}
