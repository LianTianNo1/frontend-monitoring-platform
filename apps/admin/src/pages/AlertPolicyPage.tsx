import { SectionCard } from '@monitor/ui-kit';
import { useEffect, useMemo, useState } from 'react';
import { useProjectContext } from '../context/ProjectContext';
import {
  fetchAlertPolicy,
  fetchProjectSmtpSettings,
  saveAlertPolicy,
  type AlertPolicy,
  type SmtpSettings,
} from '../lib/api';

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

const initialSmtp: SmtpSettings = {
  host: '',
  port: 465,
  secure: true,
  user: '',
  pass: '',
  from: '',
  to: '',
};

export function AlertPolicyPage() {
  const { currentProject, currentProjectId } = useProjectContext();
  const [policy, setPolicy] = useState<AlertPolicy>(initialPolicy);
  const [smtp, setSmtp] = useState<SmtpSettings>(initialSmtp);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!currentProjectId) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError('');

    Promise.all([fetchAlertPolicy(currentProjectId), fetchProjectSmtpSettings(currentProjectId)])
      .then(([nextPolicy, nextSmtp]) => {
        if (!active) return;
        setPolicy(nextPolicy);
        setSmtp(nextSmtp);
      })
      .catch((nextError: Error) => {
        if (!active) return;
        setError(nextError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [currentProjectId]);

  const recipientSummary = useMemo(() => {
    return policy.defaultRecipients.trim() || smtp.to.trim() || '尚未配置';
  }, [policy.defaultRecipients, smtp.to]);

  const activeChannels = [
    policy.notifyOnTrigger ? '触发通知' : null,
    policy.notifyOnRecovery ? '恢复通知' : null,
    policy.notifyOnIgnore ? '忽略通知' : null,
  ].filter(Boolean).length;
  const recipientCount = recipientSummary === '尚未配置' ? 0 : recipientSummary.split(',').map((item) => item.trim()).filter(Boolean).length;
  const policyRouteLabel = [
    policy.notifyOnTrigger ? 'trigger' : null,
    policy.notifyOnRecovery ? 'recovery' : null,
    policy.notifyOnIgnore ? 'ignore' : null,
  ].filter(Boolean).join(' / ') || 'none';

  async function handleSave() {
    setStatus('');
    setError('');
    setSaving(true);
    try {
      const saved = await saveAlertPolicy({
        ...policy,
        projectId: currentProjectId || policy.projectId,
      });
      setPolicy(saved);
      setStatus('项目级通知策略已保存。');
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : '通知策略保存失败');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-grid">
      <section className="dashboard-hero dashboard-hero-compact page-hero-alerts-policy">
        <div className="dashboard-hero-main">
          <p className="eyebrow">Alert Center / Project Policy</p>
          <h3>将项目级通知策略独立出来，让告警升级路径、默认收件人与 SMTP 落点一眼可见。</h3>
          <p>当前项目：{currentProject?.name ?? '未选择项目'}。该页面控制项目默认收件人和触发 / 恢复 / 忽略的通知行为，并关联当前 SMTP 落点。</p>
        </div>
        <div className="dashboard-hero-side">
          <div>
            <span>Recipients</span>
            <strong>{recipientCount || '--'}</strong>
          </div>
          <div>
            <span>Events Enabled</span>
            <strong>{activeChannels}</strong>
          </div>
          <div>
            <span>SMTP Host</span>
            <strong>{smtp.host || '--'}</strong>
          </div>
          <div>
            <span>Fallback To</span>
            <strong>{smtp.to || '--'}</strong>
          </div>
        </div>
      </section>

      <SectionCard
        title="项目级通知策略"
        subtitle="策略不只是几个开关，还要清楚说明默认收件链路、通知覆盖关系与最终投递出口"
        accent="linear-gradient(135deg, #365c45, #74c698)"
      >
        {loading ? <p className="status-message">项目通知策略加载中...</p> : null}
        {status ? <p className="status-message">{status}</p> : null}
        {error ? <p className="status-message error">{error}</p> : null}

        <div className="settings-layout">
          <form className="release-form release-form-elevated" onSubmit={(event) => event.preventDefault()}>
            <div className="toolbar-meta-strip">
              <span className="table-chip table-chip-muted">recipients {recipientCount || 0}</span>
              <span className="table-chip table-chip-muted">channels {activeChannels}</span>
              <span className="table-chip table-chip-muted">route {policyRouteLabel}</span>
            </div>

            <div className="release-form-grid settings-form-grid">
              <label className="filter-field release-form-grid-wide">
                <span>默认收件人</span>
                <input
                  value={policy.defaultRecipients}
                  onChange={(event) => setPolicy((current) => ({ ...current, defaultRecipients: event.target.value }))}
                  placeholder="多个邮箱可用逗号分隔；留空则回退至 SMTP To"
                />
              </label>

              <article className="inline-info-card release-form-grid-wide">
                <span>覆盖关系</span>
                <strong>Rule recipients → Project recipients → SMTP To</strong>
                <p>不改变现有策略逻辑，只把最终命中链路明确展示，减少配置误解。</p>
              </article>

              <article className="inline-info-card">
                <span>当前命中出口</span>
                <strong>{smtp.host ? `${smtp.host}:${smtp.port}` : '未配置 SMTP Host'}</strong>
                <p>{smtp.secure ? 'SSL/TLS 安全连接' : 'Plain / STARTTLS 连接'}</p>
              </article>

              <article className="inline-info-card">
                <span>默认发件人</span>
                <strong>{smtp.from || '未配置发件人'}</strong>
                <p>{smtp.user ? `认证账号 ${smtp.user}` : '尚未配置 SMTP 用户名'}</p>
              </article>

              <label className="filter-field settings-checkbox-field">
                <span>触发时通知</span>
                <button type="button" className={policy.notifyOnTrigger ? 'settings-toggle settings-toggle-active' : 'settings-toggle'} onClick={() => setPolicy((current) => ({ ...current, notifyOnTrigger: !current.notifyOnTrigger }))}>
                  <span className="settings-toggle-knob" />
                  <strong>{policy.notifyOnTrigger ? '已开启' : '已关闭'}</strong>
                </button>
              </label>

              <label className="filter-field settings-checkbox-field">
                <span>恢复时通知</span>
                <button type="button" className={policy.notifyOnRecovery ? 'settings-toggle settings-toggle-active' : 'settings-toggle'} onClick={() => setPolicy((current) => ({ ...current, notifyOnRecovery: !current.notifyOnRecovery }))}>
                  <span className="settings-toggle-knob" />
                  <strong>{policy.notifyOnRecovery ? '已开启' : '已关闭'}</strong>
                </button>
              </label>

              <label className="filter-field settings-checkbox-field">
                <span>忽略时通知</span>
                <button type="button" className={policy.notifyOnIgnore ? 'settings-toggle settings-toggle-active' : 'settings-toggle'} onClick={() => setPolicy((current) => ({ ...current, notifyOnIgnore: !current.notifyOnIgnore }))}>
                  <span className="settings-toggle-knob" />
                  <strong>{policy.notifyOnIgnore ? '已开启' : '已关闭'}</strong>
                </button>
              </label>
            </div>

            <div className="release-form-actions settings-form-actions action-row-tight">
              <button type="button" className="primary-action" onClick={() => void handleSave()} disabled={saving}>{saving ? '保存中...' : '保存策略'}</button>
            </div>
          </form>

          <aside className="release-side-panel">
            <article className="monitoring-mini-stat monitoring-mini-stat-mint release-side-card">
              <span>最终默认收件链路</span>
              <strong>{recipientSummary}</strong>
              <p>规则级 recipients 优先；为空时回退到这里；若这里也为空，则继续回退到 SMTP To。</p>
            </article>
            <article className="monitoring-mini-stat monitoring-mini-stat-neutral release-side-card">
              <span>SMTP 出口</span>
              <strong>{smtp.from || '未配置发件人'}</strong>
              <p>{smtp.host ? `${smtp.host}:${smtp.port} / ${smtp.secure ? 'SSL/TLS' : 'Plain/STARTTLS'}` : '请前往设置页完成 SMTP 配置。'}</p>
            </article>
            <article className="monitoring-mini-stat monitoring-mini-stat-neutral release-side-card">
              <span>通知矩阵</span>
              <strong>{policyRouteLabel}</strong>
              <p>统一展示项目级通知事件范围，减少“规则触发了但为什么没有发信”的认知落差。</p>
            </article>
            <article className="monitoring-mini-stat monitoring-mini-stat-alert release-side-card">
              <span>策略说明</span>
              <strong>Project-Level Guardrail</strong>
              <p>适合统一管理值班邮箱、恢复通知节奏和忽略动作是否需要留痕广播。</p>
            </article>
          </aside>
        </div>
      </SectionCard>
    </div>
  );
}
