import { Module } from '@nestjs/common';
import { EmailService } from './email.service';
import { EmailProvider } from './email.provider';
import { EditionModule } from 'src/edition/edition/edition.module';
import { PublishedEditionModule } from 'src/edition/published-edition/published-edition.module';

@Module({
  imports: [EditionModule, PublishedEditionModule],
  controllers: [],
  providers: [EmailService, EmailProvider],
})
export class EmailModule {}
