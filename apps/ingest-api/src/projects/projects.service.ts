import { Injectable } from '@nestjs/common';
import { MysqlStoreService } from '../storage/mysql-store.service';

@Injectable()
export class ProjectsService {
  constructor(private readonly mysqlStoreService: MysqlStoreService) {}

  list() {
    return this.mysqlStoreService.getProjects();
  }
}
