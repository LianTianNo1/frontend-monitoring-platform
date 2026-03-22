# Frontend Monitoring Platform

一个面向开源实践的前端监控一体化工作区，目标是把 **前端监控 SDK、会话回放、管理后台、后端接入与异步处理能力** 放在同一个 Monorepo 中，提供从数据采集、接入、存储、分析到可视化查看的完整链路。

它适合用于：

- 学习和搭建自托管前端监控系统
- 验证错误监控、性能分析、行为采集、会话回放等方案
- 作为二次开发基础，扩展告警、版本管理、Source Map 反解、分析看板等能力

> 本仓库当前仍处于持续建设阶段，更适合作为“可运行的开源工作区骨架 + 演进中的功能集合”，而不是已经完全成熟的生产级平台。

## 项目定位

Frontend Monitoring Platform 是一个 **前端监控 / 回放 / 管理后台 / 后端接入的一体化工作区**，核心关注 Web 应用运行时可观测性，覆盖以下链路：

1. **前端 SDK 采集**：错误、性能、请求、行为、表单、回放相关数据
2. **后端接入层**：接收上报、做基础校验与持久化/入队
3. **异步处理层**：进行聚合、清洗、索引构建与后续扩展
4. **管理后台**：查看项目、概览指标、Issue、Replay、表单分析、事件流等

如果你希望快速理解一个前端监控系统通常由哪些模块组成，这个仓库就是面向该目标设计的。

## 能力边界

当前仓库聚焦于“前端监控平台基础链路”的搭建与验证，**已覆盖骨架能力，但尚未覆盖完整生产能力**。

### 当前重点覆盖

- 前端异常采集与消息上报
- Web Vitals / 性能数据基础采集
- Fetch / XHR / 路由 / 点击 / 表单相关事件采集
- 会话回放相关数据录制与展示基础能力
- 管理后台的数据看板、Issue 列表、Replay 页面、事件流页面
- MySQL 持久化
- Source Map 上传与基于 release 的错误反解雏形

### 当前不承诺的能力

- 完整生产级高可用与高并发架构
- 大规模事件分析型存储与查询优化
- 完整权限系统、多租户、审计体系
- 完整告警编排、通知编排与升级策略
- 与 Sentry / Datadog 等成熟产品对齐的全部功能细节

也就是说，这个项目更适合用于 **学习、演示、扩展和逐步产品化**，而不是开箱即用地替代成熟商业监控平台。

## 核心能力

- **异常监控**：类似 Sentry 的错误采集、Issue 聚合、版本关联与 Source Map 反解方向
- **会话回放**：类似 rrweb 的 DOM 快照 / 回放链路基础实现
- **表单分析**：表单提交与漏斗分析基础能力
- **性能分析**：Web Vitals、接口性能、资源加载失败等指标采集
- **行为追踪**：点击、路由跳转、请求等用户行为轨迹记录
- **后台管理**：项目管理、概览看板、Issue、事件详情、回放、版本管理等
- **后端接入**：接收前端上报、落库、异步处理扩展点

更多设计说明可参考：`docs/architecture.md`

## 技术栈

本仓库采用 Monorepo 组织方式，当前主要技术栈如下：

- **包管理 / 工作区**：pnpm workspace
- **前端管理端**：React + Vite
- **SDK 演示站**：React + Vite
- **后端接入层**：NestJS
- **异步处理层**：NestJS / Node.js Worker
- **数据库**：MySQL
- **共享协议与基础模块**：TypeScript

## 目录结构

```text
frontend-monitoring-platform/
├─ apps/
│  ├─ admin/                # React + Vite 管理后台
│  ├─ demo-web/             # SDK 演示站，用于触发真实采集数据
│  ├─ ingest-api/           # NestJS 接入层，接收前端上报并提供查询接口
│  └─ processing-worker/    # 异步处理 worker，负责清洗/聚合/扩展处理
├─ packages/
│  ├─ replay-engine/        # 回放引擎基础实现
│  ├─ shared/               # 共享事件协议、常量与通用类型
│  ├─ ui-kit/               # 管理端基础 UI 组件
│  └─ web-sdk/              # 前端监控 SDK
└─ docs/
   └─ architecture.md       # 架构设计说明
```

## 快速开始

### 1. 安装依赖

```bash
pnpm install
```

### 2. 准备 MySQL

`apps/ingest-api` 默认读取以下环境变量；如果未提供，则使用这些默认值：

```text
MONITOR_DB_HOST=127.0.0.1
MONITOR_DB_PORT=3306
MONITOR_DB_NAME=monit
MONITOR_DB_USER=lang
MONITOR_DB_PASSWORD=lang
```

如果你本地还没有 MySQL，可以直接使用：

