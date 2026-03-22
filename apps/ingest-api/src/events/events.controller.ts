import { Controller, Get, Inject, NotFoundException, Param, Query } from '@nestjs/common';
import type { MonitorQueryFilters } from '@monitor/shared';
import { EventsService } from './events.service';

@Controller('api/events')
export class EventsController {
  constructor(@Inject(EventsService) private readonly eventsService: EventsService) {}

  @Get()
  list(@Query() query: MonitorQueryFilters) {
    return this.eventsService.list(query);
  }

  @Get(':id')
  async detail(@Param('id') id: string) {
    const event = await this.eventsService.detail(id);
    if (!event) {
      throw new NotFoundException(`Event ${id} not found`);
    }

    return event;
  }
}
