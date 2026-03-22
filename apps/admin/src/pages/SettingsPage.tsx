import { SectionCard } from '@monitor/ui-kit';
import { useEffect, useMemo, useState } from 'react';
import { useProjectContext } from '../context/ProjectContext';
import {
  fetchAlertNotifications,
  fetchAlertPolicy,
  fetchAlertRules,
  fetchAlertSnapshot,
  fetchProjectSmtpSettings,
  saveAlertPolicy,
  saveAlertRule,
  saveProjectSmtpSettings,
  sendTestEmail,
  type AlertNotification,
  type AlertPolicy,
  type AlertRule,
  type SmtpSettings,
  updateAlertLifecycle,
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

const initialPolicy: AlertPolicy = {
  projectId: '',
  defaultRecipients: '',
  notifyOnTrigger: true,
  notifyOnRecovery: true,
  notifyOnIgnore: false,
  templateSubject: '',
  templateBody: '',
  updatedAt: null,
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
  const [alertRules, setAlertRules] = useState<AlertRule[]>([]);
  const [alertNotifications, setAlertNotifications] = useState<AlertNotification[]>([]);
  const [alertPolicy, setAlertPolicy] = useState<AlertPolicy>(initialPolicy);
  const [snapshot, setSnapshot] = useState<{
    errorCount: number;
    formSubmits: number;
    formSuccessRate: number;
    apiRequestCount: number;
    apiFailureCount: number;
    apiFailureRate: number;
  } | null>(null);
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
        const [rules, notifications, nextSnapshot, policy] = await Promise.all([
          fetchAlertRules(currentProjectId),
          fetchAlertNotifications(currentProjectId),
          fetchAlertSnapshot(currentProjectId),
          fetchAlertPolicy(currentProjectId),
        ]);
        setAlertRules(rules);
        setAlertNotifications(notifications);
        setAlertPolicy(policy);
        setSnapshot({
          errorCount: nextSnapshot.errorCount,
          formSubmits: nextSnapshot.formSubmits,
          formSuccessRate: nextSnapshot.formSuccessRate,
          apiRequestCount: nextSnapshot.apiRequestCount,
          apiFailureCount: nextSnapshot.apiFailureCount,
          apiFailureRate: nextSnapshot.apiFailureRate,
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
    recipient: form.to || alertPolicy.defaultRecipients || '--',
  }), [alertPolicy.defaultRecipients, form]);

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

  function updateRule(ruleKey: AlertRule['ruleKey'], patch: Partial<AlertRule>) {
    setAlertRules((current) => current.map((rule) => (rule.ruleKey === ruleKey ? { ...rule, ...patch } : rule)));
  }

  function updatePolicy(patch: Partial<AlertPolicy>) {
    setAlertPolicy((current) => ({ ...current, ...patch }));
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

  async function handleSaveRule(rule: AlertRule) {
    setError('');
    setStatus('');

    try {
      const saved = await saveAlertRule({
        ...rule,
        projectId: currentProjectId ?? rule.projectId,
      });
      setAlertRules((current) => current.map((item) => (item.ruleKey === saved.ruleKey ? saved : item)));
      setStatus(`规则「${saved.name}」已保存。`);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : '告警规则保存失败');
    }
  }

  async function handleSavePolicy() {
    setError('');
    setStatus('');

    try {
      const saved = await saveAlertPolicy({
        ...alertPolicy,
        projectId: currentProjectId ?? alertPolicy.projectId,
      });
      setAlertPolicy(saved);
      setStatus('项目级通知策略已保存。');
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : '项目级通知策略保存失败');
    }
  }

  async function handleLifecycle(ruleKey: AlertRule['ruleKey'], action: 'recover' | 'ignore') {
    setError('');
    setStatus('');

    try {
      const notifications = await updateAlertLifecycle({
        projectId: currentProjectId,
        ruleKey,
        action,
        actedBy: 'admin-ui',
        note: action === 'recover' ? '控制台手动恢复' : '控制台手动忽略',
      });
      setAlertNotifications(notifications);
      setStatus(action === 'recover' ? '已手动恢复告警。' : '已手动忽略告警。');
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : '告警状态更新失败');
    }
  }

  return (
    <div className="page-grid">
      <section className="dashboard-hero dashboard-hero-compact page-hero-settings">
        <div className="dashboard-hero-main">
          <p className="eyebrow">SMTP Settings</p>
          <h3>把邮件通道配置与验证收进同一张控制台，支持按项目隔离邮件通知配置。</h3>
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
        title="项目级通知策略与模板"
        subtitle="支持项目级默认收件人、触发/恢复/忽略通知开关，以及邮件标题/正文模板"
        accent="linear-gradient(135deg, #364d2a, #5ea05f)"
      >
        <div className="release-form-grid settings-form-grid">
          <label className="filter-field release-form-grid-wide">
            <span>默认收件人</span>
            <input value={alertPolicy.defaultRecipients} onChange={(event) => updatePolicy({ defaultRecipients: event.target.value })} placeholder="留空则回退到 SMTP To" />
          </label>
          <label className="filter-field settings-checkbox-field">
            <span>触发通知</span>
            <button type="button" className={alertPolicy.notifyOnTrigger ? 'settings-toggle settings-toggle-active' : 'settings-toggle'} onClick={() => updatePolicy({ notifyOnTrigger: !alertPolicy.notifyOnTrigger })}>
              <span className="settings-toggle-knob" />
              <strong>{alertPolicy.notifyOnTrigger ? '已开启' : '已关闭'}</strong>
            </button>
          </label>
          <label className="filter-field settings-checkbox-field">
            <span>恢复通知</span>
            <button type="button" className={alertPolicy.notifyOnRecovery ? 'settings-toggle settings-toggle-active' : 'settings-toggle'} onClick={() => updatePolicy({ notifyOnRecovery: !alertPolicy.notifyOnRecovery })}>
              <span className="settings-toggle-knob" />
              <strong>{alertPolicy.notifyOnRecovery ? '已开启' : '已关闭'}</strong>
            </button>
          </label>
          <label className="filter-field settings-checkbox-field">
            <span>忽略通知</span>
            <button type="button" className={alertPolicy.notifyOnIgnore ? 'settings-toggle settings-toggle-active' : 'settings-toggle'} onClick={() => updatePolicy({ notifyOnIgnore: !alertPolicy.notifyOnIgnore })}>
              <span className="settings-toggle-knob" />
              <strong>{alertPolicy.notifyOnIgnore ? '已开启' : '已关闭'}</strong>
            </button>
          </label>
          <label className="filter-field release-form-grid-wide">
            <span>标题模板</span>
            <input value={alertPolicy.templateSubject} onChange={(event) => updatePolicy({ templateSubject: event.target.value })} placeholder="支持 {{projectId}} / {{ruleName}} / {{notificationType}}" />
          </label>
          <label className="filter-field release-form-grid-wide">
            <span>正文模板</span>
            <textarea value={alertPolicy.templateBody} onChange={(event) => updatePolicy({ templateBody: event.target.value })} rows={8} />
          </label>
        </div>
        <div className="release-form-actions settings-form-actions">
          <button type="button" onClick={handleSavePolicy}>保存通知策略</button>
        </div>
      </SectionCard>

      <SectionCard
        title="基础告警规则"
        subtitle="新增错误数、表单成功率、接口失败数、接口失败率四类规则，支持项目级收件人覆盖"
        accent="linear-gradient(135deg, #17324b, #286f95)"
      >
        {snapshot ? (
          <p className="status-message">
            当前窗口快照：近 10 分钟错误数 {snapshot.errorCount}，近 30 分钟表单提交 {snapshot.formSubmits}，成功率 {(snapshot.formSuccessRate * 100).toFixed(1)}%，近 15 分钟接口失败 {snapshot.apiFailureCount}/{snapshot.apiRequestCount}，失败率 {(snapshot.apiFailureRate * 100).toFixed(1)}%
          </p>
        ) : null}

        <div className="settings-note-stack">
          {alertRules.map((rule) => {
            const isCountRule = rule.ruleKey === 'error_spike' || rule.ruleKey === 'http_failure_spike';
            return (
              <article key={rule.ruleKey} className="monitoring-mini-stat monitoring-mini-stat-neutral">
                <div className="release-form-grid settings-form-grid" style={{ marginTop: 12 }}>
                  <label className="filter-field">
                    <span>规则名</span>
                    <input value={rule.name} onChange={(event) => updateRule(rule.ruleKey, { name: event.target.value })} />
                  </label>
                  <label className="filter-field settings-checkbox-field">
                    <span>启用</span>
                    <button type="button" className={rule.enabled ? 'settings-toggle settings-toggle-active' : 'settings-toggle'} onClick={() => updateRule(rule.ruleKey, { enabled: !rule.enabled })}>
                      <span className="settings-toggle-knob" />
                      <strong>{rule.enabled ? '已启用' : '已停用'}</strong>
                    </button>
                  </label>
                  <label className="filter-field">
                    <span>窗口(分钟)</span>
                    <input type="number" value={rule.windowMinutes} onChange={(event) => updateRule(rule.ruleKey, { windowMinutes: Number(event.target.value) || 0 })} />
                  </label>
                  <label className="filter-field">
                    <span>{isCountRule ? '次数阈值' : '比例阈值(0-1)'}</span>
                    <input
                      type="number"
                      step={isCountRule ? '1' : '0.01'}
                      value={String(isCountRule ? (rule.thresholdCount ?? 0) : (rule.thresholdRate ?? 0))}
                      onChange={(event) => updateRule(rule.ruleKey, isCountRule ? { thresholdCount: Number(event.target.value) || 0 } : { thresholdRate: Number(event.target.value) || 0 })}
                    />
                  </label>
                  <label className="filter-field">
                    <span>最小样本</span>
                    <input type="number" value={rule.minSamples} onChange={(event) => updateRule(rule.ruleKey, { minSamples: Number(event.target.value) || 0 })} />
                  </label>
                  <label className="filter-field">
                    <span>冷却(分钟)</span>
                    <input type="number" value={rule.cooldownMinutes} onChange={(event) => updateRule(rule.ruleKey, { cooldownMinutes: Number(event.target.value) || 0 })} />
                  </label>
                  <label className="filter-field release-form-grid-wide">
                    <span>单独收件人(可选)</span>
                    <input value={rule.recipients} onChange={(event) => updateRule(rule.ruleKey, { recipients: event.target.value })} placeholder="留空则使用项目级通知策略 / SMTP To" />
                  </label>
                </div>
                <div className="release-form-actions settings-form-actions">
                  <button type="button" onClick={() => handleSaveRule(rule)}>保存规则</button>
                  <button type="button" className="secondary-action" onClick={() => handleLifecycle(rule.ruleKey, 'recover')}>手动恢复</button>
                  <button type="button" className="secondary-action" onClick={() => handleLifecycle(rule.ruleKey, 'ignore')}>手动忽略</button>
                </div>
              </article>
            );
          })}
        </div>
      </SectionCard>

      <SectionCard
        title="告警发送记录"
        subtitle="展示真实告警发送结果，包括触发/恢复/忽略、生命周期状态、目标收件人和触发值"
        accent="linear-gradient(135deg, #2f2446, #7b4fb8)"
      >
        {alertNotifications.length ? (
          <div className="settings-note-stack">
            {alertNotifications.map((item) => (
              <article key={item.id} className={item.status === 'sent' ? 'monitoring-mini-stat monitoring-mini-stat-mint' : 'monitoring-mini-stat monitoring-mini-stat-alert'}>
                <span>{new Date(item.createdAt).toLocaleString('zh-CN')}</span>
                <strong>{item.ruleName}</strong>
                <p>状态：{item.status} ｜ 类型：{item.notificationType} ｜ 生命周期：{item.lifecycleStatus} ｜ 收件人：{item.sentTo || '--'}</p>
                <p>触发值：{item.triggerValue} ｜ 阈值：{item.thresholdValue} ｜ 样本量：{item.sampleCount}</p>
                <p>{item.errorMessage || item.subject}</p>
                {item.actionNote ? <p>备注：{item.actionNote}{item.actedBy ? `（${item.actedBy}）` : ''}</p> : null}
              </article>
            ))}
          </div>
        ) : (
          <p className="status-message">暂无告警发送记录。</p>
        )}
      </SectionCard>
    </div>
  );
}
