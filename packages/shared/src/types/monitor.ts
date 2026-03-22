export type MonitorEventType =
  | 'js_error'
  | 'promise_error'
  | 'resource_error'
  | 'http'
  | 'http_parse_error'
  | 'xhr'
  | 'performance'
  | 'web_vital'
  | 'route_change'
  | 'page_view'
  | 'user_action'
  | 'form'
  | 'form_field'
  | 'react_error'
  | 'replay_snapshot'
  | 'replay_incremental'
  | 'custom';

export type EventLevel = 'info' | 'warning' | 'error' | 'fatal';

export type MonitorUser = {
  id?: string;
  email?: string;
  username?: string;
  anonymousId?: string;
};

export type ReactComponentFrame = {
  raw: string;
  name: string;
  location?: string;
  source?: string;
};

export type ReactComponentTreeContext = {
  componentStack?: string;
  componentTree?: string[];
  frames?: ReactComponentFrame[];
  rootComponent?: string;
  failedComponent?: string;
  ownerComponent?: string;
  frameCount?: number;
};

export type Breadcrumb = {
  type: string;
  category: string;
  message: string;
  timestamp: number;
  data?: Record<string, unknown>;
};

export type MonitorEvent<TPayload = Record<string, unknown>> = {
  eventId: string;
  appId: string;
  projectId?: string;
  type: MonitorEventType;
  level: EventLevel;
  timestamp: number;
  sessionId: string;
  traceId: string;
  release?: string;
  env?: string;
  url: string;
  user?: MonitorUser;
  tags?: Record<string, string>;
  breadcrumbs?: Breadcrumb[];
  payload: TPayload;
};

export type Envelope = {
  appId: string;
  projectId?: string;
  sentAt: number;
  events: MonitorEvent[];
};

export type ReplaySegment = {
  projectId?: string;
  sessionId: string;
  segmentId: string;
  startedAt: number;
  endedAt: number;
  events: Array<Record<string, unknown>>;
};

export type ProjectSummary = {
  id: string;
  name: string;
  envs: string[];
  sampleRate: number;
  replaySampleRate: number;
};

export type OverviewMetrics = {
  errors24h: number;
  affectedUsers: number;
  replaySessions: number;
  formSuccessRate: number;
  lcpP75: string;
  apiFailureRate: string;
  stabilityTrend: Array<{
    date: string;
    errorCount: number;
    performanceCount: number;
    timeoutCount: number;
  }>;
};

export type IssueSummary = {
  id: string;
  title: string;
  page: string;
  count: number;
  level: 'P1' | 'P2' | 'P3';
  fingerprint: string;
  environment: string;
  browser: string;
  lastSeenAt: string;
  status: 'open' | 'resolved' | 'ignored';
  assignee: string | null;
  isRegression: boolean;
  similarCount: number;
};

export type ReplaySummary = {
  id: string;
  sessionId: string;
  userLabel: string;
  page: string;
  duration: string;
  occurredAt: string;
  highlight: string;
};

export type ReplayDetail = ReplaySummary & {
  events: Array<{
    timestamp: number;
    type: string;
    label: string;
    payload: Record<string, unknown>;
  }>;
};

export type FormSummary = {
  formId: string;
  submits: number;
  successRate: string;
  abandonRate: string;
  topErrorField: string;
};

export type EventListItem = {
  id: string;
  type: MonitorEventType;
  level: EventLevel;
  appId: string;
  sessionId: string;
  release: string | null;
  env: string | null;
  url: string;
  occurredAt: string;
  timestamp: number;
  payloadPreview: string;
};

export type EventDetail = EventListItem & {
  traceId: string;
  user: MonitorUser | null;
  tags: Record<string, string> | null;
  breadcrumbs: Breadcrumb[];
  payload: Record<string, unknown>;
};

export type ReleaseSummary = {
  id: string;
  version: string;
  dist: string | null;
  fileCount: number;
  createdAt: string;
};

export type SourceMappedFrame = {
  functionName: string | null;
  file: string;
  line: number;
  column: number;
  source: string | null;
  originalLine: number | null;
  originalColumn: number | null;
  originalName: string | null;
};

export type IssueDetail = IssueSummary & {
  stack: string | null;
  mappedFrames: SourceMappedFrame[];
  latestEventId: string;
  latestOccurredAt: string;
  samplePayload: Record<string, unknown>;
  breadcrumbs: Breadcrumb[];
  replay: ReplaySummary | null;
  sourceSnippet: Array<{
    lineNumber: number;
    content: string;
    highlight: boolean;
  }>;
  samples: Array<{
    eventId: string;
    occurredAt: string;
    sessionId: string;
    message: string;
  }>;
  relatedEvents: EventListItem[];
  replayAnchors: Array<{
    label: string;
    occurredAt: string;
    timestamp: number;
    type: string;
  }>;
};

export type MonitorQueryFilters = {
  projectId?: string;
  env?: string;
  release?: string;
  dateRange?: '24h' | '7d' | '14d' | '30d';
};

export type PersistedStore = {
  projects: ProjectSummary[];
  events: MonitorEvent[];
  replays: ReplaySegment[];
  forms: Array<
    MonitorEvent<{
      formId: string;
      status: 'submit_success' | 'submit_error';
      duration?: number;
      fields?: string[];
    }>
  >;
};

export type InitOptions = {
  dsn: string;
  appId: string;
  projectId?: string;
  env: string;
  release?: string;
  sampleRate?: number;
  replaySampleRate?: number;
  maxBreadcrumbs?: number;
  user?: MonitorUser;
  tags?: Record<string, string>;
  beforeSend?: (event: MonitorEvent) => MonitorEvent | null;
  beforeReplaySend?: (segment: ReplaySegment) => ReplaySegment | null;
  maskSelector?: string;
  blockSelector?: string;
  enableConsole?: boolean;
  sourceMap?: {
    release: string;
    dist?: string;
  };
};
