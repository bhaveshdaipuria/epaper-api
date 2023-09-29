import {
    IsEmail,
    IsNotEmpty,
    IsString,
    IsPhoneNumber,
    IsStrongPassword,
    IsNumber,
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

    @IsNotEmpty()
    @IsNumber()
    roleId : Number;
  }