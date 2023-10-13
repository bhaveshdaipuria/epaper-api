import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Page, PageDocument } from 'src/schemas/page.schema';
import { createClipDto, createPageDto } from './page.dto';

import { APIFeatures } from 'src/utils/apiFeatures';
import {
  ensureDirectoryPath,
  archivePage,
  deleteFile, generateFileNameWithTimestamp,
} from 'src/utils/fileProcessing';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { exec } from 'child_process';
import { Clip, ClipType } from 'src/schemas/clip.schema';
import { endOfDay, startOfDay } from 'date-fns';

@Injectable()
export class PageService {
  private readonly logger = new Logger(PageService.name);

  constructor(
    @InjectModel('Page') private PageModel: Model<Page>,
    @InjectModel('Clip') private ClipModel: Model<Clip>,
    @InjectQueue('pdf-to-image') private queue : Queue
    
  ) {}

  async getPages(query: any): Promise<any> {
    try {
      const tempQuery = this.PageModel.find({});
      const total = await this.PageModel.count();

      const features = new APIFeatures(tempQuery, query)
        .filter()
        .limitFields()
        .search()
        .sort()
        .paginate();

      const doc = await features.query;

      return { results: doc.length, total, data: doc };
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching pages: ${error.message}`,
      );
    }
  }

  async getPagesByGroup(date: string): Promise<any> {
    try {
      const pagesByGroup = await this.PageModel.aggregate([
        {
          $match:
            /**
             * query: The query in MQL.
             */
            {
              publishedDate: {
                $gte: startOfDay(new Date(date)),
                // $lte: endOfDay(new Date(date)),
              },
              pageNumber: 1,
            },
        },
        {
          $lookup:
            /**
             * from: The target collection.
             * localField: The local join field.
             * foreignField: The target join field.
             * as: The name for the results.
             * pipeline: Optional pipeline to run on the foreign collection.
             * let: Optional variables to use in the pipeline field stages.
             */
            {
              from: 'editions',
              localField: 'editionId',
              foreignField: '_id',
              as: 'edition',
            },
        },
        {
          $lookup:
            /**
             * from: The target collection.
             * localField: The local join field.
             * foreignField: The target join field.
             * as: The name for the results.
             * pipeline: Optional pipeline to run on the foreign collection.
             * let: Optional variables to use in the pipeline field stages.
             */
            {
              from: 'editiongroups',
              localField: 'groupId',
              foreignField: '_id',
              as: 'editionGroup',
            },
        },
        {
          $project:
            /**
             * specifications: The fields to
             *   include or exclude.
             */
            {
              _id: 1,
              name: 1,
              'editionGroup.name': 1,
              'edition.name': 1,
              currentImage: 1,
              editionId: 1,
              groupId: 1,
              publishedEditionId: 1,
              publishedDate: 1,
            },
        },
        {
          $unwind:
            /**
             * path: Path to the array field.
             * includeArrayIndex: Optional name for index.
             * preserveNullAndEmptyArrays: Optional
             *   toggle to unwind null and empty values.
             */
            {
              path: '$edition',
            },
        },
        {
          $unwind:
            /**
             * path: Path to the array field.
             * includeArrayIndex: Optional name for index.
             * preserveNullAndEmptyArrays: Optional
             *   toggle to unwind null and empty values.
             */
            {
              path: '$editionGroup',
            },
        },
        {
          $group:
            /**
             * _id: The id of the group.
             * fieldN: The first field name.
             */
            {
              _id: {
                groupId: '$groupId',
                groupName: '$editionGroup.name',
              },
              pages: {
                $push: {
                  _id: '$_id',
                  name: '$name',
                  editionId: '$editionId',
                  currentImage: '$currentImage',
                  edition: '$edition.name',
                  publishedEditionId: '$publishedEditionId',
                  date: '$publishedDate',
                },
              },
            },
        },
      ]);

      return { data: pagesByGroup };
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching : ${error.message}`,
      );
    }
  }

  async getUnprocessedPages(): Promise<PageDocument[]> {
    try {
      const pages = await this.PageModel.find({ status: 'unprocessed' });
      this.logger.log(`${pages.length} unprocessed pages fetched`);
      return pages;
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching pages: ${error.message}`,
      );
    }
  }

  async getPageById(id: string): Promise<PageDocument> {
    try {
      const page = await this.PageModel.findById(id);
      if (!page)
        throw new NotFoundException(`Page with id ${id} does not exist`);
      return page;
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while fetching edition with id ${id} : ${error.message}`,
      );
    }
  }

  async createMultiplePages(
    publishedEditionId,
    pages: [
      { name: string; folderPath: string; pdfFile: string; pageNo: string },
    ],
    parentType: string,
    editionId: string,
    editionCode: string,
    groupId: string,
    groupCode: string,
    publishedDate: Date,
  ) {
    try {
      return Promise.all(
        pages.map(async (page) => {
          const pageDto = {
            parentType: parentType,
            name: page.name,
            editionId,
            editionCode,
            groupId,
            groupCode,
            pageNumber: page.pageNo,
            category: 'unknown',
            isJacket: false,
            publishedDate: publishedDate,
            pdfFile: page.pdfFile,
            imageFile: null,
            folderPath: page.folderPath,
          };

          const pageId = await this.createPage(publishedEditionId, pageDto);
          return pageId;
        }),
      );
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while creating page: ${error.message}`,
      );
    }
  }

  async createPage(publishedEditionId, page: createPageDto) {
    const {
      name,
      folderPath,
      pdfFile,
      parentType,
      pageNumber,
      category,
      isJacket,
      publishedDate,
      groupId,
      groupCode,
      editionId,
      editionCode,
    } = page;
    try {
      const date = new Date(publishedDate);
      const currentImage = {
        image: null,
        thumbnail: null,
        pdf: pdfFile,
      };
      const newPage = new this.PageModel({
        publishedEditionId: publishedEditionId,
        name,
        parentType,
        pageNumber,
        category,
        isJacket,
        publishedDate: date,
        folderPath,
        currentImage,
        history: [],
        status: 'unprocessed',
        editionId,
        editionCode,
        groupId,
        groupCode,
      });

      const page = await newPage.save();
      this.logger.log(`Page with id ${page.id} created`);

      //Add page to the queue to process
      await this.processPage(page);

      return page.id;
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while creating page: ${error.message}`,
      );
    }
  }

  async archivePage(page, { pageId, name, pdfFile, publishedDate }) {
    try {
      //In file processing utils
      archivePage(page.folderPath, page.name);
      const newPage = await this.PageModel.findOneAndUpdate(
        { _id: pageId },
        {
          $set: {
            status: 'unprocessed',
            name: name,
            currentImage: {
              image: null,
              thumbnail: null,
              pdf: pdfFile,
            },
          },
          $push: { history: page.currentImage },
        },
        { new: true },
      );
      return newPage;
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while updating page: ${error.message}`,
      );
    }
  }

  async pageProcessed(pageId, image, thumbnail) {
    try {
      const page = await this.getPageById(pageId);
      const newPage = await this.PageModel.findOneAndUpdate(
        { _id: pageId },
        {
          $set: {
            status: 'processed',
            currentImage: {
              image: image,
              thumbnail: thumbnail,
              pdf: page.currentImage.pdf,
            },
          },
        },
        { new: true },
      );
      return newPage;
    } catch (error) {
      this.logger.log(`error in page serice : ${error}`);
    }
  }

  updateMultiplePages(
    publishedEditionId,
    pages: [
      { name: string; folderPath: string; pdfFile: string; pageNo: string },
    ],
    parentType: string,
    editionId: string,
    editionCode: string,
    groupId: string,
    groupCode: string,
    publishedDate: Date,
  ) {
    /**for every page check if it exists, if not create else update */
    pages.map(async (page) => {
      const pageCheck = await this.PageModel.findOne({
        pageNumber: page.pageNo,
        editionId: editionId,
      });
      if (!pageCheck) {
        console.log(
          `This page does not exist for published edition ${editionId}`,
        );
        const pageDto = {
          parentType: parentType,
          name: page.name,
          editionId,
          editionCode,
          groupId,
          groupCode,
          pageNumber: page.pageNo,
          category: 'unknown',
          isJacket: false,
          publishedDate: publishedDate,
          pdfFile: page.pdfFile,
          imageFile: null,
          folderPath: page.folderPath,
        };

        await this.createPage(publishedEditionId, pageDto);
      } else {
        console.log(`This page exists for published edition ${editionId}`);
        const updatePageDto = {
          pageId: pageCheck.id,
          name: page.name,
          pdfFile: page.pdfFile,
          publishedDate,
        };
        await this.archivePage(pageCheck, updatePageDto);

        pageCheck.currentImage.pdf = page.pdfFile;
        pageCheck.name = page.name;
        pageCheck.folderPath = page.folderPath;
        await this.processPage(pageCheck);
      }
    });
  }

  async deletePages(publishedEditionId: string) {
    try {
      const pages = await this.PageModel.find({
        publishedEditionId,
      });

      for (let page of pages) {
        if (process.env.NODE_ENV !== 'local') {
          deleteFile(process.env.SSH_SERVER_IMAGE_PATH+page.currentImage.image.toString());
          deleteFile(process.env.SSH_SERVER_IMAGE_PATH+page.currentImage.thumbnail.toString());
        }

        await this.PageModel.findOneAndDelete(page.id);
      }
    } catch (error) {
      this.logger.log(
        `Error deleting pages for ${publishedEditionId} : ${error}`,
      );
    }
  }

  async processPage(page): Promise<void> {
    const inputPdfPath =
      process.env.SSH_SERVER_PDF_PATH + page.currentImage.pdf;
    const outputImagePath =
      process.env.SSH_SERVER_IMAGE_PATH + page.folderPath + page.name + '.jpg';
    const outputImageThumbnailPath =
      process.env.SSH_SERVER_IMAGE_PATH +
      page.folderPath +
      page.name +
      '_thumbnail.jpg';
    ensureDirectoryPath(process.env.SSH_SERVER_IMAGE_PATH + page.folderPath);
    await this.queue.add({
      inputPdfPath,
      outputImagePath,
      outputImageThumbnailPath,
      page,
    });
    this.logger.log(`Added job to the queue for page ID ${page.id}.`); // Log when a job is added
  }

  isValidYouTubeVideoId(videoId: string): boolean {
    // Regular expression pattern for a valid YouTube video ID
    const pattern = /^[a-zA-Z0-9_-]{11}$/;
    return pattern.test(videoId);
  }


  cropImage(page,x,y,width,height) {

    const inputImagePath = process.env.SSH_SERVER_IMAGE_PATH + page.currentImage.image;
    const outputClipPath = process.env.SSH_SERVER_CLIP_PATH + page.folderPath;
    console.log("inputImagePath: " + inputImagePath)
    console.log("outputImagePath: " + outputClipPath)
    ensureDirectoryPath(outputClipPath)

    const clipName = page.name+generateFileNameWithTimestamp()+'.jpg'

    const command = `convert ${inputImagePath} -crop ${width}x${height}+${x}+${y} ${outputClipPath+clipName}`;
    exec(command, (error, stdout, stderr) => {
      if (error) {
        console.error(`Error: ${error.message}`);
      }
      if (stderr) {
        console.error(`stderr: ${stderr}`);
      }

      return clipName
    });
    return clipName
  }
  async createClip(clipDto: createClipDto,userId, images?: string[]){
    const {
      pageId,
      folderPath,
      type,
      coordinates,
      video,
      link,
      image
    } = clipDto
    try {
      const page = await this.getPageById(pageId)
      if(!page) throw new NotFoundException(`Page ${pageId} not found`)

      let clipPath, imageObj;

      //CROP CLIPPING
      if(type === ClipType.CROPCLIP){
        clipPath = process.env.NODE_ENV === 'local'? 'test' : folderPath+this.cropImage(page,coordinates.x,coordinates.y,coordinates.width,coordinates.height)
      }
      //MARKED CLIPPING
      else if(type === ClipType.MARKEDCLIP){
        if(image && images.length ==0) throw new BadRequestException('No images found')
        else if(image && images.length > 0 ) {
          imageObj = {
            path : images,
            coordinates : image.coordinates,
            altText : image.altText,
          }
        }
      }


      

      const createdClip = new this.ClipModel({
        pageId,
        type,
        path : clipPath,
        folderPath,
        coordinates,
        video,
        link,
        images: imageObj,
        createdBy: userId
      });
      return createdClip.save();

    } catch (error) {
      throw new InternalServerErrorException(
        `Error while creating new clip  : ${error}`,
      );
    }
  }

}
