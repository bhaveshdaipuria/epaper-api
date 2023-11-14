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
import { PublishedMagazine, PublishedMagazineDocument } from './publishedMagazine.schema';
import { PageService } from 'src/page/page.service';
import { UserService } from 'src/auth/user.service';
import { APIFeatures } from 'src/utils/apiFeatures';
import { createPublishedMagazineDto, updatePublishedMagazineDto } from '../magazine/magazine.dto';
import { MagazineService } from '../magazine/magazine.service';
import { extractZipAndSavePdfs, getDate, renameZipFile } from 'src/utils/fileProcessing';
import { ZipFile } from 'src/file-processing/zipFile.schema';
import * as path from 'path';
import * as fs from 'fs';
const { pipeline } = require('stream');

@Injectable()
export class PublishedMagazineService {
  private readonly logger = new Logger(PublishedMagazineService.name);

  constructor(
    @InjectModel('PublishedMagazine')
    private PublishedMagazineModel: Model<PublishedMagazine>,
    @InjectModel('ZipFile') private ZipFileModel: Model<ZipFile>,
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
        user,
      ) {
        const { magazineId, noOfPages, publishedDate, slug, UUID } =
          magazineDto;

          try {      
            console.log('published date chosen is ', publishedDate);
      
            //get date object
            const dateObj = new Date(publishedDate);
            const { day, month, year } = getDate(dateObj);

            console.log("hit 1", dateObj)
      
            const startOfDay = new Date(publishedDate); // Convert the input date to a JavaScript Date object
            startOfDay.setUTCHours(0, 0, 0, 0); // Set the time to the start of the day (midnight in UTC)
            const endOfDay = new Date(startOfDay); // Create a copy of the start date
            endOfDay.setUTCDate(startOfDay.getUTCDate() + 1); // Set the time to the end of the day (just before midnight on the next day in UTC)
      
            console.log("hit 2", startOfDay, endOfDay);
            const magazinePublished = await this.PublishedMagazineModel.findOne({
              magazineId,
              publishedDate: {
                $gte: startOfDay,
                $lt: endOfDay,
              },
            });

            console.log("published magazine found ", magazinePublished)
      
            if (magazinePublished !== null) {
              console.log(
                `This edition has ${magazinePublished} published for date ${publishedDate}`,
              );
      
              // return this.updatePublishedMagazine(
              //   magazinePublished.id,
              //   {
              //     noOfPages,
              //     name: magazinePublished.name,
              //     publishedDate,
              //     uuid: UUID,
              //   },
              //   userId,
              // );
            } else {
              console.log(
                `This edition has not been published for the date ${publishedDate}`,
              );
              const uuid = UUID;
              let pageCheck = true;
              //validate edition Id
              const Magazine = await this.MagazineService.getMagazineById(magazineId);
  
              const zipPath = renameZipFile(uuid,null,null,new Date(publishedDate),Magazine.name.toString());
      
              //save zip file in database
              const newZipFile = new this.ZipFileModel({
                name: uuid + '.zip',
                path: zipPath,
                createdBy: { userId: user.sub, userName: user.name },
                status: 'pending',
                magazineId : magazineId,
                magazineName : Magazine.name,
                slug: Magazine.slug
              });
              const zipFile = await newZipFile.save();
      
              const pdfFilePaths = await extractZipAndSavePdfs(
                zipFile,
                null,
                null,
                dateObj,
                Magazine.name.toString()
              );
      
              if (pdfFilePaths.length != noOfPages) {
                // throw new BadRequestException("Inconsistent Page Count")
                pageCheck = false;
              }

              const newPublishedMagazine = new this.PublishedMagazineModel({
                magazineId,
                magazineName: Magazine.name,
                name : `${Magazine.name}_${month}_${day}_${year}`,
                noOfPages,
                processedPages: pdfFilePaths.length,
                publishedDate,
                slug: Magazine.slug,
                createdBy:{userId : user.sub, userName : user.name}
                
              })
              const publishedMagazine = await newPublishedMagazine.save()
      
              const pageIds = await this.PageService.createMultipleMagazinePages(
                publishedMagazine.id,
                pdfFilePaths,
                'Magazine',
                Magazine.id,
                Magazine.name.toString(),
                dateObj,
              );
      
              return {
                data: publishedMagazine,
                message: pageCheck
                  ? 'Magazine published successfully'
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
    
          // //fetch group to update and throw error if not found
          // let publishedMagazine = await this.getPublishedMagazineById(id);
          // const publishedMagazineFields = {
          //   magazineId: publishedMagazine.magazineId,
          //   magazineName: publishedMagazine.magazineName,
          //   name: name ? name : publishedMagazine.name,
          //   noOfPages: noOfPages ? noOfPages : publishedMagazine.noOfPages,
          //   pages: publishedMagazine.pages,
          //   publishedDate: publishedDate
          //     ? publishedDate
          //     : publishedMagazine.publishedDate,
          //   slug: slug ? slug : publishedMagazine.slug,
          // };
    
          // publishedMagazine = await this.PublishedMagazineModel.findOneAndUpdate(
          //   { _id: id },
          //   { $set: publishedMagazineFields },
          //   { new: true, upsert: true, setDefaultsOnInsert: true },
          // );
    
          // this.logger.log(`Published Magazine with id : ${id} updated`);
          // return publishedMagazine;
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
// 12Oct23_AWSAR_1.pdf  12Oct23_AWSAR_8.pdf  19Oct23_AWSAR_7.pdf  26Oct23_AWSAR_6.pdf  5Oct23_AWSAR_5.pdf
// 12Oct23_AWSAR_2.pdf  19Oct23_AWSAR_1.pdf  19Oct23_AWSAR_8.pdf  26Oct23_AWSAR_7.pdf  5Oct23_AWSAR_6.pdf
// 12Oct23_AWSAR_3.pdf  19Oct23_AWSAR_2.pdf  26Oct23_AWSAR_1.pdf  26Oct23_AWSAR_8.pdf  5Oct23_AWSAR_7.pdf
// 12Oct23_AWSAR_4.pdf  19Oct23_AWSAR_3.pdf  26Oct23_AWSAR_2.pdf  5Oct23_AWSAR_1.pdf   5Oct23_AWSAR_8.pdf
// 12Oct23_AWSAR_5.pdf  19Oct23_AWSAR_4.pdf  26Oct23_AWSAR_3.pdf  5Oct23_AWSAR_2.pdf
// 12Oct23_AWSAR_6.pdf  19Oct23_AWSAR_5.pdf  26Oct23_AWSAR_4.pdf  5Oct23_AWSAR_3.pdf
// 12Oct23_AWSAR_7.pdf  19Oct23_AWSAR_6.pdf  26Oct23_AWSAR_5.pdf  5Oct23_AWSAR_4.pdf


//date_magazineName_pageNo
//magazine/year/month/date/magazine_name/pageNo