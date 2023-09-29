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
import { Magazine, MagazineDocument } from 'src/schemas/magazine.schema';
import {
  MagazinePublished,
  MagazinePublishedDocument,
} from 'src/schemas/magazinePublished.schema';
import { Page } from 'src/schemas/page.schema';
import {
  createMagazineDto,
  createPublishedMagazineDto,
  updateMagazineDto,
  updatePublishedMagazineDto,
} from './magazine.dto';
import { EditionService } from 'src/edition/edition.service';
import { PageService } from 'src/page/page.service';
import { EditionDocument } from 'src/schemas/edition.schema';
import { APIFeatures } from 'src/utils/apiFeatures';

@Injectable()
export class MagazineService {
  private readonly logger = new Logger(MagazineService.name);

  constructor(
    @InjectModel('Magazine') private MagazineModel: Model<Magazine>,
    @InjectModel('MagazinePublished')
    private MagazinePublishedModel: Model<MagazinePublished>,
    private readonly EditionServive: EditionService,
    private readonly PageService: PageService,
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

  async createMagzine(createMagazineDto: createMagazineDto, userId : string) {
    try {
      const { editionId, name, publicationDays, noOfPages, slug } =
        createMagazineDto;
      //fetch edition
      const edition = await this.EditionServive.getEditionById(editionId);

      //create a new magazine
      const newMagazine = new this.MagazineModel({
        editionId,
        editionName: edition.name,
        publicationDays,
        name,
        noOfPages,
        slug,
        createdBy : userId
      });

      const Magazine = await newMagazine.save();

      this.logger.log(`Magazine with id ${Magazine.id} created`);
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

  async createPublishedMagazine(magazineDto: createPublishedMagazineDto) {
    const { magazineId, name, noOfPages, pages, publishedDate, slug } =
      magazineDto;
    try {
      //validate magazine Id
      const Magazine = await this.getMagazineById(magazineId);

      /*
       * handle the page upload
       *
       * IDEALLY,
       * it will be a pdf -> break down into array of pages
       * store every page in the collection
       * store array of Ids in the published edition
       *
       * TEMPORARILY
       * temp page input = ["page1", "page2", "page3", "page4", "page5"];
       * store every string in the collection
       * store array of Ids in the published edition
       */

      //Upload all pages

      //post all the pages then create a published edition
      // https://stackoverflow.com/questions/31120918/mongoose-queries-through-an-array-return-a-promise-of-an-array
      // return this.PageService.createMultiplePages(pages)
      // .then(async (pageIds) => {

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

  async updateMagazine(id: string, magazineDto: updateMagazineDto) {
    const { editionId, name, noOfPages, publicationDays, slug } = magazineDto;
    try {
      let magazine = await this.getMagazineById(id);

      //fetch edition associated
      const edition = await this.EditionServive.getEditionById(editionId);

      const magazineField = {
        editionId: editionId ? editionId : magazine.editionId,
        editionName: editionId ? edition.name : magazine.editionName,
        name: name ? name : magazine.name,
        noOfPages: noOfPages ? noOfPages : magazine.noOfPages,
        publicationDays: publicationDays
          ? publicationDays
          : magazine.publicationDays,
        slug: slug ? slug : magazine.slug,
      };

      magazine = await this.MagazineModel.findOneAndUpdate(
        { _id: id },
        { $set: magazineField },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );

      this.logger.log(`Magazine with id : ${id} updated`);

      return magazine;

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

  async updatePublishedMagazine(
    id: string,
    magazineDto: updatePublishedMagazineDto,
  ) {
    try {
      const { name, pages, noOfPages, publishedDate, slug } = magazineDto;

      //fetch group to update and throw error if not found
      let publishedMagazine = await this.getPublishedMagazineById(id);

      //     if(pages){
      //     return this.PageService.createMultiplePages(pages)
      //     .then(async (pageIds)=>
      //     {
      //         const publishedMagazineFields = {
      //             magazineId : publishedMagazine.magazineId,
      //             magazineName : publishedMagazine.magazineName,
      //             name : name? name : publishedMagazine.name,
      //             noOfPages : noOfPages? noOfPages : publishedMagazine.noOfPages,
      //             pages : pageIds,
      //             publishedDate : publishedDate? publishedDate : publishedMagazine.publishedDate,
      //             slug : slug ? slug : publishedMagazine.slug
      //         }

      //         publishedMagazine = await this.MagazinePublishedModel.findOneAndUpdate(
      //             {_id : id},
      //             {$set : publishedMagazineFields},
      //             {new : true, upsert: true, setDefaultsOnInsert : true}
      //         )

      //         this.logger.log(`Published magazine with id : ${id} updated`)
      //         return publishedMagazine;
      //     }
      //     )
      // }
      // else{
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

  async deleteMagazine(id: string) {
    try {
      const magazine = await this.getMagazineById(id);
      return await this.MagazineModel.findByIdAndRemove(id);
    } catch (error) {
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
        `Error while updating published edition ${error.message}`,
      );
    }
  }
}
