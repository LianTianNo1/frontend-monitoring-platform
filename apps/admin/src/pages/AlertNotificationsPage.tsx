import { SectionCard } from '@monitor/ui-kit';
import { useEffect, useMemo, useState } from 'react';
import { useProjectContext } from '../context/ProjectContext';
import { fetchAlertNotifications, type AlertNotification } from '../lib/api';

function formatValue(value: number, type: AlertNotification['ruleKey']) {
  if (type === 'form_success_rate_drop' || type === 'api_failure_rate_high') {
    return `${(value * 100).toFixed(1)}%`;
  }
  return `${Math.round(value)}`;
}

export function AlertNotificationsPage() {
  const { currentProject, currentProjectId } = useProjectContext();
  const [notifications, setNotifications] = useState<AlertNotification[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'sent' | 'failed'>('all');
  const [lifecycleFilter, setLifecycleFilter] = useState<'all' | 'active' | 'recovered' | 'ignored'>('all');

  useEffect(() => {
    if (!currentProjectId) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError('');
    fetchAlertNotifications(currentProjectId)
      .then((data) => {
        if (!active) return;
        setNotifications(data);
        setSelectedId((current) => current ?? data[0]?.id ?? null);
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

  const filteredNotifications = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return notifications.filter((item) => {
      const matchesKeyword = !keyword || [item.ruleName, item.sentTo, item.subject, item.body, item.errorMessage, item.messageId]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(keyword));
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
      const matchesLifecycle = lifecycleFilter === 'all' || item.lifecycleStatus === lifecycleFilter;
      return matchesKeyword && matchesStatus && matchesLifecycle;
    });
  }, [notifications, query, statusFilter, lifecycleFilter]);

  const selectedNotification = filteredNotifications.find((item) => item.id === selectedId) ?? filteredNotifications[0] ?? null;
  const sentCount = notifications.filter((item) => item.status === 'sent').length;
  const failedCount = notifications.filter((item) => item.status === 'failed').length;
  const recoveredCount = notifications.filter((item) => item.lifecycleStatus === 'recovered').length;
  const activeCount = notifications.filter((item) => item.lifecycleStatus === 'active').length;
  const selectedIndex = selectedNotification ? filteredNotifications.findIndex((item) => item.id === selectedNotification.id) + 1 : 0;

  return (
    <div className="page-grid">
      <section className="dashboard-hero dashboard-hero-compact page-hero-alerts-notifications">
        <div className="dashboard-hero-main">
          <p className="eyebrow">Alert Center / Notification Log</p>
          <h3>将通知记录做成真正可读的事件档案，支持发送结果、生命周期与邮件内容的完整追溯。</h3>
          <p>当前项目：{currentProject?.name ?? '未选择项目'}。左侧用日志流筛选目标告警，右侧展开查看标题、正文、错误原因与处理备注。</p>
        </div>
        <div className="dashboard-hero-side">
          <div>
            <span>Sent</span>
            <strong>{sentCount}</strong>
          </div>
          <div>
            <span>Failed</span>
            <strong>{failedCount}</strong>
          </div>
          <div>
            <span>Recovered</span>
            <strong>{recoveredCount}</strong>
          </div>
          <div>
            <span>Active</span>
            <strong>{activeCount}</strong>
          </div>
        </div>
      </section>

      <SectionCard
        title="通知记录详情"
        subtitle="不只看发送成功与否，还能回看告警阈值、样本量、模板渲染结果和人工动作痕迹"
        accent="linear-gradient(135deg, #5c3274, #aa7ce9)"
      >
        <div className="filter-panel filter-panel-compact monitoring-toolbar-panel">
          <div className="filter-panel-heading">
            <div>
              <p className="eyebrow">Query Log</p>
              <h3>筛选通知历史</h3>
            </div>
            <span className="filter-panel-note">真实 SMTP / alerts API 记录</span>
          </div>
          <div className="filter-bar monitoring-toolbar-grid alert-log-toolbar-grid">
            <label className="filter-field monitoring-toolbar-search">
              <span>关键词</span>
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索规则名 / 收件人 / subject / 错误信息" />
            </label>
            <label className="filter-field">
              <span>发送状态</span>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as 'all' | 'sent' | 'failed')}>
                <option value="all">全部</option>
                <option value="sent">sent</option>
                <option value="failed">failed</option>
              </select>
            </label>
            <label className="filter-field">
              <span>生命周期</span>
              <select value={lifecycleFilter} onChange={(event) => setLifecycleFilter(event.target.value as 'all' | 'active' | 'recovered' | 'ignored')}>
                <option value="all">全部</option>
                <option value="active">active</option>
                <option value="recovered">recovered</option>
                <option value="ignored">ignored</option>
              </select>
            </label>
          </div>
          <div className="toolbar-meta-strip">
            <span className="table-chip table-chip-muted">records {filteredNotifications.length}</span>
            <span className="table-chip table-chip-muted">failed {failedCount}</span>
            <span className="table-chip table-chip-muted">focus {selectedIndex ? `${selectedIndex}/${filteredNotifications.length}` : 'none'}</span>
          </div>
        </div>

        {error ? <p className="status-message error">加载失败：{error}</p> : null}
        {loading ? <p className="status-message">通知记录加载中...</p> : null}

        <div className="monitoring-split-layout">
          <div className="alert-list-shell">
            <div className="monitoring-table-headline alert-list-headline">
              <strong>通知流</strong>
              <span>{filteredNotifications.length} records / 发送历史</span>
            </div>
            <div className="alert-log-list alert-scroll-region alert-scroll-region-tall">
            {filteredNotifications.map((item) => (
              <article
                key={item.id}
                className={selectedNotification?.id === item.id ? 'alert-log-card alert-log-card-active' : 'alert-log-card'}
                onClick={() => setSelectedId(item.id)}
              >
                <div className="alert-log-card-top">
                  <div className="detail-pill-list">
                    <span className={item.status === 'sent' ? 'table-chip' : 'table-chip table-chip-warn'}>{item.status}</span>
                    <span className="table-chip table-chip-muted">{item.lifecycleStatus}</span>
                    <span className="table-chip table-chip-muted">{item.notificationType}</span>
                  </div>
                  <strong className="alert-card-index">#{item.id}</strong>
                </div>
                <h4>{item.ruleName}</h4>
                <p>{item.subject}</p>
                <div className="alert-log-meta">
                  <span>{new Date(item.createdAt).toLocaleString('zh-CN')}</span>
                  <span>{item.sentTo || '--'}</span>
                </div>
                <div className="detail-pill-list detail-pill-list-compact alert-card-tags">
                  <span className="table-chip table-chip-muted">trigger {formatValue(item.triggerValue, item.ruleKey)}</span>
                  <span className="table-chip table-chip-muted">threshold {formatValue(item.thresholdValue, item.ruleKey)}</span>
                </div>
              </article>
            ))}
            {!loading && !filteredNotifications.length ? <div className="panel-empty-state"><strong>没有符合条件的通知记录</strong><span>调整筛选项后可继续查看 SMTP 投递与生命周期历史。</span></div> : null}
            </div>
          </div>

          <aside className="detail-drawer detail-drawer-sticky event-detail-panel">
            <div className="detail-header">
              <div>
                <p className="eyebrow">Message Detail</p>
                <h3>通知详情</h3>
              </div>
              {selectedNotification ? <span className="detail-header-tag">{selectedNotification.status}</span> : null}
            </div>

            {!selectedNotification ? <div className="panel-empty-state"><strong>选择一条通知记录</strong><span>可查看邮件标题、正文、投递状态与人工动作备注。</span></div> : null}

            {selectedNotification ? (
              <div className="detail-body detail-body-rich">
                <div className="detail-stat-grid">
                  <article>
                    <span>触发值</span>
                    <strong>{formatValue(selectedNotification.triggerValue, selectedNotification.ruleKey)}</strong>
                  </article>
                  <article>
                    <span>阈值</span>
                    <strong>{formatValue(selectedNotification.thresholdValue, selectedNotification.ruleKey)}</strong>
                  </article>
                  <article>
                    <span>样本量</span>
                    <strong>{selectedNotification.sampleCount}</strong>
                  </article>
                  <article>
                    <span>Message ID</span>
                    <strong>{selectedNotification.messageId ?? '未返回'}</strong>
                  </article>
                </div>

                <div className="detail-meta-list">
                  <div>
                    <span>规则名称</span>
                    <strong>{selectedNotification.ruleName}</strong>
                  </div>
                  <div>
                    <span>收件人</span>
                    <strong>{selectedNotification.sentTo || '未指定'}</strong>
                  </div>
                  <div>
                    <span>处理人</span>
                    <strong>{selectedNotification.actedBy || '系统自动'}</strong>
                  </div>
                </div>

                <div className="detail-pill-list detail-pill-list-compact">
                  <span className={selectedNotification.status === 'sent' ? 'table-chip' : 'table-chip table-chip-warn'}>{selectedNotification.status}</span>
                  <span className="table-chip table-chip-muted">{selectedNotification.lifecycleStatus}</span>
                  <span className="table-chip table-chip-muted">{selectedNotification.notificationType}</span>
                </div>

                <div className="detail-subsection">
                  <div className="detail-subsection-header">
                    <strong>标题</strong>
                    <span>{selectedNotification.notificationType}</span>
                  </div>
                  <div className="alert-message-block">
                    <p>{selectedNotification.subject}</p>
                  </div>
                </div>

                <div className="detail-subsection">
                  <div className="detail-subsection-header">
                    <strong>正文内容</strong>
                    <span>保留模板渲染后的最终邮件文本</span>
                  </div>
                  <pre className="alert-message-block alert-message-code alert-preview-scroll">{selectedNotification.body}</pre>
                </div>

                <div className="detail-subsection">
                  <div className="detail-subsection-header">
                    <strong>投递状态</strong>
                    <span>{selectedNotification.status}</span>
                  </div>
                  <div className="alert-delivery-state-grid">
                    <article className="monitoring-mini-stat monitoring-mini-stat-neutral">
                      <span>Lifecycle</span>
                      <strong>{selectedNotification.lifecycleStatus}</strong>
                      <p>{selectedNotification.resolvedAt ? `resolved at ${new Date(selectedNotification.resolvedAt).toLocaleString('zh-CN')}` : '当前仍处于活动或人工处理状态。'}</p>
                    </article>
                    <article className={selectedNotification.errorMessage ? 'monitoring-mini-stat monitoring-mini-stat-alert' : 'monitoring-mini-stat monitoring-mini-stat-mint'}>
                      <span>SMTP Result</span>
                      <strong>{selectedNotification.errorMessage ? 'Delivery Failed' : 'Delivery Accepted'}</strong>
                      <p>{selectedNotification.errorMessage || '发送链路无报错，邮件已由 SMTP 服务接收。'}</p>
                    </article>
                  </div>
                </div>

                {selectedNotification.actionNote ? (
                  <div className="detail-subsection">
                    <div className="detail-subsection-header">
                      <strong>处理备注</strong>
                      <span>人工动作上下文</span>
                    </div>
                    <div className="alert-message-block">
                      <p>{selectedNotification.actionNote}</p>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </aside>
        </div>
      </SectionCard>
    </div>
  );
}
