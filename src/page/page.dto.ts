import {
  IsArray,
  IsBoolean,
  IsDate,
  IsDefined,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ClipType } from 'src/page/clip.schema';

class editionDto {
  @IsString()
  id: string;

  @IsString()
  code: string;

  @IsString()
  name: string;
}

class groupDto {
  @IsString()
  id: string;

  @IsString()
  code: string;

  // @IsString()
  // name: string;
}

export class createPageDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsString()
  parentType: string;

  @IsNotEmpty()
  pageNumber: number | string;

  @IsNotEmpty()
  @IsString()
  category: string;

  @IsNotEmpty()
  isJacket: boolean | string;

  @IsNotEmpty()
  @IsString()
  publishedDate: Date;

  @IsOptional()
  @IsString()
  folderPath: string;

  @IsOptional()
  @IsString()
  pdfFile: string;

  @IsOptional()
  @IsString()
  imageFile: string;

  @IsOptional()
  @ValidateNested()
  edition: editionDto;

  @IsOptional()
  magazineId?: String;

  @IsOptional()
  magazineCode?: string;

  @IsOptional()
  @ValidateNested()
  group: groupDto;
}

class Coordinates {
  @IsDefined()
  @IsString()
  x: string;

  @IsNotEmpty()
  @IsString()
  y: string;

  @IsNotEmpty()
  @IsString()
  width: string;

  @IsNotEmpty()
  @IsString()
  height: string;
}

class Video {
  @IsString()
  source: string;

  @IsString()
  link: string;

  @IsObject()
  @IsNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => Coordinates)
  coordinates: Coordinates;
}

class Link {
  @IsString()
  url: string;

  @IsString()
  description: string;

  @IsObject()
  @IsNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => Coordinates)
  coordinates: Coordinates;
}

class Image {
  @IsString()
  altText: string;

  @IsObject()
  @IsNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => Coordinates)
  coordinates: Coordinates;
}

export class createClipDto {
  @IsNotEmpty()
  @IsString()
  pageId: string;

  @IsNotEmpty()
  @IsString()
  folderPath;

  @IsNotEmpty()
  @IsEnum(ClipType)
  type: string;

  @IsObject()
  @IsNotEmpty()
  @ValidateNested()
  @Type(() => Coordinates)
  coordinates: Coordinates;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => Video)
  video: Video[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => Link)
  link: Link[];

  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => Image)
  image: Image;
}
