import {
  IsArray,
  IsDate,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsSemVer,
  IsString,
  isNumber,
} from 'class-validator';
import { constants } from '../../utils/constants';

export class createEditionDto {
  @IsNotEmpty()
  @IsString()
  groupId: string;

  @IsNotEmpty()
  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  parentId: string;

  @IsNotEmpty()
  @IsString()
  noOfPages: string;

  @IsNotEmpty()
  @IsString()
  code: string;

  @IsNotEmpty()
  @IsString()
  slug: string;

  @IsNotEmpty()
  @IsNumber()
  rank: Number;

  @IsOptional()
  @IsString()
  publishingTime: string;
}

export class createPublishedEditionDto {
  @IsNotEmpty()
  @IsString()
  editionId: string;

  @IsOptional()
  name: string;

  @IsNotEmpty()
  noOfPages: string;

  pages: [string];

  @IsNotEmpty()
  @IsString()
  publishedDate: string;

  @IsNotEmpty()
  @IsString()
  UUID: string;

  @IsNotEmpty()
  @IsString()
  publishingTime: string;
}

export class updateEditionDto {
  @IsOptional()
  @IsString()
  groupId: string;

  @IsOptional()
  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  parentId: string;

  @IsOptional()
  @IsNumber()
  noOfPages: Number;

  @IsOptional()
  @IsString()
  slug: string;

  @IsOptional()
  @IsNumber()
  rank: Number;

  @IsOptional()
  @IsString()
  publishingTime: string;

  @IsOptional()
  @IsString()
  @IsIn([constants.STATUS_ACTIVE, constants.STATUS_DISABLED], {
    message: 'Invalid status value',
  })
  status: string;
}

export class updatePublishedEditionDto {
  @IsOptional()
  @IsNumber()
  noOfPages: number;

  @IsOptional()
  @IsArray()
  pages: [string];

  @IsOptional()
  @IsString()
  publishedDate: string;

  @IsOptional()
  @IsString()
  slug: string;

  @IsOptional()
  @IsString()
  publishingTime: string;
}
