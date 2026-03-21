import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class WorkerService {
  private readonly logger = new Logger(WorkerService.name);

  run() {
    this.logger.log('processing-worker started');
    this.logger.log('todo: consume envelope queue, fingerprint issues, aggregate metrics');
  }
}
