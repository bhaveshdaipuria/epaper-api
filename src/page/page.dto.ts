import { IsBoolean, IsDate, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator'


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