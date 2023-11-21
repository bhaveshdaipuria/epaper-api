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
  Magazine,
  MagazineDocument,
} from 'src/magazine/magazine/magazine.schema';
import { Page } from 'src/page/page.schema';
import {
  createMagazineDto,
  updateMagazineDto,
  updatePublishedMagazineDto,
} from './magazine.dto';

import { PageService } from 'src/page/page.service';

import { APIFeatures } from 'src/utils/apiFeatures';
import {
  ensureDirectoryPath,
  extractZipAndSavePdfs,
  buildZipFile,
  getDate,
  renameZipFile,
  deleteFile,
} from 'src/utils/fileProcessing';
import { UserService } from 'src/auth/user.service';
import { AuditTrailService } from 'src/audit-trail/audit-trail.service';
import { Public } from 'src/auth/common/decorators';
import { getFilters } from 'src/utils/getFilters';

@Injectable()
export class MagazineService {
  private readonly logger = new Logger(MagazineService.name);

  constructor(
    @InjectModel('Magazine') private MagazineModel: Model<Magazine>,
    private readonly AuditTrailService: AuditTrailService,
    private readonly PageService: PageService,
    private readonly UserService: UserService,
  ) {}

  @Public()
  async getMagazines(query: any): Promise<any> {
    try {
      const filters = getFilters(query);
      const tempQuery = this.MagazineModel.find({});
      const total = await this.MagazineModel.count(filters);

      const features = new APIFeatures(tempQuery, query)
        .filter()
        .search()
        .limitFields()
        .sort()
        .paginate();

      const doc = await features.query;

      return { results: doc.length, total, data: doc };
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching magazines : ${error.message}`,
      );
    }
  }

  @Public()
  async getMagazineById(id: string): Promise<MagazineDocument> {
    try {
      const magazine = await this.MagazineModel.findById(id);
      if (!magazine)
        throw new NotFoundException(`Magazine with id ${id} does not exist`);
      this.logger.log(`Magazine with id ${id} fetched`);
      return magazine;
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while fetching magazine with id ${id} : ${error.message}`,
      );
    }
  }

  async createMagzine(createMagazineDto: createMagazineDto, userId: string) {
    try {
      // fetch user
      const existUser = await this.UserService.getUserbyId(userId);

      const { name, publicationDays, noOfPages, slug, rank } =
        createMagazineDto;

      //create a new magazine
      const newMagazine = {
        publicationDays,
        name,
        noOfPages,
        slug,
        rank,
        createdBy: { userId, userName: existUser.name },
        updatedBy: null,
      };

      const Magazine = new this.MagazineModel(newMagazine);
      await Magazine.save();

      this.logger.log(`Magazine with id ${Magazine.id} created`);

      // Audit Trail
      await this.AuditTrailService.checkAndUpdateField(
        'Create',
        'Magazine',
        userId,
        existUser.name,
        Magazine._id,
        undefined,
        newMagazine,
      );

      return Magazine;
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while creating new magazine ${name} : ${error.message}`,
      );
    }
  }

  async updateMagazine(
    id: string,
    magazineDto: updateMagazineDto,
    userId: string,
  ) {
    const { name, noOfPages, publicationDays, slug, rank } = magazineDto;
    try {
      // fetch user
      const existUser = await this.UserService.getUserbyId(userId);

      let magazine = await this.getMagazineById(id);

      const magazineField = {
        name: name ? name : magazine.name,
        noOfPages: noOfPages ? noOfPages : magazine.noOfPages,
        publicationDays: publicationDays
          ? publicationDays
          : magazine.publicationDays,
        slug: slug ? slug : magazine.slug,
        rank: rank || magazine.rank,
        updatedBy: { userId, userName: existUser.name },
      };

      const updatedMagazine = await this.MagazineModel.findOneAndUpdate(
        { _id: id },
        { $set: magazineField },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );

      this.logger.log(`Magazine with id : ${id} updated`);

      //AUDIT TRAIL

      await this.AuditTrailService.checkAndUpdateField(
        'Update',
        'Magazine',
        userId,
        existUser.name,
        magazine._id,
        magazine,
        magazineField,
      );

      return updatedMagazine;
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while creating new published magazine ${name} : ${error.message}`,
      );
    }
  }

  async deleteMagazine(id: string, userId: string) {
    try {
      // fetch user
      const existUser = await this.UserService.getUserbyId(userId);

      let magazine = await this.getMagazineById(id);

      // Audit Trail
      await this.AuditTrailService.checkAndUpdateField(
        'Delete',
        'Magazine',
        userId,
        existUser.name,
        magazine._id,
        magazine,
      );
      return await this.MagazineModel.findByIdAndDelete(id);
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while updating published magazine ${error.message}`,
      );
    }
  }
}
