import { Controller, Get, Inject } from '@nestjs/common';
import { ReplaysService } from './replays.service';

@Controller('api/replays')
export class ReplaysController {
  constructor(@Inject(ReplaysService) private readonly replaysService: ReplaysService) {}

  @Get()
  list() {
    return this.replaysService.list();
  }
}
