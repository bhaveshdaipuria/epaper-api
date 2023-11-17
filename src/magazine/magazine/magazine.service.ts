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
import {
  MagazinePublished,
  MagazinePublishedDocument,
} from 'src/magazine/published-magazine/magazinePublished.schema';
import { Page } from 'src/page/page.schema';
import {
  createMagazineDto,
  createPublishedMagazineDto,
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

@Injectable()
export class MagazineService {
  private readonly logger = new Logger(MagazineService.name);

  constructor(
    @InjectModel('Magazine') private MagazineModel: Model<Magazine>,
    @InjectModel('MagazinePublished')
    private MagazinePublishedModel: Model<MagazinePublished>,

    private readonly AuditTrailService: AuditTrailService,
    private readonly PageService: PageService,
    private readonly UserService: UserService,
  ) {}

  async getMagazines(query: any): Promise<any> {
    try {
      const tempQuery = this.MagazineModel.find({});
      const total = await this.MagazineModel.count();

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

  async getPublishedMagazine(query: any): Promise<any> {
    try {
      const tempQuery = this.MagazinePublishedModel.find({});
      const total = await this.MagazinePublishedModel.count();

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
        `Error while fetching published magazines : ${error.message}`,
      );
    }
  }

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
  async getPublishedMagazineById(
    id: string,
  ): Promise<MagazinePublishedDocument> {
    try {
      const magazinePublished = await this.MagazinePublishedModel.findById(id);
      if (!magazinePublished)
        throw new NotFoundException(
          `published magazine with id ${id} does not exist`,
        );
      this.logger.log(`Published magazine with id ${id} fetched`);
      return magazinePublished;
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while fetching published magazine with id ${id} : ${error.message}`,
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

  async createPublishedMagazine(
    magazineDto: createPublishedMagazineDto,
    userId,
  ) {
    const { magazineId, name, noOfPages, publishedDate, slug, UUID } =
      magazineDto;
    try {
      //validate magazine Id
      const Magazine = await this.getMagazineById(magazineId);

      //get date object
      const dateObj = new Date(publishedDate);
      const { day, month, year } = getDate(dateObj);
      const startOfDay = new Date(publishedDate); // Convert the input date to a JavaScript Date object
      startOfDay.setUTCHours(0, 0, 0, 0); // Set the time to the start of the day (midnight in UTC)
      const endOfDay = new Date(startOfDay); // Create a copy of the start date
      endOfDay.setUTCDate(startOfDay.getUTCDate() + 1); // Set the time to the end of the day (just before midnight on the next day in UTC)

      const publishedMagazine = await this.MagazinePublishedModel.findOne({
        magazineId: magazineId,
        publishedDate: {
          $gte: startOfDay,
          $lt: endOfDay,
        },
      });

      if (publishedMagazine !== null) {
        console.log(
          `This magazine has ${publishedMagazine} published for date ${publishedDate}`,
        );
        // return this.updatePublishedMagazine(
        //   editionPublished.id,
        //   {
        //     noOfPages,
        //     name: editionPublished.name,
        //     publishedDate,
        //     uuid: UUID,
        //   },
        //   userId,
        // );
      } else {
        console.log(
          `This magazine has not been published for date ${publishedDate}`,
        );
        const uuid = UUID;
        //validate edition Id

        // const zipPath = renameZipFile(
        //   uuid,
        //   Magazine.code.toString(),
        //   Magazine.groupCode.toString(),
        //   new Date(publishedDate),
        //   parentEdition?.name,
        // );
      }

      //     const newPublishedMagazine = new this.MagazinePublishedModel({
      //         magazineId,
      //         magazineName: Magazine.name,
      //         name,
      //         noOfPages,
      //         pages : pageIds,
      //         publishedDate,
      //         slug
      //     })

      //     const publishedMagazine = await newPublishedMagazine.save();
      //     return publishedMagazine;
      // })

      return 'success';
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

  async updatePublishedMagazine(
    id: string,
    magazineDto: updatePublishedMagazineDto,
  ) {
    try {
      const { name, pages, noOfPages, publishedDate, slug } = magazineDto;

      //fetch group to update and throw error if not found
      let publishedMagazine = await this.getPublishedMagazineById(id);
      const publishedMagazineFields = {
        magazineId: publishedMagazine.magazineId,
        magazineName: publishedMagazine.magazineName,
        name: name ? name : publishedMagazine.name,
        noOfPages: noOfPages ? noOfPages : publishedMagazine.noOfPages,
        pages: publishedMagazine.pages,
        publishedDate: publishedDate
          ? publishedDate
          : publishedMagazine.publishedDate,
        slug: slug ? slug : publishedMagazine.slug,
      };

      publishedMagazine = await this.MagazinePublishedModel.findOneAndUpdate(
        { _id: id },
        { $set: publishedMagazineFields },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );

      this.logger.log(`Published Magazine with id : ${id} updated`);
      return publishedMagazine;
    } catch (error) {
      // }
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while updating published edition ${error.message}`,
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

  async deletePublishedMagazine(id: string) {
    try {
      const magazinePublished = await this.MagazinePublishedModel.findById(id);
      return await this.MagazinePublishedModel.findByIdAndRemove(id);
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
