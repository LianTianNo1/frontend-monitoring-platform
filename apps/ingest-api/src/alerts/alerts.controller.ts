import { Body, Controller, Get, Inject, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common';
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
  action: 'recover' | 'ignore' | 'activate';
  note?: string;
  actedBy?: string;
};

type UpdateAlertTemplateDto = {
  projectId?: string;
  subject: string;
  body: string;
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

  @Get('notifications/:id')
  async getNotificationDetail(@Param('id') id: string, @Query('projectId') projectId?: string) {
    const detail = await this.alertsService.getNotificationDetail(projectId, id);
    if (!detail) {
      throw new NotFoundException(`通知记录 ${id} 不存在`);
    }

    return detail;
  }

  @Get('policy')
  getPolicy(@Query('projectId') projectId?: string) {
    return this.alertsService.getPolicy(projectId);
  }

  @Get('template')
  getTemplate(@Query('projectId') projectId?: string) {
    return this.alertsService.getTemplate(projectId);
  }

  @Patch('policy')
  updatePolicy(@Body() body: UpdateAlertPolicyDto) {
    return this.alertsService.updatePolicy(body);
  }

  @Patch('template')
  updateTemplate(@Body() body: UpdateAlertTemplateDto) {
    return this.alertsService.updateTemplate(body);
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
