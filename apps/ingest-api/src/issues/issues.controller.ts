import { Controller, Get, Inject } from '@nestjs/common';
import { IssuesService } from './issues.service';

@Controller('api/issues')
export class IssuesController {
  constructor(@Inject(IssuesService) private readonly issuesService: IssuesService) {}

  @Get()
  list() {
    return this.issuesService.list();
  }
}
