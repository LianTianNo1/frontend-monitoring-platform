import { Body, Controller, Get, Inject, Post, Query } from '@nestjs/common';
import type { Envelope, MonitorQueryFilters, ReplaySegment } from '@monitor/shared';
import { IngestService } from './ingest.service';

@Controller('api')
export class IngestController {
  constructor(@Inject(IngestService) private readonly ingestService: IngestService) {}

  @Post('ingest/envelope')
  ingestEnvelope(@Body() body: Envelope) {
    return this.ingestService.ingestEnvelope(body);
  }

  @Post('ingest/replay')
  ingestReplay(@Body() body: ReplaySegment) {
    return this.ingestService.ingestReplay(body);
  }

  @Get('metrics/overview')
  getOverview(@Query() query: MonitorQueryFilters) {
    return this.ingestService.getOverview(query);
  }
}
