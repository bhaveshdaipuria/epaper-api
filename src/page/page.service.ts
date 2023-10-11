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
import { createPageDto } from './page.dto';

import { APIFeatures } from 'src/utils/apiFeatures';
import {
  ensureDirectoryPath,
  archivePage,
  deleteFile,
} from 'src/utils/fileProcessing';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { endOfDay, startOfDay } from 'date-fns';

@Injectable()
export class PageService {
  private readonly logger = new Logger(PageService.name);

  constructor(
    @InjectModel('Page') private PageModel: Model<Page>,
    @InjectQueue('pdf-to-image') private queue: Queue,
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

  async getPagesBySlug(
    date: string,
    slug: string,
    pageNumber: string,
  ): Promise<any> {
    const page = Number(pageNumber);
    try {
      const pagesBySlug = await this.PageModel.aggregate([
        {
          $lookup: {
            from: 'editions',
            localField: 'editionId',
            foreignField: '_id',
            as: 'edition',
          },
        },
        {
          $unwind: {
            path: '$edition',
          },
        },
        {
          $match: {
            'edition.slug': slug,
            publishedDate: {
              $gte: startOfDay(new Date(date)),
              $lt: endOfDay(new Date(date)),
            },
            pageNumber: page,
          },
        },
        {
          $project: {
            edition: 0,
          },
        },
      ]);

      return { data: pagesBySlug[0] };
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




  async downloadPage(id, userId){
    // try {
    //       const fileName = req.params.fileName;
    //   const chunkIndex = req.params.chunkIndex;
    //   const chunkSize = 1024 * 1024; // 1MB chunks

    //   const filePath = `./path/to/files/${fileName}`;
    //   const fileStats = fs.statSync(filePath);
    //   const fileSize = fileStats.size;

    //   const start = chunkIndex * chunkSize;
    //   const end = Math.min(start + chunkSize, fileSize);

    //   const stream = fs.createReadStream(filePath, { start, end });
    //   stream.pipe(res);
    // } catch (error) {
      
    // }
  }








}
