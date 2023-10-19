import { IsArray, IsNotEmpty, IsOptional, IsString } from 'class-validator'

export class CreateEditionGroupDto {

    @IsNotEmpty()
    @IsString()
    name:string

    @IsNotEmpty()
    @IsString()
    code:string

    @IsString()
    slug : string;
}

export class updateEditionGroupDto{

    @IsOptional()
    @IsString()
    name? : string

    @IsOptional()
    @IsString()
    code? : string

    @IsOptional()
    @IsString()
    slug? : string;

    @IsOptional()
    @IsArray()
    editions:[]
}