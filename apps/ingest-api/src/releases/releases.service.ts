import { Inject, Injectable } from '@nestjs/common';
import { MysqlStoreService } from '../storage/mysql-store.service';

@Injectable()
export class ReleasesService {
  constructor(@Inject(MysqlStoreService) private readonly mysqlStoreService: MysqlStoreService) {}

  list() {
    return this.mysqlStoreService.getReleases();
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
