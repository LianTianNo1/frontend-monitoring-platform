import { SectionCard } from '@monitor/ui-kit';
import { usePollingApiQuery } from '../hooks/useApiQuery';
import { fetchForms } from '../lib/api';

export function FormsPage() {
  const { data: forms, loading, error } = usePollingApiQuery(fetchForms);

  return (
    <SectionCard
      title="Form Analytics"
      subtitle="关注提交成功率、放弃率和字段失败热点"
      accent="linear-gradient(135deg, #1e473f, #2f8a79)"
    >
      {error ? <p className="status-message error">加载失败: {error}</p> : null}
      {loading && !forms ? <p className="status-message">表单数据加载中...</p> : null}

      <table className="data-table">
        <thead>
          <tr>
            <th>表单</th>
            <th>提交量</th>
            <th>成功率</th>
            <th>放弃率</th>
            <th>热点字段</th>
          </tr>
        </thead>
        <tbody>
          {(forms ?? []).map((row) => (
            <tr key={row.formId}>
              <td>{row.formId}</td>
              <td>{row.submits}</td>
              <td>{row.successRate}</td>
              <td>{row.abandonRate}</td>
              <td>{row.topErrorField}</td>
            </tr>
          ))}
          {!forms?.length ? (
            <tr>
              <td colSpan={5}>暂无表单分析数据</td>
            </tr>
          ) : null}
        </tbody>
      </table>
    </SectionCard>
  );
}
