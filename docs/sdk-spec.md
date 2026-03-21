# Web SDK Spec

## 1. 设计目标

- 以最小接入成本完成初始化
- 默认覆盖错误、性能、行为、表单、回放采集
- 以插件式能力扩展，避免核心膨胀
- 提供隐私保护、采样和失败恢复策略

## 2. 初始化参数

```ts
type InitOptions = {
  dsn: string
  appId: string
  env: 'dev' | 'test' | 'staging' | 'prod' | string
  release?: string
  sampleRate?: number
  replaySampleRate?: number
  maxBreadcrumbs?: number
  user?: MonitorUser
  tags?: Record<string, string>
  integrations?: Integration[]
  beforeSend?: (event: MonitorEvent) => MonitorEvent | null
  beforeReplaySend?: (segment: ReplaySegment) => ReplaySegment | null
  maskSelector?: string
  blockSelector?: string
  formWhitelist?: string[]
}
```

## 3. 事件类型

- `js_error`
- `promise_error`
- `resource_error`
- `http`
- `performance`
- `long_task`
- `page_view`
- `route_change`
- `user_action`
- `form`
- `replay_snapshot`
- `replay_incremental`
- `custom`

## 4. 核心模块

### 4.1 CoreClient

负责：

- 保存全局配置与上下文
- 挂载各 collector
- 生成 `sessionId`、`traceId`、`eventId`
- 调度 transport、队列和重试

### 4.2 Scope

负责维护：

- user
- tags
- contexts
- breadcrumbs
- current route

### 4.3 Transport

实现策略：

- 优先 `sendBeacon`
- 回退 `fetch`
- 批量 envelope
- 指数退避重试
- 本地缓存未发出的关键事件

### 4.4 Collectors

- `errorCollector`
- `resourceCollector`
- `httpCollector`
- `performanceCollector`
- `actionCollector`
- `formCollector`
- `replayCollector`

## 5. 表单采集策略

采集节点：

- `focus`
- `blur`
- `change`
- `validation_fail`
- `submit_start`
- `submit_success`
- `submit_error`
- `abandon`

默认只上传：

- `formId`
- `fieldName`
- `fieldType`
- `validationState`
- `duration`
- `submitResult`

## 6. Replay 采样策略

- 发生错误时强制保留最近一段会话
- 普通会话按照 `replaySampleRate` 采样
- 同一用户的超长会话进行分段
- 大节点和高频 mutation 需要压缩与节流

## 7. 推荐最小 MVP

第一阶段先实现：

- `init`
- `captureException`
- `httpCollector`
- `routeCollector`
- `performanceCollector`
- `reportFormSubmit`
- `replay start/stop`
