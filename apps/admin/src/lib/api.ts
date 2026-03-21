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

function toQueryString(filters?: MonitorQueryFilters) {
  if (!filters) {
    return '';
  }

  const params = new URLSearchParams();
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

export function fetchReplayDetail(id: string) {
  return request<ReplayDetail>(`/replays/${encodeURIComponent(id)}`);
}

export function fetchForms() {
  return request<FormSummary[]>('/forms/overview');
}

export function fetchEvents() {
  return request<EventListItem[]>('/events');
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

export function uploadSourceMap(input: {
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

export { API_BASE_URL };
