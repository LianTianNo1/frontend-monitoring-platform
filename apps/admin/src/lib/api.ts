import type {
  EventListItem,
  FormSummary,
  IssueSummary,
  OverviewMetrics,
  ProjectSummary,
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

export function fetchReplays() {
  return request<ReplaySummary[]>('/replays');
}

export function fetchForms() {
  return request<FormSummary[]>('/forms/overview');
}

export function fetchEvents() {
  return request<EventListItem[]>('/events');
}

export { API_BASE_URL };
