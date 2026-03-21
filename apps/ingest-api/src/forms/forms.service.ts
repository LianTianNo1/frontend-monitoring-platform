import { Inject, Injectable } from '@nestjs/common';
import { MysqlStoreService } from '../storage/mysql-store.service';

@Injectable()
export class FormsService {
  constructor(@Inject(MysqlStoreService) private readonly mysqlStoreService: MysqlStoreService) {}

  overview() {
    return this.mysqlStoreService.getForms();
  }
}
