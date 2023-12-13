import {
  IsEmail,
  IsString,
  IsPhoneNumber,
  IsStrongPassword,
  IsBoolean,
  IsNotEmpty,
  IsArray,
  IsOptional,
} from 'class-validator';

export class loginDTO {

  @IsNotEmpty()
  @IsEmail()
  email: string;

  @IsNotEmpty()
  @IsString()
  password: string;

}

export class roleDTO{
  @IsNotEmpty()
  @IsString()
  name : string;

  @IsOptional()
  permissions : string[]
}

export class UsertDto {
  @IsString()
  name?: string;

  @IsString()
  role?: string;

  @IsArray()
  permissions?: string;

  @IsEmail()
  email?: string;

  @IsString()
  @IsStrongPassword()
  password?: string;

  @IsOptional()
  @IsString()
  editionId?: string;

  @IsOptional()
  @IsString()
  managerId?: string;

  // New property for edition permissions
  @IsNotEmpty()
  @IsArray()
  editionPermissions?: {
    editionId: string;
    editionName: string;
    editionCode: string;
    groupName: string;
    groupCode: string;
    // Add other properties as needed
  }[];
}

export class updateUserDto {
  @IsOptional()
  @IsString()
  name?: string;




  @IsOptional()
  @IsStrongPassword()
  password: string;

  @IsOptional()
  @IsString()
  role?: string;
  
  @IsOptional()
  @IsArray()
  permissions?: any

  @IsOptional()
  @IsArray()
  editionPermissions? : any

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  status: string;
}
