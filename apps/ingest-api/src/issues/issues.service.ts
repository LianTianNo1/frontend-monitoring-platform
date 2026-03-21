import { Inject, Injectable } from '@nestjs/common';
import type { MonitorQueryFilters } from '@monitor/shared';
import { MysqlStoreService } from '../storage/mysql-store.service';

@Injectable()
export class IssuesService {
  constructor(@Inject(MysqlStoreService) private readonly mysqlStoreService: MysqlStoreService) {}

  list(filters: MonitorQueryFilters) {
    return this.mysqlStoreService.getIssuesWithFilters(filters);
  }

  detail(id: string) {
    return this.mysqlStoreService.getIssueDetail(id);
  }

  update(id: string, input: { status?: 'open' | 'resolved' | 'ignored'; assignee?: string | null }) {
    return this.mysqlStoreService.updateIssueMeta(id, input);
  }

  remove(id: string) {
    return this.mysqlStoreService.deleteIssue(id);
  }
}
