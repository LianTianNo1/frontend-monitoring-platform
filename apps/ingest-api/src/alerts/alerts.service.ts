import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { SmtpSettingsService } from '../smtp/smtp-settings.service';
import {
  type AlertEvaluationSnapshot,
  type AlertNotificationDetailRecord,
  type AlertNotificationRecord,
  type AlertPolicyRecord,
  type AlertRuleKey,
  type AlertRuleRecord,
  type AlertTemplateRecord,
  MysqlStoreService,
} from '../storage/mysql-store.service';

type UpdateAlertRuleDto = {
  projectId?: string;
  ruleKey: AlertRuleKey;
  name?: string;
  enabled: boolean;
  windowMinutes: number;
  thresholdCount?: number | null;
  thresholdRate?: number | null;
  minSamples?: number;
  cooldownMinutes: number;
  recipients?: string;
};

type UpdateAlertPolicyDto = {
  projectId?: string;
  defaultRecipients?: string;
  notifyOnTrigger: boolean;
  notifyOnRecovery: boolean;
  notifyOnIgnore: boolean;
  templateSubject?: string;
  templateBody?: string;
};

type UpdateAlertTemplateDto = {
  projectId?: string;
  subject: string;
  body: string;
};

type UpdateAlertLifecycleDto = {
  projectId?: string;
  ruleKey: AlertRuleKey;
  action: 'recover' | 'ignore' | 'activate';
  note?: string;
  actedBy?: string;
};

type EvaluatedRule = {
  shouldTrigger: boolean;
  reason: string;
  triggerValue: number;
  thresholdValue: number;
  sampleCount: number;
  activeNotification: AlertNotificationRecord | null;
};

@Injectable()
export class AlertsService {
  constructor(
    @Inject(MysqlStoreService) private readonly mysqlStoreService: MysqlStoreService,
    @Inject(SmtpSettingsService) private readonly smtpSettingsService: SmtpSettingsService,
  ) {}

  getRules(projectId?: string) {
    return this.mysqlStoreService.getAlertRules(projectId?.trim() || 'project_web_store');
  }

  getNotifications(projectId?: string) {
    return this.mysqlStoreService.listAlertNotifications(projectId?.trim() || 'project_web_store');
  }

  getNotificationDetail(projectId: string | undefined, notificationId: string): Promise<AlertNotificationDetailRecord | null> {
    const normalizedProjectId = projectId?.trim() || 'project_web_store';
    const normalizedNotificationId = Number(notificationId);
    if (!Number.isInteger(normalizedNotificationId) || normalizedNotificationId <= 0) {
      throw new BadRequestException('通知记录 id 非法');
    }

    return this.mysqlStoreService.getAlertNotificationById(normalizedProjectId, normalizedNotificationId);
  }

  getSnapshot(projectId?: string) {
    return this.mysqlStoreService.getAlertEvaluationSnapshot(projectId?.trim() || 'project_web_store');
  }

  getPolicy(projectId?: string) {
    return this.mysqlStoreService.getAlertPolicy(projectId?.trim() || 'project_web_store');
  }

  async getTemplate(projectId?: string): Promise<AlertTemplateRecord> {
    const policy = await this.mysqlStoreService.getAlertPolicy(projectId?.trim() || 'project_web_store');
    return this.toTemplateRecord(policy);
  }

  async updateRule(input: UpdateAlertRuleDto) {
    const projectId = input.projectId?.trim() || 'project_web_store';
    const existingRules = await this.mysqlStoreService.getAlertRules(projectId);
    const existing = existingRules.find((item) => item.ruleKey === input.ruleKey);
    if (!existing) {
      throw new BadRequestException('告警规则不存在');
    }

    const nextRule: AlertRuleRecord = {
      ...existing,
      name: input.name?.trim() || existing.name,
      enabled: Boolean(input.enabled),
      windowMinutes: Number(input.windowMinutes),
      thresholdCount: input.thresholdCount == null ? null : Number(input.thresholdCount),
      thresholdRate: input.thresholdRate == null ? null : Number(input.thresholdRate),
      minSamples: Number(input.minSamples ?? existing.minSamples ?? 0),
      cooldownMinutes: Number(input.cooldownMinutes),
      recipients: input.recipients?.trim() ?? '',
      projectId,
    };

    this.validateRule(nextRule);
    return this.mysqlStoreService.upsertAlertRule(nextRule);
  }

