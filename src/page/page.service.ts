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
import { Page, PageDocument } from 'src/page/page.schema';
import { createClipDto, createPageDto, cropClipDto } from './page.dto';
import * as util from 'util';
import { APIFeatures } from 'src/utils/apiFeatures';
import {
  ensureDirectoryPath,
  archivePage,
  deleteFile,
  generateFileNameWithTimestamp,
} from 'src/utils/fileProcessing';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
// import { exec } from 'child_process';
import { Clip, ClipType } from 'src/page/clip.schema';
import { endOfDay, isBefore, isDate, parseISO, startOfDay } from 'date-fns';
import { AuditTrailService } from 'src/audit-trail/audit-trail.service';
import { UserService } from 'src/auth/user.service';
import { getFilters } from 'src/utils/getFilters';
const exec = util.promisify(require('child_process').exec);

@Injectable()
export class PageService {
  private readonly logger = new Logger(PageService.name);

  constructor(
    @InjectModel('Page') private PageModel: Model<Page>,
    @InjectModel('Clip') private ClipModel: Model<Clip>,
    @InjectQueue('pdf-to-image') private queue: Queue,
    private readonly AuditTrailService: AuditTrailService,
    private readonly UserService: UserService,
  ) {}

  async getPages(query: any): Promise<any> {
    try {
      const filters = getFilters(query);
      const total = await this.PageModel.count(filters);
      const tempQuery = this.PageModel.find({});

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

  async getPagesByUserPermissions(query: any, user: any): Promise<any> {
    try {
      const tempUser = await this.UserService.getUserbyId(user.sub);
      const userEditions = tempUser.editionPermissions;
      const role = tempUser.role;

      let findFilters = {};
      if (role !== 'SUPERADMIN') {
        const editionIds = userEditions.map((item) => item.editionId);
        findFilters = { editionId: { $in: editionIds } };
      }
      const temp = { ...findFilters, ...query };

      const countFilters = getFilters(temp);
      const total = await this.PageModel.count(countFilters);
      const tempQuery = this.PageModel.find({ ...findFilters });

      const features = new APIFeatures(tempQuery, query)
        .filter()
        .limitFields()
        .search()
        .sort()
        .paginate();

      const doc = await features.query;

      return { results: doc.length, total, data: doc };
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

  async getClips(query: any): Promise<any> {
    try {
      const tempQuery = this.ClipModel.find({});
      const total = await this.ClipModel.count();

      const features = new APIFeatures(tempQuery, query)
        .search()
        .sort()
        .paginate();

      const doc = await features.query;

      return { results: doc.length, total, data: doc };
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching clips: ${error.message}`,
      );
    }
  }

  async getClipsByPageId(pageId: string): Promise<any> {
    try {
      const data = await this.ClipModel.find({ pageId, type: 'MarkedClip' });
      const total = await this.ClipModel.count();

      return { results: data.length, total, data };
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching clips: ${error.message}`,
      );
    }
  }

  async deleteClipById(clipId: string): Promise<any> {
    try {
      await this.ClipModel.deleteOne({ _id: clipId });

      return { message: 'delete success!' };
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while deleting clip: ${error.message}`,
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
    publishedDate: Date,
    parentType: string,
    userId: string,
    pages: [
      { name: string; folderPath: string; pdfFile: string; pageNo: string },
    ],
    publishedEditionId?,
    editionId?: string,
    editionCode?: string,
    editionName?: string,
    groupId?: string,
    groupCode?: string,
    groupName?: string,
    publishedMagazineId?,
    magazineId?: string,
    MagazineName?: string,
  ) {
    try {
      return Promise.all(
        pages.map(async (page) => {
          const pageDto = {
            publishedEditionId,
            publishedMagazineId,
            parentType: parentType,
            name: page.name,

            groupName: groupName,

            editionId,
            editionCode,
            editionName,
            groupId,
            groupCode,
            magazineId,
            MagazineName,
            pageNumber: page.pageNo,
            category: 'unknown',
            isJacket: false,
            publishedDate: publishedDate,
            pdfFile: page.pdfFile,
            imageFile: null,
            folderPath: page.folderPath,
          };

          const pageId = await this.createPage(pageDto, userId);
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

  async createMultipleMagazinePages(
    publishedMagazineId: string,
    pages: [
      { name: string; folderPath: string; pdfFile: string; pageNo: string },
    ],
    parentType: string,
    MagazineId: string,
    MagazineName: string,
    dateObj: Date,
    userId: string,
  ) {
    try {
      // console.log("creating multiple pages", pages)
      return Promise.all(
        pages.map(async (page) => {
          const pageDto = {
            parentType: parentType,
            name: page.name,
            MagazineId,
            publishedMagazineId,
            MagazineName,
            pageNumber: page.pageNo,
            category: 'unknown',
            isJacket: false,
            publishedDate: dateObj,
            pdfFile: page.pdfFile,
            imageFile: null,
            folderPath: page.folderPath,
          };

          const pageId = await this.createPage(pageDto, userId);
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
  async createPage(page: createPageDto, userId: string) {
    const {
      publishedEditionId,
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
      groupName,
      editionId,
      editionCode,
      editionName,
      magazineId,
      publishedMagazineId,
      magazineName,
    } = page;
    try {
      // fetch user
      const existUser = await this.UserService.getUserbyId(userId);

      let pageCheck;
      //Check if the page already exists for the published edition, if yes just update the image and pdf path
      if (publishedEditionId)
        pageCheck = await this.PageModel.findOne({
          pageNumber,
          publishedEditionId,
        });
      else if (publishedMagazineId)
        pageCheck = await this.PageModel.findOne({
          pageNumber,
          publishedMagazineId,
        });

      // console.log('creating page ', pageCheck);

      if (pageCheck) {
        const updatePageDto = {
          pageId: pageCheck.id,
          name: page.name,
          pdfFile: page.pdfFile,
          publishedDate,
        };
        const pageId = await this.updatePage(
          pageCheck,
          updatePageDto,
          userId,
          existUser.name,
        );

        pageCheck.currentImage.pdf = page.pdfFile;
        pageCheck.name = page.name;
        pageCheck.folderPath = page.folderPath;
        if (process.env.NODE_ENV != 'local') await this.processPage(pageCheck);

        return pageId;
      } else {
        const date = new Date(publishedDate);
        const currentImage = {
          image: null,
          thumbnail: null,
          pdf: pdfFile,
        };
        const newPage = {
          publishedEditionId: publishedEditionId,
          publishedMagazineId: publishedMagazineId,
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
          editionName,
          groupId,
          groupCode,
          magazineId,
          magazineName,
        };

        const page = new this.PageModel(newPage);
        await page.save();

        this.logger.log(`Page with id ${page.id} created`);

        // Audit Trail
        await this.AuditTrailService.checkAndUpdateField(
          'Create',
          'Page',
          userId,
          existUser.name,
          page._id,
          undefined,
          newPage,
        );

        //Add page to the queue to process
        if (process.env.NODE_ENV != 'local') await this.processPage(page);
        return page.id;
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
        `Error while creating page: ${error.message}`,
      );
    }
  }

  async updatePage(
    page,
    { pageId, name, pdfFile, publishedDate },
    userId,
    userName,
  ) {
    try {
      //In file processing utils
      archivePage(page.folderPath, page.name);

      const existPage = await this.PageModel.findById(pageId, {
        'currentImage._id': 0,
      });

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
        { projection: { history: 0 }, new: true },
      );

      //AUDIT TRAIL

      await this.AuditTrailService.checkAndUpdateField(
        'Update',
        'Page',
        userId,
        userName,
        existPage._id,
        existPage,
        newPage['_doc'],
      );

      return newPage.id;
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

  async updateMultiplePages(
    publishedEditionId,
    publishedMagazineId,
    pages: [
      { name: string; folderPath: string; pdfFile: string; pageNo: string },
    ],
    parentType: string,
    editionId: string,
    editionCode: string,
    editionName: string,
    groupId: string,
    groupCode: string,
    groupName: string,
    magazineName: string,
    magazineId: string,
    publishedDate: Date,
    userId: string,
  ) {
    // fetch user
    const existUser = await this.UserService.getUserbyId(userId);

    /**for every page check if it exists, if not create else update */
    pages.map(async (page) => {
      const pageCheck = await this.PageModel.findOne({
        pageNumber: page.pageNo,
        publishedEditionId: publishedEditionId,
      });

      if (!pageCheck) {
        console.log(
          `This page does not exist for published edition ${editionId}`,
        );
        const pageDto = {
          publishedEditionId,
          parentType: parentType,
          name: page.name,
          editionId: editionId,
          editionCode: editionCode,
          editionName: editionName,
          groupId: groupId,
          groupCode: groupCode,
          groupName: groupName,
          pageNumber: page.pageNo,
          category: 'unknown',
          isJacket: false,
          publishedDate: publishedDate,
          pdfFile: page.pdfFile,
          imageFile: null,
          folderPath: page.folderPath,
        };

        await this.createPage(pageDto, userId);
      } else {
        // console.log(`This page exists for published edition ${editionId}`);
        const updatePageDto = {
          pageId: pageCheck.id,
          name: page.name,
          pdfFile: page.pdfFile,
          publishedDate,
        };

        await this.updatePage(pageCheck, updatePageDto, userId, existUser.name);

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
        deleteFile(
          process.env.SSH_SERVER_IMAGE_PATH +
            page.currentImage.image.toString(),
        );
        deleteFile(
          process.env.SSH_SERVER_IMAGE_PATH +
            page.currentImage.thumbnail.toString(),
        );
      }
      await this.PageModel.deleteMany({ publishedEditionId });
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

  checkDate(date: Date): boolean {
    const changeDateUrl = process.env.CHANGE_DATE_URL || '2023-11-13';

    return isBefore(date, parseISO(changeDateUrl));
  }

  async cropImage(page, x, y, width, height) {
    let imageDirectory: string = process.env.SSH_SERVER_IMAGE_PATH;
    if (this.checkDate(page.publishedDate)) {
      imageDirectory = process.env.CDN_URL_2;
    }

    console.log(this.checkDate(page.publishedDate));

    const inputImagePath = imageDirectory + page.currentImage.image;
    const outputClipPath = process.env.SSH_SERVER_CLIP_PATH + page.folderPath;
    ensureDirectoryPath(outputClipPath);

    const clipName = page.name + generateFileNameWithTimestamp() + '.jpg';

    const command = `convert ${inputImagePath} -crop ${width}x${height}+${x}+${y} ${
      outputClipPath + clipName
    }`;
    const { stdout, stderr } = await exec(command);
    return clipName;
  }

  async createClip(clipDto: createClipDto, userId, images?: string[]) {
    const {
      pageId,
      folderPath,
      type,
      coordinates,
      video,
      link,
      image,
      isCrop,
    } = clipDto;
    try {
      const page = await this.getPageById(pageId);
      if (!page) throw new NotFoundException(`Page ${pageId} not found`);

      let clipPath, imageObj;

      //CROP CLIPPING
      if (isCrop || type === ClipType.CROPCLIP) {
        const clipName = await this.cropImage(
          page,
          coordinates.x,
          coordinates.y,
          coordinates.width,
          coordinates.height,
        );

        clipPath =
          process.env.NODE_ENV === 'local' ? 'test' : folderPath + clipName;
      }
      //MARKED CLIPPING
      if (type === ClipType.MARKEDCLIP) {
        if (image && images.length == 0)
          throw new BadRequestException('No images found');
        else if (image && images.length > 0) {
          imageObj = {
            path: images,
            coordinates: image.coordinates,
            altText: image.altText,
          };
        }
      }

      const createdClip = new this.ClipModel({
        pageId,
        type,
        isCrop,
        path: clipPath,
        folderPath,
        coordinates,
        video,
        link,
        images: imageObj,
        createdBy: userId,
      });
      return createdClip.save();
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while creating new clip  : ${error}`,
      );
    }
  }

  async cropClip(clipDto: cropClipDto) {
    const { pageId, folderPath, type, coordinates } = clipDto;
    try {
      const page = await this.getPageById(pageId);
      return this.cropImage(
        page,
        coordinates.x,
        coordinates.y,
        coordinates.width,
        coordinates.height,
      )
        .then(async (clipName) => {
          const createdClip = new this.ClipModel({
            pageId,
            type,
            path: folderPath + clipName,
            folderPath,
            coordinates,
          });
          return await createdClip.save();
        })
        .catch((error) => error);
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while creating new clip  : ${error}`,
      );
    }
  }
}
