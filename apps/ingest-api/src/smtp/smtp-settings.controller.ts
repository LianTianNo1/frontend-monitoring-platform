import { Body, Controller, Get, Inject, Patch, Post, Query } from '@nestjs/common';
import { SmtpSettingsService } from './smtp-settings.service';

type UpdateSmtpSettingsDto = {
  projectId?: string;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  to: string;
};

type TestSmtpDto = {
  projectId?: string;
  to?: string;
  subject?: string;
  text?: string;
};

@Controller('api/settings/smtp')
export class SmtpSettingsController {
  constructor(@Inject(SmtpSettingsService) private readonly smtpSettingsService: SmtpSettingsService) {}

  @Get()
  getSettings(@Query('projectId') projectId?: string) {
    return this.smtpSettingsService.getSettings(projectId);
  }

  @Patch()
  updateSettings(@Body() body: UpdateSmtpSettingsDto) {
    return this.smtpSettingsService.updateSettings(body);
  }

  @Post('test')
  sendTestMail(@Body() body: TestSmtpDto) {
    return this.smtpSettingsService.sendTestMail(body);
  }
}
