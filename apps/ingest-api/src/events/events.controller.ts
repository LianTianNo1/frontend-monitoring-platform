import { Controller, Get, Inject, NotFoundException, Param } from '@nestjs/common';
import { EventsService } from './events.service';

@Controller('api/events')
export class EventsController {
  constructor(@Inject(EventsService) private readonly eventsService: EventsService) {}

  @Get()
  list() {
    return this.eventsService.list();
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