  async updatePolicy(input: UpdateAlertPolicyDto) {
    const projectId = input.projectId?.trim() || 'project_web_store';
    const existing = await this.mysqlStoreService.getAlertPolicy(projectId);
    const nextPolicy: AlertPolicyRecord = {
      ...existing,
      projectId,
      defaultRecipients: input.defaultRecipients?.trim() ?? existing.defaultRecipients,
      notifyOnTrigger: Boolean(input.notifyOnTrigger),
      notifyOnRecovery: Boolean(input.notifyOnRecovery),
      notifyOnIgnore: Boolean(input.notifyOnIgnore),
      templateSubject: input.templateSubject?.trim() || existing.templateSubject,
      templateBody: input.templateBody?.trim() || existing.templateBody,
    };

    this.validatePolicy(nextPolicy);
    return this.mysqlStoreService.upsertAlertPolicy(nextPolicy);
  }

  async updateTemplate(input: UpdateAlertTemplateDto): Promise<AlertTemplateRecord> {
    const projectId = input.projectId?.trim() || 'project_web_store';
    const existing = await this.mysqlStoreService.getAlertPolicy(projectId);
    const nextPolicy: AlertPolicyRecord = {
      ...existing,
      projectId,
      templateSubject: input.subject?.trim(),
      templateBody: input.body?.trim(),
    };

    this.validatePolicy(nextPolicy);
    const updated = await this.mysqlStoreService.upsertAlertPolicy(nextPolicy);
    return this.toTemplateRecord(updated);
  }

  async updateAlertLifecycle(input: UpdateAlertLifecycleDto) {
    const projectId = input.projectId?.trim() || 'project_web_store';
    if (input.action === 'activate') {
      const rule = (await this.mysqlStoreService.getAlertRules(projectId)).find((item) => item.ruleKey === input.ruleKey);
      if (!rule) {
        throw new BadRequestException('告警规则不存在');
      }

      const snapshot = await this.mysqlStoreService.getAlertEvaluationSnapshot(projectId);
      await this.deliverNotification({
        rule,
        snapshot,
        notificationType: 'triggered',
        lifecycleStatus: 'active',
        triggerValue: this.getLifecycleTriggerValue(rule, snapshot),
        thresholdValue: this.getLifecycleThresholdValue(rule),
        sampleCount: this.getLifecycleSampleCount(rule, snapshot),
        details: input.note?.trim() || '告警已被手动激活',
        actionNote: input.note?.trim() ?? '',
        actedBy: input.actedBy?.trim() || 'manual',
      });

      return this.mysqlStoreService.listAlertNotifications(projectId);
    }

    const activeNotification = await this.mysqlStoreService.getActiveAlertNotification(projectId, input.ruleKey);
    if (!activeNotification) {
      throw new BadRequestException('当前规则没有活动中的告警');
    }

    const lifecycleStatus = input.action === 'recover' ? 'recovered' : 'ignored';
    const notificationType = input.action === 'recover' ? 'recovered' : 'ignored';
    const resolvedAt = new Date().toISOString();

    await this.mysqlStoreService.updateAlertNotificationLifecycle({
      notificationId: activeNotification.id,
      lifecycleStatus,
      actionNote: input.note?.trim() ?? null,
      actedBy: input.actedBy?.trim() ?? null,
      resolvedAt,
    });

    const rule = (await this.mysqlStoreService.getAlertRules(projectId)).find((item) => item.ruleKey === input.ruleKey);
    if (!rule) {
      throw new BadRequestException('告警规则不存在');
    }

    const snapshot = await this.mysqlStoreService.getAlertEvaluationSnapshot(projectId);
    await this.deliverNotification({
      rule,
      snapshot,
      notificationType,
      lifecycleStatus,
      triggerValue: activeNotification.triggerValue,
      thresholdValue: activeNotification.thresholdValue,
      sampleCount: activeNotification.sampleCount,
      details: input.action === 'recover' ? '告警已被手动恢复' : '告警已被手动忽略',
      actionNote: input.note?.trim() ?? '',
      actedBy: input.actedBy?.trim() ?? '',
    });

    return this.mysqlStoreService.listAlertNotifications(projectId);
  }

