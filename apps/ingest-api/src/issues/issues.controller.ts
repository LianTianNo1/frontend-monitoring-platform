import { Body, Controller, Delete, Get, Inject, NotFoundException, Param, Patch, Query } from '@nestjs/common';
import type { MonitorQueryFilters } from '@monitor/shared';
import { IssuesService } from './issues.service';

@Controller('api/issues')
export class IssuesController {
  constructor(@Inject(IssuesService) private readonly issuesService: IssuesService) {}

  @Get()
  list(@Query() query: MonitorQueryFilters) {
    return this.issuesService.list(query);
  }

  @Get(':id')
  async detail(@Param('id') id: string) {
    const issue = await this.issuesService.detail(id);
    if (!issue) {
      throw new NotFoundException(`Issue ${id} not found`);
    }

    return issue;
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() body: { status?: 'open' | 'resolved' | 'ignored'; assignee?: string | null },
  ) {
    return this.issuesService.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.issuesService.remove(id);
  }
}
