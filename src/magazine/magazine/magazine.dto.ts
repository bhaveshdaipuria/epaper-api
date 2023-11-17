import {
  IsArray,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsSemVer,
  IsString,
  isNumber,
} from 'class-validator';

export class createMagazineDto {
  // @IsNotEmpty()
  // @IsString()
  // editionId: string;

  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  noOfPages: string;

  @IsNotEmpty()
  @IsArray()
  publicationDays: string[];

  @IsNotEmpty()
  @IsString()
  slug: string;

  @IsNotEmpty()
  @IsNumber()
  rank: Number;
}

export class createPublishedMagazineDto {
  @IsNotEmpty()
  @IsString()
  magazineId: string;

  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsNumber()
  noOfPages: number;

  @IsNotEmpty()
  @IsString()
  publishedDate: string;

  @IsNotEmpty()
  @IsString()
  UUID: string;

  @IsNotEmpty()
  @IsString()
  slug: string;
}

export class updateMagazineDto {
  @IsOptional()
  @IsString()
  editionId: string;

  @IsOptional()
  @IsString()
  name: string;

  @IsOptional()
  @IsNumber()
  noOfPages: number;

  @IsOptional()
  @IsArray()
  publicationDays: string[];

  @IsOptional()
  @IsString()
  slug: string;

  @IsOptional()
  @IsNumber()
  rank: Number;
}

export class updatePublishedMagazineDto {
  @IsOptional()
  @IsString()
  magazineId: string;

  @IsOptional()
  @IsString()
  name: string;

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
}
