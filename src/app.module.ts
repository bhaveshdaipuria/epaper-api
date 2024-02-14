import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { MongodbModule } from './utils/mongodb.module';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { BullModule } from '@nestjs/bull';
import { ScheduleModule } from '@nestjs/schedule';

import { AtGuard } from './auth/common/guards';

import { RolesGuard } from './auth/common/guards/roles.guard';
import { EditionGroupModule } from './edition/edition-group/edition-group.module';
import { PageModule } from './page/page.module';
import { EditionModule } from './edition/edition/edition.module';
import { MagazineModule } from './magazine/magazine/magazine.module';
import { UserModule } from './auth/user.module';
import { SchedulerModule } from './file-processing/file-processing.module';
import { AuditTrailModule } from './audit-trail/audit-trail.module';
import { SeoMetadataModule } from './seo-metadata/seo-metadata.module';
import { PublishedEditionModule } from './edition/published-edition/published-edition.module';
import { PublishedMagazineModule } from './magazine/published-magazine/published-magazine.module';
import { VersionHistoryModule } from './mobile/version-history/version-history.module';
import { EmailModule } from './email/email.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    MongodbModule,
    EditionModule,
    PublishedEditionModule,
    PublishedMagazineModule,
    MagazineModule,
    UserModule,
    EditionGroupModule,
    PageModule,
    ScheduleModule,
    SchedulerModule,
    AuditTrailModule,
    SeoMetadataModule,
    VersionHistoryModule,
    EmailModule,
  ],
  controllers: [],
  providers: [
    {
      provide: APP_GUARD,
      useClass: AtGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {}
