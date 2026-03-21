import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { WorkerModule } from './worker.module';
import { WorkerService } from './worker.service';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(WorkerModule);
  const worker = app.get(WorkerService);
  worker.run();
}

bootstrap().catch((error) => {
  const logger = new Logger('WorkerBootstrap');
  logger.error(error);
});
