import { Module } from '@nestjs/common';
import { EventsController } from './events/events.controller';
import { EventsService } from './events/events.service';
import { IngestController } from './ingest/ingest.controller';
import { IngestService } from './ingest/ingest.service';
import { FormsController } from './forms/forms.controller';
import { FormsService } from './forms/forms.service';
import { IssuesController } from './issues/issues.controller';
import { IssuesService } from './issues/issues.service';
import { ProjectsController } from './projects/projects.controller';
import { ProjectsService } from './projects/projects.service';
import { ReplaysController } from './replays/replays.controller';
import { ReplaysService } from './replays/replays.service';
import { StorageModule } from './storage/storage.module';

@Module({
  imports: [StorageModule],
  controllers: [
    IngestController,
    EventsController,
    ProjectsController,
    IssuesController,
    ReplaysController,
    FormsController,
  ],
  providers: [
    IngestService,
    EventsService,
    ProjectsService,
    IssuesService,
    ReplaysService,
    FormsService,
  ],
})
export class AppModule {}
