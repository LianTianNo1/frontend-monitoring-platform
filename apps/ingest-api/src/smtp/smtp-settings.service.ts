import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import nodemailer from 'nodemailer';
import { MysqlStoreService, type SmtpSettingsRecord } from '../storage/mysql-store.service';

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

export type SendProjectMailInput = {
  projectId?: string;
  to?: string;
  subject: string;
  text: string;
};

@Injectable()
export class SmtpSettingsService {
  constructor(@Inject(MysqlStoreService) private readonly mysqlStoreService: MysqlStoreService) {}

  getSettings(projectId?: string) {
    return this.mysqlStoreService.getSmtpSettings(projectId?.trim() || 'project_web_store');
  }

  getResolvedSettings(projectId?: string) {
    return this.mysqlStoreService.getResolvedSmtpSettings(projectId?.trim() || 'project_web_store');
  }

  async updateSettings(input: UpdateSmtpSettingsDto) {
    this.validateSettings(input);
    return this.mysqlStoreService.upsertSmtpSettings({
      projectId: input.projectId?.trim() || 'project_web_store',
      host: input.host.trim(),
      port: Number(input.port),
      secure: Boolean(input.secure),
      user: input.user.trim(),
      pass: input.pass,
      from: input.from.trim(),
      to: input.to.trim(),
    });
  }

  async sendTestMail(input: TestSmtpDto) {
    try {
      return await this.sendProjectMail({
        projectId: input.projectId,
        to: input.to,
        subject: input.subject?.trim() || 'SMTP 测试邮件',
        text: input.text?.trim() || `这是一封来自 frontend-monitoring-platform 的 SMTP 测试邮件。\n\n发送时间：${new Date().toISOString()}`,
      });
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      throw new BadRequestException(error instanceof Error ? error.message : 'SMTP 测试失败');
    }
  }

  async sendProjectMail(input: SendProjectMailInput) {
    const settings = await this.getResolvedSettings(input.projectId);
    this.ensureConfigured(settings);

    try {
      const transporter = nodemailer.createTransport({
        host: settings.host,
        port: settings.port,
        secure: settings.secure,
        auth: {
          user: settings.user,
          pass: settings.pass,
        },
        connectionTimeout: 15000,
        greetingTimeout: 15000,
        socketTimeout: 20000,
      });

      await transporter.verify();

      const target = input.to?.trim() || settings.to;
      if (!target) {
        throw new BadRequestException('SMTP 收件人不能为空');
      }

      const info = await transporter.sendMail({
        from: settings.from,
        to: target,
        subject: input.subject.trim(),
        text: input.text,
      });

      return {
        success: true,
        messageId: info.messageId,
        accepted: info.accepted,
        rejected: info.rejected,
        response: info.response,
        target,
        from: settings.from,
        projectId: settings.projectId,
      };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      throw new BadRequestException(this.formatSmtpError(error, settings));
    }
  }

  private validateSettings(input: UpdateSmtpSettingsDto) {
    if (!input.host?.trim()) {
      throw new BadRequestException('SMTP host 不能为空');
    }
    if (!Number.isInteger(Number(input.port)) || Number(input.port) <= 0) {
      throw new BadRequestException('SMTP port 非法');
    }
    if (!input.user?.trim()) {
      throw new BadRequestException('SMTP user 不能为空');
    }
    if (!input.pass) {
      throw new BadRequestException('SMTP pass 不能为空');
    }
    if (!input.from?.trim()) {
      throw new BadRequestException('SMTP from 不能为空');
    }
    if (!input.to?.trim()) {
      throw new BadRequestException('SMTP to 不能为空');
    }
  }

  private ensureConfigured(settings: SmtpSettingsRecord) {
    this.validateSettings({
      host: settings.host,
      port: settings.port,
      secure: settings.secure,
      user: settings.user,
      pass: settings.pass,
      from: settings.from,
      to: settings.to,
    });
  }

  private formatSmtpError(error: unknown, settings: SmtpSettingsRecord) {
    const smtpError = error as {
      code?: string;
      command?: string;
      message?: string;
    };

    const baseMessage = smtpError?.message || 'SMTP 测试失败';
    const tips: string[] = [];

    if (settings.port === 465 && !settings.secure) {
      tips.push('当前配置为 465 + secure=false，通常应改为 secure=true。');
    }

    if (settings.port === 587 && settings.secure) {
      tips.push('当前配置为 587 + secure=true，通常应改为 secure=false。');
    }

    if (smtpError?.code === 'ETIMEDOUT' || /Greeting never received/i.test(baseMessage)) {
      tips.push('SMTP 服务器握手超时，请检查 host/port/secure 组合、外网连通性，以及邮件服务商是否允许 SMTP。');
    }

    if (/Invalid login|authentication|auth/i.test(baseMessage)) {
      tips.push('请确认使用的是 SMTP 授权码，而不是邮箱登录密码。');
    }

    const suffix = tips.length ? ` 建议：${tips.join(' ')}` : '';
    const code = smtpError?.code ? ` [${smtpError.code}]` : '';
    const command = smtpError?.command ? ` [${smtpError.command}]` : '';

    return `${baseMessage}${code}${command}${suffix}`;
  }
}
