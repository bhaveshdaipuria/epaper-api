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
  @IsString()
  managerId: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  editionId: string;

  @IsOptional()
  @IsString()
  status: string;
}
