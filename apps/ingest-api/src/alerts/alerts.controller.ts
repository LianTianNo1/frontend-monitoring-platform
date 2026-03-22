import { Body, Controller, Get, Inject, Patch, Post, Query } from '@nestjs/common';
import { AlertsService } from './alerts.service';
import type { AlertRuleKey } from '../storage/mysql-store.service';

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

type UpdateAlertLifecycleDto = {
  projectId?: string;
  ruleKey: AlertRuleKey;
  action: 'recover' | 'ignore';
  note?: string;
  actedBy?: string;
};

@Controller('api/settings/alerts')
export class AlertsController {
  constructor(@Inject(AlertsService) private readonly alertsService: AlertsService) {}

  @Get('rules')
  getRules(@Query('projectId') projectId?: string) {
    return this.alertsService.getRules(projectId);
  }

  @Patch('rules')
  updateRule(@Body() body: UpdateAlertRuleDto) {
    return this.alertsService.updateRule(body);
  }

  @Get('notifications')
  getNotifications(@Query('projectId') projectId?: string) {
    return this.alertsService.getNotifications(projectId);
  }

  @Get('policy')
  getPolicy(@Query('projectId') projectId?: string) {
    return this.alertsService.getPolicy(projectId);
  }

  @Patch('policy')
  updatePolicy(@Body() body: UpdateAlertPolicyDto) {
    return this.alertsService.updatePolicy(body);
  }

  @Get('snapshot')
  getSnapshot(@Query('projectId') projectId?: string) {
    return this.alertsService.getSnapshot(projectId);
  }

  @Post('lifecycle')
  updateLifecycle(@Body() body: UpdateAlertLifecycleDto) {
    return this.alertsService.updateAlertLifecycle(body);
  }

  @Post('evaluate')
  evaluate(@Body() body: { projectId?: string }) {
    return this.alertsService.evaluateProjectAlerts(body.projectId);
  }
}
