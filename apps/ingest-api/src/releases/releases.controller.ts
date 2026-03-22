import { Body, Controller, Get, Inject, Post, Query } from '@nestjs/common';
import type { MonitorQueryFilters } from '@monitor/shared';
import { ReleasesService } from './releases.service';

type UploadSourceMapDto = {
  projectId?: string;
  version: string;
  dist?: string;
  fileName: string;
  content: string;
};

@Controller('api/releases')
export class ReleasesController {
  constructor(@Inject(ReleasesService) private readonly releasesService: ReleasesService) {}

  @Get()
  list(@Query() query: MonitorQueryFilters) {
    return this.releasesService.list(query);
  }

  @Post('sourcemaps')
  uploadSourceMap(@Body() body: UploadSourceMapDto) {
    return this.releasesService.uploadSourceMap(body);
  }
}
