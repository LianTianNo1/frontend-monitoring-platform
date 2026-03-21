import { Inject, Injectable } from '@nestjs/common';
import { MysqlStoreService } from '../storage/mysql-store.service';

@Injectable()
export class ReplaysService {
  constructor(@Inject(MysqlStoreService) private readonly mysqlStoreService: MysqlStoreService) {}

  list() {
    return this.mysqlStoreService.getReplays();
  }

  detail(id: string) {
    return this.mysqlStoreService.getReplayDetail(id);
  }
}
