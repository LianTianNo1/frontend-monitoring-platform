# Ingest API

NestJS 接入层服务，职责包括：

- 接收前端 SDK envelope 和 replay 分片
- 进行 DSN 鉴权、限流、压缩解包与协议校验
- 将事件写入队列或流式系统
- 为管理后台提供项目、Issue、统计查询 API
