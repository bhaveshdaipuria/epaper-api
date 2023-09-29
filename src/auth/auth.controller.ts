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
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { loginDTO, registerDTO, roleDTO } from './auth.dto';
import { Response } from 'express';
import { UserService } from 'src/user/user.service';
import { Tokens } from './types';
import { AuthGuard } from '@nestjs/passport';
import { AtGuard, RtGuard } from './common/guards';
import { GetCurrentUser, Public } from './common/decorators';
import { Roles } from './common/decorators/roles.decorator';
import { User, UserRole } from 'src/schemas/user.schema';
import { RoleService } from './role.service';
import { UsertDto } from 'src/user/user.dto';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly AuthService: AuthService,
    private readonly UserService: UserService,
    private readonly RoleService: RoleService,
  ) {}

  @Roles(UserRole.SUPERADMIN)
  // @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body() registerDTO: any,
    @Res() res: Response,
    @GetCurrentUser() user : any
  ) {
    const tokens = await this.AuthService.register(registerDTO, user.sub);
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
  @Roles(UserRole.SUPERADMIN, UserRole.ADMIN)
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

  @Roles(UserRole.SUPERADMIN)
  // @Public()
  @HttpCode(HttpStatus.CREATED)
  @Post('roles')
  createRole(@Body() roleDTO: roleDTO, @GetCurrentUser() user: any) {
    return this.RoleService.createRole(roleDTO, user.sub);
  }

  @Roles(UserRole.SUPERADMIN)
  // @Public()
  @Get('roles')
  getRoles() {
    return this.RoleService.getRoles();
  }

  //reset pw  - admin
  //pw - 12 char
}
