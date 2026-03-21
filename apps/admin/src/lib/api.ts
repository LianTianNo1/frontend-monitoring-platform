import type {
  EventDetail,
  EventListItem,
  FormSummary,
  IssueDetail,
  IssueSummary,
  OverviewMetrics,
  ProjectSummary,
  ReleaseSummary,
  ReplaySummary,
} from '@monitor/shared';

const API_BASE_URL = 'http://localhost:3001/api';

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

export function fetchOverview() {
  return request<OverviewMetrics>('/metrics/overview');
}

export function fetchIssues() {
  return request<IssueSummary[]>('/issues');
}

export function fetchIssueDetail(id: string) {
  return request<IssueDetail>(`/issues/${id}`);
}

export function fetchReplays() {
  return request<ReplaySummary[]>('/replays');
}

export function fetchForms() {
  return request<FormSummary[]>('/forms/overview');
}

export function fetchEvents() {
  return request<EventListItem[]>('/events');
}

export function fetchEventDetail(id: string) {
  return request<EventDetail>(`/events/${id}`);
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
