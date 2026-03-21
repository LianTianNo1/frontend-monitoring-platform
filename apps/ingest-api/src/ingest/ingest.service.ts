import { Inject, Injectable } from '@nestjs/common';
import type { Envelope, MonitorQueryFilters, ReplaySegment } from '@monitor/shared';
import { MysqlStoreService } from '../storage/mysql-store.service';

@Injectable()
export class IngestService {
  constructor(@Inject(MysqlStoreService) private readonly mysqlStoreService: MysqlStoreService) {}

  async ingestEnvelope(body: Envelope) {
    await this.mysqlStoreService.appendEnvelope(body);
    return {
      accepted: true,
      received: body.events?.length ?? 0,
      appId: body.appId,
      queuedAt: Date.now(),
    };
  }

  async ingestReplay(body: ReplaySegment) {
    await this.mysqlStoreService.appendReplay(body);
    return {
      accepted: true,
      sessionId: body.sessionId,
      segmentId: body.segmentId,
    };
  }

  getOverview(filters: MonitorQueryFilters) {
    return this.mysqlStoreService.getOverviewWithFilters(filters);
  }
}
