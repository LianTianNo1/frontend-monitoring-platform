import { Controller, Get, Inject, NotFoundException, Param, Query } from '@nestjs/common';
import type { MonitorQueryFilters } from '@monitor/shared';
import { ReplaysService } from './replays.service';

@Controller('api/replays')
export class ReplaysController {
  constructor(@Inject(ReplaysService) private readonly replaysService: ReplaysService) {}

  @Get()
  list(@Query() query: MonitorQueryFilters) {
    return this.replaysService.list(query);
  }

  @Get(':id')
  async detail(@Param('id') id: string) {
    const replay = await this.replaysService.detail(id);
    if (!replay) {
      throw new NotFoundException(`Replay ${id} not found`);
    }

    return replay;
  }
}
