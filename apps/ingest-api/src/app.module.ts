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
import { ReleasesController } from './releases/releases.controller';
import { ReleasesService } from './releases/releases.service';
import { StorageModule } from './storage/storage.module';
import { SmtpSettingsController } from './smtp/smtp-settings.controller';
import { SmtpSettingsService } from './smtp/smtp-settings.service';
import { AlertsController } from './alerts/alerts.controller';
import { AlertsService } from './alerts/alerts.service';

@Module({
  imports: [StorageModule],
  controllers: [
    IngestController,
    EventsController,
    ReleasesController,
    ProjectsController,
    IssuesController,
    ReplaysController,
    FormsController,
    SmtpSettingsController,
    AlertsController,
  ],
  providers: [
    IngestService,
    EventsService,
    ReleasesService,
    ProjectsService,
    IssuesService,
    ReplaysService,
    FormsService,
    SmtpSettingsService,
    AlertsService,
  ],
})
export class AppModule {}
