import type {
  EventDetail,
  EventListItem,
  FormSummary,
  IssueDetail,
  IssueSummary,
  MonitorQueryFilters,
  OverviewMetrics,
  ProjectSummary,
  ReleaseSummary,
  ReplayDetail,
  ReplaySummary,
} from '@monitor/shared';

const API_BASE_URL = 'http://localhost:3001/api';

export type SmtpSettings = {
  projectId?: string;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  to: string;
};

export type SendTestEmailInput = {
  projectId?: string;
  to?: string;
  subject?: string;
  text?: string;
};

export type AlertRuleKey = 'error_spike' | 'form_success_rate_drop' | 'http_failure_spike' | 'api_failure_rate_high';

export type AlertRule = {
  projectId: string;
  ruleKey: AlertRuleKey;
  name: string;
  enabled: boolean;
  windowMinutes: number;
  thresholdCount: number | null;
  thresholdRate: number | null;
  minSamples: number;
  cooldownMinutes: number;
  recipients: string;
  updatedAt: string | null;
};

export type AlertNotification = {
  id: number;
  projectId: string;
  ruleKey: AlertRuleKey;
  ruleName: string;
  status: 'sent' | 'failed';
  notificationType: 'triggered' | 'recovered' | 'ignored';
  lifecycleStatus: 'active' | 'recovered' | 'ignored';
  sentTo: string;
  subject: string;
  body: string;
  messageId: string | null;
  errorMessage: string | null;
  triggerValue: number;
  thresholdValue: number;
  sampleCount: number;
  actionNote: string | null;
  actedBy: string | null;
  resolvedAt: string | null;
  createdAt: string;
};

export type AlertPolicy = {
  projectId: string;
  defaultRecipients: string;
  notifyOnTrigger: boolean;
  notifyOnRecovery: boolean;
  notifyOnIgnore: boolean;
  templateSubject: string;
  templateBody: string;
  updatedAt: string | null;
};

export type AlertSnapshot = {
  projectId: string;
  errorCount: number;
  formSubmits: number;
  formSuccessCount: number;
  formSuccessRate: number;
  apiRequestCount: number;
  apiFailureCount: number;
  apiFailureRate: number;
};

function toQueryString(filters?: MonitorQueryFilters) {
  if (!filters) {
    return '';
  }

  const params = new URLSearchParams();
  if (filters.projectId) params.set('projectId', filters.projectId);
  if (filters.env) params.set('env', filters.env);
  if (filters.release) params.set('release', filters.release);
  if (filters.dateRange) params.set('dateRange', filters.dateRange);
  const query = params.toString();
  return query ? `?${query}` : '';
}

async function request<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

async function requestWithBody<T>(path: string, method: 'POST' | 'PATCH', body: unknown): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    try {
      const data = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(data.message)) {
        throw new Error(data.message.join('，'));
      }
      if (data.message) {
        throw new Error(data.message);
      }
    } catch (error) {
      if (error instanceof Error) {
        throw error;
      }
    }

    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

export function fetchProjects() {
  return request<ProjectSummary[]>('/projects');
}

export function fetchOverview(filters?: MonitorQueryFilters) {
  return request<OverviewMetrics>(`/metrics/overview${toQueryString(filters)}`);
}

export function fetchIssues(filters?: MonitorQueryFilters) {
  return request<IssueSummary[]>(`/issues${toQueryString(filters)}`);
}

export function fetchIssueDetail(id: string) {
  return request<IssueDetail>(`/issues/${encodeURIComponent(id)}`);
}

export function fetchReplays() {
  return request<ReplaySummary[]>('/replays');
}

export function fetchReplaysWithFilters(filters?: MonitorQueryFilters) {
  return request<ReplaySummary[]>(`/replays${toQueryString(filters)}`);
}

export function fetchReplayDetail(id: string) {
  return request<ReplayDetail>(`/replays/${encodeURIComponent(id)}`);
}

export function fetchForms() {
  return request<FormSummary[]>('/forms/overview');
}

