import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { WorkerModule } from './worker.module';
import { WorkerService } from './worker.service';

declare const process: {
  exit: (code?: number) => never;
  on: (event: 'SIGINT' | 'SIGTERM', handler: () => void) => void;
};

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(WorkerModule);
  const worker = app.get(WorkerService);
  worker.run();

  const shutdown = async () => {
    await worker.shutdown();
    await app.close();
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown();
  });

  process.on('SIGTERM', () => {
    void shutdown();
  });
}

bootstrap().catch((error) => {
  const logger = new Logger('WorkerBootstrap');
  logger.error(error);
});
