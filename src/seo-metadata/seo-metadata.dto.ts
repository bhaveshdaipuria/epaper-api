import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsArray,
  ValidateNested,
  IsNumber,
} from 'class-validator';

class MetaDto {
  @IsString()
  title: string;

  @IsString()
  description: string;

  @IsArray()
  @IsString({ each: true })
  keywords: string[];
}

class OgDto {
  @IsString()
  title: string;

  @IsArray()
  @IsString({ each: true })
  keywords: string[];

  @IsString()
  description: string;

  @IsString()
  image: string;

  @IsString()
  url: string;
}

export class SeoMetadataDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  nameHindi: string;

  @IsOptional()
  @IsString()
  editionCode: string;

  @IsOptional()
  @IsString()
  editionName: string;

  @IsOptional()
  @IsString()
  type: string;

  @IsOptional()
  @IsString()
  slug: string;

  @IsOptional()
  @IsString()
  fullSlug: string;

  @IsOptional()
  @IsString()
  status: string;

  @IsOptional()
  @ValidateNested()
  meta: MetaDto;

  @IsOptional()
  @ValidateNested()
  og: OgDto;

  @IsOptional()
  @IsString()
  redirectTo: string;

  @IsOptional()
  @IsString()
  redirectCode: string;

  @IsOptional()
  @IsString()
  canonicalUrl: string;
}
