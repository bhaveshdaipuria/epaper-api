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
import {
  EditionGroup,
  EditionGroupDocument,
} from 'src/edition/edition-group/editionGroup.schema';
import {
  CreateEditionGroupDto,
  updateEditionGroupDto,
} from './edition-group.dto';
import { APIFeatures } from 'src/utils/apiFeatures';
import { AuditTrailService } from 'src/audit-trail/audit-trail.service';
import { UserService } from 'src/auth/user.service';

@Injectable()
export class EditionGroupService {
  private readonly logger = new Logger(EditionGroupService.name);

  constructor(
    private readonly AuditTrailService: AuditTrailService,
    @InjectModel(EditionGroup.name)
    private EditionGroupModel: Model<EditionGroup>,
    private readonly UserService: UserService,
  ) {}

  async getEditionGroups(query: any) {
    try {
      const tempQuery = this.EditionGroupModel.find({});
      const total = await this.EditionGroupModel.count();

      const features = new APIFeatures(tempQuery, query)
        .filter()
        .search()
        .limitFields()
        .sort()
        .paginate();

      const doc = await features.query;

      // Sort in descending
      doc.sort((prev, next) => next.rank - prev.rank);

      return { results: doc.length, total, data: doc };
    } catch (error) {
      this.logger.log(`Error while fetching EditionGroups : ${error}`);
      throw new InternalServerErrorException(
        `Error while fetching EditionGroups : ${error}`,
      );
    }
  }
  async getEditionGroupById(groupdId): Promise<EditionGroupDocument> {
    try {
      const group = await this.EditionGroupModel.findById(groupdId);
      this.logger.log(`Edition Group with id : ${groupdId} fetched`);
      return group;
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while fetching EditionGroup with id ${groupdId} : ${error.message}`,
      );
    }
  }
  async getEditionGroupByName(name: string): Promise<EditionGroupDocument> {
    try {
      const group = await this.EditionGroupModel.findOne({ name: name });
      // this.logger.log(`Edition Group with name : ${group.name} fetched`)
      return group;
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while fetching EditionGroup with name - ${name} : ${error.message}`,
      );
    }
  }
  async getEditionGroupByCode(code: string): Promise<EditionGroupDocument> {
    try {
      const group = await this.EditionGroupModel.findOne({
        code: code,
      });
      // this.logger.log(`Edition Group with group-code : ${code} fetched`)
      return group;
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while fetching EditionGroup with group-code ${code} : ${error.message}`,
      );
    }
  }

  async getMaxRankEditionGroup(): Promise<any> {
    const data = await this.EditionGroupModel.find();

    return data.reduce(
      (max, current) => (current.rank > max.rank ? current : max),
      data[0],
    );
  }

  async createEditionGroup(
    CreateEditionGroupDto: CreateEditionGroupDto,
    userId: string,
  ): Promise<EditionGroupDocument> {
    const { name, code, slug } = CreateEditionGroupDto;
    try {
      // Fetch user
      const existUser = await this.UserService.getUserbyId(userId);

      //if the group with the name or code exists
      const groupWithName = await this.getEditionGroupByName(name);
      if (groupWithName) {
        throw new ConflictException(
          'Edition Group with the same name already exists',
        );
      }
      let groupWithCode = await this.getEditionGroupByCode(code);
      if (groupWithCode) {
        throw new ConflictException(
          'Edition Group with the same code already exists',
        );
      }
      const maxRankEditionGroup = await this.getMaxRankEditionGroup();

      //create a new edition group
      const newGroup = {
        name,
        code: code,
        slug,
        rank: maxRankEditionGroup.rank ? maxRankEditionGroup.rank + 1 : 100,
        createdBy: {
          userId,
          userName: existUser.name,
        },
        updatedBy: null,
      };

      const editionGroup = new this.EditionGroupModel(newGroup);

      await editionGroup.save();

      this.logger.log(
        `Edition Group successfully created with Id : ${editionGroup.id}`,
      );

      // Audit Trail
      await this.AuditTrailService.checkAndUpdateField(
        'Create',
        'EditionGroup',
        userId,
        existUser.name,
        undefined,
        newGroup,
      );

      return editionGroup;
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

  async updateEditionGroup(
    id: string,
    updateEditionGroupDto: updateEditionGroupDto,
    userId: string,
  ) {
    try {
      // Fetch user
      const existUser = await this.UserService.getUserbyId(userId);

      const { name, slug, code, editions } = updateEditionGroupDto;
      //fetch group to update and throw error if not found
      let editionGroup = await this.getEditionGroupById(id);
      if (!editionGroup) {
        throw new NotFoundException(
          `GroupEdition with id : ${id} does not exist`,
        );
      }

      const maxRankEditionGroup = await this.getMaxRankEditionGroup();

      const editionGroupFields = {
        name: name ? name : editionGroup.name,
        slug: slug ? slug : editionGroup.slug,
        code: code ? code : editionGroup.code,
        rank: maxRankEditionGroup.rank + 1,
        updatedBy: { userId, userName: existUser.name },
      };

      const updatedEditionGroup = await this.EditionGroupModel.findOneAndUpdate(
        { _id: id },
        { $set: editionGroupFields },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );

      // Audit Trail
      await this.AuditTrailService.checkAndUpdateField(
        'Update',
        'EditionGroup',
        userId,
        existUser.name,
        editionGroup,
        editionGroupFields,
      );

      return updatedEditionGroup;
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

  async deleteEditionGroup(id: string, userId: string) {
    try {
      const editionGroup = await this.getEditionGroupById(id);
      // Fetch user
      const existUser = await this.UserService.getUserbyId(userId);

      // Audit Trail
      await this.AuditTrailService.checkAndUpdateField(
        'Delete',
        'EditionGroup',
        userId,
        existUser.name,
        editionGroup,
      );

      return await this.EditionGroupModel.findByIdAndRemove(id);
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
