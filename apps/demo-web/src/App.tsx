import { useEffect, useMemo, useState } from 'react';
import { monitor } from '@monitor/web-sdk';

const demoProjects = [
  {
    id: 'project_web_store',
    name: 'web-store',
    appId: 'demo-web-store',
    release: '2026.03.22-store',
    fromLabel: '商城站点',
  },
  {
    id: 'project_ops_console',
    name: 'ops-console',
    appId: 'demo-ops-console',
    release: '2026.03.22-ops',
    fromLabel: '运营后台',
  },
] as const;

export default function App() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('等待触发监控事件');
  const [projectId, setProjectId] = useState<(typeof demoProjects)[number]['id']>('project_web_store');

  const currentProject = useMemo(
    () => demoProjects.find((item) => item.id === projectId) ?? demoProjects[0],
    [projectId],
  );

  useEffect(() => {
    monitor.init({
      dsn: 'http://localhost:3001',
      appId: currentProject.appId,
      projectId: currentProject.id,
      env: 'dev',
      release: currentProject.release,
      sourceMap: {
        release: currentProject.release,
        dist: 'web',
      },
      sampleRate: 1,
      replaySampleRate: 1,
      user: {
        id: `${currentProject.id}-demo-user-1`,
        email: `${currentProject.name}@demo.example.com`,
      },
    });
    setStatus(`当前已切换到 ${currentProject.fromLabel}（${currentProject.name}）并重新初始化监控`);
  }, [currentProject]);

  const fieldList = useMemo(() => ['name', 'email'], []);

  async function triggerFetchSuccess() {
    setStatus('触发成功请求中...');
    await fetch('http://localhost:3001/api/projects');
    setStatus('已触发成功请求，稍后到后台查看 API 与 breadcrumb');
  }

  async function triggerFetchFailure() {
    setStatus('触发失败请求中...');
    try {
      await fetch('http://localhost:3001/api/not-found');
      throw new Error('接口返回了非预期结果');
    } catch (error) {
      monitor.captureException(error, { scene: 'manual-fetch-failure' });
      setStatus('已触发失败请求和异常上报');
    }
  }

  function triggerXhrRequest() {
    setStatus('触发 XHR 请求中...');
    const xhr = new XMLHttpRequest();
    xhr.open('GET', 'http://localhost:3001/api/projects');
    xhr.onloadend = () => {
      setStatus('已触发 XHR 请求');
    };
    xhr.send();
  }

  function triggerResourceError() {
    setStatus('触发资源加载失败...');
    const script = document.createElement('script');
    script.src = 'http://localhost:3001/does-not-exist.js';
    document.body.appendChild(script);
    setStatus('已尝试加载不存在资源');
  }

  function triggerConsoleError() {
    console.error('demo console error', { scene: 'manual-console' });
    setStatus('已触发 console.error 采集');
  }

  function triggerError() {
    setStatus('正在上报手动异常...');
    try {
      throw new Error('Demo button crash for monitoring');
    } catch (error) {
      monitor.captureException(error, { scene: 'manual-button-crash' });
      setStatus('已上报手动异常');
    }
  }

  function submitForm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const isValid = name.trim().length >= 2 && email.includes('@');
      monitor.reportFormSubmit({
        formId: 'lead-form',
        status: isValid ? 'submit_success' : 'submit_error',
        duration: 1200,
        fields: fieldList,
      });
      void monitor.flush();

      if (!isValid) {
        monitor.captureMessage('form validation failed');
        void monitor.flush();
        setStatus('表单校验失败，已上报 form 事件');
        return;
      }

    setStatus('表单提交成功，已上报 form 事件');
  }

  function flushReplay() {
    monitor.stopReplay();
    monitor.startReplay();
    void monitor.flush();
    setStatus('已主动刷新回放分片');
  }

  return (
    <div className="demo-page">
      <section className="hero-card">
        <p className="eyebrow">SDK Demo</p>
        <h1>前端监控闭环演示站</h1>
        <p className="lead">
          在这里触发错误、接口请求、表单提交和回放事件，然后去管理后台看数据是否实时出现。
        </p>
        <div style={{ display: 'grid', gap: 8, marginTop: 18, maxWidth: 320 }}>
          <label style={{ display: 'grid', gap: 8 }}>
            <span style={{ fontSize: 12, textTransform: 'uppercase', opacity: 0.7 }}>当前项目</span>
            <select
              value={projectId}
              onChange={(event) => setProjectId(event.target.value as (typeof demoProjects)[number]['id'])}
              style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid rgba(255,255,255,0.18)', background: 'rgba(255,255,255,0.06)', color: 'white' }}
            >
              {demoProjects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.fromLabel} / {project.name}
                </option>
              ))}
            </select>
          </label>
          <div style={{ fontSize: 13, opacity: 0.78 }}>
            appId: {currentProject.appId} · release: {currentProject.release}
          </div>
        </div>
        <div className="status-chip">{status}</div>
      </section>

      <section className="action-grid">
        <button onClick={triggerError}>触发 JS Error</button>
        <button onClick={() => void triggerFetchSuccess()}>触发成功请求</button>
        <button onClick={() => void triggerFetchFailure()}>触发失败请求</button>
        <button onClick={triggerXhrRequest}>触发 XHR 请求</button>
        <button onClick={triggerResourceError}>触发资源错误</button>
        <button onClick={triggerConsoleError}>触发 Console Error</button>
        <button onClick={flushReplay}>刷新 Replay 分片</button>
      </section>

      <section className="form-card">
        <div>
          <p className="eyebrow">Lead Form</p>
          <h2>模拟表单提交</h2>
        </div>

        <form onSubmit={submitForm}>
          <label>
            姓名
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="至少 2 个字符" />
          </label>
          <label>
            邮箱
            <input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" />
          </label>
          <button type="submit">提交表单</button>
        </form>
      </section>
    </div>
  );
}
