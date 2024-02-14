import { IsNotEmpty, IsString, IsNumber, IsBoolean, IsObject, IsOptional } from 'class-validator';
import { UrlData } from './types';

export class CreateVersionHistoryDto {
  @IsNotEmpty()
  @IsString()
  version: string;

  @IsNotEmpty()
  @IsString()
  min_version: string;

  @IsNotEmpty()
  changes: any;

  @IsNotEmpty()
  @IsNumber()
  build: number;

  @IsNotEmpty()
  @IsBoolean()
  is_hard: boolean;

  @IsOptional()
  @IsObject()
  url_data: UrlData;
}
