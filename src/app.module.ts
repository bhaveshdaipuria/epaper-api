import { Module } from '@nestjs/common';
import { MongodbModule } from './mongodb.module';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { BullModule } from '@nestjs/bull';
import { ScheduleModule } from '@nestjs/schedule';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';


import { AtGuard } from './auth/common/guards';


import { RolesGuard } from './auth/common/guards/roles.guard';
import { EditionGroupModule } from './edition-group/edition-group.module';
import { PageModule } from './page/page.module';
import { EditionModule } from './edition/edition.module';
import { MagazineModule } from './magazine/magazine.module';
import { UserModule } from './user/user.module';
import { AuthModule } from './auth/auth.module';
import { SchedulerModule } from './file-processing/file-processing.module';
import { AuditTrailModule } from './audit-trail/audit-trail.module';
import { SeoMetadataModule } from './seo-metadata/seo-metadata.module';


@Module({
  imports: [
    ScheduleModule.forRoot(),
    MongodbModule,
    EditionModule,
    MagazineModule,
    UserModule,
    AuthModule,
    EditionGroupModule,
    PageModule,
    ScheduleModule,
    SchedulerModule,
    AuditTrailModule,
    SeoMetadataModule
  ],
  controllers: [],
  providers: [
    {
      provide: APP_GUARD,
      useClass: AtGuard
    },
    {
      provide: APP_GUARD,
      useClass : RolesGuard
    }
  ]
})
export class AppModule {}
