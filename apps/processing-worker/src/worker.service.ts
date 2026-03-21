import { Injectable, Logger } from '@nestjs/common';
declare const require: (name: string) => any;
declare const process: {
  env: Record<string, string | undefined>;
};

const mysql = require('mysql2/promise') as {
  createPool: (config: Record<string, unknown>) => Pool;
};

type Pool = {
  execute: (sql: string, values?: unknown[]) => Promise<[unknown, unknown]>;
  query: (sql: string) => Promise<[unknown, unknown]>;
  end?: () => Promise<void>;
};

type CountRow = Record<string, unknown> & { count: number };

const dbConfig = {
  host: process.env.MONITOR_DB_HOST ?? '127.0.0.1',
  port: Number(process.env.MONITOR_DB_PORT ?? '3306'),
  database: process.env.MONITOR_DB_NAME ?? 'monit',
  user: process.env.MONITOR_DB_USER ?? 'lang',
  password: process.env.MONITOR_DB_PASSWORD ?? 'lang',
  connectionLimit: 5,
};

@Injectable()
export class WorkerService {
  private readonly logger = new Logger(WorkerService.name);
  private readonly intervalMs = Number(process.env.MONITOR_WORKER_INTERVAL_MS ?? '15000');
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;
  private pool: Pool | null = null;

  run() {
    if (this.running) {
      return;
    }

    this.running = true;
    this.pool = mysql.createPool(dbConfig);
    this.logger.log(`processing-worker started (interval=${this.intervalMs}ms)`);

    void this.processCycle();
    this.timer = setInterval(() => {
      void this.processCycle();
    }, this.intervalMs);
  }

  async shutdown() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }

    this.running = false;
    await this.pool?.end?.();
    this.pool = null;
    this.logger.log('processing-worker stopped');
  }

  private async processCycle() {
    if (!this.pool) {
      return;
    }

    try {
      const [eventCountResult] = await this.pool.query('SELECT COUNT(*) AS count FROM monitor_events');
      const [issueMetaResult] = await this.pool.query('SELECT COUNT(*) AS count FROM monitor_issue_meta');
      const [replayCountResult] = await this.pool.query('SELECT COUNT(*) AS count FROM monitor_replays');
      const [openIssueResult] = await this.pool.query("SELECT COUNT(*) AS count FROM monitor_issue_meta WHERE status = 'open'");

      const eventCount = Number((eventCountResult as CountRow[])[0]?.count ?? 0);
      const issueMetaCount = Number((issueMetaResult as CountRow[])[0]?.count ?? 0);
      const replayCount = Number((replayCountResult as CountRow[])[0]?.count ?? 0);
      const openIssueCount = Number((openIssueResult as CountRow[])[0]?.count ?? 0);

      this.logger.log(
        `worker cycle ok: events=${eventCount}, issueMeta=${issueMetaCount}, openIssues=${openIssueCount}, replays=${replayCount}`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`worker cycle failed: ${message}`);
    }
  }
}
