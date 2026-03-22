import { SectionCard } from '@monitor/ui-kit';
import { useEffect, useMemo, useState } from 'react';
import { useProjectContext } from '../context/ProjectContext';
import {
  fetchAlertNotifications,
  fetchAlertRules,
  fetchAlertSnapshot,
  saveAlertRule,
  type AlertNotification,
  type AlertRule,
  type AlertRuleKey,
  type AlertSnapshot,
  updateAlertLifecycle,
} from '../lib/api';

type LifecycleModalState = {
  action: 'recover' | 'ignore';
  rule: AlertRule;
} | null;

const ruleDescriptions: Record<AlertRuleKey, string> = {
  error_spike: '在短时间窗口内识别错误事件异常抬升，适合守住前端稳定性红线。',
  form_success_rate_drop: '监控核心表单成功率下跌，及时发现转化漏斗中断。',
  http_failure_spike: '检测接口失败次数突增，快速锁定上游服务抖动。',
  api_failure_rate_high: '识别请求失败率持续升高，避免大量请求在可用性边缘徘徊。',
};

const ruleMetricLabel: Record<AlertRuleKey, string> = {
  error_spike: '近窗口错误数',
  form_success_rate_drop: '近窗口表单成功率',
  http_failure_spike: '近窗口接口失败数',
  api_failure_rate_high: '近窗口接口失败率',
};

const ruleSignalTone: Record<AlertRuleKey, string> = {
  error_spike: 'alert',
  form_success_rate_drop: 'mint',
  http_failure_spike: 'neutral',
  api_failure_rate_high: 'alert',
};

function getSnapshotValue(ruleKey: AlertRuleKey, snapshot: AlertSnapshot | null) {
  if (!snapshot) return 0;

  switch (ruleKey) {
    case 'error_spike':
      return snapshot.errorCount;
    case 'form_success_rate_drop':
      return snapshot.formSuccessRate;
    case 'http_failure_spike':
      return snapshot.apiFailureCount;
    case 'api_failure_rate_high':
      return snapshot.apiFailureRate;
    default:
      return 0;
  }
}

function formatRuleValue(rule: AlertRule, value: number) {
  if (rule.ruleKey === 'form_success_rate_drop' || rule.ruleKey === 'api_failure_rate_high') {
    return `${(value * 100).toFixed(1)}%`;
  }

  return `${Math.round(value)}`;
}

function formatThreshold(rule: AlertRule) {
  if (rule.ruleKey === 'form_success_rate_drop' || rule.ruleKey === 'api_failure_rate_high') {
    return `${((rule.thresholdRate ?? 0) * 100).toFixed(1)}%`;
  }

  return `${rule.thresholdCount ?? 0}`;
}

function formatDate(value: string | null) {
  if (!value) return '未更新';
  return new Date(value).toLocaleString('zh-CN');
}

