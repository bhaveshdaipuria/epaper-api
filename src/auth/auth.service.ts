import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  BadRequestException,
  ConflictException,
  UnauthorizedException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';

import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { User, UserDocument } from 'src/schemas/user.schema';
import { loginDTO, registerDTO, roleDTO } from './auth.dto';
import { Tokens } from './types';
import { UserService } from 'src/user/user.service';
import { JwtService } from '@nestjs/jwt/dist';
import * as bcrypt from 'bcrypt';
import { Role, RoleDocument } from 'src/schemas/role.schema';
import { RoleService } from './role.service';
import { UsertDto } from 'src/user/user.dto';

const commonPassworList = require('fxa-common-password-list');

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly userService: UserService,
    private readonly roleService: RoleService,
    private jwtService: JwtService,
    @InjectModel(Role.name) private RoleModel: Model<Role>,
  ) {}

  async loginUser(loginDTO: loginDTO): Promise<any> {
    const { email, password } = loginDTO;
    try {
      console.log(loginDTO);
      //find the user by email
      const user = await this.userService.getUserbyEmail(email);
      if (!user) {
        throw new NotFoundException('User not found');
      }

      //compare the hash of the password
      const encryptedPassword = user.password;
      const match = await bcrypt.compare(password, user.password);

      if (!match) {
        throw new NotFoundException('Invalid credentials');
      }

      //generate new tokens
      const tokens = await this.getTokens(
        user.id,
        user.email,
        user.role,
        user.permissions,
      );
      this.updateRefreshToken(user.id, tokens.refresh_token);

      this.logger.log(`User logged in successfully with Id : ${user.id}`);
      const userData = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        permissions: user.permissions,
      };

      return { tokens, userData };
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while creating user ${error.message}`,
      );
    }
  }

  async register(UsertDto: UsertDto, userId: string) {
    const {
      name,
      email,
      password,
      role: roleName,
      permissions,
      editionId,
      managerId,
    } = UsertDto;

    try {
      //If the user with the email already exists
      const existingUser = await this.userService.getUserbyEmail(email);
      if (existingUser) {
        throw new ConflictException('User with the same email already exists');
      }

      if (managerId) {
        const manager = await this.userService.getUserbyId(managerId);
        if (manager.role == 'USER') {
          throw new ConflictException(
            `Manager assigned should be Adming or a Super-admin`,
          );
        }
      }

      //check if the given role is valid
      const role = await this.roleService.getRoleByName(roleName);

      //encrypt the password
      const hashedPassword: string = await bcrypt.hash(password, 10);
      //create the user
      const user = await this.userService.createUser({
        name,
        email,
        password: hashedPassword,
        role: role.name,
        permissions,
        editionId: editionId ? editionId : null,
        managerId: managerId ? managerId : null,
        createdBy: userId,
      });

      //get the tokens and save them in db
      const tokens = await this.getTokens(
        user.id,
        email,
        role.name,
        user.permissions,
      );

      await this.updateRefreshToken(user.id, tokens.refresh_token);

      return tokens;
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while creating user ${error.message}`,
      );
    }
  }

  logout(userId: any) {
    try {
      return this.userService.removeRefreshToken(userId);
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while logging out ${error.message}`,
      );
    }
  }

  async refreshtoken(userId: string, refreshToken: string) {
    try {
      //if the user does not exist
      const user = await this.userService.getUserbyId(userId);
      if (!user || !user.refreshToken)
        throw new ForbiddenException('Access Denied');

      //validate the refresh token
      const rtMacthes = await bcrypt.compare(refreshToken, user.refreshToken);
      if (!rtMacthes) throw new ForbiddenException('Access Denied');

      //generate new tokens
      const tokens = await this.getTokens(
        user.id,
        user.email,
        user.role,
        user.permissions,
      );
      this.updateRefreshToken(user.id, tokens.refresh_token);

      return tokens;
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while logging out ${error.message}`,
      );
    }
  }

  async updateRefreshToken(userId: string, refreshToken: string) {
    try {
      const hash = await this.hashData(refreshToken);
      await this.userService.updateUserToken(userId, hash);
    } catch (error) {}
  }

  async hashData(data: string): Promise<string> {
    const salt = await bcrypt.genSalt(10);
    const hashedData = await bcrypt.hash(data, 10);

    return hashedData;
  }

  async getTokens(
    userId: string,
    email: string,
    role: string,
    permissions: any,
  ): Promise<Tokens> {
    const [at, rt] = await Promise.all([
      //Signing access token
      this.jwtService.signAsync(
        {
          sub: userId,
          email,
          role,
        },
        {
          secret: 'at-secret',
          expiresIn: 60 * 60 * 24,
        },
      ),
      //Signing refresh token
      this.jwtService.signAsync(
        {
          sub: userId,
          email,
          role,
        },
        {
          secret: 'rt-secret',
          expiresIn: 60 * 60 * 24 * 7, //1 week
        },
      ),
    ]);

    return {
      access_token: at,
      refresh_token: rt,
    };
  }
}
