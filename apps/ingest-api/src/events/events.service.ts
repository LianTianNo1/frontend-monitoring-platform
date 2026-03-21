import { Inject, Injectable } from '@nestjs/common';
import { MysqlStoreService } from '../storage/mysql-store.service';

@Injectable()
export class EventsService {
  constructor(@Inject(MysqlStoreService) private readonly mysqlStoreService: MysqlStoreService) {}

  list() {
    return this.mysqlStoreService.getEvents();
  }

  detail(id: string) {
    return this.mysqlStoreService.getEventById(id);
  }
}
