# Backend API Spec

## 1. Ingest API

### POST `/api/ingest/envelope`

用途：接收 SDK 批量事件。

请求头：

- `Content-Type: application/json`
- `X-Monitor-DSN: <dsn>`
- `Content-Encoding: gzip` 可选

请求体：

```json
{
  "appId": "web-store",
  "sentAt": 1710000000000,
  "events": []
}
```

响应：

```json
{
  "accepted": true,
  "received": 12
}
```

### POST `/api/ingest/replay`

用途：接收 replay 分片和索引信息。

### POST `/api/sourcemaps/upload`

用途：上传发布版本的 source map。

## 2. Query API

### GET `/api/projects`

返回当前用户有权限的项目列表。

### GET `/api/issues`

查询参数：

- `projectId`
- `env`
- `release`
- `level`
- `status`
- `page`
- `pageSize`

### GET `/api/issues/:issueId`

返回：

- issue 主信息
- 最新事件样本
- 反解后的堆栈
- 关联 replay
- breadcrumb 时间线

### GET `/api/metrics/overview`

返回：

- 错误总数
- 影响用户数
- 页面 PV
- API 异常率
- Web Vitals 汇总

### GET `/api/forms/overview`

支持按：

- `projectId`
- `page`
- `formId`
- `dateRange`

返回：

- 提交次数
- 成功率
- 放弃率
- 字段错误热点

## 3. Alert API

### GET `/api/alerts`

查询告警规则和触发记录。

### POST `/api/alerts`

创建规则：

- 错误量阈值
- 性能阈值
- 表单成功率阈值
- 版本回归阈值
