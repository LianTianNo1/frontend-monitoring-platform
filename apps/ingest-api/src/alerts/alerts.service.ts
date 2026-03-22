import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { SmtpSettingsService } from '../smtp/smtp-settings.service';
import {
  type AlertEvaluationSnapshot,
  type AlertNotificationRecord,
  type AlertRuleKey,
  type AlertRuleRecord,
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

  getSnapshot(projectId?: string) {
    return this.mysqlStoreService.getAlertEvaluationSnapshot(projectId?.trim() || 'project_web_store');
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

  async evaluateProjectAlerts(projectId?: string) {
    const normalizedProjectId = projectId?.trim() || 'project_web_store';
    const rules = await this.mysqlStoreService.getAlertRules(normalizedProjectId);
    const snapshot = await this.mysqlStoreService.getAlertEvaluationSnapshot(normalizedProjectId);
    const results: Array<{ ruleKey: AlertRuleKey; status: 'triggered' | 'skipped'; reason: string }> = [];

    for (const rule of rules) {
      const evaluation = await this.evaluateRule(rule, snapshot);
      if (evaluation.shouldTrigger) {
        await this.deliverAlert(rule, snapshot, evaluation.triggerValue, evaluation.thresholdValue, evaluation.sampleCount);
        results.push({ ruleKey: rule.ruleKey, status: 'triggered', reason: evaluation.reason });
      } else {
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

  private async evaluateRule(rule: AlertRuleRecord, snapshot: AlertEvaluationSnapshot) {
    if (!rule.enabled) {
      return { shouldTrigger: false, reason: '规则已禁用', triggerValue: 0, thresholdValue: 0, sampleCount: 0 };
    }

    const lastNotification = await this.mysqlStoreService.getLatestAlertNotification(rule.projectId, rule.ruleKey);
    if (lastNotification && this.isCooldownActive(lastNotification, rule.cooldownMinutes)) {
      return { shouldTrigger: false, reason: '冷却时间内已发送', triggerValue: 0, thresholdValue: 0, sampleCount: 0 };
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
      };
    }

    return {
      shouldTrigger: triggerValue <= thresholdValue,
      reason: `最近 ${rule.windowMinutes} 分钟表单成功率 ${(triggerValue * 100).toFixed(1)}% / 阈值 ${(thresholdValue * 100).toFixed(1)}%`,
      triggerValue,
      thresholdValue,
      sampleCount,
    };
  }

  private isCooldownActive(notification: AlertNotificationRecord, cooldownMinutes: number) {
    const elapsed = Date.now() - new Date(notification.createdAt).getTime();
    return elapsed < cooldownMinutes * 60 * 1000;
  }

  private async deliverAlert(
    rule: AlertRuleRecord,
    snapshot: AlertEvaluationSnapshot,
    triggerValue: number,
    thresholdValue: number,
    sampleCount: number,
  ) {
    const resolvedSettings = await this.smtpSettingsService.getResolvedSettings(rule.projectId);
    const recipients = rule.recipients.trim() || resolvedSettings.to;
    if (!recipients.trim()) {
      return this.mysqlStoreService.recordAlertNotification({
        projectId: rule.projectId,
        ruleKey: rule.ruleKey,
        ruleName: rule.name,
        status: 'failed',
        sentTo: '',
        subject: `[Monitor告警][${rule.projectId}] ${rule.name}`,
        body: '未配置收件人，告警未发送。',
        errorMessage: '未配置收件人',
        triggerValue,
        thresholdValue,
        sampleCount,
      });
    }

    const subject = `[Monitor告警][${rule.projectId}] ${rule.name}`;
    const body = this.buildMailBody(rule, snapshot, triggerValue, thresholdValue, sampleCount);

    try {
      const result = await this.smtpSettingsService.sendProjectMail({
        projectId: rule.projectId,
        to: recipients,
        subject,
        text: body,
      });

      await this.mysqlStoreService.recordAlertNotification({
        projectId: rule.projectId,
        ruleKey: rule.ruleKey,
        ruleName: rule.name,
        status: 'sent',
        sentTo: recipients,
        subject,
        body,
        messageId: result.messageId,
        triggerValue,
        thresholdValue,
        sampleCount,
      });
    } catch (error) {
      await this.mysqlStoreService.recordAlertNotification({
        projectId: rule.projectId,
        ruleKey: rule.ruleKey,
        ruleName: rule.name,
        status: 'failed',
        sentTo: recipients,
        subject,
        body,
        errorMessage: error instanceof Error ? error.message : '告警邮件发送失败',
        triggerValue,
        thresholdValue,
        sampleCount,
      });
    }
  }

  private buildMailBody(
    rule: AlertRuleRecord,
    snapshot: AlertEvaluationSnapshot,
    triggerValue: number,
    thresholdValue: number,
    sampleCount: number,
  ) {
    if (rule.ruleKey === 'error_spike') {
      return [
        `项目：${rule.projectId}`,
        `规则：${rule.name}`,
        `最近 ${rule.windowMinutes} 分钟错误数：${triggerValue}`,
        `触发阈值：${thresholdValue}`,
        `表单提交数（近 30 分钟）：${snapshot.formSubmits}`,
        `表单成功率（近 30 分钟）：${(snapshot.formSuccessRate * 100).toFixed(1)}%`,
        `触发时间：${new Date().toISOString()}`,
      ].join('\n');
    }

    return [
      `项目：${rule.projectId}`,
      `规则：${rule.name}`,
      `最近 ${rule.windowMinutes} 分钟表单提交数：${sampleCount}`,
      `当前成功率：${(triggerValue * 100).toFixed(1)}%`,
      `触发阈值：${(thresholdValue * 100).toFixed(1)}%`,
      `最近 10 分钟错误数：${snapshot.errorCount}`,
      `触发时间：${new Date().toISOString()}`,
    ].join('\n');
  }
}
