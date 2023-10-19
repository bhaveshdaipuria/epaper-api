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

export class registerDTO {

  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsEmail()
  email: string;

  @IsNotEmpty()
  @IsString()
  @IsStrongPassword()
  password: string;

  @IsString()
  @IsNotEmpty()
  role : string;

  @IsOptional()
  @IsString()
  editionId: string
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
  editionId: string;

  @IsOptional()
  @IsString()
  managerId: string;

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
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  status: string;
}
