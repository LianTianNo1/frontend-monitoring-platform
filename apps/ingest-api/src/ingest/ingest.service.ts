import { Inject, Injectable } from '@nestjs/common';
import type { Envelope, MonitorQueryFilters, ReplaySegment } from '@monitor/shared';
import { MysqlStoreService } from '../storage/mysql-store.service';
import { AlertsService } from '../alerts/alerts.service';

@Injectable()
export class IngestService {
  constructor(
    @Inject(MysqlStoreService) private readonly mysqlStoreService: MysqlStoreService,
    @Inject(AlertsService) private readonly alertsService: AlertsService,
  ) {}

  async ingestEnvelope(body: Envelope) {
    await this.mysqlStoreService.appendEnvelope(body);
    await this.alertsService.evaluateProjectAlerts(body.projectId ?? body.appId);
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