export function AlertRulesPage() {
  const { currentProject, currentProjectId } = useProjectContext();
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [notifications, setNotifications] = useState<AlertNotification[]>([]);
  const [snapshot, setSnapshot] = useState<AlertSnapshot | null>(null);
  const [selectedRuleKey, setSelectedRuleKey] = useState<AlertRuleKey | null>(null);
  const [lifecycleModal, setLifecycleModal] = useState<LifecycleModalState>(null);
  const [actionNote, setActionNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [savingRuleKey, setSavingRuleKey] = useState<AlertRuleKey | null>(null);
  const [submittingLifecycle, setSubmittingLifecycle] = useState(false);

  useEffect(() => {
    if (!currentProjectId) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setLoadError('');

    Promise.all([
      fetchAlertRules(currentProjectId),
      fetchAlertNotifications(currentProjectId),
      fetchAlertSnapshot(currentProjectId),
    ])
      .then(([nextRules, nextNotifications, nextSnapshot]) => {
        if (!active) return;
        setRules(nextRules);
        setNotifications(nextNotifications);
        setSnapshot(nextSnapshot);
        setSelectedRuleKey((current) => current ?? nextRules[0]?.ruleKey ?? null);
      })
      .catch((nextError: Error) => {
        if (!active) return;
        setLoadError(nextError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [currentProjectId]);

  const selectedRule = useMemo(
    () => rules.find((rule) => rule.ruleKey === selectedRuleKey) ?? rules[0] ?? null,
    [rules, selectedRuleKey],
  );

  const lifecycleRows = useMemo(() => {
    return notifications
      .filter((item) => item.ruleKey === selectedRule?.ruleKey)
      .slice(0, 6);
  }, [notifications, selectedRule?.ruleKey]);

  const activeRules = rules.filter((item) => item.enabled).length;
  const triggeredRules = rules.filter((item) => {
    const currentValue = getSnapshotValue(item.ruleKey, snapshot);
    const threshold = item.thresholdRate ?? item.thresholdCount ?? 0;
    return item.enabled && currentValue >= threshold;
  }).length;
  const lifecycleActiveCount = notifications.filter((item) => item.lifecycleStatus === 'active').length;
  const disabledRules = rules.length - activeRules;

  function updateRule(ruleKey: AlertRuleKey, patch: Partial<AlertRule>) {
    setRules((current) => current.map((rule) => (rule.ruleKey === ruleKey ? { ...rule, ...patch } : rule)));
  }

  async function handleSaveRule(rule: AlertRule) {
    setStatus('');
    setError('');
    setSavingRuleKey(rule.ruleKey);

    try {
      const saved = await saveAlertRule({
        ...rule,
        projectId: currentProjectId || rule.projectId,
      });
      setRules((current) => current.map((item) => (item.ruleKey === saved.ruleKey ? saved : item)));
      setStatus(`规则「${saved.name}」已保存。`);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : '规则保存失败');
    } finally {
      setSavingRuleKey(null);
    }
  }

  function openLifecycleModal(rule: AlertRule, action: 'recover' | 'ignore') {
    setLifecycleModal({ rule, action });
    setActionNote(action === 'recover' ? '控制台手动恢复，确认问题已消退。' : '控制台手动忽略，本轮无需继续通知。');
  }

  async function submitLifecycle() {
    if (!lifecycleModal) return;

    setStatus('');
    setError('');
    setSubmittingLifecycle(true);

    try {
      const nextNotifications = await updateAlertLifecycle({
        projectId: currentProjectId,
        ruleKey: lifecycleModal.rule.ruleKey,
        action: lifecycleModal.action,
        actedBy: 'admin-ui',
        note: actionNote.trim() || undefined,
      });
      setNotifications(nextNotifications);
      setStatus(lifecycleModal.action === 'recover' ? '已更新为恢复状态。' : '已更新为忽略状态。');
      setLifecycleModal(null);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : '生命周期更新失败');
    } finally {
      setSubmittingLifecycle(false);
    }
  }

  return (
    <div className="page-grid">
      <section className="dashboard-hero dashboard-hero-compact page-hero-alerts-rules">
        <div className="dashboard-hero-main">
          <p className="eyebrow">Alert Center / Rules</p>
          <h3>把告警规则从配置项提升为可运维的规则工作台，统一查看阈值、状态、窗口与生命周期动作。</h3>
          <p>当前项目：{currentProject?.name ?? '未选择项目'}。左侧快速判断风险，右侧深入编辑单条规则并执行恢复 / 忽略动作。</p>
        </div>
        <div className="dashboard-hero-side">
          <div>
            <span>Rules Enabled</span>
            <strong>{activeRules}</strong>
          </div>
          <div>
            <span>Triggered Now</span>
            <strong>{triggeredRules}</strong>
          </div>
          <div>
            <span>Recent Activity</span>
            <strong>{notifications.length}</strong>
          </div>
          <div>
            <span>Lifecycle Active</span>
            <strong>{lifecycleActiveCount}</strong>
          </div>
        </div>
      </section>

      {loadError ? <p className="status-message error">加载失败：{loadError}</p> : null}
      {status ? <p className="status-message">{status}</p> : null}
      {error ? <p className="status-message error">{error}</p> : null}

      <SectionCard
        title="规则矩阵"
        subtitle="列表视角快速识别哪些规则正在逼近阈值，哪些已经进入人工处置阶段"
        accent="linear-gradient(135deg, #325f83, #64b5e5)"
      >
        {loading ? <p className="status-message">告警规则加载中...</p> : null}

        <div className="alert-rules-layout">
          <div className="alert-list-shell">
            <div className="monitoring-table-headline alert-list-headline">
              <strong>规则目录</strong>
              <span>{rules.length} rules / 阈值矩阵</span>
            </div>
            <div className="toolbar-meta-strip">
              <span className="table-chip table-chip-muted">enabled {activeRules}</span>
              <span className="table-chip table-chip-muted">triggered {triggeredRules}</span>
              <span className="table-chip table-chip-muted">disabled {disabledRules}</span>
            </div>
            <div className="alert-rule-list alert-scroll-region alert-scroll-region-tall">
            {rules.map((rule) => {
              const currentValue = getSnapshotValue(rule.ruleKey, snapshot);
              const tone = ruleSignalTone[rule.ruleKey];
              const latestLifecycle = notifications.find((item) => item.ruleKey === rule.ruleKey);
              return (
                <article
                  key={rule.ruleKey}
                  className={selectedRule?.ruleKey === rule.ruleKey ? 'alert-rule-card alert-rule-card-active' : 'alert-rule-card'}
                  onClick={() => setSelectedRuleKey(rule.ruleKey)}
                >
                  <div className="alert-rule-card-top">
                      <div className="detail-pill-list detail-pill-list-compact">
                        <span className={`table-chip ${rule.enabled ? '' : 'table-chip-muted'}`}>{rule.enabled ? 'Enabled' : 'Disabled'}</span>
                        <span className="table-chip table-chip-muted">{rule.ruleKey}</span>
                        {currentValue >= (rule.thresholdRate ?? rule.thresholdCount ?? 0) && rule.enabled ? <span className="table-chip table-chip-warn">Triggered</span> : null}
                      </div>
                      <span className={`alert-rule-indicator alert-rule-indicator-${tone}`} />
                    </div>
                  <h4>{rule.name}</h4>
                  <p>{ruleDescriptions[rule.ruleKey]}</p>
                  <div className="alert-rule-card-stats">
                    <div>
                      <span>{ruleMetricLabel[rule.ruleKey]}</span>
                      <strong>{formatRuleValue(rule, currentValue)}</strong>
                    </div>
                    <div>
                      <span>触发阈值</span>
                      <strong>{formatThreshold(rule)}</strong>
                    </div>
                    <div>
                      <span>窗口 / 冷却</span>
                      <strong>{rule.windowMinutes}m / {rule.cooldownMinutes}m</strong>
                    </div>
                  </div>
                  <div className="alert-rule-card-footer">
                    <span>{latestLifecycle ? `最近状态：${latestLifecycle.lifecycleStatus}` : '尚无生命周期动作'}</span>
                    <strong>{formatDate(rule.updatedAt)}</strong>
                  </div>
                </article>
              );
            })}
            {!loading && !rules.length ? <p className="status-message status-message-empty">当前项目还没有可编辑的告警规则。</p> : null}
            </div>
          </div>

          <aside className="detail-drawer detail-drawer-sticky alert-detail-panel">
            <div className="detail-header">
              <div>
                <p className="eyebrow">Rule Detail</p>
                <h3>{selectedRule?.name ?? '规则详情'}</h3>
              </div>
              {selectedRule ? <span className="detail-header-tag">{selectedRule.ruleKey}</span> : null}
            </div>

            {!selectedRule ? <div className="panel-empty-state"><strong>请选择一条规则开始编辑</strong><span>右侧会展示阈值、冷却窗口和生命周期动作。</span></div> : null}

            {selectedRule ? (
              <div className="detail-body detail-body-rich">
                <div className="detail-stat-grid">
                  <article>
                    <span>当前信号</span>
                    <strong>{formatRuleValue(selectedRule, getSnapshotValue(selectedRule.ruleKey, snapshot))}</strong>
                  </article>
                  <article>
                    <span>阈值</span>
                    <strong>{formatThreshold(selectedRule)}</strong>
                  </article>
                  <article>
                    <span>最小样本</span>
                    <strong>{selectedRule.minSamples}</strong>
                  </article>
                  <article>
                    <span>更新时间</span>
                    <strong>{formatDate(selectedRule.updatedAt)}</strong>
                  </article>
                </div>

                <div className="detail-pill-list detail-pill-list-compact">
                  <span className={`table-chip ${selectedRule.enabled ? '' : 'table-chip-muted'}`}>{selectedRule.enabled ? 'enabled' : 'disabled'}</span>
                  <span className="table-chip table-chip-muted">window {selectedRule.windowMinutes}m</span>
                  <span className="table-chip table-chip-muted">cooldown {selectedRule.cooldownMinutes}m</span>
                  <span className="table-chip table-chip-muted">samples {selectedRule.minSamples}</span>
                </div>

                <div className="release-form release-form-elevated alert-editor-panel">
                  <div className="release-form-grid settings-form-grid">
                    <label className="filter-field release-form-grid-wide">
                      <span>规则名称</span>
                      <input value={selectedRule.name} onChange={(event) => updateRule(selectedRule.ruleKey, { name: event.target.value })} />
                    </label>
                    <label className="filter-field settings-checkbox-field">
                      <span>规则状态</span>
                      <button
                        type="button"
                        className={selectedRule.enabled ? 'settings-toggle settings-toggle-active' : 'settings-toggle'}
                        onClick={() => updateRule(selectedRule.ruleKey, { enabled: !selectedRule.enabled })}
                      >
                        <span className="settings-toggle-knob" />
                        <strong>{selectedRule.enabled ? '已启用监控' : '暂停触发'}</strong>
                      </button>
                    </label>
                    <label className="filter-field">
                      <span>窗口（分钟）</span>
                      <input type="number" value={selectedRule.windowMinutes} onChange={(event) => updateRule(selectedRule.ruleKey, { windowMinutes: Number(event.target.value) || 0 })} />
                    </label>
                    <label className="filter-field">
                      <span>{selectedRule.thresholdRate !== null ? '比例阈值（0-1）' : '次数阈值'}</span>
                      <input
                        type="number"
                        step={selectedRule.thresholdRate !== null ? '0.01' : '1'}
                        value={selectedRule.thresholdRate !== null ? String(selectedRule.thresholdRate ?? 0) : String(selectedRule.thresholdCount ?? 0)}
                        onChange={(event) => {
                          const value = Number(event.target.value) || 0;
                          updateRule(
                            selectedRule.ruleKey,
                            selectedRule.thresholdRate !== null ? { thresholdRate: value } : { thresholdCount: value },
                          );
                        }}
                      />
                    </label>
                    <label className="filter-field">
                      <span>最小样本量</span>
                      <input type="number" value={selectedRule.minSamples} onChange={(event) => updateRule(selectedRule.ruleKey, { minSamples: Number(event.target.value) || 0 })} />
                    </label>
                    <label className="filter-field">
                      <span>冷却时间（分钟）</span>
                      <input type="number" value={selectedRule.cooldownMinutes} onChange={(event) => updateRule(selectedRule.ruleKey, { cooldownMinutes: Number(event.target.value) || 0 })} />
                    </label>
                    <label className="filter-field release-form-grid-wide">
                      <span>单独收件人</span>
                      <input value={selectedRule.recipients} onChange={(event) => updateRule(selectedRule.ruleKey, { recipients: event.target.value })} placeholder="留空则回退至项目级通知策略" />
                    </label>
                  </div>
                  <div className="release-form-actions settings-form-actions action-row-tight">
                    <button type="button" className="primary-action" onClick={() => void handleSaveRule(selectedRule)} disabled={savingRuleKey === selectedRule.ruleKey}>
                      {savingRuleKey === selectedRule.ruleKey ? '保存中...' : '保存规则'}
                    </button>
                    <button type="button" className="secondary-action" onClick={() => openLifecycleModal(selectedRule, 'recover')} disabled={submittingLifecycle}>
                      标记恢复
                    </button>
                    <button type="button" className="secondary-action secondary-action-warn" onClick={() => openLifecycleModal(selectedRule, 'ignore')} disabled={submittingLifecycle}>
                      标记忽略
                    </button>
                  </div>
                </div>

                <div className="detail-subsection">
                  <div className="detail-subsection-header">
                    <strong>生命周期记录</strong>
                    <span>最近 6 条与当前规则相关的发送 / 人工动作</span>
                  </div>
                  <div className="alert-lifecycle-list alert-scroll-region alert-scroll-region-soft alert-scroll-region-tall">
                    {lifecycleRows.length ? lifecycleRows.map((item) => (
                      <article key={item.id} className="alert-lifecycle-item">
                        <div>
                          <strong>{item.notificationType}</strong>
                          <span>{new Date(item.createdAt).toLocaleString('zh-CN')}</span>
                        </div>
                        <div>
                          <strong>{item.lifecycleStatus}</strong>
                          <span>{item.sentTo || '未分发收件人'}</span>
                        </div>
                        <div>
                          <strong>{item.status}</strong>
                          <span>{item.actionNote || item.subject}</span>
                        </div>
                      </article>
                    )) : <div className="panel-empty-state panel-empty-state-soft"><strong>当前规则还没有生命周期记录</strong><span>触发、恢复或忽略后，这里会保留最近操作轨迹。</span></div>}
                  </div>
                </div>
              </div>
            ) : null}
          </aside>
        </div>
      </SectionCard>

      {lifecycleModal ? (
        <div className="alert-modal-backdrop" onClick={() => setLifecycleModal(null)}>
          <div className="alert-modal-card" onClick={(event) => event.stopPropagation()}>
            <p className="eyebrow">Lifecycle Action</p>
            <h3>{lifecycleModal.action === 'recover' ? '确认恢复该规则' : '确认忽略该规则'}</h3>
            <p className="alert-modal-copy">
              规则：{lifecycleModal.rule.name}。该动作将调用现有 alerts lifecycle API，并写入最新通知记录。
            </p>
            <label className="filter-field">
              <span>动作备注</span>
              <textarea rows={5} value={actionNote} onChange={(event) => setActionNote(event.target.value)} />
            </label>
            <div className="release-form-actions settings-form-actions">
              <button type="button" onClick={() => void submitLifecycle()} disabled={submittingLifecycle}>
                {submittingLifecycle ? '提交中...' : '确认提交'}
              </button>
              <button type="button" className="secondary-action" onClick={() => setLifecycleModal(null)}>
                取消
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
