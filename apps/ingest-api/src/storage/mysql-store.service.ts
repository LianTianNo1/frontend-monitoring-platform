import { Injectable, OnModuleInit } from '@nestjs/common';
declare const require: (name: string) => any;
declare const process: {
  env: Record<string, string | undefined>;
};

const mysql = require('mysql2/promise') as {
  createPool: (config: Record<string, unknown>) => Pool;
};
const { SourceMapConsumer } = require('source-map-js') as {
  SourceMapConsumer: {
    new (map: Record<string, unknown>): {
      originalPositionFor(input: { line: number; column: number }): {
        source: string | null;
        line: number | null;
        column: number | null;
        name: string | null;
      };
      sourceContentFor(source: string, returnNullOnMissing?: boolean): string | null;
      destroy(): void;
    };
  };
};

type RowDataPacket = Record<string, unknown>;

type Pool = {
  execute: (sql: string, values?: unknown[]) => Promise<[unknown, unknown]>;
  query: (sql: string) => Promise<[unknown, unknown]>;
};

import type {
  Envelope,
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
  ReplaySegment,
  ReplaySummary,
  SourceMappedFrame,
} from '@monitor/shared';
import {
  projects as mockProjects,
} from '../mock-data';

type CountRow = RowDataPacket & { count: number };

type EventRow = RowDataPacket & {
  event_id: string;
  app_id: string;
  project_id: string | null;
  type: string;
  level: string;
  timestamp: string;
  session_id: string;
  trace_id: string;
  release_name: string | null;
  env_name: string | null;
  url: string;
  user_json: string | null;
  tags_json: string | null;
  breadcrumbs_json: string | null;
  payload_json: string;
};

function parseJsonValue<T>(value: unknown, fallback: T): T {
  if (value == null) {
    return fallback;
  }

  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as T;
    } catch {
      return fallback;
    }
  }

  if (typeof value === 'object') {
    return value as T;
  }

  return fallback;
}

function parseStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item));
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) {
      return [];
    }

    if (trimmed.startsWith('[')) {
      return parseJsonValue<string[]>(trimmed, []);
    }

    return trimmed
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [];
}