  async evaluateProjectAlerts(projectId?: string) {
    const normalizedProjectId = projectId?.trim() || 'project_web_store';
    const rules = await this.mysqlStoreService.getAlertRules(normalizedProjectId);
    const snapshot = await this.mysqlStoreService.getAlertEvaluationSnapshot(normalizedProjectId);
    const results: Array<{ ruleKey: AlertRuleKey; status: 'triggered' | 'skipped'; reason: string }> = [];

    for (const rule of rules) {
      const evaluation = await this.evaluateRule(rule, snapshot);
      if (evaluation.shouldTrigger) {
        if (!evaluation.activeNotification) {
          await this.deliverNotification({
            rule,
            snapshot,
            notificationType: 'triggered',
            lifecycleStatus: 'active',
            triggerValue: evaluation.triggerValue,
            thresholdValue: evaluation.thresholdValue,
            sampleCount: evaluation.sampleCount,
            details: evaluation.reason,
            actionNote: '',
            actedBy: '',
          });
        }
        results.push({ ruleKey: rule.ruleKey, status: 'triggered', reason: evaluation.reason });
      } else {
        if (evaluation.activeNotification && !['规则已禁用', '冷却时间内已发送'].includes(evaluation.reason)) {
          await this.mysqlStoreService.updateAlertNotificationLifecycle({
            notificationId: evaluation.activeNotification.id,
            lifecycleStatus: 'recovered',
            actionNote: '指标恢复正常，系统自动恢复',
            actedBy: 'system',
            resolvedAt: new Date().toISOString(),
          });
          await this.deliverNotification({
            rule,
            snapshot,
            notificationType: 'recovered',
            lifecycleStatus: 'recovered',
            triggerValue: evaluation.triggerValue,
            thresholdValue: evaluation.thresholdValue,
            sampleCount: evaluation.sampleCount,
            details: `恢复通知：${evaluation.reason}`,
            actionNote: '指标恢复正常，系统自动恢复',
            actedBy: 'system',
          });
        }
        results.push({ ruleKey: rule.ruleKey, status: 'skipped', reason: evaluation.reason });
      }
    }

    return { projectId: normalizedProjectId, results };
  }

  private validateRule(rule: AlertRuleRecord) {
    if (rule.windowMinutes <= 0) {
      throw new BadRequestException('windowMinutes 必须大于 0');
    }
    if (rule.cooldownMinutes <= 0) {
      throw new BadRequestException('cooldownMinutes 必须大于 0');
    }
    if (rule.thresholdCount != null && rule.thresholdCount < 0) {
      throw new BadRequestException('thresholdCount 不能小于 0');
    }
    if (rule.thresholdRate != null && (rule.thresholdRate < 0 || rule.thresholdRate > 1)) {
      throw new BadRequestException('thresholdRate 必须在 0 到 1 之间');
    }
    if (rule.minSamples < 0) {
      throw new BadRequestException('minSamples 不能小于 0');
    }
  }

  private validatePolicy(policy: AlertPolicyRecord) {
    if (!policy.templateSubject.trim()) {
      throw new BadRequestException('邮件标题模板不能为空');
    }
    if (!policy.templateBody.trim()) {
      throw new BadRequestException('邮件正文模板不能为空');
    }
  }

  private toTemplateRecord(policy: AlertPolicyRecord): AlertTemplateRecord {
    return {
      projectId: policy.projectId,
      subject: policy.templateSubject,
      body: policy.templateBody,
      variables: this.getTemplateVariables(),
      updatedAt: policy.updatedAt,
    };
  }

  private getTemplateVariables() {
    return [
      'projectId',
      'ruleName',
      'notificationType',
      'triggerValue',
      'thresholdValue',
      'sampleCount',
      'errorCount',
      'formSuccessRatePct',
      'apiFailureRatePct',
      'details',
      'actionNote',
      'actedBy',
      'timestamp',
    ];
  }

  private getLifecycleTriggerValue(rule: AlertRuleRecord, snapshot: AlertEvaluationSnapshot) {
    if (rule.ruleKey === 'error_spike') return snapshot.errorCount;
    if (rule.ruleKey === 'http_failure_spike') return snapshot.apiFailureCount;
    if (rule.ruleKey === 'api_failure_rate_high') return snapshot.apiFailureRate;
    return snapshot.formSuccessRate;
  }

  private getLifecycleThresholdValue(rule: AlertRuleRecord) {
    return Number(rule.thresholdCount ?? rule.thresholdRate ?? 0);
  }

  private getLifecycleSampleCount(rule: AlertRuleRecord, snapshot: AlertEvaluationSnapshot) {
    if (rule.ruleKey === 'error_spike') return snapshot.errorCount;
    if (rule.ruleKey === 'http_failure_spike' || rule.ruleKey === 'api_failure_rate_high') return snapshot.apiRequestCount;
    return snapshot.formSubmits;
  }

