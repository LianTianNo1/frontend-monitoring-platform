import { NavLink, Outlet } from 'react-router-dom';
import { useApiQuery } from '../hooks/useApiQuery';
import { API_BASE_URL, fetchProjects } from '../lib/api';

const navItems = [
  { to: '/dashboard', label: '概览' },
  { to: '/issues', label: 'Issue' },
  { to: '/events', label: '事件流' },
  { to: '/replays', label: '回放' },
  { to: '/forms', label: '表单分析' },
  { to: '/releases', label: '版本管理' },
];

export function AppShell() {
  const { data: projects } = useApiQuery(fetchProjects);
  const currentProject = projects?.[0];

  return (
    <div className="shell">
      <aside className="sidebar">
        <div>
          <p className="eyebrow">Frontend Monitoring</p>
          <h1>Control Center</h1>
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
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-card">
          <span className="badge">MVP</span>
          <h3>当前接入建议</h3>
          <p>
            先从 `JS Error + HTTP + Route + Performance + Form Submit` 打通，随后叠加 replay 和告警。
          </p>
          <p className="muted small-text">当前 API: {API_BASE_URL}</p>
        </div>
      </aside>

      <main className="content">
        <header className="header">
          <div>
            <p className="eyebrow">Production Health</p>
            <h2>前端监控平台</h2>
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
          </div>
        </header>

        <Outlet />
      </main>
    </div>
  );
}
