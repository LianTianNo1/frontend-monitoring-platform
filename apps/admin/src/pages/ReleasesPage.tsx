import { useState } from 'react';
import { SectionCard } from '@monitor/ui-kit';
import { usePollingApiQuery } from '../hooks/useApiQuery';
import { fetchReleases, uploadSourceMap } from '../lib/api';

export function ReleasesPage() {
  const [pollSeed, setPollSeed] = useState(0);
  const { data: releases, loading, error } = usePollingApiQuery(fetchReleases, 3000, [pollSeed]);
  const [version, setVersion] = useState('2026.03.21-demo');
  const [dist, setDist] = useState('web');
  const [fileName, setFileName] = useState('app.js.map');
  const [content, setContent] = useState('{"version":3,"sources":[],"names":[],"mappings":""}');
  const [status, setStatus] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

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
      await uploadSourceMap({ version: version.trim(), dist: dist.trim() || undefined, fileName: fileName.trim(), content });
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
        subtitle="支持直接上传 Source Map，并在列表中实时确认入库结果"
        accent="linear-gradient(135deg, #22495c, #3b89a8)"
      >
        <form className="release-form" onSubmit={submitRelease}>
          <input value={version} onChange={(event) => setVersion(event.target.value)} placeholder="release version，例如 2026.03.21" />
          <input value={dist} onChange={(event) => setDist(event.target.value)} placeholder="dist，可选，例如 web" />
          <input value={fileName} onChange={(event) => setFileName(event.target.value)} placeholder="file name，例如 app.js.map" />
          <textarea value={content} onChange={(event) => setContent(event.target.value)} placeholder="粘贴完整的 source map JSON 内容" rows={8} />
          <button disabled={submitting} type="submit">{submitting ? '上传中...' : '上传'}</button>
        </form>
        {status ? <p className="status-message">{status}</p> : null}
        {submitError ? <p className="status-message error">{submitError}</p> : null}
      </SectionCard>
    </div>
  );
}
