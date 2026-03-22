import { NavLink, Outlet } from 'react-router-dom';
import { useApiQuery } from '../hooks/useApiQuery';
import { API_BASE_URL, fetchProjects } from '../lib/api';

const navItems = [
  { to: '/dashboard', label: '概览', hint: 'Overview' },
  { to: '/issues', label: 'Issue', hint: 'Triage Queue' },
  { to: '/events', label: '事件流', hint: 'Event Stream' },
  { to: '/replays', label: '回放', hint: 'Session Replay' },
  { to: '/forms', label: '表单分析', hint: 'Conversion Signals' },
  { to: '/releases', label: '版本管理', hint: 'Release Control' },
  { to: '/settings', label: '设置', hint: 'SMTP Config' },
];

export function AppShell() {
  const { data: projects } = useApiQuery(fetchProjects);
  const currentProject = projects?.[0];

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark">
            <span className="brand-mark-orbit" />
            <span className="brand-mark-core" />
          </div>
          <div>
            <p className="eyebrow">Frontend Monitoring</p>
            <h1>Control Center</h1>
          </div>
        </div>

        <div className="sidebar-intro">
          <p className="sidebar-kicker">Observability Admin</p>
          <p className="muted">
            聚合错误、性能、表单和会话回放，帮助团队快速定位线上问题。
          </p>
        </div>

        <nav className="nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              className={({ isActive }) =>
                isActive ? 'nav-link nav-link-active' : 'nav-link'
              }
              to={item.to}
            >
              <span>{item.label}</span>
              <small>{item.hint}</small>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-card sidebar-card-glow">
          <div className="sidebar-card-top">
            <span className="badge">Live Stack</span>
            <span className="sidebar-inline-tag">Admin</span>
          </div>
          <h3>当前接入建议</h3>
          <p>
            先从 `JS Error + HTTP + Route + Performance + Form Submit` 打通，随后叠加 replay 和告警。
          </p>
          <p className="muted small-text">当前 API: {API_BASE_URL}</p>
        </div>

        <div className="sidebar-project-card">
          <p className="eyebrow">Default Project</p>
          <strong>{currentProject?.name ?? 'loading...'}</strong>
          <span>主监控项目 · 统一观察入口</span>
        </div>
      </aside>

      <main className="content">
        <header className="header">
          <div className="header-title-block">
            <p className="eyebrow">Production Health</p>
            <h2>前端监控平台</h2>
            <p className="header-summary">聚焦线上稳定性、核心 issue 处置与版本可观测性，形成统一响应视图。</p>
          </div>
          <div className="header-meta">
            <div>
              <span>Project</span>
              <strong>{currentProject?.name ?? 'loading...'}</strong>
            </div>
            <div>
              <span>Release</span>
              <strong>2026.03.21</strong>
            </div>
            <div>
              <span>Status</span>
              <strong>Monitoring Active</strong>
            </div>
          </div>
        </header>

        <Outlet />
      </main>
    </div>
  );
}
