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

export class createPageDto {
  publishedEditionId?: string;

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

  @IsDate()
  @IsNotEmpty()
  publishingTime: Date;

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
  editionId?: string;

  @IsOptional()
  editionCode?: string;
  @IsOptional()
  editionName?: string;

  @IsOptional()
  groupName?: string;

  @IsOptional()
  magazineId?: String;

  @IsOptional()
  magazineCode?: string;

  @IsString()
  groupId?: string;

  @IsString()
  groupCode?: string;

  @IsString()
  magazineName?: string;
  @IsString()
  publishedMagazineId?: string;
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
  isCrop: boolean;

  @IsNotEmpty()
  @IsString()
  pageId: string;

  @IsOptional()
  @IsString()
  userId: string;

  @IsOptional()
  @IsString()
  guestId: string;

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
export class cropClipDto {
  @IsNotEmpty()
  @IsString()
  pageId: string;

  @IsOptional()
  @IsString()
  userId: string;

  @IsOptional()
  @IsString()
  guestId: string;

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
}