export function fetchFormsWithFilters(filters?: MonitorQueryFilters) {
  return request<FormSummary[]>(`/forms/overview${toQueryString(filters)}`);
}

export function fetchEvents() {
  return request<EventListItem[]>('/events');
}

export function fetchEventsWithFilters(filters?: MonitorQueryFilters) {
  return request<EventListItem[]>(`/events${toQueryString(filters)}`);
}

export function fetchEventDetail(id: string) {
  return request<EventDetail>(`/events/${encodeURIComponent(id)}`);
}

export function updateIssue(id: string, input: { status?: 'open' | 'resolved' | 'ignored'; assignee?: string | null }) {
  return fetch(`${API_BASE_URL}/issues/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  }).then(async (response) => {
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    return response.json();
  });
}

export function deleteIssue(id: string) {
  return fetch(`${API_BASE_URL}/issues/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  }).then(async (response) => {
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    return response.json();
  });
}

export function fetchReleases() {
  return request<ReleaseSummary[]>('/releases');
}

export function fetchReleasesWithFilters(filters?: MonitorQueryFilters) {
  return request<ReleaseSummary[]>(`/releases${toQueryString(filters)}`);
}

export function uploadSourceMap(input: {
  projectId?: string;
  version: string;
  dist?: string;
  fileName: string;
  content: string;
}) {
  return fetch(`${API_BASE_URL}/releases/sourcemaps`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
  }).then(async (response) => {
    if (!response.ok) {
      throw new Error(`Request failed: ${response.status}`);
    }

    return response.json();
  });
}

export function fetchSmtpSettings() {
  return request<SmtpSettings>('/settings/smtp');
}

export function fetchProjectSmtpSettings(projectId: string) {
  return request<SmtpSettings>(`/settings/smtp?projectId=${encodeURIComponent(projectId)}`);
}

export function saveSmtpSettings(input: SmtpSettings) {
  return requestWithBody<SmtpSettings>('/settings/smtp', 'PATCH', input);
}

export function saveProjectSmtpSettings(input: SmtpSettings & { projectId: string }) {
  return requestWithBody<SmtpSettings>('/settings/smtp', 'PATCH', input);
}

export function sendTestEmail(input: SendTestEmailInput) {
  return requestWithBody<{
    success: boolean;
    messageId: string;
    accepted: unknown[];
    rejected: unknown[];
    response: string;
  }>('/settings/smtp/test', 'POST', input);
}

export function fetchAlertRules(projectId: string) {
  return request<AlertRule[]>(`/settings/alerts/rules?projectId=${encodeURIComponent(projectId)}`);
}

export function saveAlertRule(input: Omit<AlertRule, 'updatedAt'> & { updatedAt?: string | null }) {
  return requestWithBody<AlertRule>('/settings/alerts/rules', 'PATCH', input);
}

export function fetchAlertNotifications(projectId: string) {
  return request<AlertNotification[]>(`/settings/alerts/notifications?projectId=${encodeURIComponent(projectId)}`);
}

export function fetchAlertSnapshot(projectId: string) {
  return request<AlertSnapshot>(`/settings/alerts/snapshot?projectId=${encodeURIComponent(projectId)}`);
}

export function fetchAlertPolicy(projectId: string) {
  return request<AlertPolicy>(`/settings/alerts/policy?projectId=${encodeURIComponent(projectId)}`);
}

export function saveAlertPolicy(input: Omit<AlertPolicy, 'updatedAt'> & { updatedAt?: string | null }) {
  return requestWithBody<AlertPolicy>('/settings/alerts/policy', 'PATCH', input);
}

export function updateAlertLifecycle(input: {
  projectId?: string;
  ruleKey: AlertRuleKey;
  action: 'recover' | 'ignore';
  note?: string;
  actedBy?: string;
}) {
  return requestWithBody<AlertNotification[]>('/settings/alerts/lifecycle', 'POST', input);
}

export { API_BASE_URL };
