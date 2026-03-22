import { useMemo, useState } from 'react';
import { SectionCard } from '@monitor/ui-kit';
import { useProjectContext } from '../context/ProjectContext';
import { usePollingApiQuery } from '../hooks/useApiQuery';
import { fetchReleasesWithFilters, uploadSourceMap } from '../lib/api';

export function ReleasesPage() {
  const { currentProjectId } = useProjectContext();
  const [pollSeed, setPollSeed] = useState(0);
  const { data: releases, loading, error } = usePollingApiQuery(() => fetchReleasesWithFilters({ projectId: currentProjectId || undefined }), 3000, [currentProjectId, pollSeed]);
  const [version, setVersion] = useState('2026.03.21-demo');
  const [dist, setDist] = useState('web');
  const [fileName, setFileName] = useState('app.js.map');
  const [content, setContent] = useState('{"version":3,"sources":[],"names":[],"mappings":""}');
  const [status, setStatus] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const releaseMetrics = useMemo(() => {
    const rows = releases ?? [];
    return {
      total: rows.length,
      totalFiles: rows.reduce((sum, row) => sum + row.fileCount, 0),
      latestVersion: rows[0]?.version ?? '--',
    };
  }, [releases]);

  async function submitRelease(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError('');
    setStatus('');

    if (!version.trim() || !fileName.trim() || !content.trim()) {
      setSubmitError('请填写 version、fileName 和 source map 内容');
      return;
    }

    try {
      JSON.parse(content);
    } catch {
      setSubmitError('source map 内容不是合法 JSON');
      return;
    }

    setSubmitting(true);
    try {
      await uploadSourceMap({ projectId: currentProjectId || undefined, version: version.trim(), dist: dist.trim() || undefined, fileName: fileName.trim(), content });
      setStatus(`Source Map 上传成功：${version.trim()} / ${fileName.trim()}`);
      setPollSeed((value) => value + 1);
    } catch (nextError) {
      setSubmitError(nextError instanceof Error ? nextError.message : 'Source Map 上传失败');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page-grid">
      <section className="dashboard-hero dashboard-hero-compact page-hero-releases">
        <div className="dashboard-hero-main">
          <p className="eyebrow">Release Control</p>
          <h3>把版本登记、Source Map 上传与可追溯性维护收进一套更专业的发布控制台。</h3>
          <p>用于同步版本号、dist 与映射文件，减少线上错误定位时因发布元信息缺失造成的排查摩擦。</p>
        </div>
        <div className="dashboard-hero-side">
          <div>
            <span>Total Releases</span>
            <strong>{releaseMetrics.total}</strong>
          </div>
          <div>
            <span>Mapped Files</span>
            <strong>{releaseMetrics.totalFiles}</strong>
          </div>
          <div>
            <span>Latest</span>
            <strong>{releaseMetrics.latestVersion}</strong>
          </div>
        </div>
      </section>

      <SectionCard
        title="发布版本"
        subtitle="查看已登记的 release 和 Source Map 文件"
        accent="linear-gradient(135deg, #3a2459, #8f5bc4)"
      >
        {error ? <p className="status-message error">加载失败: {error}</p> : null}
        {loading && !releases ? <p className="status-message">版本数据加载中...</p> : null}

        <div className="release-overview-grid">
          <div className="monitoring-table-shell">
            <div className="monitoring-table-headline">
              <strong>Release Inventory</strong>
              <span>登记版本与映射文件规模</span>
            </div>
            <div className="monitoring-table-wrap">
              <table className="data-table data-table-dense">
                <thead>
                  <tr>
                    <th>Version</th>
                    <th>Dist</th>
                    <th>文件数</th>
                    <th>创建时间</th>
                  </tr>
                </thead>
                <tbody>
                  {(releases ?? []).map((release) => (
                    <tr key={release.id}>
                      <td>
                        <div className="table-primary-cell">
                          <span className="table-chip">{release.version}</span>
                          <p>{release.id}</p>
                        </div>
                      </td>
                      <td>{release.dist ?? '-'}</td>
                      <td>{release.fileCount}</td>
                      <td>{release.createdAt}</td>
                    </tr>
                  ))}
                  {!releases?.length ? (
                    <tr>
                      <td colSpan={4}>暂无 release 数据</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>

          <div className="release-side-panel">
            <article className="monitoring-mini-stat monitoring-mini-stat-mint release-side-card">
              <span>Upload Strategy</span>
              <strong>Version + Dist + Map</strong>
              <p>确保错误堆栈能回溯到正确源码与发布批次。</p>
            </article>
            <article className="monitoring-mini-stat monitoring-mini-stat-neutral release-side-card">
              <span>Recommended Flow</span>
              <strong>Build → Upload → Verify</strong>
              <p>发布后立即确认列表入库，避免 source map 缺档。</p>
            </article>
          </div>
        </div>
      </SectionCard>

      <SectionCard
        title="上传 Source Map"
        subtitle="支持直接上传 Source Map，并在列表中实时确认入库结果"
        accent="linear-gradient(135deg, #22495c, #3b89a8)"
      >
        <div className="release-form-layout">
          <form className="release-form release-form-elevated" onSubmit={submitRelease}>
            <div className="release-form-grid">
              <label className="filter-field">
                <span>Release Version</span>
                <input value={version} onChange={(event) => setVersion(event.target.value)} placeholder="release version，例如 2026.03.21" />
              </label>
              <label className="filter-field">
                <span>Dist</span>
                <input value={dist} onChange={(event) => setDist(event.target.value)} placeholder="dist，可选，例如 web" />
              </label>
              <label className="filter-field release-form-grid-wide">
                <span>File Name</span>
                <input value={fileName} onChange={(event) => setFileName(event.target.value)} placeholder="file name，例如 app.js.map" />
              </label>
            </div>
            <label className="filter-field">
              <span>Source Map JSON</span>
              <textarea value={content} onChange={(event) => setContent(event.target.value)} placeholder="粘贴完整的 source map JSON 内容" rows={10} />
            </label>
            <div className="release-form-actions">
              <button disabled={submitting} type="submit">{submitting ? '上传中...' : '上传 Source Map'}</button>
            </div>
          </form>

          <aside className="release-upload-note">
            <p className="eyebrow">Upload Notes</p>
            <h3>保持版本信息可映射</h3>
            <ul className="milestone-list">
              <li>version 与产物发布版本保持一致</li>
              <li>dist 仅在多产物或多部署目标时填写</li>
              <li>上传后立即检查 release 列表中的文件数变化</li>
            </ul>
          </aside>
        </div>
        {status ? <p className="status-message">{status}</p> : null}
        {submitError ? <p className="status-message error">{submitError}</p> : null}
      </SectionCard>
    </div>
  );
}
