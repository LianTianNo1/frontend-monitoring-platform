import { Body, Controller, Get, Inject, Post } from '@nestjs/common';
import { ReleasesService } from './releases.service';

type UploadSourceMapDto = {
  version: string;
  dist?: string;
  fileName: string;
  content: string;
};

@Controller('api/releases')
export class ReleasesController {
  constructor(@Inject(ReleasesService) private readonly releasesService: ReleasesService) {}

  @Get()
  list() {
    return this.releasesService.list();
  }

  @Post('sourcemaps')
  uploadSourceMap(@Body() body: UploadSourceMapDto) {
    return this.releasesService.uploadSourceMap(body);
  }
}
