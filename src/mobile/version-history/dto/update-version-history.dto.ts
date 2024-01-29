import { PartialType } from '@nestjs/mapped-types';
import { CreateVersionHistoryDto } from './create-version-history.dto';

export class UpdateVersionHistoryDto extends PartialType(CreateVersionHistoryDto) {}
