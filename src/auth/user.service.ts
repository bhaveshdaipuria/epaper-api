import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { User, UserDocument } from 'src/auth/user.schema';
import { Model } from 'mongoose';
import { UsertDto, updateUserDto } from './user.dto';
import * as bcrypt from 'bcrypt';
import { APIFeatures } from 'src/utils/apiFeatures';
import { AuditTrailService } from 'src/audit-trail/audit-trail.service';
import { getFilters } from 'src/utils/getFilters';

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    @InjectModel(User.name) private UserModel: Model<User>,
    private readonly AuditTrailService: AuditTrailService,
  ) {}

  async getUsers(query: any): Promise<any> {
    try {
      const filters = getFilters(query);
      const tempQuery = this.UserModel.find({}).select(
        '-password -refreshToken',
      );
      const totalCount = await this.UserModel.count(filters);

      const features = new APIFeatures(tempQuery, query)
        .filter()
        .search()
        .sort()
        .limitFields()
        .paginate();

      const doc = await features.query;
      return { results: doc.length, total: totalCount, data: doc };
    } catch (error) {
      throw new InternalServerErrorException(
        'Something went wrong while fetching users',
      );
    }
  }

  //gets user by email
  async getUserbyEmail(email: string): Promise<UserDocument> {
    try {
      const user = await this.UserModel.findOne({ email: email });
      // this.logger.log(`User successfully fetched with Id : ${user.id}`)
      return user;
    } catch (error) {
      this.logger.error(
        `Error while finding user with email ${email}: ${error.message}`,
        error.stack,
      );
      throw new InternalServerErrorException(
        'Something went wrong while finding the user',
      );
    }
  }

  //gets user by email
  async getUserbyId(userId: string): Promise<UserDocument> {
    try {
      const user = await this.UserModel.findById(userId);
      if (!user)
        throw new NotFoundException(`User with id ${userId} not found`);
      this.logger.log(`User successfully fetched with Id : ${user.id}`);
      return user;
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

  //creates a new user
  async createUser(createUserDto: UsertDto, userId: string): Promise<UserDocument> {
    const { name, email, password, role, permissions, editionPermissions } =
      createUserDto;
    try {
      const existingUser = await this.getUserbyEmail(email);
      if (existingUser) {
        throw new ConflictException('User with the same email already exists');
      }

      // fetch user who perform this operation
      const existUser = await this.getUserbyId(userId);

      const newUser = {
        name: name,
        email: email,
        password,
        role: role,
        createdBy: {
          userId,
          userName: existUser.name,
        },
        updatedBy: null,
        permissions,
        editionPermissions
      };
      const user = new this.UserModel(newUser);
      await user.save();

      this.logger.log(`User created successfully with Id : ${user.id}`);

      // Audit Trail
      await this.AuditTrailService.checkAndUpdateField(
        'Create',
        'User',
        userId,
        existUser.name,
        user._id,
        undefined,
        newUser,
      );

      return user;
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

  async updateUser(
    userDto: updateUserDto,
    userId: string,
    currentUser: any
  ): Promise<UserDocument> {
    const { name, role, permissions,editionPermissions, email, status, password } = userDto;
    try {
      let user = await this.getUserbyId(userId);
      let hashedPassword;
      if(password){
        hashedPassword = await bcrypt.hash(password, 10);
      }
      const userFields = {
        name: name ? name : user.name,
        password: password ? hashedPassword : user.password,
        role: role ? role : user.role,
        permissions: permissions ? permissions : user.permissions,
        editionPermissions: editionPermissions ? editionPermissions : user.editionPermissions,
        email: email ? email : user.email,
        status: status ? status : user.status,
        updatedBy: {
          userId : currentUser.sub,
          userName: currentUser.name,
        },
      };

      const updatedUser = await this.UserModel.findOneAndUpdate(
        { _id: userId },
        { $set: userFields },
        { new: true, upsert: true, setDefaultsOnInsert: true, select: '-password' },
      );

      this.logger.log(`User with id ${userId} updated`);
      if(status === 'inactive'  || permissions || editionPermissions){
        await this.removeRefreshToken(userId)
      }

      //AUDIT TRAIL

      await this.AuditTrailService.checkAndUpdateField(
        'Update',
        'Edition',
        currentUser.sub,
        currentUser.name,
        user._id,
        user,
        userFields,
      );

      return updatedUser;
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

  async deleteUser(userId: string) {
    try {
      // fetch user who perform this operation
      const existUser = await this.getUserbyId(userId);

      const user = await this.getUserbyId(userId);

      // Audit Trail
      await this.AuditTrailService.checkAndUpdateField(
        'Delete',
        'User',
        userId,
        existUser.name,
        user._id,
        user,
      );

      return await this.UserModel.findByIdAndRemove(userId);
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

  //updates the refresh token of the user to get a new jwt token and stay logged in
  async updateUserToken(userId: string, hash: string) {
    try {
      const user = await this.UserModel.findById(userId);
      user.refreshToken = hash;
      await user.save();
      this.logger.log(
        `Refresh token ${user.refreshToken} updated successfully for User with Id : ${user.id}`,
      );
      return user;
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

  async removeRefreshToken(userId: string) {
    try {
      const user = await this.UserModel.findOne().where({ _id: userId });
      let userFields = {
        refreshToken : user.refreshToken
      }
      // if (user.refreshToken != null) user.refreshToken = null;
      if (user.refreshToken != null) userFields.refreshToken = null;
      this.logger.log(`User logged out with ${userId}`);
      const updatedUser = await this.UserModel.findOneAndUpdate(
        { _id: userId },
        { $set: userFields },
        { new: true, upsert: true, setDefaultsOnInsert: true, select: '-password' },
      );
      return updatedUser
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while removing refresh token ${error.message}`,
      );
    }
  }
}
