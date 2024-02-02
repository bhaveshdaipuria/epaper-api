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
import { getFilters } from 'src/utils/getFilters';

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
      const filters = getFilters(query);
      const total = await this.EditionGroupModel.count(filters);
      const tempQuery = this.EditionGroupModel.find({});

      const features = new APIFeatures(tempQuery, query)
        .filter()
        .search()
        .limitFields()
        .sort()
        .paginate();

      const doc = await features.query;
      return { results: doc.length, total, data: doc };
    } catch (error) {
      this.logger.log(`Error while fetching EditionGroups : ${error}`);
      throw new InternalServerErrorException(
        `Error while fetching EditionGroups : ${error}`,
      );
    }
  }

  async getEditionsGroupes() {
    try {
      const editionsByGroup = await this.EditionGroupModel.aggregate([
        {
          $sort: {
            rank: 1,
          },
        },
        {
          $lookup: {
            from: 'editions',
            localField: '_id',
            foreignField: 'groupId',
            as: 'editions',
            pipeline: [
              {
                $sort: {
                  rank: 1,
                },
              },
              {
                $project: {
                  name: 1,
                  slug: 1,
                  code: 1,
                  rank: 1,
                },
              },
            ],
          },
        },
        {
          $project: {
            _id: 0,
            groupId: '$_id',
            groupName: '$name',
            groupCode: '$code',
            groupSlug: '$slug',
            rank: 1,
            editions: '$editions',
          },
        },
      ]);

      return editionsByGroup;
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

  async getEditionGroupBySlug(slug: string): Promise<EditionGroupDocument> {
    try {
      const group = await this.EditionGroupModel.findOne({
        slug: slug,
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
        `Error while fetching EditionGroup with group-code ${slug} : ${error.message}`,
      );
    }
  }

  async createEditionGroup(
    CreateEditionGroupDto: CreateEditionGroupDto,
    userId: string,
  ): Promise<EditionGroupDocument> {
    const { name, code, slug, rank } = CreateEditionGroupDto;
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

      //create a new edition group
      const newGroup = {
        name,
        code: code,
        slug,
        rank,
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
        editionGroup._id,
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

      const { name, slug, code, rank, editions } = updateEditionGroupDto;
      //fetch group to update and throw error if not found
      let editionGroup = await this.getEditionGroupById(id);
      if (!editionGroup) {
        throw new NotFoundException(
          `GroupEdition with id : ${id} does not exist`,
        );
      }

      const editionGroupFields = {
        name: name ? name : editionGroup.name,
        slug: slug ? slug : editionGroup.slug,
        code: code ? code : editionGroup.code,
        rank: rank || editionGroup.rank,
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
        editionGroup._id,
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
        editionGroup._id,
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
