import {
  Controller,
  Get,
  Post,
  HttpCode,
  Res,
  Req,
  Body,
  HttpStatus,
  Param,
  Query,
  Put,
  Delete,
} from '@nestjs/common';
import { UsertDto, updateUserDto } from './user.dto';
import { Response } from 'express';
import { UserService } from './user.service';
import { Role } from 'src/schemas/role.schema';
import { UserRole } from 'src/schemas/user.schema';
import { Roles } from 'src/auth/common/decorators/roles.decorator';

@Controller('users')
export class UserController {
  constructor(private readonly UserService: UserService) {}

  @Get('/:id')
  getUser(@Param('id') id: string) {
    return this.UserService.getUserbyId(id);
  }

  @Roles(UserRole.ADMIN, UserRole.SUPERADMIN)
  @Get()
  getUsers(@Query() query: any) {
    return this.UserService.getUsers(query);
  }

  // @Post()
  // @HttpCode(201)
  // async Register(@Body() UsertDto: UsertDto, @Res() res: Response) {
  //   return await this.UserService.createUser(UsertDto);
  // }

  @Roles(UserRole.SUPERADMIN)
  @Put('/:id')
  async updateUser(@Body() user: updateUserDto, @Param('id') userId: string) {
    return this.UserService.updateUser(user, userId);
  }

  @Roles(UserRole.SUPERADMIN)
  @Delete('/:id')
  async deleteUser(@Param('id') userId: string) {
    return this.UserService.deleteUser(userId);
  }
}
