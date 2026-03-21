import { useState } from 'react';
import { SectionCard } from '@monitor/ui-kit';
import { usePollingApiQuery } from '../hooks/useApiQuery';
import { fetchReleases, uploadSourceMap } from '../lib/api';

export function ReleasesPage() {
  const { data: releases, loading, error } = usePollingApiQuery(fetchReleases);
  const [version, setVersion] = useState('2026.03.21-demo');
  const [dist, setDist] = useState('web');
  const [fileName, setFileName] = useState('app.js.map');
  const [content, setContent] = useState('{"version":3,"sources":[],"names":[],"mappings":""}');
  const [status, setStatus] = useState('');

  async function submitRelease(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await uploadSourceMap({ version, dist, fileName, content });
    setStatus('Source Map 上传成功');
  }

  return (
    <div className="page-grid">
      <SectionCard
        title="发布版本"
        subtitle="查看已登记的 release 和 Source Map 文件"
        accent="linear-gradient(135deg, #3a2459, #8f5bc4)"
      >
        {error ? <p className="status-message error">加载失败: {error}</p> : null}
        {loading && !releases ? <p className="status-message">版本数据加载中...</p> : null}

        <table className="data-table">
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
                <td>{release.version}</td>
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
      </SectionCard>

      <SectionCard
        title="上传 Source Map"
        subtitle="先提供接口和管理页雏形，后续再接真实构建产物上传"
        accent="linear-gradient(135deg, #22495c, #3b89a8)"
      >
        <form className="release-form" onSubmit={submitRelease}>
          <input value={version} onChange={(event) => setVersion(event.target.value)} placeholder="release version" />
          <input value={dist} onChange={(event) => setDist(event.target.value)} placeholder="dist" />
          <input value={fileName} onChange={(event) => setFileName(event.target.value)} placeholder="file name" />
          <textarea value={content} onChange={(event) => setContent(event.target.value)} rows={8} />
          <button type="submit">上传</button>
        </form>
        {status ? <p className="status-message">{status}</p> : null}
      </SectionCard>
    </div>
  );
}
