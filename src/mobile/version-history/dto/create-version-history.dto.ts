import { IsNotEmpty, IsString, IsNumber, IsBoolean } from 'class-validator';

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

  @IsNotEmpty()
  @IsBoolean()
  fallback: boolean;
}