```bash
docker run -d --name my-mysql -e MYSQL_ROOT_PASSWORD=123456 -e MYSQL_DATABASE=monit -e MYSQL_USER=lang -e MYSQL_PASSWORD=lang -p 3306:3306 -v mysql_data:/var/lib/mysql --restart unless-stopped mysql:8.0
```

后端启动后会自动创建当前所需基础表：

- `monitor_projects`
- `monitor_events`
- `monitor_replays`

### 3. 启动本地开发服务

启动管理后台：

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

启动异步 worker：

```bash
pnpm dev:worker
```

### 4. 本地联调建议

建议至少同时启动以下服务：

- `pnpm dev:api`
- `pnpm dev:demo`
- `pnpm dev:admin`

然后在演示站中触发错误、请求、表单与 replay 事件，再打开管理后台查看数据变化。

当前开发环境已为以下地址配置基础 CORS：

- `http://localhost:5174`
- `http://localhost:5175`

## SMTP 配置说明

仓库后续会扩展告警与通知链路，因此仍建议通过环境变量方式预留 SMTP 配置。若你的本地环境已经接入邮件发送能力，可在后端服务中按需提供类似配置：

```text
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASSWORD=
SMTP_FROM=
```

当前 SMTP 更适合作为后续告警通知能力的预留配置；若你的代码分支已实现邮件发送模块，请继续沿用本地环境变量方式管理，不建议将敏感信息直接写入仓库。

## 当前状态

本仓库已经具备 **第一版可运行骨架**，适合本地启动、联调和继续扩展。

### 已完成的基础模块

- `apps/admin`：React + Vite 管理端 MVP，已接入真实 HTTP 请求
- `apps/ingest-api`：NestJS 接入 API，已支持 MySQL 持久化
- `apps/demo-web`：React + Vite 演示站，可触发真实监控事件
- `apps/processing-worker`：NestJS worker 骨架
- `packages/web-sdk`：最小可用监控 SDK
- `packages/shared`：共享事件协议与默认常量
- `packages/replay-engine`：回放分片基础实现
- `packages/ui-kit`：管理端基础展示组件

### 当前可用页面 / 接口 / SDK 能力

**管理端页面**

- 概览页
- Issue 列表页
- Replay 数据页
- Form Analytics 数据页
- 事件流页面
- 版本管理页
- 事件详情面板

**SDK 能力**

- `init`
- `captureException`
- `captureMessage`
- `setUser`
- `reportFormSubmit`
- `startReplay`
- `stopReplay`
- `flush`
- 自动采集 `error` / `unhandledrejection` / `fetch` / `xhr` / `route` / `performance` / `click` / `form field` / `resource error`
- console breadcrumb 基础支持
- source map release 标记骨架

**API 能力**

- `POST /api/ingest/envelope`
- `POST /api/ingest/replay`
- `GET /api/metrics/overview`
- `GET /api/projects`
- `GET /api/issues`
- `GET /api/replays`
- `GET /api/forms/overview`
- `GET /api/events/:id`
- Source Map 上传接口雏形

### 当前联动情况

- 管理端已从静态数据切换为真实请求，并支持轮询更新
- 后端默认使用 MySQL 持久化，不再回退到 mock 指标
- 数据为空时前端展示空态，而不是伪造演示数据
- `admin` 与 `demo-web` 构建时会自动上传 `.map` 文件到后端 release 接口
- Issue 详情会优先展示 mapped frames
- Dashboard 趋势图已切换为后端真实聚合数据

## 后续路线

接下来建议优先沿以下方向推进：

1. **存储与分析层升级**
   - 在 MySQL 之外接入 ClickHouse 等分析型存储
   - 优化事件检索、聚合查询与时间序列分析能力

2. **SDK 采集能力增强**
   - 完善 XHR、resource、action、form 字段级采集
   - 增加更细粒度的上下文、breadcrumb、用户行为信息

3. **回放能力完善**
   - 增强 DOM snapshot / mutation 录制
   - 提升回放还原度、分片策略与性能表现

4. **错误分析链路补全**
   - 完善 Source Map 上传、版本管理与堆栈反解
   - 增强 Issue 聚合、指纹与错误样本分析能力

5. **告警与通知**
   - 引入规则化告警
   - 接入 SMTP / Webhook 等通知通道

6. **开源工程化建设**
   - 补充测试、示例、文档与部署说明
   - 明确环境变量、配置项与模块扩展方式

## 适合怎样使用这个仓库

你可以把它当作：

- 一个前端监控系统的开源起步模板
- 一个用于验证 SDK、回放、管理后台、后端接入协同方式的实验场
- 一个逐步扩展为自托管监控平台的工程基础

如果你希望贡献或二次开发，建议从 `apps/demo-web` + `packages/web-sdk` + `apps/ingest-api` 这条最短链路开始理解整个系统。
