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

  @Get('snapshot')
  getSnapshot(@Query('projectId') projectId?: string) {
    return this.alertsService.getSnapshot(projectId);
  }

  @Post('evaluate')
  evaluate(@Body() body: { projectId?: string }) {
    return this.alertsService.evaluateProjectAlerts(body.projectId);
  }
}
