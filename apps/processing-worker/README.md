# Processing Worker

异步处理服务，职责包括：

- 事件清洗、脱敏、丰富上下文
- 错误指纹聚合与 Issue 归并
- 指标按分钟聚合
- 告警规则计算
- 回放索引、Source Map 处理、对象存储落盘
