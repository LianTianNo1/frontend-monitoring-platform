# Frontend Monitoring Platform

一个面向 Web 应用的前端监控平台设计工作区，包含三端：

- `packages/web-sdk`: 前端监控 SDK，负责采集错误、性能、行为、表单与会话回放数据
- `apps/admin`: React + Vite 管理后台，负责项目管理、错误分析、性能看板与会话回放
- `apps/ingest-api`: NestJS 接入层，负责接收前端上报、鉴权、限流与事件入队
- `apps/processing-worker`: NestJS/Node worker，负责异步清洗、聚合、告警与索引构建

支持的核心能力：

- 类似 Sentry 的异常监控、发布版本、Source Map 反解与告警
- 类似 rrweb 的 DOM 快照和会话回放
- 表单提交与表单漏斗分析
- Web Vitals、接口性能、资源加载失败与用户行为路径分析

详细方案见 `docs/architecture.md`。

## 当前进度

当前仓库已具备第一版可运行骨架：

- `apps/admin`: React + Vite 管理端静态 MVP
- `apps/ingest-api`: NestJS 接入 API + MySQL 持久化
- `apps/demo-web`: React + Vite 的 SDK 演示站
- `apps/processing-worker`: NestJS worker 骨架
- `packages/shared`: 共享事件协议与默认常量
- `packages/web-sdk`: 最小可用监控 SDK
- `packages/replay-engine`: 回放分片基础实现
- `packages/ui-kit`: 管理端基础展示组件

## 启动方式

先安装依赖：

```bash
pnpm install
```

启动管理端：

```bash
pnpm dev:admin
```

启动接入服务：

```bash
pnpm dev:api
```

启动 SDK 演示站：

```bash
pnpm dev:demo
```

启动 worker：

```bash
pnpm dev:worker
```

## 当前可用能力

### 管理端

- 概览页
- Issue 列表页
- Replay 数据页
- Form Analytics 数据页

### SDK

- `init`
- `captureException`
- `captureMessage`
- `setUser`
- `reportFormSubmit`
- `startReplay`
- `stopReplay`
- `flush`
- 自动采集 error / unhandledrejection / fetch / xhr / route / performance / click / form field / resource error

### API

- `POST /api/ingest/envelope`
- `POST /api/ingest/replay`
- `GET /api/metrics/overview`
- `GET /api/projects`
- `GET /api/issues`
- `GET /api/replays`
- `GET /api/forms/overview`

## 当前联动状态

- `apps/ingest-api` 已切换为 MySQL 持久化，默认连接你本地的 `monit` 库
- `apps/admin` 已从静态数据切换为真实 HTTP 请求，并定时轮询更新
- `apps/demo-web` 可直接触发错误、请求、表单与 replay 事件
- 启动 `pnpm dev:api` 和 `pnpm dev:demo` 后，再打开管理端即可看到数据变化
- 后端不再回退到 mock 指标；数据库没数据时，前端会显示空态
- 已为 `http://localhost:5174` 和 `http://localhost:5175` 配置开发期 CORS
- 管理端已新增“事件流”页面，用于查看原始上报事件
- SDK 已补充 console breadcrumb 和 source map release 标记骨架
- 后端已支持 `GET /api/events/:id` 与 Source Map 上传接口雏形
- 管理端已新增版本管理页和事件详情面板
- `admin` 与 `demo-web` 构建时会自动上传 `.map` 文件到后端 release 接口
- 后端已支持基于 release 的错误堆栈反解雏形，Issue 详情会优先展示 mapped frames
- Issue 详情已补充错误样本、关联事件、回放锚点和源码片段展示
- Dashboard 的趋势图已切换为后端真实聚合数据

## MySQL 默认配置

`apps/ingest-api` 默认读取以下环境变量；如果未提供，则使用下面这些默认值：

```text
MONITOR_DB_HOST=127.0.0.1
MONITOR_DB_PORT=3306
MONITOR_DB_NAME=monit
MONITOR_DB_USER=lang
MONITOR_DB_PASSWORD=lang
```

后端启动后会自动创建这些表：

- `monitor_projects`
- `monitor_events`
- `monitor_replays`

如果你还没启动 MySQL，可以继续使用你现有这条命令：

```bash
docker run -d --name my-mysql -e MYSQL_ROOT_PASSWORD=123456 -e MYSQL_DATABASE=monit -e MYSQL_USER=lang -e MYSQL_PASSWORD=lang -p 3306:3306 -v mysql_data:/var/lib/mysql --restart unless-stopped mysql:8.0
```

## 下一步建议

- 在 MySQL 之上继续接入 ClickHouse 做事件分析层
- 为 SDK 增加 XHR、resource、action 和 form 字段级采集
- 给 replay-engine 加入更完整的 DOM snapshot / mutation 录制
- 加入 Source Map 上传和错误反解
