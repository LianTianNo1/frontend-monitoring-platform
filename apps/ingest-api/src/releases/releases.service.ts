import { Inject, Injectable } from '@nestjs/common';
import type { MonitorQueryFilters } from '@monitor/shared';
import { MysqlStoreService } from '../storage/mysql-store.service';

@Injectable()
export class ReleasesService {
  constructor(@Inject(MysqlStoreService) private readonly mysqlStoreService: MysqlStoreService) {}

  list(filters: MonitorQueryFilters) {
    return this.mysqlStoreService.getReleases(filters);
  }

  uploadSourceMap(input: {
    version: string;
    dist?: string;
    fileName: string;
    content: string;
  }) {
    return this.mysqlStoreService.uploadSourceMap(input);
  }
}
