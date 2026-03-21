# Frontend Monitoring Platform Architecture

## 1. 目标

在一个独立工作区内设计并实现完整的前端监控平台，覆盖三端：

- 前端 SDK：接入业务站点，采集错误、性能、用户行为、会话回放和表单数据
- 后台管理端：为研发、测试和运营提供分析、定位、查询和告警能力
- 后端服务：接收、清洗、聚合、索引和分发监控数据

目标体验参考 Sentry + Session Replay 类产品，但更强调表单提交分析、隐私脱敏和 Web 应用全链路可观测性。

## 2. 技术选型

### 2.1 管理端

- React 18
- Vite
- TypeScript
- React Router
- Zustand 或 TanStack Query
- ECharts / Recharts 用于图表

### 2.2 后端

- NestJS 作为服务框架
- PostgreSQL 存储项目、团队、规则和 Issue 主数据
- ClickHouse 存储高吞吐事件和聚合指标
- Redis 用于限流、缓存和短期会话态
- MinIO 或 S3 兼容对象存储用于回放分片、附件和 Source Map

### 2.3 SDK

- TypeScript
- tsup 或 Rollup 打包
- 按插件式架构拆分采集能力
- 回放协议优先兼容 rrweb 思路，减少自定义成本

## 3. Monorepo 结构

```text
frontend-monitoring-platform/
  apps/
    admin/
    ingest-api/
    processing-worker/
  packages/
    web-sdk/
    replay-engine/
    shared/
    ui-kit/
  infra/
    docker/
    sql/
    dashboards/
    nginx/
  docs/
```

### 3.1 apps/admin

面向研发和运营的管理后台，提供：

- 项目概览和健康度看板
- 错误聚合、堆栈查看、版本对比
- Session Replay 回放和时间轴联动
- Web Vitals、接口性能、资源错误分析
- 表单转化、表单失败与放弃分析
- 告警规则、通知记录和项目配置

### 3.2 apps/ingest-api

接入层服务，负责：

- 接收 SDK 上报 envelope
- 校验 appId / dsn / 签名
- 进行速率限制、压缩解包和 schema 校验
- 将原始事件写入消息系统或 Redis Stream
- 提供后台所需查询接口和管理 API

### 3.3 apps/processing-worker

异步处理服务，负责：

- 原始事件清洗与脱敏
- 浏览器信息、地理信息、Release 上下文补全
- 错误指纹生成与 Issue 归并
- 指标分钟级聚合
- 告警计算与通知分发
- 回放分片整理与对象存储管理

### 3.4 packages/web-sdk

对业务应用暴露统一 SDK，支持：

- 初始化与配置合并
- 插件注册
- 统一事件模型封装
- 批量上报、离线缓存、采样和重试
- 用户、标签、上下文、Breadcrumb 管理

### 3.5 packages/replay-engine

封装会话录制能力，负责：

- 全量 DOM Snapshot
- DOM Mutation 增量记录
- Click / Scroll / Input / Viewport / Navigation 记录
- 节点屏蔽、内容掩码和回放压缩

### 3.6 packages/shared

提供共享内容：

- 事件类型定义
- 数据传输协议
- 枚举、常量、校验模型
- 错误指纹和常用工具函数

### 3.7 packages/ui-kit

管理端可复用组件：

- 时间筛选器
- 查询条件面板
- 趋势卡片、图表壳层
- 事件详情抽屉
- 回放侧边时间轴组件

## 4. 核心业务能力

### 4.1 错误监控

采集以下错误：

- `window.onerror`
- `unhandledrejection`
- 资源加载失败
- `console.error` 和可选 `console.warn`
- React Error Boundary 主动上报
- 自定义 `captureException`

支持能力：

- 错误指纹聚合
- Issue 状态管理
- 环境、版本、浏览器和页面过滤
- Source Map 反解
- Breadcrumb 串联定位

### 4.2 性能监控

采集指标：

- FP
- FCP
- LCP
- CLS
- INP
- TTFB
- Long Task
- Navigation Timing
- Resource Timing
- API 请求耗时分位

### 4.3 用户行为与路径

采集：

- 页面访问与离开
- 路由跳转
- 点击、曝光、停留时长
- 自定义业务埋点
- 关键路径转化事件

### 4.4 表单分析

支持：

- 表单开始填写
- 字段聚焦与失焦
- 字段校验失败
- 表单提交成功与失败
- 表单放弃

默认只采集字段名、字段类型、校验结果和时序信息，不采集字段明文值。

### 4.5 Session Replay

支持：

- 初始快照 + 增量事件
- 点击轨迹、滚动、输入、视口变化
- 与错误、请求、路由事件联动
- 指定采样率录制
- 关联用户、版本和页面上下文

## 5. 事件处理链路

```text
Web App
  -> web-sdk
  -> ingest-api
  -> queue / stream
  -> processing-worker
  -> PostgreSQL / ClickHouse / MinIO / Redis
  -> admin query api
  -> admin dashboard
```

### 5.1 采集与上报

- SDK 事件先写入内存队列
- 在空闲时或达到批量阈值时发送
- 优先 `navigator.sendBeacon`
- 失败后退回 `fetch` 上报
- 页面卸载前尽量刷出关键事件

### 5.2 接入层处理

- 校验 `dsn` 与项目状态
- 限流和黑名单过滤
- 对请求进行 gzip/br 解压
- 解析统一 envelope 协议
- 将原始数据写入流式队列

