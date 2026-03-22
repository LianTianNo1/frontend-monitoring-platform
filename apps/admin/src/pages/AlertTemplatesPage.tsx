import { SectionCard } from '@monitor/ui-kit';
import { useEffect, useMemo, useState } from 'react';
import { useProjectContext } from '../context/ProjectContext';
import { fetchAlertPolicy, saveAlertPolicy, type AlertPolicy } from '../lib/api';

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

const templateExampleValues = {
  projectId: 'web-storefront',
  ruleName: '接口失败率过高',
  notificationType: 'triggered',
  lifecycleStatus: 'active',
  triggerValue: '18.6%',
  thresholdValue: '12.0%',
  sampleCount: '162',
};

const templateTokens = Object.keys(templateExampleValues);

function renderTemplate(template: string) {
  return template.replace(/{{\s*(\w+)\s*}}/g, (_, token: keyof typeof templateExampleValues) => templateExampleValues[token] ?? `{{${token}}}`);
}

export function AlertTemplatesPage() {
  const { currentProject, currentProjectId } = useProjectContext();
  const [policy, setPolicy] = useState<AlertPolicy>(initialPolicy);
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
    fetchAlertPolicy(currentProjectId)
      .then((data) => {
        if (!active) return;
        setPolicy(data);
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

  const previewSubject = useMemo(() => renderTemplate(policy.templateSubject || '【{{projectId}}】{{ruleName}} / {{notificationType}}'), [policy.templateSubject]);
  const previewBody = useMemo(() => renderTemplate(policy.templateBody || '项目：{{projectId}}\n规则：{{ruleName}}\n状态：{{notificationType}} / {{lifecycleStatus}}\n触发值：{{triggerValue}}\n阈值：{{thresholdValue}}\n样本量：{{sampleCount}}'), [policy.templateBody]);
  const templateLineCount = (policy.templateBody || '').split('\n').filter(Boolean).length;
  const subjectLength = policy.templateSubject.length;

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
      setStatus('模板已保存。');
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : '模板保存失败');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="page-grid">
      <section className="dashboard-hero dashboard-hero-compact page-hero-alerts-templates">
        <div className="dashboard-hero-main">
          <p className="eyebrow">Alert Center / Templates</p>
          <h3>把邮件模板做成可预览、可编辑、可解释的内容工作台，而不是埋在配置里的两行字符串。</h3>
          <p>当前项目：{currentProject?.name ?? '未选择项目'}。编辑标题与正文后，右侧即时预览渲染结果，确保告警内容在真实投递前就足够清晰。</p>
        </div>
        <div className="dashboard-hero-side">
          <div>
            <span>Updated At</span>
            <strong>{policy.updatedAt ? new Date(policy.updatedAt).toLocaleDateString('zh-CN') : '--'}</strong>
          </div>
          <div>
            <span>Trigger Token</span>
            <strong>{'{{notificationType}}'}</strong>
          </div>
          <div>
            <span>Main Rule Token</span>
            <strong>{'{{ruleName}}'}</strong>
          </div>
          <div>
            <span>Body Lines</span>
            <strong>{templateLineCount}</strong>
          </div>
        </div>
      </section>

      <SectionCard
        title="模板编辑器"
        subtitle="沿用现有 alerts policy API，同时把模板能力包装成产品化的编辑与预览流程"
        accent="linear-gradient(135deg, #32586a, #79c8dd)"
      >
        {loading ? <p className="status-message">模板加载中...</p> : null}
        {status ? <p className="status-message">{status}</p> : null}
        {error ? <p className="status-message error">{error}</p> : null}

        <div className="alert-template-layout">
          <form className="release-form release-form-elevated alert-template-form" onSubmit={(event) => event.preventDefault()}>
            <div className="detail-subsection">
              <div className="detail-subsection-header">
                <strong>可用变量</strong>
                <span>支持直接写入模板字符串</span>
              </div>
              <div className="detail-pill-list detail-pill-list-token-grid">
                {templateTokens.map((token) => (
                  <span key={token} className="table-chip table-chip-muted">{`{{${token}}}`}</span>
                ))}
              </div>
            </div>

            <div className="toolbar-meta-strip">
              <span className="table-chip table-chip-muted">subject {subjectLength || 0} chars</span>
              <span className="table-chip table-chip-muted">body {templateLineCount || 0} lines</span>
              <span className="table-chip table-chip-muted">preview live</span>
            </div>

            <div className="detail-stat-grid detail-stat-grid-compact">
              <article>
                <span>默认主题</span>
                <strong>{policy.templateSubject ? '已自定义' : '使用回退模板'}</strong>
              </article>
              <article>
                <span>默认正文</span>
                <strong>{policy.templateBody ? '已自定义' : '使用回退模板'}</strong>
              </article>
            </div>

            <div className="release-form-grid settings-form-grid">
              <label className="filter-field release-form-grid-wide">
                <span>邮件标题模板</span>
                <input
                  value={policy.templateSubject}
                  onChange={(event) => setPolicy((current) => ({ ...current, templateSubject: event.target.value }))}
                  placeholder="例如：【{{projectId}}】{{ruleName}} / {{notificationType}}"
                />
              </label>
              <label className="filter-field release-form-grid-wide">
                <span>邮件正文模板</span>
                <textarea
                  rows={16}
                  value={policy.templateBody}
                  onChange={(event) => setPolicy((current) => ({ ...current, templateBody: event.target.value }))}
                  placeholder="在这里编写完整的告警邮件正文"
                />
              </label>
            </div>

            <div className="release-form-actions settings-form-actions action-row-tight">
              <button type="button" className="primary-action" onClick={() => void handleSave()} disabled={saving}>{saving ? '保存中...' : '保存模板'}</button>
            </div>
          </form>

          <aside className="alert-template-preview-panel">
            <article className="monitoring-mini-stat monitoring-mini-stat-mint release-side-card">
              <span>Template Intent</span>
              <strong>Readable Before Actionable</strong>
              <p>先让值班同学迅速理解发生了什么，再决定是否需要进入 issue / release / replay 深挖。</p>
            </article>

            <article className="monitoring-mini-stat monitoring-mini-stat-neutral release-side-card">
              <span>Preview Health</span>
              <strong>{policy.updatedAt ? '已落库配置' : '本地编辑中'}</strong>
              <p>{policy.updatedAt ? `最近更新于 ${new Date(policy.updatedAt).toLocaleString('zh-CN')}` : '尚未保存到项目级 policy，当前为未提交草稿。'}</p>
            </article>

            <div className="alert-preview-card">
              <div className="detail-subsection-header">
                <strong>主题预览</strong>
                <span>示例数据渲染</span>
              </div>
              <div className="alert-message-block">
                <p>{previewSubject}</p>
              </div>
            </div>

            <div className="alert-preview-card">
              <div className="detail-subsection-header">
                <strong>正文预览</strong>
                <span>示例数据渲染</span>
              </div>
              <pre className="alert-message-block alert-message-code alert-preview-scroll">{previewBody}</pre>
            </div>
          </aside>
        </div>
      </SectionCard>
    </div>
  );
}
