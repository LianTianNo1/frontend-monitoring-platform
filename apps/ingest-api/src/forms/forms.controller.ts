import { Controller, Get, Inject } from '@nestjs/common';
import { FormsService } from './forms.service';

@Controller('api/forms')
export class FormsController {
  constructor(@Inject(FormsService) private readonly formsService: FormsService) {}

  @Get('overview')
  overview() {
    return this.formsService.overview();
  }
}
