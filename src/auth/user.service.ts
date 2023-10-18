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
import { EditionService } from 'src/edition/edition/edition.service';

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    @InjectModel(User.name) private UserModel: Model<User>,
    private readonly EditionService: EditionService,
  ) {}

  async getUsers(query: any): Promise<any> {
    try {
      const tempQuery = this.UserModel.find({}).select(
        '-password -refreshToken',
      );
      const totalCount = await this.UserModel.count();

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
  async createUser(createUserDto: any): Promise<UserDocument> {
    const { name, email, password, role,permissions, createdBy } = createUserDto;
    try {
      const existingUser = await this.getUserbyEmail(email);
      if (existingUser) {
        throw new ConflictException('User with the same email already exists');
      }

      const newUser = new this.UserModel({
        name: name,
        email: email,
        password,
        role: role,
        createdBy : createdBy,
        permissions
      });
      const user = await newUser.save();

      this.logger.log(`User created successfully with Id : ${user.id}`);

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
  ): Promise<UserDocument> {
    const { name, role, email, editionId, status, password, managerId } =
      userDto;
    try {
      let user = await this.getUserbyId(userId);

      if (editionId) {
        const newEdition = await this.EditionService.getEditionById(editionId);
      }
      if (managerId) {
        const newManager = await this.getUserbyId(managerId);
        if (newManager.role == 'USER')
          throw new ConflictException(
            `Manager assigned should be Admin or a Super-admin`,
          );
      }

      const userFields = {
        name: name ? name : user.name,
        password: password ? password : user.password,
        role: role ? role : user.role,
        managaerId: managerId ? managerId : user.managerId,
        email: email ? email : user.email,
        editionId: editionId ? editionId : user.editionId,
        status: status ? status : user.status,
      };

      user = await this.UserModel.findOneAndUpdate(
        { _id: userId },
        { $set: userFields },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );

      this.logger.log(`User with id ${userId} updated`);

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

  async deleteUser(userId: string) {
    try {
      const user = this.getUserbyId(userId);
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

      if (user.refreshToken != null) user.refreshToken = null;
      this.logger.log(`User logged out with ${userId}`);
      return await user.save();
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
