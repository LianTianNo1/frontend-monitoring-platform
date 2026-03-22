import { Body, Controller, Get, Inject, Patch, Post } from '@nestjs/common';
import { SmtpSettingsService } from './smtp-settings.service';

type UpdateSmtpSettingsDto = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  to: string;
};

type TestSmtpDto = {
  to?: string;
  subject?: string;
  text?: string;
};

@Controller('api/settings/smtp')
export class SmtpSettingsController {
  constructor(@Inject(SmtpSettingsService) private readonly smtpSettingsService: SmtpSettingsService) {}

  @Get()
  getSettings() {
    return this.smtpSettingsService.getSettings();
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
