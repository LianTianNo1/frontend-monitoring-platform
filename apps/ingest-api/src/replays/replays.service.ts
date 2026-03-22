import { Inject, Injectable } from '@nestjs/common';
import type { MonitorQueryFilters } from '@monitor/shared';
import { MysqlStoreService } from '../storage/mysql-store.service';

@Injectable()
export class ReplaysService {
  constructor(@Inject(MysqlStoreService) private readonly mysqlStoreService: MysqlStoreService) {}

  list(filters: MonitorQueryFilters) {
    return this.mysqlStoreService.getReplaysWithFilters(filters);
  }

  detail(id: string) {
    return this.mysqlStoreService.getReplayDetail(id);
  }
}
