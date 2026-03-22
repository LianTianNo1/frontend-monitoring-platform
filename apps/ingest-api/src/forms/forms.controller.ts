import { Controller, Get, Inject, Query } from '@nestjs/common';
import type { MonitorQueryFilters } from '@monitor/shared';
import { FormsService } from './forms.service';

@Controller('api/forms')
export class FormsController {
  constructor(@Inject(FormsService) private readonly formsService: FormsService) {}

  @Get('overview')
  overview(@Query() query: MonitorQueryFilters) {
    return this.formsService.overview(query);
  }
}
