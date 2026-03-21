import { Controller, Get } from '@nestjs/common';
import { ReplaysService } from './replays.service';

@Controller('api/replays')
export class ReplaysController {
  constructor(private readonly replaysService: ReplaysService) {}

  @Get()
  list() {
    return this.replaysService.list();
  }
}
