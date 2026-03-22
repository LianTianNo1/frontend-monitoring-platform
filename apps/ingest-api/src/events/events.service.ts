import { Inject, Injectable } from '@nestjs/common';
import type { MonitorQueryFilters } from '@monitor/shared';
import { MysqlStoreService } from '../storage/mysql-store.service';

@Injectable()
export class EventsService {
  constructor(@Inject(MysqlStoreService) private readonly mysqlStoreService: MysqlStoreService) {}

  list(filters: MonitorQueryFilters) {
    return this.mysqlStoreService.getEvents(filters);
  }

  detail(id: string) {
    return this.mysqlStoreService.getEventById(id);
  }
}
