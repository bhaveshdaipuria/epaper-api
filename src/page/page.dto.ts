import { IsBoolean, IsDate, IsNotEmpty, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator'
import { Type } from 'class-transformer';


export class createPageDto{

    @IsNotEmpty()
    @IsString()
    name : string;

    @IsNotEmpty()
    @IsString()
    parentType: string;

    @IsNotEmpty()
    pageNumber: number | string;

    @IsNotEmpty()
    @IsString()
    category: string;

    @IsNotEmpty()
    isJacket : boolean | string;

    @IsNotEmpty()
    @IsString()
    publishedDate: Date;

    @IsOptional()
    @IsString()
    folderPath : string;


    @IsOptional()
    @IsString()
    pdfFile : string

    @IsOptional()
    @IsString()
    imageFile  : string

    @IsOptional()
    editionId? : string;

    @IsOptional()
    editionCode? : string;

    @IsOptional()
    magazineId? : String;

    @IsOptional()
    magazineCode? : string;

    @IsString()
    groupId : string;

    @IsString()
    groupCode : string

}

class CoordinatesDto {
    @IsNotEmpty()
    x: string;
  
    @IsNotEmpty()
    y: string;
  
    @IsNotEmpty()
    width: string;
  
    @IsNotEmpty()
    height: string;
  }

export class createClipDto {
    @IsNotEmpty()
    pageId: string;
  
    @IsNotEmpty()
    @IsString()
    folderPath: string;
  
    @ValidateNested()
    @Type(() => CoordinatesDto)
    coordinates: CoordinatesDto;
  
    @IsNotEmpty()
    @IsString()
    contentType: string;
  
    @IsOptional()
    @IsString()
    videoId: string;
  
    @IsOptional()
    @IsString()
    link: string;
  
    @IsOptional()
    @IsString()
    linkDescription: string;
  }