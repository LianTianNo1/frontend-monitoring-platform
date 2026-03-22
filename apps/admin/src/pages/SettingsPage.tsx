import { SectionCard } from '@monitor/ui-kit';
import { useEffect, useMemo, useState } from 'react';
import { useProjectContext } from '../context/ProjectContext';
import {
  fetchProjectSmtpSettings,
  saveProjectSmtpSettings,
  sendTestEmail,
  type SmtpSettings,
} from '../lib/api';

const initialForm: SmtpSettings = {
  host: '',
  port: 465,
  secure: true,
  user: '',
  pass: '',
  from: '',
  to: '',
};

function normalizeForm(form: SmtpSettings): SmtpSettings {
  return {
    host: form.host.trim(),
    port: Number(form.port) || 0,
    secure: Boolean(form.secure),
    user: form.user.trim(),
    pass: form.pass,
    from: form.from.trim(),
    to: form.to.trim(),
  };
}

function validateForm(form: SmtpSettings) {
  if (!form.host || !form.user || !form.pass || !form.from || !form.to) {
    return '请完整填写 SMTP host / user / pass / from / to';
  }

  if (!Number.isInteger(form.port) || form.port <= 0) {
    return 'SMTP port 必须是大于 0 的整数';
  }

  return '';
}

export function SettingsPage() {
  const { currentProject, currentProjectId } = useProjectContext();
  const [form, setForm] = useState<SmtpSettings>(initialForm);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!currentProjectId) {
      setLoading(false);
      return;
    }

    let active = true;

    setLoading(true);
    fetchProjectSmtpSettings(currentProjectId)
      .then(async (data) => {
        if (!active) {
          return;
        }

        setForm({
          projectId: currentProjectId,
          host: data.host ?? '',
          port: data.port ?? 465,
          secure: Boolean(data.secure),
          user: data.user ?? '',
          pass: data.pass ?? '',
          from: data.from ?? '',
          to: data.to ?? '',
        });
      })
      .catch((nextError: Error) => {
        if (!active) {
          return;
        }

        setLoadError(nextError.message);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [currentProjectId]);

  const summary = useMemo(() => ({
    endpoint: form.host ? `${form.host}:${form.port || '--'}` : '--',
    transport: form.secure ? 'Secure SMTP' : 'Plain / STARTTLS',
    recipient: form.to || '--',
  }), [form]);

  const connectionHint = useMemo(() => {
    if (form.port === 465) {
      return form.secure
        ? '465 端口通常使用 SSL/TLS，当前配置正确。'
        : '465 端口通常需要开启 SSL/TLS，否则容易出现 Greeting never received。';
    }

    if (form.port === 587) {
      return form.secure
        ? '587 端口通常配合 secure=false 与 STARTTLS。'
        : '587 端口通常配合 secure=false，由服务端升级到 STARTTLS。';
    }

    return '请确认 host / port / secure 与邮件服务商要求一致。';
  }, [form.port, form.secure]);

  function updateField<K extends keyof SmtpSettings>(key: K, value: SmtpSettings[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function persistSettings() {
    const payload = normalizeForm(form);
    const validationMessage = validateForm(payload);
    if (validationMessage) {
      throw new Error(validationMessage);
    }

    const saved = await saveProjectSmtpSettings({ ...payload, projectId: currentProjectId });
    setForm(saved);
    return saved;
  }

  async function handleSave() {
    setError('');
    setStatus('');
    setSubmitting(true);

    try {
      await persistSettings();
      setStatus('SMTP 配置已保存。');
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : 'SMTP 配置保存失败');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendTest() {
    setError('');
    setStatus('');
    setSending(true);

    try {
      const saved = await persistSettings();
      const result = await sendTestEmail({
        projectId: currentProjectId,
        to: saved.to,
        subject: 'Frontend Monitoring SMTP 测试邮件',
        text: `SMTP 测试成功触发。\n\nHost: ${saved.host}\nPort: ${saved.port}\nSecure: ${saved.secure ? 'true' : 'false'}`,
      });

      setStatus(`测试邮件发送成功，Message ID：${result.messageId}`);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : '测试邮件发送失败');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="page-grid">
      <section className="dashboard-hero dashboard-hero-compact page-hero-settings">
        <div className="dashboard-hero-main">
          <p className="eyebrow">SMTP Settings</p>
          <h3>将 SMTP 发信通道单独收束为基础设施配置页，专注完成项目级邮件出口的连接、校验与联调。</h3>
          <p>当前项目：{currentProject?.name ?? '未选择项目'}。切换侧栏项目后，设置页会自动切换到对应项目的 SMTP 配置。</p>
        </div>
        <div className="dashboard-hero-side">
          <div>
            <span>Endpoint</span>
            <strong>{summary.endpoint}</strong>
          </div>
          <div>
            <span>Transport</span>
            <strong>{summary.transport}</strong>
          </div>
          <div>
            <span>Recipient</span>
            <strong>{summary.recipient}</strong>
          </div>
        </div>
      </section>

      <SectionCard
        title="SMTP 配置"
        subtitle="保存 host / port / secure / user / pass / from / to，并直接发送测试邮件"
        accent="linear-gradient(135deg, #1d3658, #4c76bd)"
      >
        {loading ? <p className="status-message">SMTP 配置加载中...</p> : null}
        {loadError ? <p className="status-message error">加载失败: {loadError}</p> : null}
        {!loading && !loadError ? <p className="status-message">连接提示：{connectionHint}</p> : null}

        <div className="settings-layout">
          <form className="release-form release-form-elevated" onSubmit={(event) => event.preventDefault()}>
            <div className="release-form-grid settings-form-grid">
              <label className="filter-field">
                <span>Host</span>
                <input value={form.host} onChange={(event) => updateField('host', event.target.value)} placeholder="smtp.example.com" />
              </label>
              <label className="filter-field">
                <span>Port</span>
                <input type="number" value={String(form.port || '')} onChange={(event) => updateField('port', Number.parseInt(event.target.value || '0', 10) || 0)} placeholder="465 / 587" />
              </label>
              <label className="filter-field settings-checkbox-field">
                <span>Secure</span>
                <button type="button" className={form.secure ? 'settings-toggle settings-toggle-active' : 'settings-toggle'} onClick={() => updateField('secure', !form.secure)}>
                  <span className="settings-toggle-knob" />
                  <strong>{form.secure ? '已启用 SSL / TLS' : '未启用 SSL / TLS'}</strong>
                </button>
              </label>
              <label className="filter-field">
                <span>User</span>
                <input value={form.user} onChange={(event) => updateField('user', event.target.value)} placeholder="SMTP 用户名" />
              </label>
              <label className="filter-field">
                <span>Pass</span>
                <input type="password" value={form.pass} onChange={(event) => updateField('pass', event.target.value)} placeholder="SMTP 密码或授权码" />
              </label>
              <label className="filter-field release-form-grid-wide">
                <span>From</span>
                <input value={form.from} onChange={(event) => updateField('from', event.target.value)} placeholder="Monitor <monitor@example.com>" />
              </label>
              <label className="filter-field release-form-grid-wide">
                <span>To</span>
                <input value={form.to} onChange={(event) => updateField('to', event.target.value)} placeholder="ops@example.com" />
              </label>
            </div>

            <div className="release-form-actions settings-form-actions">
              <button type="button" disabled={submitting} onClick={handleSave}>{submitting ? '保存中...' : '保存'}</button>
              <button type="button" className="secondary-action" disabled={sending} onClick={handleSendTest}>{sending ? '发送中...' : '发送测试邮件'}</button>
            </div>
          </form>
        </div>

        {status ? <p className="status-message">{status}</p> : null}
        {error ? <p className="status-message error">{error}</p> : null}
      </SectionCard>

      <SectionCard
        title="告警中心入口"
        subtitle="规则、生命周期、模板和项目策略已经拆分为独立产品页，便于按职责管理"
        accent="linear-gradient(135deg, #274a66, #6ab2de)"
      >
        <div className="settings-note-stack">
          <article className="monitoring-mini-stat monitoring-mini-stat-neutral">
            <span>告警规则</span>
            <strong>/alerts/rules</strong>
            <p>查看规则列表、编辑阈值参数，并执行手动恢复 / 忽略的生命周期动作。</p>
          </article>
          <article className="monitoring-mini-stat monitoring-mini-stat-mint">
            <span>通知记录</span>
            <strong>/alerts/notifications</strong>
            <p>回看触发 / 恢复 / 忽略通知的详细投递结果与邮件内容。</p>
          </article>
          <article className="monitoring-mini-stat monitoring-mini-stat-alert">
            <span>模板与策略</span>
            <strong>/alerts/templates · /alerts/policy</strong>
            <p>分别管理邮件模板内容与项目级通知开关、默认收件链路。</p>
          </article>
        </div>
      </SectionCard>
    </div>
  );
}
