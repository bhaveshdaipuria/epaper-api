import {
  Controller,
  Post,
  Get,
  HttpStatus,
  HttpCode,
  Body,
  Res,
  Req,
  UseGuards,
  Query,
  Param,
  Put,
  Delete
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { loginDTO, registerDTO, roleDTO } from './auth.dto';
import { Response } from 'express';
import { UserService } from 'src/auth/user.service';
import { Tokens } from './types';
import { AuthGuard } from '@nestjs/passport';
import { AtGuard, RtGuard } from './common/guards';
import { GetCurrentUser, Public } from './common/decorators';
import { Roles } from './common/decorators/roles.decorator';
import { User } from 'src/auth/user.schema';
import { RoleService } from './role.service';
import { UsertDto, updateUserDto } from 'src/auth/user.dto';

@Controller('user')
export class UserController{
  constructor(
    private readonly AuthService: AuthService,
    private readonly UserService: UserService,
    private readonly RoleService: RoleService,
  ) {}

  @Get('/:id')
  getUser(@Param('id') id: string) {
    return this.UserService.getUserbyId(id);
  }

  @Roles()
  @Get()
  getUsers(@Query() query: any) {
    return this.UserService.getUsers(query);
  }

  @Roles()
  @Put('/:id')
  async updateUser(@Body() user: updateUserDto, @Param('id') userId: string) {
    return this.UserService.updateUser(user, userId);
  }

  @Roles()
  @Delete('/:id')
  async deleteUser(@Param('id') userId: string) {
    return this.UserService.deleteUser(userId);
  }

  @Roles()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body() UsertDto: UsertDto,
    @Res() res: Response,
    @GetCurrentUser() user: any,
  ) {
    const userId = user? user.sub : 'system'
    const tokens = await this.AuthService.register(UsertDto, userId);
    return res.status(201).json({ tokens });
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() loginDTO: loginDTO, @Res() res: Response) {
    const data = await this.AuthService.loginUser(loginDTO);
    return res.status(200).json(data);
  }

  @Post('logout')
  @Roles()
  @HttpCode(HttpStatus.OK)
  async logout(
    @GetCurrentUser() user: any,
    @Res() res: Response,
    @Req() req: any,
  ) {
    await this.AuthService.logout(user.sub);
    return res.status(200).json({ msg: 'logged out' });
  }

  @Public()
  @UseGuards(RtGuard)
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  refreshToken(@GetCurrentUser() user: any, @Req() req: any) {
    return this.AuthService.refreshtoken(user.sub, user.refreshToken);
  }

  @Roles()
  @HttpCode(HttpStatus.CREATED)
  @Post('roles')
  createRole(@Body() roleDTO: roleDTO, @GetCurrentUser() user: any) {

    return this.RoleService.createRole(roleDTO);
  }

  @Public()
  @Get('roles')
  getRoles(@Query() query: any) {
    return this.RoleService.getRoles(query);
  }
}


