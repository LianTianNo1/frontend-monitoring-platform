import { Controller, Get, Inject, NotFoundException, Param } from '@nestjs/common';
import { ReplaysService } from './replays.service';

@Controller('api/replays')
export class ReplaysController {
  constructor(@Inject(ReplaysService) private readonly replaysService: ReplaysService) {}

  @Get()
  list() {
    return this.replaysService.list();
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