  private async evaluateRule(rule: AlertRuleRecord, snapshot: AlertEvaluationSnapshot): Promise<EvaluatedRule> {
    if (!rule.enabled) {
      return { shouldTrigger: false, reason: '规则已禁用', triggerValue: 0, thresholdValue: 0, sampleCount: 0, activeNotification: null };
    }

    const activeNotification = await this.mysqlStoreService.getActiveAlertNotification(rule.projectId, rule.ruleKey);
    const lastNotification = await this.mysqlStoreService.getLatestAlertNotification(rule.projectId, rule.ruleKey);
    if (!activeNotification && lastNotification && this.isCooldownActive(lastNotification, rule.cooldownMinutes)) {
      return { shouldTrigger: false, reason: '冷却时间内已发送', triggerValue: 0, thresholdValue: 0, sampleCount: 0, activeNotification: null };
    }

    if (rule.ruleKey === 'error_spike') {
      const triggerValue = snapshot.errorCount;
      const thresholdValue = Number(rule.thresholdCount ?? 0);
      return {
        shouldTrigger: triggerValue >= thresholdValue && thresholdValue > 0,
        reason: `最近 ${rule.windowMinutes} 分钟错误数 ${triggerValue}/${thresholdValue}`,
        triggerValue,
        thresholdValue,
        sampleCount: triggerValue,
        activeNotification,
      };
    }

    if (rule.ruleKey === 'http_failure_spike') {
      const triggerValue = snapshot.apiFailureCount;
      const thresholdValue = Number(rule.thresholdCount ?? 0);
      return {
        shouldTrigger: triggerValue >= thresholdValue && thresholdValue > 0,
        reason: `最近 ${rule.windowMinutes} 分钟接口失败数 ${triggerValue}/${thresholdValue}`,
        triggerValue,
        thresholdValue,
        sampleCount: snapshot.apiRequestCount,
        activeNotification,
      };
    }

    if (rule.ruleKey === 'api_failure_rate_high') {
      const sampleCount = snapshot.apiRequestCount;
      const triggerValue = snapshot.apiFailureRate;
      const thresholdValue = Number(rule.thresholdRate ?? 0);
      if (sampleCount < rule.minSamples) {
        return {
          shouldTrigger: false,
          reason: `样本量不足 ${sampleCount}/${rule.minSamples}`,
          triggerValue,
          thresholdValue,
          sampleCount,
          activeNotification,
        };
      }

      return {
        shouldTrigger: triggerValue >= thresholdValue,
        reason: `最近 ${rule.windowMinutes} 分钟接口失败率 ${(triggerValue * 100).toFixed(1)}% / 阈值 ${(thresholdValue * 100).toFixed(1)}%`,
        triggerValue,
        thresholdValue,
        sampleCount,
        activeNotification,
      };
    }

    const sampleCount = snapshot.formSubmits;
    const triggerValue = snapshot.formSuccessRate;
    const thresholdValue = Number(rule.thresholdRate ?? 0);
    if (sampleCount < rule.minSamples) {
      return {
        shouldTrigger: false,
        reason: `样本量不足 ${sampleCount}/${rule.minSamples}`,
        triggerValue,
        thresholdValue,
        sampleCount,
        activeNotification,
      };
    }

    return {
      shouldTrigger: triggerValue <= thresholdValue,
      reason: `最近 ${rule.windowMinutes} 分钟表单成功率 ${(triggerValue * 100).toFixed(1)}% / 阈值 ${(thresholdValue * 100).toFixed(1)}%`,
      triggerValue,
      thresholdValue,
      sampleCount,
      activeNotification,
    };
  }

  private isCooldownActive(notification: AlertNotificationRecord, cooldownMinutes: number) {
    const elapsed = Date.now() - new Date(notification.createdAt).getTime();
    return elapsed < cooldownMinutes * 60 * 1000;
  }

