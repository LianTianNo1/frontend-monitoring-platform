import { Module } from '@nestjs/common';
import { MysqlStoreService } from './mysql-store.service';

@Module({
  providers: [MysqlStoreService],
  exports: [MysqlStoreService],
})
export class StorageModule {}