### 5.3 异步消费与聚合

- 解析事件类型
- 生成会话上下文
- 执行脱敏和过滤
- 计算错误指纹
- 将聚合后的 issue 写入 PostgreSQL
- 将时序和原始事件写入 ClickHouse
- 将回放大对象写入 MinIO

## 6. 数据存储分层

### 6.1 PostgreSQL

适合保存：

- 团队、成员、权限
- 项目、环境、DSN
- Release 元数据
- Issue 主表、状态与指派
- 告警规则和通知记录

### 6.2 ClickHouse

适合保存：

- error / performance / http / action / form 等事件流
- 聚合后的分钟级指标
- TopN 页面、接口和浏览器统计

### 6.3 Redis

适合保存：

- 接入层限流计数
- 热门查询缓存
- 会话短期关联状态
- worker 幂等键

### 6.4 MinIO / S3

适合保存：

- 回放分片
- Source Map 文件
- 崩溃附件与诊断文件

## 7. SDK 模块划分

建议目录：

```text
packages/web-sdk/
  src/
    core/
      client.ts
      event-bus.ts
      scope.ts
      transport.ts
    collectors/
      error.ts
      resource.ts
      http.ts
      performance.ts
      route.ts
      action.ts
      form.ts
      replay.ts
    integrations/
      react-error-boundary.ts
    utils/
      uuid.ts
      stack.ts
      mask.ts
      queue.ts
    index.ts
```

### 7.1 初始化接口

```ts
monitor.init({
  dsn,
  appId,
  env,
  release,
  sampleRate,
  replaySampleRate,
  maxBreadcrumbs,
  beforeSend,
  maskSelector,
  blockSelector,
  integrations,
})
```

### 7.2 对外 API

```ts
monitor.captureException(error, context?)
monitor.captureMessage(message, level?)
monitor.setUser(user)
monitor.setTag(key, value)
monitor.setContext(name, data)
monitor.addBreadcrumb(crumb)
monitor.reportFormSubmit(payload)
monitor.startReplay()
monitor.stopReplay()
```

## 8. 管理端页面规划

### 8.1 页面列表

- 登录 / 项目选择
- 概览 Dashboard
- Issue 列表
- Issue 详情
- Replay 列表与回放页
- Performance 看板
- API Monitor
- Form Analytics
- Release 管理
- Alert Rules
- 项目设置

### 8.2 关键交互

- Dashboard 卡片可点击下钻到明细列表
- Issue 详情联动 Session Replay 时间轴
- 错误详情展示源码位置、上下文和最近 Breadcrumb
- 表单分析按页面、表单 ID、字段名聚合

## 9. 后端 API 草案

### 9.1 接入 API

- `POST /api/ingest/envelope`
- `POST /api/ingest/replay`
- `POST /api/sourcemaps/upload`

### 9.2 管理 API

- `GET /api/projects`
- `POST /api/projects`
- `GET /api/issues`
- `GET /api/issues/:issueId`
- `PATCH /api/issues/:issueId`
- `GET /api/events`
- `GET /api/replays`
- `GET /api/replays/:replayId`
- `GET /api/metrics/overview`
- `GET /api/metrics/performance`
- `GET /api/forms/overview`
- `GET /api/alerts`
- `POST /api/alerts`

## 10. 核心数据模型草案

### 10.1 Project

- `id`
- `name`
- `slug`
- `dsn`
- `envs`
- `sampleRate`
- `replaySampleRate`
- `createdAt`

### 10.2 Event

- `eventId`
- `projectId`
- `sessionId`
- `traceId`
- `type`
- `timestamp`
- `level`
- `release`
- `url`
- `payload`

### 10.3 Issue

- `id`
- `projectId`
- `fingerprint`
- `title`
- `status`
- `level`
- `firstSeenAt`
- `lastSeenAt`
- `eventCount`
- `affectedUsers`

### 10.4 ReplaySession

- `id`
- `projectId`
- `sessionId`
- `startedAt`
- `duration`
- `segmentCount`
- `storageKey`

### 10.5 FormEvent

- `id`
- `projectId`
- `sessionId`
- `formId`
- `action`
- `fieldName`
- `fieldType`
- `validationState`
- `timestamp`

## 11. 隐私与安全策略

- 默认对密码、token、cookie、手机号、邮箱等字段做掩码
- 表单值不明文上传，除非在白名单内显式开启
- 支持 `beforeSend` 自定义脱敏
- 回放节点支持 `maskSelector` 与 `blockSelector`
- 管理端按团队、项目和角色隔离权限

## 12. 实施路线

### Phase 1

- 工作区搭建
- SDK 初始化与错误、接口、路由采集
- 接入 API、原始事件入库
- 管理台基础 Dashboard 与 Issue 列表

### Phase 2

- 性能指标与 Source Map
- Issue 聚合和 Breadcrumb
- 告警规则

### Phase 3

- Session Replay
- Form Analytics
- Release 对比和回归分析
- 团队权限、通知中心和报表能力

## 13. 默认开发顺序建议

1. 先实现 `packages/shared` 的事件协议和通用类型
2. 再做 `packages/web-sdk` 的最小可用错误采集
3. 同步实现 `apps/ingest-api` 的接收接口
4. 然后打通 `apps/admin` 的错误列表和详情
5. 最后叠加 replay、form analytics 和 alerting
