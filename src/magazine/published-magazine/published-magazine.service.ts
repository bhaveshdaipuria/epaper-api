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
import { PublishedMagazine, PublishedMagazineDocument } from './publishedMagazine';
import { PageService } from 'src/page/page.service';
import { UserService } from 'src/auth/user.service';
import { APIFeatures } from 'src/utils/apiFeatures';
import { createPublishedMagazineDto, updatePublishedMagazineDto } from '../magazine/magazine.dto';
import { MagazineService } from '../magazine/magazine.service';
import { getDate, renameZipFile } from 'src/utils/fileProcessing';

@Injectable()
export class PublishedMagazineService {
  private readonly logger = new Logger(PublishedMagazineService.name);

  constructor(
    @InjectModel('PublishedMagazine')
    private PublishedMagazineModel: Model<PublishedMagazine>,
    private readonly MagazineService: MagazineService,
    private readonly PageService: PageService,
    private readonly UserService: UserService,
  ) {}



    async getPublishedMagazine(query: any): Promise<any> {
        try {
          const tempQuery = this.PublishedMagazineModel.find({});
          const total = await this.PublishedMagazineModel.count();
    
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
      async getPublishedMagazineById(
        id: string,
      ): Promise<PublishedMagazineDocument> {
        try {
          const magazinePublished = await this.PublishedMagazineModel.findById(id);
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

      async createPublishedMagazine(
        magazineDto: createPublishedMagazineDto,
        userId,
      ) {
        const { magazineId, name, noOfPages, publishedDate, slug, UUID } =
          magazineDto;

          try {
            // fetch user
            const existUser = await this.UserService.getUserbyId(userId);
      
            console.log('published date chosen is ', publishedDate);
      
            //get date object
            const dateObj = new Date(publishedDate);
            const { day, month, year } = getDate(dateObj);
      
            const startOfDay = new Date(publishedDate); // Convert the input date to a JavaScript Date object
            startOfDay.setUTCHours(0, 0, 0, 0); // Set the time to the start of the day (midnight in UTC)
            const endOfDay = new Date(startOfDay); // Create a copy of the start date
            endOfDay.setUTCDate(startOfDay.getUTCDate() + 1); // Set the time to the end of the day (just before midnight on the next day in UTC)
      
            const magazinePublished = await this.PublishedMagazineModel.findOne({
              magazineId,
              publishedDate: {
                $gte: startOfDay,
                $lt: endOfDay,
              },
            });
      
            if (magazinePublished !== null) {
              console.log(
                `This edition has ${magazinePublished} published for date ${publishedDate}`,
              );
      
              return this.updatePublishedMagazine(
                magazinePublished.id,
                {
                  noOfPages,
                  name: magazinePublished.name,
                  publishedDate,
                  uuid: UUID,
                },
                userId,
              );
            } else {
              console.log(
                `This edition has not been published for the date ${publishedDate}`,
              );
              const uuid = UUID;
              let pageCheck = true;
              //validate edition Id
              const Magazine = await this.MagazineService.getMagazineById(magazineId);
  
              const zipPath = renameZipFile(
                uuid,
                Edition.code.toString(),
                Edition.groupCode.toString(),
                new Date(publishedDate),
                parentEdition?.name,
              );
      
              //save zip file in database
              const newZipFile = new this.ZipFileModel({
                name: uuid + '.zip',
                path: zipPath,
                createdBy: { userId, userName: existUser.name },
                status: 'pending',
                editionId: editionId,
                editionGroupId: Edition.groupId.toString(),
                editionCode: Edition.code.toString(),
                editionName: Edition.name.toString(),
                groupCode: Edition.groupCode.toString(),
                groupName: Edition.groupName.toString(),
              });
              const zipFile = await newZipFile.save();
      
              const pdfFilePaths = await extractZipAndSavePdfs(
                zipFile,
                Edition.code.toString(),
                Edition.groupCode.toString(),
                dateObj,
                parentEdition?.name,
              );
      
              if (pdfFilePaths.length != noOfPages) {
                // throw new BadRequestException("Inconsistent Page Count")
                pageCheck = false;
              }
      
              const newPublishedEdition = new this.PublishedEditionModel({
                editionId,
                groupId: Edition.groupId,
                editionName: Edition.name,
                name: `${Edition.name}_${month}_${day}_${year}`,
                noOfPages,
                processedPages: pdfFilePaths.length,
                publishedDate,
                publishingTime,
                slug: Edition.slug,
                createdBy: { userId, userName: existUser.name },
              });
              const publishedEdition = await newPublishedEdition.save();
      
              const pageIds = await this.PageService.createMultiplePages(
                publishedEdition.id,
                pdfFilePaths,
                'Edition',
                Edition.id,
                Edition.code,
                Edition.name.toString(),
                Edition.groupId.toString(),
                Edition.groupCode.toString(),
                dateObj,
              );
      
              // Audit Trail
              // await this.AuditTrailService.checkAndUpdateField(
              //   'Create',
              //   'PublishedEdition',
              //   userId,
              //   undefined,
              //   newpublishedEditionDto,
              // );
      
              return {
                data: publishedEdition,
                message: pageCheck
                  ? 'Edition published successfully'
                  : 'warning : Inconistent page count!',
              };
            }
          } catch (error) {
            if (
              error instanceof ConflictException ||
              error instanceof BadRequestException ||
              error instanceof NotFoundException
            ) {
              throw error;
            }
            throw new InternalServerErrorException(
              `Error while creating new edition  : ${error.message}`,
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
    
          publishedMagazine = await this.PublishedMagazineModel.findOneAndUpdate(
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
      async deletePublishedMagazine(id: string) {
        try {
          const magazinePublished = await this.PublishedMagazineModel.findById(id);
          return await this.PublishedMagazineModel.findByIdAndRemove(id);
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
