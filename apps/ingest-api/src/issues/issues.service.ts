import { Inject, Injectable } from '@nestjs/common';
import { MysqlStoreService } from '../storage/mysql-store.service';

@Injectable()
export class IssuesService {
  constructor(@Inject(MysqlStoreService) private readonly mysqlStoreService: MysqlStoreService) {}

  list() {
    return this.mysqlStoreService.getIssues();
  }

  detail(id: string) {
    return this.mysqlStoreService.getIssueDetail(id);
  }
}
