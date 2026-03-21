import { Controller, Get, Inject, NotFoundException, Param } from '@nestjs/common';
import { IssuesService } from './issues.service';

@Controller('api/issues')
export class IssuesController {
  constructor(@Inject(IssuesService) private readonly issuesService: IssuesService) {}

  @Get()
  list() {
    return this.issuesService.list();
  }

  @Get(':id')
  async detail(@Param('id') id: string) {
    const issue = await this.issuesService.detail(id);
    if (!issue) {
      throw new NotFoundException(`Issue ${id} not found`);
    }

    return issue;
  }
}