  private async deliverNotification(input: {
    rule: AlertRuleRecord;
    snapshot: AlertEvaluationSnapshot;
    notificationType: 'triggered' | 'recovered' | 'ignored';
    lifecycleStatus: 'active' | 'recovered' | 'ignored';
    triggerValue: number;
    thresholdValue: number;
    sampleCount: number;
    details: string;
    actionNote: string;
    actedBy: string;
  }) {
    const { rule, snapshot, notificationType, lifecycleStatus, triggerValue, thresholdValue, sampleCount, details, actionNote, actedBy } = input;
    const resolvedSettings = await this.smtpSettingsService.getResolvedSettings(rule.projectId);
    const policy = await this.mysqlStoreService.getAlertPolicy(rule.projectId);

    if (!this.shouldSendByPolicy(policy, notificationType)) {
      return this.mysqlStoreService.recordAlertNotification({
        projectId: rule.projectId,
        ruleKey: rule.ruleKey,
        ruleName: rule.name,
        status: 'failed',
        notificationType,
        lifecycleStatus,
        sentTo: '',
        subject: '策略已关闭该类通知',
        body: `项目策略已关闭 ${notificationType} 类通知`,
        errorMessage: '项目策略已关闭该类通知',
        triggerValue,
        thresholdValue,
        sampleCount,
        actionNote,
        actedBy,
      });
    }

    const recipients = rule.recipients.trim() || policy.defaultRecipients.trim() || resolvedSettings.to;
    const mail = this.buildMailMessage(policy, rule, snapshot, notificationType, triggerValue, thresholdValue, sampleCount, details, actionNote, actedBy);
    if (!recipients.trim()) {
      return this.mysqlStoreService.recordAlertNotification({
        projectId: rule.projectId,
        ruleKey: rule.ruleKey,
        ruleName: rule.name,
        status: 'failed',
        notificationType,
        lifecycleStatus,
        sentTo: '',
        subject: mail.subject,
        body: '未配置收件人，告警未发送。',
        errorMessage: '未配置收件人',
        triggerValue,
        thresholdValue,
        sampleCount,
        actionNote,
        actedBy,
      });
    }

    try {
      const result = await this.smtpSettingsService.sendProjectMail({
        projectId: rule.projectId,
        to: recipients,
        subject: mail.subject,
        text: mail.body,
      });

      await this.mysqlStoreService.recordAlertNotification({
        projectId: rule.projectId,
        ruleKey: rule.ruleKey,
        ruleName: rule.name,
        status: 'sent',
        notificationType,
        lifecycleStatus,
        sentTo: recipients,
        subject: mail.subject,
        body: mail.body,
        messageId: result.messageId,
        triggerValue,
        thresholdValue,
        sampleCount,
        actionNote,
        actedBy,
      });
    } catch (error) {
      await this.mysqlStoreService.recordAlertNotification({
        projectId: rule.projectId,
        ruleKey: rule.ruleKey,
        ruleName: rule.name,
        status: 'failed',
        notificationType,
        lifecycleStatus,
        sentTo: recipients,
        subject: mail.subject,
        body: mail.body,
        errorMessage: error instanceof Error ? error.message : '告警邮件发送失败',
        triggerValue,
        thresholdValue,
        sampleCount,
        actionNote,
        actedBy,
      });
    }
  }

  private shouldSendByPolicy(policy: AlertPolicyRecord, notificationType: 'triggered' | 'recovered' | 'ignored') {
    if (notificationType === 'triggered') {
      return policy.notifyOnTrigger;
    }
    if (notificationType === 'recovered') {
      return policy.notifyOnRecovery;
    }
    return policy.notifyOnIgnore;
  }

  private buildMailMessage(
    policy: AlertPolicyRecord,
    rule: AlertRuleRecord,
    snapshot: AlertEvaluationSnapshot,
    notificationType: 'triggered' | 'recovered' | 'ignored',
    triggerValue: number,
    thresholdValue: number,
    sampleCount: number,
    details: string,
    actionNote: string,
    actedBy: string,
  ) {
    const replacements: Record<string, string> = {
      projectId: rule.projectId,
      ruleName: rule.name,
      notificationType: notificationType === 'triggered' ? '触发' : notificationType === 'recovered' ? '恢复' : '忽略',
      triggerValue: String(triggerValue),
      thresholdValue: String(thresholdValue),
      sampleCount: String(sampleCount),
      errorCount: String(snapshot.errorCount),
      formSuccessRatePct: (snapshot.formSuccessRate * 100).toFixed(1),
      apiFailureRatePct: (snapshot.apiFailureRate * 100).toFixed(1),
      details,
      actionNote: actionNote || '--',
      actedBy: actedBy || '--',
      timestamp: new Date().toISOString(),
    };
    const compile = (template: string) => template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => replacements[key] ?? '');
    return {
      subject: compile(policy.templateSubject),
      body: compile(policy.templateBody),
    };
  }
}