function formatDateTime(value: string | Date) {
  const date = value instanceof Date ? value : new Date(value);
  const pad = (input: number) => String(input).padStart(2, '0');
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function parseBrowserName(userAgent: string) {
  if (!userAgent) {
    return 'Unknown Browser';
  }

  const rules: Array<[RegExp, string]> = [
    [/edg\/(\d+)/i, 'Edge'],
    [/chrome\/(\d+)/i, 'Chrome'],
    [/firefox\/(\d+)/i, 'Firefox'],
    [/version\/(\d+).+safari/i, 'Safari'],
  ];

  for (const [pattern, name] of rules) {
    const match = userAgent.match(pattern);
    if (match) {
      return `${name} ${match[1]}`;
    }
  }

  return 'Unknown Browser';
}

function getEventAnonymousId(row: EventRow) {
  const user = parseJsonValue<Record<string, unknown> | null>(row.user_json, null);
  if (user && typeof user === 'object') {
    const userId = user.id;
    const anonymousId = user.anonymousId;
    const email = user.email;
    const username = user.username;
    if (typeof userId === 'string' && userId) return userId;
    if (typeof anonymousId === 'string' && anonymousId) return anonymousId;
    if (typeof email === 'string' && email) return email;
    if (typeof username === 'string' && username) return username;
  }

  return row.session_id;
}

function getBrowserFromRow(row: EventRow) {
  const tags = parseJsonValue<Record<string, unknown> | null>(row.tags_json, null);
  const userAgent = tags && typeof tags.browserUserAgent === 'string' ? tags.browserUserAgent : '';
  return parseBrowserName(userAgent);
}

type ReplayRow = RowDataPacket & {
  segment_id: string;
  session_id: string;
  project_id: string | null;
  started_at: string;
  ended_at: string;
  events_json: string;
};

type FormRow = RowDataPacket & {
  form_id: string;
  status: 'submit_success' | 'submit_error';
  fields_json: string | null;
};

type ReleaseRow = RowDataPacket & {
  id: number;
  project_id: string | null;
  version: string;
  dist: string | null;
  file_name: string;
  content: string;
  file_count: number;
  created_at: string;
};

type IssueMetaRow = RowDataPacket & {
  fingerprint: string;
  status: 'open' | 'resolved' | 'ignored';
  assignee: string | null;
  updated_at: string;
};

type SmtpSettingsRow = RowDataPacket & {
  id: number;
  project_id: string | null;
  host: string;
  port: number;
  secure: number | boolean;
  username: string;
  password: string;
  from_email: string;
  to_email: string;
  updated_at: string;
};

export type SmtpSettingsRecord = {
  projectId: string;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  to: string;
  updatedAt: string | null;
};

type AlertRuleRow = RowDataPacket & {
  id: number;
  project_id: string | null;
  rule_key: string;
  name: string;
  enabled: number | boolean;
  window_minutes: number;
  threshold_count: number | null;
  threshold_rate: number | null;
  min_samples: number;
  cooldown_minutes: number;
  recipients: string | null;
  created_at: string;
  updated_at: string;
};

type AlertNotificationRow = RowDataPacket & {
  id: number;
  project_id: string | null;
  rule_key: string;
  rule_name: string;
  status: string;
  notification_type: string | null;
  lifecycle_status: string | null;
  sent_to: string | null;
  subject: string;
  body: string;
  message_id: string | null;
  error_message: string | null;
  trigger_value: number;
  threshold_value: number;
  sample_count: number;
  action_note: string | null;
  acted_by: string | null;
  resolved_at: string | null;
  created_at: string;
};

type AlertPolicyRow = RowDataPacket & {
  id: number;
  project_id: string | null;
  default_recipients: string | null;
  notify_on_trigger: number | boolean;
  notify_on_recovery: number | boolean;
  notify_on_ignore: number | boolean;
  template_subject: string | null;
  template_body: string | null;
  updated_at: string;
};

export type AlertRuleKey = 'error_spike' | 'form_success_rate_drop' | 'http_failure_spike' | 'api_failure_rate_high';

export type AlertRuleRecord = {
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

export type AlertNotificationRecord = {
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

export type AlertNotificationDetailRecord = AlertNotificationRecord & {
  projectName: string | null;
  recipients: string[];
  smtpConfigured: boolean;
};

export type AlertPolicyRecord = {
  projectId: string;
  defaultRecipients: string;
  notifyOnTrigger: boolean;
  notifyOnRecovery: boolean;
  notifyOnIgnore: boolean;
  templateSubject: string;
  templateBody: string;
  updatedAt: string | null;
};

export type AlertTemplateRecord = {
  projectId: string;
  subject: string;
  body: string;
  variables: string[];
  updatedAt: string | null;
};

export type AlertEvaluationSnapshot = {
  projectId: string;
  errorCount: number;
  formSubmits: number;
  formSuccessCount: number;
  formSuccessRate: number;
  apiRequestCount: number;
  apiFailureCount: number;
  apiFailureRate: number;
};

const DEFAULT_PROJECT_ID = 'project_web_store';

const DEFAULT_ALERT_RULES: Record<AlertRuleKey, Omit<AlertRuleRecord, 'projectId' | 'updatedAt'>> = {
  error_spike: {
    ruleKey: 'error_spike',
    name: '高频错误告警',
    enabled: true,
    windowMinutes: 10,
    thresholdCount: 20,
    thresholdRate: null,
    minSamples: 0,
    cooldownMinutes: 30,
    recipients: '',
  },
  form_success_rate_drop: {
    ruleKey: 'form_success_rate_drop',
    name: '表单成功率异常',
    enabled: true,
    windowMinutes: 30,
    thresholdCount: null,
    thresholdRate: 0.8,
    minSamples: 20,
    cooldownMinutes: 60,
    recipients: '',
  },
  http_failure_spike: {
    ruleKey: 'http_failure_spike',
    name: '接口失败数激增',
    enabled: true,
    windowMinutes: 10,
    thresholdCount: 15,
    thresholdRate: null,
    minSamples: 0,
    cooldownMinutes: 20,
    recipients: '',
  },
  api_failure_rate_high: {
    ruleKey: 'api_failure_rate_high',
    name: '接口失败率过高',
    enabled: true,
    windowMinutes: 15,
    thresholdCount: null,
    thresholdRate: 0.2,
    minSamples: 20,
    cooldownMinutes: 30,
    recipients: '',
  },
};

const DEFAULT_ALERT_POLICY: Omit<AlertPolicyRecord, 'projectId' | 'updatedAt'> = {
  defaultRecipients: '',
  notifyOnTrigger: true,
  notifyOnRecovery: true,
  notifyOnIgnore: false,
  templateSubject: '[Monitor告警][{{projectId}}][{{notificationType}}] {{ruleName}}',
  templateBody: [
    '项目：{{projectId}}',
    '规则：{{ruleName}}',
    '通知类型：{{notificationType}}',
    '触发值：{{triggerValue}}',
    '阈值：{{thresholdValue}}',
    '样本量：{{sampleCount}}',
    '最近错误数：{{errorCount}}',
    '表单成功率：{{formSuccessRatePct}}%',
    '接口失败率：{{apiFailureRatePct}}%',
    '详情：{{details}}',
    '备注：{{actionNote}}',
    '时间：{{timestamp}}',
  ].join('\n'),
};

const dbConfig = {
  host: process.env.MONITOR_DB_HOST ?? '127.0.0.1',
  port: Number(process.env.MONITOR_DB_PORT ?? '3306'),
  database: process.env.MONITOR_DB_NAME ?? 'monit',
  user: process.env.MONITOR_DB_USER ?? 'lang',
  password: process.env.MONITOR_DB_PASSWORD ?? 'lang',
  connectionLimit: 10,
};

@Injectable()
export class MysqlStoreService implements OnModuleInit {
  private pool!: Pool;

  async onModuleInit() {
    this.pool = mysql.createPool(dbConfig);
    await this.ensureTables();
    await this.seedProjects();
  }

  async appendEnvelope(envelope: Envelope) {
    for (const event of envelope.events) {
      await this.pool.execute(
        `INSERT INTO monitor_events (
          event_id, app_id, project_id, type, level, timestamp, session_id, trace_id,
          release_name, env_name, url, user_json, tags_json, breadcrumbs_json, payload_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          event.eventId,
          event.appId,
          event.projectId ?? envelope.projectId ?? envelope.appId,
          event.type,
          event.level,
          new Date(event.timestamp),
          event.sessionId,
          event.traceId,
          event.release ?? null,
          event.env ?? null,
          event.url,
          event.user ? JSON.stringify(event.user) : null,
          event.tags ? JSON.stringify(event.tags) : null,
          event.breadcrumbs ? JSON.stringify(event.breadcrumbs) : null,
          JSON.stringify(event.payload),
        ],
      );
    }
  }

  async appendReplay(segment: ReplaySegment) {
    await this.pool.execute(
      `INSERT INTO monitor_replays (segment_id, session_id, project_id, started_at, ended_at, events_json)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        segment.segmentId,
        segment.sessionId,
        segment.projectId ?? null,
        new Date(segment.startedAt),
        new Date(segment.endedAt),
        JSON.stringify(segment.events),
      ],
    );
  }

  async getSmtpSettings(projectId: string): Promise<SmtpSettingsRecord> {
    const [result] = await this.pool.execute(
      `SELECT id, project_id, host, port, secure, username, password, from_email, to_email, updated_at
       FROM monitor_smtp_settings
       WHERE project_id = ?
       LIMIT 1`,
      [projectId],
    );
    const rows = result as SmtpSettingsRow[];
    const row = rows[0];

    if (!row) {
      return {
        projectId,
        host: '',
        port: 587,
        secure: false,
        user: '',
        pass: '',
        from: '',
        to: '',
        updatedAt: null,
      };
    }

    return {
      projectId: row.project_id ?? projectId,
      host: row.host,
      port: Number(row.port),
      secure: Boolean(row.secure),
      user: row.username,
      pass: row.password,
      from: row.from_email,
      to: row.to_email,
      updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
    };
  }

  async getResolvedSmtpSettings(projectId: string): Promise<SmtpSettingsRecord> {
    const current = await this.getSmtpSettings(projectId);
    if (current.host && current.user && current.pass && current.from && current.to) {
      return current;
    }

    if (projectId === DEFAULT_PROJECT_ID) {
      return current;
    }

    const fallback = await this.getSmtpSettings(DEFAULT_PROJECT_ID);
    return {
      ...fallback,
      projectId,
    };
  }

  async upsertSmtpSettings(input: Omit<SmtpSettingsRecord, 'updatedAt'>): Promise<SmtpSettingsRecord> {
    await this.pool.execute(
      `INSERT INTO monitor_smtp_settings (project_id, host, port, secure, username, password, from_email, to_email)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
          host = VALUES(host),
          port = VALUES(port),
          secure = VALUES(secure),
          username = VALUES(username),
          password = VALUES(password),
          from_email = VALUES(from_email),
          to_email = VALUES(to_email),
          updated_at = CURRENT_TIMESTAMP`,
      [input.projectId, input.host, input.port, input.secure ? 1 : 0, input.user, input.pass, input.from, input.to],
    );

    return this.getSmtpSettings(input.projectId);
  }

  async getAlertRules(projectId: string): Promise<AlertRuleRecord[]> {
    await this.ensureDefaultAlertRules(projectId);
    const [result] = await this.pool.execute(
      `SELECT project_id, rule_key, name, enabled, window_minutes, threshold_count, threshold_rate, min_samples, cooldown_minutes, recipients, updated_at
       FROM monitor_alert_rules
       WHERE project_id = ?
       ORDER BY rule_key ASC`,
      [projectId],
    );

    const rows = result as AlertRuleRow[];
    return rows.map((row) => this.mapAlertRuleRow(row, projectId));
  }

  async getAlertPolicy(projectId: string): Promise<AlertPolicyRecord> {
    await this.ensureDefaultAlertPolicy(projectId);
    const [result] = await this.pool.execute(
      `SELECT project_id, default_recipients, notify_on_trigger, notify_on_recovery, notify_on_ignore, template_subject, template_body, updated_at
       FROM monitor_alert_policies
       WHERE project_id = ?
       LIMIT 1`,
      [projectId],
    );

    const rows = result as AlertPolicyRow[];
    const row = rows[0];
    return this.mapAlertPolicyRow(row, projectId);
  }

  async upsertAlertPolicy(input: AlertPolicyRecord): Promise<AlertPolicyRecord> {
    await this.pool.execute(
      `INSERT INTO monitor_alert_policies (
         project_id, default_recipients, notify_on_trigger, notify_on_recovery, notify_on_ignore, template_subject, template_body
       ) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         default_recipients = VALUES(default_recipients),
         notify_on_trigger = VALUES(notify_on_trigger),
         notify_on_recovery = VALUES(notify_on_recovery),
         notify_on_ignore = VALUES(notify_on_ignore),
         template_subject = VALUES(template_subject),
         template_body = VALUES(template_body),
         updated_at = CURRENT_TIMESTAMP`,
      [
        input.projectId,
        input.defaultRecipients,
        input.notifyOnTrigger ? 1 : 0,
        input.notifyOnRecovery ? 1 : 0,
        input.notifyOnIgnore ? 1 : 0,
        input.templateSubject,
        input.templateBody,
      ],
    );

    return this.getAlertPolicy(input.projectId);
  }

  async upsertAlertRule(input: AlertRuleRecord): Promise<AlertRuleRecord> {
    await this.pool.execute(
      `INSERT INTO monitor_alert_rules (
         project_id, rule_key, name, enabled, window_minutes, threshold_count, threshold_rate, min_samples, cooldown_minutes, recipients
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         name = VALUES(name),
         enabled = VALUES(enabled),
         window_minutes = VALUES(window_minutes),
         threshold_count = VALUES(threshold_count),
         threshold_rate = VALUES(threshold_rate),
         min_samples = VALUES(min_samples),
         cooldown_minutes = VALUES(cooldown_minutes),
         recipients = VALUES(recipients),
         updated_at = CURRENT_TIMESTAMP`,
      [
        input.projectId,
        input.ruleKey,
        input.name,
        input.enabled ? 1 : 0,
        input.windowMinutes,
        input.thresholdCount,
        input.thresholdRate,
        input.minSamples,
        input.cooldownMinutes,
        input.recipients,
      ],
    );

    const [result] = await this.pool.execute(
      `SELECT project_id, rule_key, name, enabled, window_minutes, threshold_count, threshold_rate, min_samples, cooldown_minutes, recipients, updated_at
       FROM monitor_alert_rules
       WHERE project_id = ? AND rule_key = ?
       LIMIT 1`,
      [input.projectId, input.ruleKey],
    );
    const rows = result as AlertRuleRow[];
    return this.mapAlertRuleRow(rows[0], input.projectId);
  }

  async listAlertNotifications(projectId: string, limit = 100): Promise<AlertNotificationRecord[]> {
    const [result] = await this.pool.execute(
      `SELECT id, project_id, rule_key, rule_name, status, notification_type, lifecycle_status, sent_to, subject, body, message_id, error_message, trigger_value, threshold_value, sample_count, action_note, acted_by, resolved_at, created_at
        FROM monitor_alert_notifications
        WHERE project_id = ?
        ORDER BY created_at DESC
        LIMIT ${this.toSafeLimit(limit)}`,
      [projectId],
    );

    const rows = result as AlertNotificationRow[];
    return rows.map((row) => this.mapAlertNotificationRow(row, projectId));
  }

  async getAlertNotificationById(projectId: string, notificationId: number): Promise<AlertNotificationDetailRecord | null> {
    const [result] = await this.pool.execute(
      `SELECT n.id, n.project_id, n.rule_key, n.rule_name, n.status, n.notification_type, n.lifecycle_status, n.sent_to, n.subject, n.body, n.message_id, n.error_message, n.trigger_value, n.threshold_value, n.sample_count, n.action_note, n.acted_by, n.resolved_at, n.created_at,
              p.name AS project_name,
              s.host AS smtp_host,
              s.username AS smtp_username,
              s.password AS smtp_password,
              s.from_email AS smtp_from,
              s.to_email AS smtp_to
       FROM monitor_alert_notifications n
       LEFT JOIN monitor_projects p ON p.id = n.project_id
       LEFT JOIN monitor_smtp_settings s ON s.project_id = n.project_id
       WHERE n.project_id = ? AND n.id = ?
       LIMIT 1`,
      [projectId, notificationId],
    );

    const rows = result as Array<AlertNotificationRow & {
      project_name: string | null;
      smtp_host: string | null;
      smtp_username: string | null;
      smtp_password: string | null;
      smtp_from: string | null;
      smtp_to: string | null;
    }>;
    const row = rows[0];
    if (!row) {
      return null;
    }

    const base = this.mapAlertNotificationRow(row, projectId);
    return {
      ...base,
      projectName: row.project_name ? String(row.project_name) : null,
      recipients: parseStringArray(row.sent_to),
      smtpConfigured: Boolean(row.smtp_host && row.smtp_username && row.smtp_password && row.smtp_from && row.smtp_to),
    };
  }

  async recordAlertNotification(input: {
    projectId: string;
    ruleKey: AlertRuleKey;
    ruleName: string;
    status: 'sent' | 'failed';
    notificationType?: 'triggered' | 'recovered' | 'ignored';
    lifecycleStatus?: 'active' | 'recovered' | 'ignored';
    sentTo: string;
    subject: string;
    body: string;
    messageId?: string | null;
    errorMessage?: string | null;
    triggerValue: number;
    thresholdValue: number;
    sampleCount: number;
    actionNote?: string | null;
    actedBy?: string | null;
    resolvedAt?: string | null;
  }) {
    await this.pool.execute(
      `INSERT INTO monitor_alert_notifications (
         project_id, rule_key, rule_name, status, notification_type, lifecycle_status, sent_to, subject, body, message_id, error_message, trigger_value, threshold_value, sample_count, action_note, acted_by, resolved_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.projectId,
        input.ruleKey,
        input.ruleName,
        input.status,
        input.notificationType ?? 'triggered',
        input.lifecycleStatus ?? 'active',
        input.sentTo,
        input.subject,
        input.body,
        input.messageId ?? null,
        input.errorMessage ?? null,
        input.triggerValue,
        input.thresholdValue,
        input.sampleCount,
        input.actionNote ?? null,
        input.actedBy ?? null,
        input.resolvedAt ? new Date(input.resolvedAt) : null,
      ],
    );
  }

  async getLatestAlertNotification(projectId: string, ruleKey: AlertRuleKey) {
    const [result] = await this.pool.execute(
      `SELECT id, project_id, rule_key, rule_name, status, notification_type, lifecycle_status, sent_to, subject, body, message_id, error_message, trigger_value, threshold_value, sample_count, action_note, acted_by, resolved_at, created_at
       FROM monitor_alert_notifications
        WHERE project_id = ? AND rule_key = ?
        ORDER BY created_at DESC
        LIMIT 1`,
      [projectId, ruleKey],
    );

    const rows = result as AlertNotificationRow[];
    const row = rows[0];
    if (!row) {
      return null;
    }

    return this.mapAlertNotificationRow(row, projectId);
  }

  async getActiveAlertNotification(projectId: string, ruleKey: AlertRuleKey) {
    const [result] = await this.pool.execute(
      `SELECT id, project_id, rule_key, rule_name, status, notification_type, lifecycle_status, sent_to, subject, body, message_id, error_message, trigger_value, threshold_value, sample_count, action_note, acted_by, resolved_at, created_at
       FROM monitor_alert_notifications
       WHERE project_id = ? AND rule_key = ? AND lifecycle_status = 'active'
       ORDER BY created_at DESC
       LIMIT 1`,
      [projectId, ruleKey],
    );

    const rows = result as AlertNotificationRow[];
    const row = rows[0];
    return row ? this.mapAlertNotificationRow(row, projectId) : null;
  }

  async updateAlertNotificationLifecycle(input: {
    notificationId: number;
    lifecycleStatus: 'active' | 'recovered' | 'ignored';
    actionNote?: string | null;
    actedBy?: string | null;
    resolvedAt?: string | null;
  }) {
    await this.pool.execute(
      `UPDATE monitor_alert_notifications
       SET lifecycle_status = ?,
           action_note = ?,
           acted_by = ?,
           resolved_at = ?
       WHERE id = ?`,
      [
        input.lifecycleStatus,
        input.actionNote ?? null,
        input.actedBy ?? null,
        input.resolvedAt ? new Date(input.resolvedAt) : null,
        input.notificationId,
      ],
    );
  }

  async getAlertEvaluationSnapshot(projectId: string): Promise<AlertEvaluationSnapshot> {
    const [errorResult] = await this.pool.execute(
      `SELECT COUNT(*) AS count
       FROM monitor_events
       WHERE project_id = ? AND level = 'error' AND timestamp >= DATE_SUB(NOW(), INTERVAL 10 MINUTE)`,
      [projectId],
    );
    const [formResult] = await this.pool.execute(
      `SELECT
         COUNT(*) AS total_count,
         SUM(CASE WHEN JSON_UNQUOTE(JSON_EXTRACT(payload_json, '$.status')) = 'submit_success' THEN 1 ELSE 0 END) AS success_count
       FROM monitor_events
       WHERE project_id = ? AND type = 'form' AND timestamp >= DATE_SUB(NOW(), INTERVAL 30 MINUTE)`,
      [projectId],
    );
    const [httpResult] = await this.pool.execute(
      `SELECT COUNT(*) AS total_count,
              SUM(CASE WHEN level IN ('warning', 'error', 'fatal') THEN 1 ELSE 0 END) AS failed_count
       FROM monitor_events
       WHERE project_id = ? AND type IN ('http', 'xhr') AND timestamp >= DATE_SUB(NOW(), INTERVAL 15 MINUTE)`,
      [projectId],
    );

    const errorRows = errorResult as CountRow[];
    const formRows = formResult as Array<RowDataPacket & { total_count: number; success_count: number }>;
    const httpRows = httpResult as Array<RowDataPacket & { total_count: number; failed_count: number }>;
    const total = Number(formRows[0]?.total_count ?? 0);
    const success = Number(formRows[0]?.success_count ?? 0);
    const httpTotal = Number(httpRows[0]?.total_count ?? 0);
    const httpFailed = Number(httpRows[0]?.failed_count ?? 0);

    return {
      projectId,
      errorCount: Number(errorRows[0]?.count ?? 0),
      formSubmits: total,
      formSuccessCount: success,
      formSuccessRate: total ? success / total : 1,
      apiRequestCount: httpTotal,
      apiFailureCount: httpFailed,
      apiFailureRate: httpTotal ? httpFailed / httpTotal : 0,
    };
  }

  async getProjectName(projectId: string): Promise<string | null> {
    const [result] = await this.pool.execute(
      'SELECT name FROM monitor_projects WHERE id = ? LIMIT 1',
      [projectId],
    );
    const rows = result as Array<RowDataPacket & { name: string }>;
    return rows[0]?.name ? String(rows[0].name) : null;
  }

  async getProjects(): Promise<ProjectSummary[]> {
    const [result] = await this.pool.query(
      'SELECT id, name, envs_json, sample_rate, replay_sample_rate FROM monitor_projects ORDER BY id ASC',
    );
    const rows = result as RowDataPacket[];

    if (!rows.length) {
      return [];
    }

    return rows.map((row: RowDataPacket) => ({
      id: String(row.id),
      name: String(row.name),
      envs: parseStringArray(row.envs_json),
      sampleRate: Number(row.sample_rate),
      replaySampleRate: Number(row.replay_sample_rate),
    }));
  }

  async getOverview(): Promise<OverviewMetrics> {
    return this.getOverviewWithFilters({});
  }

  async getOverviewWithFilters(filters: MonitorQueryFilters): Promise<OverviewMetrics> {
    const whereClause = this.buildEventWhereClause(filters);
    const [errorResult] = await this.pool.query(
      `SELECT COUNT(*) AS count FROM monitor_events ${whereClause} ${whereClause ? 'AND' : 'WHERE'} level = 'error'`,
    );
    const [userResult] = await this.pool.query(
      `SELECT COUNT(DISTINCT COALESCE(
        JSON_UNQUOTE(JSON_EXTRACT(user_json, '$.id')),
        JSON_UNQUOTE(JSON_EXTRACT(user_json, '$.anonymousId')),
        JSON_UNQUOTE(JSON_EXTRACT(user_json, '$.email')),
        JSON_UNQUOTE(JSON_EXTRACT(user_json, '$.username')),
        session_id
      )) AS count FROM monitor_events ${whereClause}`,
    );
    const replayProjectCondition = filters.projectId ? `WHERE project_id = ${this.escape(filters.projectId)}` : '';
    const [replayResult] = await this.pool.query(
      `SELECT COUNT(*) AS count FROM monitor_replays ${replayProjectCondition}`,
    );
    const [formResult] = await this.pool.query(
      `SELECT COUNT(*) AS count FROM monitor_events ${whereClause} ${whereClause ? 'AND' : 'WHERE'} type = 'form'`,
    );
    const [successResult] = await this.pool.query(
      `SELECT COUNT(*) AS count FROM monitor_events ${whereClause} ${whereClause ? 'AND' : 'WHERE'} type = 'form' AND JSON_UNQUOTE(JSON_EXTRACT(payload_json, '$.status')) = 'submit_success'`,
    );
    const trendWhereClause = this.buildEventWhereClause({
      ...filters,
      dateRange: filters.dateRange ?? '7d',
    });
    const [trendResult] = await this.pool.query(`
      SELECT
        DATE(timestamp) AS day_bucket,
        SUM(CASE WHEN type = 'js_error' THEN 1 ELSE 0 END) AS error_count,
        SUM(CASE WHEN type = 'performance' THEN 1 ELSE 0 END) AS performance_count,
        SUM(CASE WHEN type IN ('http', 'xhr') AND level IN ('warning', 'error') THEN 1 ELSE 0 END) AS timeout_count
      FROM monitor_events
      ${trendWhereClause}
      GROUP BY DATE(timestamp)
      ORDER BY DATE(timestamp) ASC
    `);
    const [lcpResult] = await this.pool.query(`
      SELECT payload_json
      FROM monitor_events
      ${whereClause} ${whereClause ? 'AND' : 'WHERE'} type = 'performance' AND JSON_UNQUOTE(JSON_EXTRACT(payload_json, '$.name')) IN ('largest-contentful-paint', 'LCP')
      ORDER BY timestamp DESC
      LIMIT 200
    `);
    const [httpResult] = await this.pool.query(`
      SELECT COUNT(*) AS total_count,
             SUM(CASE WHEN level IN ('warning', 'error') THEN 1 ELSE 0 END) AS failed_count
      FROM monitor_events
      ${whereClause} ${whereClause ? 'AND' : 'WHERE'} type IN ('http', 'xhr')
    `);

    const errorRows = errorResult as CountRow[];
    const userRows = userResult as CountRow[];
    const replayRows = replayResult as CountRow[];
    const formRows = formResult as CountRow[];
    const successRows = successResult as CountRow[];
    const trendRows = trendResult as Array<RowDataPacket & {
      day_bucket: string;
      error_count: number;
      performance_count: number;
      timeout_count: number;
    }>;
    const lcpRows = lcpResult as Array<RowDataPacket & { payload_json: unknown }>;
    const httpRows = httpResult as Array<RowDataPacket & { total_count: number; failed_count: number }>;

    const formCount = Number(formRows[0]?.count ?? 0);
    const successCount = Number(successRows[0]?.count ?? 0);
    const lcpValues = lcpRows
      .map((row) => parseJsonValue<Record<string, unknown>>(row.payload_json, {}))
      .map((payload) => Number(payload.duration ?? payload.value ?? 0))
      .filter((value) => Number.isFinite(value) && value > 0)
      .sort((a, b) => a - b);
    const lcpP75 = lcpValues.length ? lcpValues[Math.min(lcpValues.length - 1, Math.floor(lcpValues.length * 0.75))] : 0;
    const totalHttp = Number(httpRows[0]?.total_count ?? 0);
    const failedHttp = Number(httpRows[0]?.failed_count ?? 0);

    return {
      errors24h: Number(errorRows[0]?.count ?? 0),
      affectedUsers: Number(userRows[0]?.count ?? 0),
      replaySessions: Number(replayRows[0]?.count ?? 0),
      formSuccessRate: formCount ? successCount / formCount : 0,
      lcpP75: `${(lcpP75 / 1000).toFixed(1)}s`,
      apiFailureRate: `${totalHttp ? ((failedHttp / totalHttp) * 100).toFixed(1) : '0.0'}%`,
      stabilityTrend: trendRows.map((row) => ({
        date: new Date(row.day_bucket).toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' }).replace('/', '-'),
        errorCount: Number(row.error_count ?? 0),
        performanceCount: Number(row.performance_count ?? 0),
        timeoutCount: Number(row.timeout_count ?? 0),
      })),
    };
  }

  async getIssues(): Promise<IssueSummary[]> {
    return this.getIssuesWithFilters({});
  }

  async getIssuesWithFilters(filters: MonitorQueryFilters): Promise<IssueSummary[]> {
    const whereClause = this.buildEventWhereClause(filters);
    const [result] = await this.pool.query(
      `SELECT * FROM monitor_events ${whereClause} ${whereClause ? 'AND' : 'WHERE'} type = 'js_error' ORDER BY timestamp DESC LIMIT 300`,
    );
    const rows = result as EventRow[];

    if (!rows.length) {
      return [];
    }

    const grouped = new Map<string, IssueSummary>();
    const groupedCounts = new Map<string, number>();
    for (const row of rows) {
      const payload = parseJsonValue<{ message?: string }>(row.payload_json, {});
      const title = payload.message ?? 'Unknown Error';
      const key = this.buildFingerprint(title, row.url);
      const existing = grouped.get(key);
      groupedCounts.set(key, (groupedCounts.get(key) ?? 0) + 1);

      if (existing) {
        existing.count += 1;
        existing.lastSeenAt = formatDateTime(String(row.timestamp));
        continue;
      }

      grouped.set(key, {
        id: key,
        title,
        page: this.toPathname(row.url),
        count: 1,
        level: 'P1',
        fingerprint: key,
        environment: row.env_name ?? 'prod',
        browser: getBrowserFromRow(row),
        lastSeenAt: formatDateTime(String(row.timestamp)),
        status: 'open',
        assignee: null,
        isRegression: false,
        similarCount: 0,
      });
    }

    const metas = await this.getIssueMetas([...grouped.keys()]);
    return [...grouped.values()].map((issue) => {
      const meta = metas.get(issue.fingerprint);
      return {
        ...issue,
        status: meta?.status ?? 'open',
        assignee: meta?.assignee ?? null,
        isRegression: meta ? meta.status === 'resolved' && new Date(issue.lastSeenAt).getTime() > new Date(meta.updated_at).getTime() : false,
        similarCount: Math.max(0, (groupedCounts.get(issue.fingerprint) ?? 1) - 1),
      };
    });
  }

  async getIssueDetail(issueId: string): Promise<IssueDetail | null> {
    const [result] = await this.pool.query(
      "SELECT * FROM monitor_events WHERE type = 'js_error' ORDER BY timestamp DESC LIMIT 500",
    );
    const rows = result as EventRow[];
    const row = rows.find((item) => {
      const payload = parseJsonValue<Record<string, unknown>>(item.payload_json, {});
      const message = typeof payload.message === 'string' ? payload.message : 'Unknown Error';
      return this.buildFingerprint(message, item.url) === issueId;
    });

    if (!row) {
      return null;
    }

    const payload = parseJsonValue<Record<string, unknown>>(row.payload_json, {});
    const message = typeof payload.message === 'string' ? payload.message : 'Unknown Error';
    const fingerprint = this.buildFingerprint(message, row.url);
    const stack = typeof payload.stack === 'string' ? payload.stack : null;
    const mappedFrames = await this.mapStackFrames({
      release: row.release_name,
      stack,
    });
    const replay = await this.findReplayBySession(row.session_id);
    const samples = await this.getIssueSamples(message, row.url);
    const relatedEvents = await this.getRelatedEvents(row.session_id, row.event_id);
    const replayAnchors = relatedEvents
      .filter((event) => ['js_error', 'http', 'xhr', 'user_action', 'resource_error'].includes(event.type))
      .slice(0, 8)
      .map((event) => ({
        label: event.payloadPreview,
        occurredAt: event.occurredAt,
        timestamp: event.timestamp,
        type: event.type,
      }));
    const sourceSnippet = await this.buildSourceSnippet({
      release: row.release_name,
      mappedFrames,
    });
    const meta = (await this.getIssueMetas([fingerprint])).get(fingerprint);

    return {
      id: fingerprint,
      title: message,
      page: this.toPathname(row.url),
      count: samples.length || 1,
      level: 'P1',
      fingerprint,
      environment: row.env_name ?? 'prod',
      browser: getBrowserFromRow(row),
      lastSeenAt: formatDateTime(String(row.timestamp)),
      status: meta?.status ?? 'open',
      assignee: meta?.assignee ?? null,
      isRegression: meta ? meta.status === 'resolved' && new Date(row.timestamp).getTime() > new Date(meta.updated_at).getTime() : false,
      similarCount: Math.max(0, samples.length - 1),
      stack,
      mappedFrames,
      latestEventId: row.event_id,
      latestOccurredAt: formatDateTime(String(row.timestamp)),
      samplePayload: payload,
      breadcrumbs: parseJsonValue(row.breadcrumbs_json, []),
      replay,
      sourceSnippet,
      samples,
      relatedEvents,
      replayAnchors,
    };
  }

  async updateIssueMeta(issueId: string, input: { status?: 'open' | 'resolved' | 'ignored'; assignee?: string | null }) {
    const detail = await this.getIssueDetail(issueId);
    if (!detail) {
      return null;
    }

    await this.pool.execute(
      `INSERT INTO monitor_issue_meta (fingerprint, status, assignee, updated_at)
       VALUES (?, ?, ?, CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE status = VALUES(status), assignee = VALUES(assignee), updated_at = CURRENT_TIMESTAMP`,
      [detail.fingerprint, input.status ?? detail.status, input.assignee ?? detail.assignee],
    );

    return this.getIssueDetail(issueId);
  }

  async deleteIssue(issueId: string) {
    const detail = await this.getIssueDetail(issueId);
    if (!detail) {
      return null;
    }

    await this.pool.execute(
      `DELETE FROM monitor_events
       WHERE type = 'js_error'
         AND JSON_UNQUOTE(JSON_EXTRACT(payload_json, '$.message')) = ?
         AND url LIKE ?`,
      [detail.title, `%${detail.page}`],
    );

    await this.pool.execute('DELETE FROM monitor_issue_meta WHERE fingerprint = ?', [issueId]);

    return {
      deleted: true,
      issueId,
      deletedEvents: detail.count,
    };
  }

  async getReplays(): Promise<ReplaySummary[]> {
    return this.getReplaysWithFilters({});
  }

  async getReplaysWithFilters(filters: MonitorQueryFilters): Promise<ReplaySummary[]> {
    const whereClause = filters.projectId ? `WHERE project_id = ${this.escape(filters.projectId)}` : '';
    const [idResult] = await this.pool.query(
      `SELECT segment_id, session_id, started_at, ended_at
       FROM monitor_replays ${whereClause}
       ORDER BY started_at DESC
       LIMIT 100`,
    );
    const rows = idResult as Array<Pick<ReplayRow, 'segment_id' | 'session_id' | 'started_at' | 'ended_at'>>;

    if (!rows.length) {
      return [];
    }

    const segmentIds = rows.map((row) => this.escape(row.segment_id)).join(', ');
    const [detailResult] = await this.pool.query(
      `SELECT segment_id, events_json FROM monitor_replays WHERE segment_id IN (${segmentIds})`,
    );
    const detailRows = detailResult as Array<Pick<ReplayRow, 'segment_id' | 'events_json'>>;
    const detailMap = new Map(detailRows.map((row) => [row.segment_id, row.events_json]));

    return rows.map((row) => {
      const events = parseJsonValue<Array<Record<string, unknown>>>(detailMap.get(row.segment_id), []);

      return {
        id: row.segment_id,
        sessionId: row.session_id,
        userLabel: row.session_id,
        page: String(events[0]?.href ?? '/'),
        duration: `${Math.max(0, Math.round((new Date(row.ended_at).getTime() - new Date(row.started_at).getTime()) / 1000))}s`,
        occurredAt: formatDateTime(String(row.started_at)),
        highlight: `录制到 ${events.length} 条回放事件`,
      };
    });
  }

  async getReplayDetail(replayId: string): Promise<ReplayDetail | null> {
    const [result] = await this.pool.execute(
      'SELECT * FROM monitor_replays WHERE segment_id = ? LIMIT 1',
      [replayId],
    );
    const rows = result as ReplayRow[];
    const row = rows[0];
    if (!row) {
      return null;
    }

    const events = parseJsonValue<Array<Record<string, unknown>>>(row.events_json, []);
    return {
      id: row.segment_id,
      sessionId: row.session_id,
      userLabel: row.session_id,
      page: String(events[0]?.href ?? '/'),
      duration: `${Math.max(0, Math.round((new Date(row.ended_at).getTime() - new Date(row.started_at).getTime()) / 1000))}s`,
      occurredAt: formatDateTime(String(row.started_at)),
      highlight: `录制到 ${events.length} 条回放事件`,
      events: events.map((event, index) => {
        const normalized = this.normalizeReplayEvent(event);
        return {
          timestamp: Number(event.timestamp ?? new Date(row.started_at).getTime() + index * 1000),
          type: normalized.type,
          label: this.formatReplayEventLabel(normalized.payload, normalized.type),
          payload: normalized.payload,
        };
      }),
    };
  }

  private normalizeReplayEvent(event: Record<string, unknown>) {
    const rawType = String(event.type ?? 'replay');
    if (rawType === 'full_snapshot') {
      const payload = parseJsonValue<Record<string, unknown>>(event.data, {});
      const rawInlineStyles = parseJsonValue<unknown[]>((payload as { inlineStyles?: unknown }).inlineStyles, []);
      const inlineStyles = rawInlineStyles
        .map((entry): { cssText: string; sourceHref?: string } | null => {
          if (typeof entry === 'string') {
            return {
              cssText: entry,
              sourceHref: String(payload.baseHref ?? payload.href ?? ''),
            };
          }

          if (!entry || typeof entry !== 'object') {
            return null;
          }

          const candidate = entry as { cssText?: unknown; sourceHref?: unknown };
          if (typeof candidate.cssText !== 'string' || !candidate.cssText.trim()) {
            return null;
          }

          return {
            cssText: candidate.cssText,
            sourceHref: typeof candidate.sourceHref === 'string'
              ? candidate.sourceHref
              : String(payload.baseHref ?? payload.href ?? ''),
          };
        })
        .filter((item): item is { cssText: string; sourceHref?: string } => item !== null);
      const stylesheets = parseJsonValue<Record<string, unknown>[]>((payload as { stylesheets?: unknown }).stylesheets, []);
      const documentStyles = parseJsonValue<Record<string, unknown>>((payload as { documentStyles?: unknown }).documentStyles, {});
      return {
        type: 'dom_snapshot',
        payload: {
          ...payload,
          inlineStyles,
          stylesheets,
          documentStyles,
        },
      };
    }

    if (rawType === 'incremental_snapshot') {
      const payload = parseJsonValue<Record<string, unknown>>(event.data, {});
      return {
        type: String(payload.source ?? 'incremental_snapshot'),
        payload,
      };
    }

    return {
      type: rawType,
      payload: event,
    };
  }

  private formatReplayEventLabel(payload: Record<string, unknown>, type: string) {
    if (type === 'dom_snapshot') {
      return `dom_snapshot ${String(payload.href ?? '')}`.trim();
    }

    if (type === 'mouse_interaction') {
      return `mouse_interaction ${String(payload.kind ?? '')}`.trim();
    }

    if (type === 'mouse_move') {
      return `mouse_move (${String(payload.x ?? 0)}, ${String(payload.y ?? 0)})`;
    }

    if (type === 'input') {
      return `input #${String(payload.id ?? 'unknown')}`;
    }

    if (type === 'mutation') {
      return `mutation adds:${(payload.adds as unknown[] | undefined)?.length ?? 0}`;
    }

    return JSON.stringify(payload).slice(0, 120);
  }

  async getForms(filters: MonitorQueryFilters = {}): Promise<FormSummary[]> {
    const whereClause = this.buildEventWhereClause(filters);
    const [result] = await this.pool.query(
      `SELECT
        JSON_UNQUOTE(JSON_EXTRACT(payload_json, '$.formId')) AS form_id,
        JSON_UNQUOTE(JSON_EXTRACT(payload_json, '$.status')) AS status,
        JSON_EXTRACT(payload_json, '$.fields') AS fields_json
       FROM monitor_events
       ${whereClause} ${whereClause ? 'AND' : 'WHERE'} type = 'form'
        ORDER BY timestamp DESC`,
    );
    const rows = result as FormRow[];

    if (!rows.length) {
      return [];
    }

    const grouped = new Map<string, { submits: number; success: number; error: number; fields: Map<string, number> }>();

    for (const row of rows) {
      const formId = row.form_id;
      const record = grouped.get(formId) ?? {
        submits: 0,
        success: 0,
        error: 0,
        fields: new Map<string, number>(),
      };

      record.submits += 1;
      if (row.status === 'submit_success') {
        record.success += 1;
      } else {
        record.error += 1;
      }

      const fields = parseJsonValue<string[]>(row.fields_json, []);
      for (const field of fields) {
        record.fields.set(field, (record.fields.get(field) ?? 0) + 1);
      }

      grouped.set(formId, record);
    }

    return [...grouped.entries()].map(([formId, value]) => ({
      formId,
      submits: value.submits,
      successRate: `${value.submits ? ((value.success / value.submits) * 100).toFixed(1) : '0.0'}%`,
      abandonRate: `${value.submits ? ((value.error / value.submits) * 100).toFixed(1) : '0.0'}%`,
      topErrorField: [...value.fields.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'n/a',
    }));
  }

  async getEvents(filters: MonitorQueryFilters = {}): Promise<EventListItem[]> {
    const whereClause = this.buildEventWhereClause(filters);
    const [result] = await this.pool.query(
      `SELECT * FROM monitor_events ${whereClause} ORDER BY timestamp DESC LIMIT 200`,
    );
    const rows = result as EventRow[];

    return rows.map((row) => {
      const payload = parseJsonValue<Record<string, unknown>>(row.payload_json, {});
      const payloadPreview = JSON.stringify(payload).slice(0, 180);

      return {
        id: row.event_id,
        type: row.type as EventListItem['type'],
        level: row.level as EventListItem['level'],
        appId: row.app_id,
        sessionId: row.session_id,
        release: row.release_name,
        env: row.env_name,
        url: row.url,
        occurredAt: formatDateTime(String(row.timestamp)),
        timestamp: new Date(row.timestamp).getTime(),
        payloadPreview,
      };
    });
  }

  async getEventById(eventId: string): Promise<EventDetail | null> {
    const [result] = await this.pool.execute(
      'SELECT * FROM monitor_events WHERE event_id = ? LIMIT 1',
      [eventId],
    );
    const rows = result as EventRow[];
    const row = rows[0];

    if (!row) {
      return null;
    }

    const payload = parseJsonValue<Record<string, unknown>>(row.payload_json, {});

    return {
      id: row.event_id,
      type: row.type as EventDetail['type'],
      level: row.level as EventDetail['level'],
      appId: row.app_id,
      sessionId: row.session_id,
      release: row.release_name,
      env: row.env_name,
      url: row.url,
      occurredAt: formatDateTime(String(row.timestamp)),
      timestamp: new Date(row.timestamp).getTime(),
      payloadPreview: JSON.stringify(payload).slice(0, 180),
      traceId: row.trace_id,
      user: parseJsonValue(row.user_json, null),
      tags: parseJsonValue(row.tags_json, null),
      breadcrumbs: parseJsonValue(row.breadcrumbs_json, []),
      payload,
    };
  }

  async uploadSourceMap(input: {
    projectId?: string;
    version: string;
    dist?: string;
    fileName: string;
    content: string;
  }) {
    await this.pool.execute(
      `INSERT INTO monitor_releases (project_id, version, dist, file_name, content, created_at)
       VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      [input.projectId ?? null, input.version, input.dist ?? null, input.fileName, input.content],
    );

    return {
      accepted: true,
      version: input.version,
      fileName: input.fileName,
    };
  }

  async getReleases(filters: MonitorQueryFilters = {}): Promise<ReleaseSummary[]> {
    const whereClause = filters.projectId ? `WHERE project_id = ${this.escape(filters.projectId)}` : '';
    const [result] = await this.pool.query(
      `SELECT MIN(id) AS id, project_id, version, dist, COUNT(*) AS file_count, MAX(created_at) AS created_at
        FROM monitor_releases
        ${whereClause}
        GROUP BY version, dist
        ORDER BY MAX(created_at) DESC`,
    );
    const rows = result as ReleaseRow[];

    return rows.map((row) => ({
      id: String(row.id),
      version: row.version,
      dist: row.dist,
      fileCount: Number(row.file_count),
      createdAt: formatDateTime(String(row.created_at)),
    }));
  }

  private async mapStackFrames(input: {
    release: string | null;
    stack: string | null;
  }): Promise<SourceMappedFrame[]> {
    if (!input.release || !input.stack) {
      return [];
    }

    const frames = this.parseStackTrace(input.stack);
    if (!frames.length) {
      return [];
    }

    const [result] = await this.pool.execute(
      'SELECT version, dist, file_name, content, created_at, id, 1 as file_count FROM monitor_releases WHERE version = ? ORDER BY created_at DESC',
      [input.release],
    );
    const rows = result as ReleaseRow[];
    const fileMap = new Map(rows.map((row) => [row.file_name, row.content]));

    const mapped: SourceMappedFrame[] = [];
    for (const frame of frames) {
      const expectedMapName = `${frame.file.split('/').pop()}.map`;
      const sourceMapContent = fileMap.get(expectedMapName);

      if (!sourceMapContent) {
        mapped.push({
          functionName: frame.functionName,
          file: frame.file,
          line: frame.line,
          column: frame.column,
          source: null,
          originalLine: null,
          originalColumn: null,
          originalName: null,
        });
        continue;
      }

      const consumer = await new SourceMapConsumer(JSON.parse(sourceMapContent));
      const position = consumer.originalPositionFor({
        line: frame.line,
        column: frame.column,
      });

      mapped.push({
        functionName: frame.functionName,
        file: frame.file,
        line: frame.line,
        column: frame.column,
        source: position.source,
        originalLine: position.line,
        originalColumn: position.column,
        originalName: position.name,
      });
      consumer.destroy();
    }

    return mapped;
  }

  private async buildSourceSnippet(input: {
    release: string | null;
    mappedFrames: SourceMappedFrame[];
  }) {
    const frame = input.mappedFrames.find((item) => item.source && item.originalLine);
    if (!input.release || !frame?.source || !frame.originalLine) {
      return [];
    }

    const [result] = await this.pool.execute(
      'SELECT file_name, content, version, dist, created_at, id, 1 as file_count FROM monitor_releases WHERE version = ? ORDER BY created_at DESC',
      [input.release],
    );
    const rows = result as ReleaseRow[];

    for (const row of rows) {
      const consumer = await new SourceMapConsumer(JSON.parse(row.content));
      const content = consumer.sourceContentFor(frame.source, true);
      consumer.destroy();

      if (!content) {
        continue;
      }

      const lines = content.split('\n');
      const start = Math.max(1, frame.originalLine - 3);
      const end = Math.min(lines.length, frame.originalLine + 2);

      return lines.slice(start - 1, end).map((line, index) => ({
        lineNumber: start + index,
        content: line,
        highlight: start + index === frame.originalLine,
      }));
    }

    return [];
  }

  private async getIssueSamples(message: string, urlOrPath: string, allowPathnameMatch = false) {
    const [result] = await this.pool.query(
      `SELECT event_id, session_id, timestamp, payload_json
       FROM monitor_events
       WHERE type = 'js_error' AND ${allowPathnameMatch ? `url LIKE ${this.escape(`%${urlOrPath}`)}` : `url = ${this.escape(urlOrPath)}`}
       ORDER BY timestamp DESC
       LIMIT 10`,
    );
    const rows = result as Array<RowDataPacket & {
      event_id: string;
      session_id: string;
      timestamp: string;
      payload_json: unknown;
    }>;

    return rows
      .map((row) => {
        const payload = parseJsonValue<Record<string, unknown>>(row.payload_json, {});
        return {
          eventId: row.event_id,
          occurredAt: formatDateTime(String(row.timestamp)),
          sessionId: row.session_id,
          message: String(payload.message ?? message),
        };
      })
      .filter((item) => item.message === message);
  }

  private async getRelatedEvents(sessionId: string, excludeEventId: string): Promise<EventListItem[]> {
    const [result] = await this.pool.query(
      `SELECT *
       FROM monitor_events
       WHERE session_id = ${this.escape(sessionId)} AND event_id <> ${this.escape(excludeEventId)}
       ORDER BY timestamp DESC
       LIMIT 20`,
    );
    const rows = result as EventRow[];

    return rows.map((row) => {
      const payload = parseJsonValue<Record<string, unknown>>(row.payload_json, {});
      return {
        id: row.event_id,
        type: row.type as EventListItem['type'],
        level: row.level as EventListItem['level'],
        appId: row.app_id,
        sessionId: row.session_id,
        release: row.release_name,
        env: row.env_name,
        url: row.url,
        occurredAt: formatDateTime(String(row.timestamp)),
        timestamp: new Date(row.timestamp).getTime(),
        payloadPreview: JSON.stringify(payload).slice(0, 180),
      };
    });
  }

  private parseStackTrace(stack: string) {
    const lines = stack.split('\n');
    const frames: Array<{ functionName: string | null; file: string; line: number; column: number }> = [];

    for (const line of lines) {
      const match = line.match(/at\s+(.*?)\s+\((.*):(\d+):(\d+)\)/) ?? line.match(/at\s+(.*):(\d+):(\d+)/);
      if (!match) {
        continue;
      }

      if (match.length === 5) {
        frames.push({
          functionName: match[1] || null,
          file: match[2],
          line: Number(match[3]),
          column: Number(match[4]),
        });
      } else if (match.length === 4) {
        frames.push({
          functionName: null,
          file: match[1],
          line: Number(match[2]),
          column: Number(match[3]),
        });
      }
    }

    return frames;
  }

  private async findReplayBySession(sessionId: string): Promise<ReplaySummary | null> {
    const [result] = await this.pool.execute(
      'SELECT * FROM monitor_replays WHERE session_id = ? ORDER BY started_at DESC LIMIT 1',
      [sessionId],
    );
    const rows = result as ReplayRow[];
    const row = rows[0];
    if (!row) {
      return null;
    }

    const events = parseJsonValue<Array<Record<string, unknown>>>(row.events_json, []);
    return {
      id: row.segment_id,
      sessionId: row.session_id,
      userLabel: row.session_id,
      page: String(events[0]?.href ?? '/'),
      duration: `${Math.max(0, Math.round((new Date(row.ended_at).getTime() - new Date(row.started_at).getTime()) / 1000))}s`,
      occurredAt: formatDateTime(String(row.started_at)),
      highlight: `录制到 ${events.length} 条回放事件`,
    };
  }

  private async getIssueMetas(fingerprints: string[]) {
    const metaMap = new Map<string, IssueMetaRow>();
    if (!fingerprints.length) {
      return metaMap;
    }

    const values = fingerprints.map((item) => this.escape(item)).join(', ');
    const [result] = await this.pool.query(
      `SELECT fingerprint, status, assignee, updated_at FROM monitor_issue_meta WHERE fingerprint IN (${values})`,
    );
    const rows = result as IssueMetaRow[];
    for (const row of rows) {
      metaMap.set(row.fingerprint, row);
    }

    return metaMap;
  }

  private async ensureTables() {
    await this.pool.execute(`
      CREATE TABLE IF NOT EXISTS monitor_projects (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(128) NOT NULL,
        envs_json JSON NOT NULL,
        sample_rate DECIMAL(5,2) NOT NULL,
        replay_sample_rate DECIMAL(5,2) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await this.pool.execute(`
      CREATE TABLE IF NOT EXISTS monitor_events (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        event_id VARCHAR(128) NOT NULL UNIQUE,
        app_id VARCHAR(128) NOT NULL,
        project_id VARCHAR(128) NULL,
        type VARCHAR(64) NOT NULL,
        level VARCHAR(32) NOT NULL,
        timestamp DATETIME NOT NULL,
        session_id VARCHAR(128) NOT NULL,
        trace_id VARCHAR(128) NOT NULL,
        release_name VARCHAR(128) NULL,
        env_name VARCHAR(64) NULL,
        url TEXT NOT NULL,
        user_json JSON NULL,
        tags_json JSON NULL,
        breadcrumbs_json JSON NULL,
        payload_json JSON NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_events_type (type),
        INDEX idx_events_level (level),
        INDEX idx_events_timestamp (timestamp),
        INDEX idx_events_project (project_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await this.ensureColumn('monitor_events', 'project_id', 'VARCHAR(128) NULL AFTER app_id');
    await this.ensureIndex('monitor_events', 'idx_events_project', 'project_id');
    await this.pool.execute('UPDATE monitor_events SET project_id = app_id WHERE project_id IS NULL');

    await this.pool.execute(`
      CREATE TABLE IF NOT EXISTS monitor_replays (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        segment_id VARCHAR(128) NOT NULL UNIQUE,
        session_id VARCHAR(128) NOT NULL,
        project_id VARCHAR(128) NULL,
        started_at DATETIME NOT NULL,
        ended_at DATETIME NOT NULL,
        events_json JSON NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_replays_started_at (started_at),
        INDEX idx_replays_project (project_id),
        INDEX idx_replays_project_started_at (project_id, started_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await this.ensureColumn('monitor_replays', 'project_id', 'VARCHAR(128) NULL AFTER session_id');
    await this.ensureIndex('monitor_replays', 'idx_replays_project', 'project_id');
    await this.ensureIndex('monitor_replays', 'idx_replays_project_started_at', 'project_id, started_at');

    await this.pool.execute(`
      CREATE TABLE IF NOT EXISTS monitor_releases (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        project_id VARCHAR(128) NULL,
        version VARCHAR(128) NOT NULL,
        dist VARCHAR(128) NULL,
        file_name VARCHAR(255) NOT NULL,
        content LONGTEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_releases_version (version),
        INDEX idx_releases_created_at (created_at),
        INDEX idx_releases_project (project_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await this.ensureColumn('monitor_releases', 'project_id', 'VARCHAR(128) NULL FIRST');
    await this.ensureIndex('monitor_releases', 'idx_releases_project', 'project_id');

    await this.pool.execute(`
      CREATE TABLE IF NOT EXISTS monitor_issue_meta (
        fingerprint VARCHAR(255) PRIMARY KEY,
        status VARCHAR(32) NOT NULL DEFAULT 'open',
        assignee VARCHAR(128) NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await this.pool.execute(`
      CREATE TABLE IF NOT EXISTS monitor_smtp_settings (
        id TINYINT PRIMARY KEY,
        project_id VARCHAR(128) NULL,
        host VARCHAR(255) NOT NULL,
        port INT NOT NULL,
        secure TINYINT(1) NOT NULL DEFAULT 0,
        username VARCHAR(255) NOT NULL,
        password VARCHAR(255) NOT NULL,
        from_email VARCHAR(255) NOT NULL,
        to_email VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await this.ensureColumn('monitor_smtp_settings', 'project_id', 'VARCHAR(128) NULL AFTER id');
    await this.pool.execute('UPDATE monitor_smtp_settings SET project_id = COALESCE(project_id, "project_web_store") WHERE project_id IS NULL');
    await this.ensureUniqueIndex('monitor_smtp_settings', 'uk_smtp_project', 'project_id');

    await this.pool.execute(`
      CREATE TABLE IF NOT EXISTS monitor_alert_rules (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        project_id VARCHAR(128) NOT NULL,
        rule_key VARCHAR(64) NOT NULL,
        name VARCHAR(128) NOT NULL,
        enabled TINYINT(1) NOT NULL DEFAULT 1,
        window_minutes INT NOT NULL,
        threshold_count INT NULL,
        threshold_rate DECIMAL(8,4) NULL,
        min_samples INT NOT NULL DEFAULT 0,
        cooldown_minutes INT NOT NULL DEFAULT 30,
        recipients TEXT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uk_alert_project_rule (project_id, rule_key),
        INDEX idx_alert_project (project_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await this.pool.execute(`
      CREATE TABLE IF NOT EXISTS monitor_alert_notifications (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        project_id VARCHAR(128) NOT NULL,
        rule_key VARCHAR(64) NOT NULL,
        rule_name VARCHAR(128) NOT NULL,
        status VARCHAR(32) NOT NULL,
        notification_type VARCHAR(32) NOT NULL DEFAULT 'triggered',
        lifecycle_status VARCHAR(32) NOT NULL DEFAULT 'active',
        sent_to TEXT NULL,
        subject VARCHAR(255) NOT NULL,
        body LONGTEXT NOT NULL,
        message_id VARCHAR(255) NULL,
        error_message TEXT NULL,
        trigger_value DECIMAL(12,4) NOT NULL DEFAULT 0,
        threshold_value DECIMAL(12,4) NOT NULL DEFAULT 0,
        sample_count INT NOT NULL DEFAULT 0,
        action_note TEXT NULL,
        acted_by VARCHAR(128) NULL,
        resolved_at DATETIME NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_alert_notification_project (project_id),
        INDEX idx_alert_notification_rule (project_id, rule_key, created_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await this.ensureColumn('monitor_alert_notifications', 'notification_type', `VARCHAR(32) NOT NULL DEFAULT 'triggered' AFTER status`);
    await this.ensureColumn('monitor_alert_notifications', 'lifecycle_status', `VARCHAR(32) NOT NULL DEFAULT 'active' AFTER notification_type`);
    await this.ensureColumn('monitor_alert_notifications', 'action_note', 'TEXT NULL AFTER sample_count');
    await this.ensureColumn('monitor_alert_notifications', 'acted_by', 'VARCHAR(128) NULL AFTER action_note');
    await this.ensureColumn('monitor_alert_notifications', 'resolved_at', 'DATETIME NULL AFTER acted_by');

    await this.pool.execute(`
      CREATE TABLE IF NOT EXISTS monitor_alert_policies (
        id BIGINT PRIMARY KEY AUTO_INCREMENT,
        project_id VARCHAR(128) NOT NULL,
        default_recipients TEXT NULL,
        notify_on_trigger TINYINT(1) NOT NULL DEFAULT 1,
        notify_on_recovery TINYINT(1) NOT NULL DEFAULT 1,
        notify_on_ignore TINYINT(1) NOT NULL DEFAULT 0,
        template_subject VARCHAR(255) NOT NULL,
        template_body LONGTEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uk_alert_policy_project (project_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    await this.ensureDefaultAlertRules(DEFAULT_PROJECT_ID);
    await this.ensureDefaultAlertPolicy(DEFAULT_PROJECT_ID);
  }

  private async ensureColumn(tableName: string, columnName: string, definition: string) {
    const [result] = await this.pool.query(
      `SELECT COUNT(*) AS count
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = ${this.escape(tableName)}
         AND COLUMN_NAME = ${this.escape(columnName)}`,
    );

    const rows = result as CountRow[];
    if (Number(rows[0]?.count ?? 0) > 0) {
      return;
    }

    await this.pool.execute(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition}`);
  }

  private async ensureIndex(tableName: string, indexName: string, columnList: string) {
    const [result] = await this.pool.query(
      `SELECT COUNT(*) AS count
       FROM information_schema.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = ${this.escape(tableName)}
         AND INDEX_NAME = ${this.escape(indexName)}`,
    );

    const rows = result as CountRow[];
    if (Number(rows[0]?.count ?? 0) > 0) {
      return;
    }

    await this.pool.execute(`ALTER TABLE ${tableName} ADD INDEX ${indexName} (${columnList})`);
  }

  private async ensureUniqueIndex(tableName: string, indexName: string, columnList: string) {
    const [result] = await this.pool.query(
      `SELECT COUNT(*) AS count
       FROM information_schema.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = ${this.escape(tableName)}
         AND INDEX_NAME = ${this.escape(indexName)}`,
    );

    const rows = result as CountRow[];
    if (Number(rows[0]?.count ?? 0) > 0) {
      return;
    }

    await this.pool.execute(`ALTER TABLE ${tableName} ADD UNIQUE INDEX ${indexName} (${columnList})`);
  }

  private async seedProjects() {
    const [result] = await this.pool.query('SELECT COUNT(*) AS count FROM monitor_projects');
    const rows = result as CountRow[];
    if (Number(rows[0]?.count ?? 0) > 0) {
      return;
    }

    for (const project of mockProjects) {
      await this.pool.execute(
        `INSERT INTO monitor_projects (id, name, envs_json, sample_rate, replay_sample_rate)
         VALUES (?, ?, ?, ?, ?)`,
        [
          project.id,
          project.name,
          JSON.stringify(project.envs),
          project.sampleRate,
          project.replaySampleRate,
        ],
      );
    }
  }

  private toPathname(value: string) {
    try {
      return new URL(value).pathname || '/';
    } catch {
      return value;
    }
  }

  private escape(value: string) {
    return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  }

  private buildFingerprint(message: string, url: string) {
    return `${message}@@${this.toPathname(url)}`;
  }

  private mapAlertRuleRow(row: AlertRuleRow, fallbackProjectId: string): AlertRuleRecord {
    return {
      projectId: String(row.project_id ?? fallbackProjectId),
      ruleKey: row.rule_key as AlertRuleKey,
      name: row.name,
      enabled: Boolean(row.enabled),
      windowMinutes: Number(row.window_minutes),
      thresholdCount: row.threshold_count == null ? null : Number(row.threshold_count),
      thresholdRate: row.threshold_rate == null ? null : Number(row.threshold_rate),
      minSamples: Number(row.min_samples ?? 0),
      cooldownMinutes: Number(row.cooldown_minutes ?? 0),
      recipients: String(row.recipients ?? ''),
      updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
    };
  }

  private mapAlertPolicyRow(row: AlertPolicyRow | undefined, fallbackProjectId: string): AlertPolicyRecord {
    if (!row) {
      return {
        projectId: fallbackProjectId,
        ...DEFAULT_ALERT_POLICY,
        updatedAt: null,
      };
    }

    return {
      projectId: String(row.project_id ?? fallbackProjectId),
      defaultRecipients: String(row.default_recipients ?? ''),
      notifyOnTrigger: Boolean(row.notify_on_trigger),
      notifyOnRecovery: Boolean(row.notify_on_recovery),
      notifyOnIgnore: Boolean(row.notify_on_ignore),
      templateSubject: String(row.template_subject ?? DEFAULT_ALERT_POLICY.templateSubject),
      templateBody: String(row.template_body ?? DEFAULT_ALERT_POLICY.templateBody),
      updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
    };
  }

  private mapAlertNotificationRow(row: AlertNotificationRow, fallbackProjectId: string): AlertNotificationRecord {
    return {
      id: Number(row.id),
      projectId: String(row.project_id ?? fallbackProjectId),
      ruleKey: row.rule_key as AlertRuleKey,
      ruleName: row.rule_name,
      status: row.status as 'sent' | 'failed',
      notificationType: (row.notification_type ?? 'triggered') as 'triggered' | 'recovered' | 'ignored',
      lifecycleStatus: (row.lifecycle_status ?? 'active') as 'active' | 'recovered' | 'ignored',
      sentTo: String(row.sent_to ?? ''),
      subject: row.subject,
      body: row.body,
      messageId: row.message_id ? String(row.message_id) : null,
      errorMessage: row.error_message ? String(row.error_message) : null,
      triggerValue: Number(row.trigger_value ?? 0),
      thresholdValue: Number(row.threshold_value ?? 0),
      sampleCount: Number(row.sample_count ?? 0),
      actionNote: row.action_note ? String(row.action_note) : null,
      actedBy: row.acted_by ? String(row.acted_by) : null,
      resolvedAt: row.resolved_at ? new Date(String(row.resolved_at)).toISOString() : null,
      createdAt: new Date(String(row.created_at)).toISOString(),
    };
  }

  private async ensureDefaultAlertRules(projectId: string) {
    for (const rule of Object.values(DEFAULT_ALERT_RULES)) {
      await this.pool.execute(
        `INSERT INTO monitor_alert_rules (
           project_id, rule_key, name, enabled, window_minutes, threshold_count, threshold_rate, min_samples, cooldown_minutes, recipients
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE project_id = project_id`,
        [
          projectId,
          rule.ruleKey,
          rule.name,
          rule.enabled ? 1 : 0,
          rule.windowMinutes,
          rule.thresholdCount,
          rule.thresholdRate,
          rule.minSamples,
          rule.cooldownMinutes,
          rule.recipients,
        ],
      );
    }
  }

  private async ensureDefaultAlertPolicy(projectId: string) {
    await this.pool.execute(
      `INSERT INTO monitor_alert_policies (
         project_id, default_recipients, notify_on_trigger, notify_on_recovery, notify_on_ignore, template_subject, template_body
       ) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE project_id = project_id`,
      [
        projectId,
        DEFAULT_ALERT_POLICY.defaultRecipients,
        DEFAULT_ALERT_POLICY.notifyOnTrigger ? 1 : 0,
        DEFAULT_ALERT_POLICY.notifyOnRecovery ? 1 : 0,
        DEFAULT_ALERT_POLICY.notifyOnIgnore ? 1 : 0,
        DEFAULT_ALERT_POLICY.templateSubject,
        DEFAULT_ALERT_POLICY.templateBody,
      ],
    );
  }

  private toSafeLimit(limit: number) {
    const normalized = Number(limit);
    if (!Number.isFinite(normalized) || normalized <= 0) {
      return 100;
    }

    return Math.min(Math.floor(normalized), 500);
  }

  private buildEventWhereClause(filters: MonitorQueryFilters) {
    const conditions: string[] = [];

    if (filters.projectId) {
      conditions.push(`project_id = ${this.escape(filters.projectId)}`);
    }

    if (filters.env) {
      conditions.push(`env_name = ${this.escape(filters.env)}`);
    }

    if (filters.release) {
      conditions.push(`release_name = ${this.escape(filters.release)}`);
    }

    if (filters.dateRange) {
      const interval = ({ '24h': '1 DAY', '7d': '7 DAY', '14d': '14 DAY', '30d': '30 DAY' } as const)[filters.dateRange];
      conditions.push(`timestamp >= DATE_SUB(NOW(), INTERVAL ${interval})`);
    }

    return conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  }
}
