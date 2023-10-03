import {
    IsArray,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsSemVer,
    IsString,
    isNumber,
  } from 'class-validator';

  export class cropImageDto{
    @IsNotEmpty()
    page : any;

    @IsNotEmpty()
    @IsString()
    width : string;

    @IsNotEmpty()
    @IsString()
    height : string;

    @IsNotEmpty()
    @IsString()
    x : string;

    @IsNotEmpty()
    @IsString()
    y : string;

}
