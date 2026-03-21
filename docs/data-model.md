# Data Model Draft

## 1. PostgreSQL Tables

### `teams`

- `id`
- `name`
- `created_at`

### `users`

- `id`
- `email`
- `name`
- `created_at`

### `projects`

- `id`
- `team_id`
- `name`
- `slug`
- `dsn`
- `default_env`
- `sample_rate`
- `replay_sample_rate`
- `created_at`

### `releases`

- `id`
- `project_id`
- `version`
- `dist`
- `source_map_storage_key`
- `created_at`

### `issues`

- `id`
- `project_id`
- `fingerprint`
- `title`
- `type`
- `level`
- `status`
- `assignee_id`
- `first_seen_at`
- `last_seen_at`
- `event_count`
- `affected_users`

### `alert_rules`

- `id`
- `project_id`
- `name`
- `rule_type`
- `condition_json`
- `channel_json`
- `enabled`
- `created_at`

## 2. ClickHouse Tables

### `monitor_events`

- `event_id`
- `project_id`
- `session_id`
- `trace_id`
- `type`
- `env`
- `release`
- `url`
- `user_id`
- `occurred_at`
- `payload_json`

### `monitor_metrics_minute`

- `project_id`
- `metric_name`
- `dimension_json`
- `minute_bucket`
- `count`
- `p50`
- `p95`
- `p99`

### `form_events`

- `project_id`
- `session_id`
- `page_url`
- `form_id`
- `field_name`
- `action`
- `validation_state`
- `occurred_at`

## 3. Object Storage Layout

### Replay

```text
replays/{projectId}/{date}/{sessionId}/{segmentId}.json.gz
```

### Source Maps

```text
sourcemaps/{projectId}/{release}/{fileName}.map
```

## 4. Redis Keys

- `ratelimit:project:{projectId}:{minute}`
- `session:active:{projectId}:{sessionId}`
- `alert:dedupe:{ruleId}:{fingerprint}`
- `worker:idempotent:{eventId}`
