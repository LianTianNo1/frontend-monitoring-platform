import { Controller, Get } from '@nestjs/common';
import { IssuesService } from './issues.service';

@Controller('api/issues')
export class IssuesController {
  constructor(private readonly issuesService: IssuesService) {}

  @Get()
  list() {
    return this.issuesService.list();
  }
}
