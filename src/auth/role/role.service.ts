import {
  Injectable,
  Logger,
  InternalServerErrorException,
  NotFoundException,
  BadRequestException,
  ConflictException,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Role, RoleDocument } from 'src/auth/role/role.schema';
import { roleDTO } from '../user.dto';
import { APIFeatures } from 'src/utils/apiFeatures';
import { getFilters } from 'src/utils/getFilters';

export class RoleService {
  private readonly logger = new Logger(RoleService.name);

  constructor(@InjectModel(Role.name) private RoleModel: Model<Role>) {}

  async createRole(roleDTO: roleDTO): Promise<RoleDocument> {
    const { name, permissions } = roleDTO;

    try {
      const newRole = new this.RoleModel({
        name,
        permissions,
        createdBy: 'system',
      });
      const role = await newRole.save();
      this.logger.log(`Role ${name} created successfully`);
      return role;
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

  async getRoles(
    query,
  ): Promise<{ data: RoleDocument[]; total: number; results: number }> {
    try {
      const filters = getFilters(query);
      const tempQuery = this.RoleModel.find({});
      const total = await this.RoleModel.count(filters);

      const features = new APIFeatures(tempQuery, query)
        .filter()
        .search()
        .sort()
        .paginate();

      const doc: RoleDocument[] = await features.query;
      return { data: doc, total, results: doc.length };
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

  async getRoleByName(name: string): Promise<RoleDocument> {
    try {
      return this.RoleModel.findOne({ name: name });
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
}
