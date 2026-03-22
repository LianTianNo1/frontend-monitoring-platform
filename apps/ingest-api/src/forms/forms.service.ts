import { Inject, Injectable } from '@nestjs/common';
import type { MonitorQueryFilters } from '@monitor/shared';
import { MysqlStoreService } from '../storage/mysql-store.service';

@Injectable()
export class FormsService {
  constructor(@Inject(MysqlStoreService) private readonly mysqlStoreService: MysqlStoreService) {}

  overview(filters: MonitorQueryFilters) {
    return this.mysqlStoreService.getForms(filters);
  }
}
