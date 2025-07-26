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
  executeLinuxCommand,
} from 'src/utils/fileProcessing';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
// import { exec } from 'child_process';
import { Clip, ClipType } from 'src/page/clip.schema';
import { endOfDay, isBefore, parseISO, startOfDay } from 'date-fns';
import { AuditTrailService } from 'src/audit-trail/audit-trail.service';
import { UserService } from 'src/auth/user.service';
import { getFilters } from 'src/utils/getFilters';
import { EditionService } from 'src/edition/edition/edition.service';
import { PublishedEdition } from 'src/edition/published-edition/publishedEdition.schema';
import { EditionGroup } from 'src/edition/edition-group/editionGroup.schema';
import mongoose from 'mongoose';
const exec = util.promisify(require('child_process').exec);

@Injectable()
export class PageService {
  private readonly logger = new Logger(PageService.name);

  constructor(
    @InjectModel(Page.name) private PageModel: Model<Page>,
    @InjectModel(Clip.name) private ClipModel: Model<Clip>,
    @InjectModel(EditionGroup.name)
    private EditionGroupModel: Model<EditionGroup>,
    @InjectModel(PublishedEdition.name)
    private PublishedEditionModel: Model<PublishedEdition>,
    @InjectQueue('pdf-to-image') private queue: Queue,
    private readonly AuditTrailService: AuditTrailService,
    private readonly UserService: UserService,
    private readonly EditionService: EditionService,
  ) {}

  /**************************************************************************************** */
  async getPages(query: any): Promise<any> {
    try {
      const filters = getFilters(query);

      if(query.editionId && !mongoose.Types.ObjectId.isValid(query.editionId)){
	      throw new BadRequestException('Invalid editionId');
      }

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
       if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ){
        throw error;
      }else{
      throw new InternalServerErrorException(
        `Error while fetching pages: ${error.message}`,
      );
      }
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
      // ObjectId validation for searchField _id
      if (query.searchField === '_id' && query.search) {
        if (!mongoose.Types.ObjectId.isValid(query.search)) {
          throw new BadRequestException('Invalid ObjectId');
        }
        const exists = await this.ClipModel.exists({ _id: query.search });
        if (!exists) {
          throw new NotFoundException(`Clip with id ${query.search} not found`);
        }
      }

      if (!query || !query.limit) query.limit = 10;
      if (!query || !query.page) query.page = 1;

      const tempQuery = this.ClipModel.find({});
      const total = await this.ClipModel.count();

      const features = new APIFeatures(tempQuery, query)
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
        `Error while fetching clips: ${error.message}`,
      );
    }
  }

  async getClipsByPageId(pageId: string): Promise<any> {
    try {
	if(!mongoose.Types.ObjectId.isValid(pageId)){
        throw new BadRequestException('Invalid pageId');
      }
      const data = await this.ClipModel.find({ pageId, type: 'MarkedClip' });
      const total = await this.ClipModel.count();

      return { results: data.length, total, data };
    } catch (error) {
	if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }else{
      throw new InternalServerErrorException(
        `Error while fetching clips: ${error.message}`,
      );
      }
    }
  }

  async getPagesBySlug(
    date: string,
    slug: string,
    pageNumber: string,
  ): Promise<any> {
    const page = Number(pageNumber);
    try {
      const Edition = await this.EditionService.getEditions({ slug: slug });
      const editionId = Edition.data[0].id;
      console.log('editionId: ', editionId);
      const pagesBySlug = await this.PageModel.find({
        editionId: editionId,
        publishedDate: {
          $gte: startOfDay(new Date(date)),
          $lt: endOfDay(new Date(date)),
        },
        pageNumber: pageNumber,
      });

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
        `Error while fetching page with id ${id} : ${error.message}`,
      );
    }
  }

  async createMultiplePages(
    publishedDate: Date,
    publishingTime: Date,
    parentType: string,
    currentUser: any,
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
    magazineName?: string,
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
            magazineName,
            pageNumber: page.pageNo,
            category: 'unknown',
            isJacket: false,
            publishedDate: publishedDate,
            publishingTime,
            pdfFile: page.pdfFile,
            imageFile: null,
            folderPath: page.folderPath,
          };

          const pageId = await this.createPage(pageDto, currentUser);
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

  // async createMultipleMagazinePages(
  //   publishedMagazineId: string,
  //   pages: [
  //     { name: string; folderPath: string; pdfFile: string; pageNo: string },
  //   ],
  //   parentType: string,
  //   MagazineId: string,
  //   MagazineName: string,
  //   dateObj: Date,
  //   userId: string,
  // ) {
  //   try {
  //     // console.log("creating multiple pages", pages)
  //     return Promise.all(
  //       pages.map(async (page) => {
  //         const pageDto = {
  //           parentType: parentType,
  //           name: page.name,
  //           MagazineId,
  //           publishedMagazineId,
  //           MagazineName,
  //           pageNumber: page.pageNo,
  //           category: 'unknown',
  //           isJacket: false,
  //           publishedDate: dateObj,
  //           publishingTime,
  //           pdfFile: page.pdfFile,
  //           imageFile: null,
  //           folderPath: page.folderPath,
  //         };

  //         const pageId = await this.createPage(pageDto, userId);
  //         return pageId;
  //       }),
  //     );
  //   } catch (error) {
  //     if (
  //       error instanceof ConflictException ||
  //       error instanceof BadRequestException ||
  //       error instanceof NotFoundException
  //     ) {
  //       throw error;
  //     }
  //     throw new InternalServerErrorException(
  //       `Error while creating page: ${error.message}`,
  //     );
  //   }
  // }
  async createPage(page: createPageDto, currentUser: any) {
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
      publishingTime,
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
      const userId = currentUser.sub,
        userName = currentUser.name;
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
        const updatedPublishedEdition =
          await this.PublishedEditionModel.findOneAndUpdate(
            { _id: publishedEditionId },
            { $inc: { processedPages: -1 } },
          );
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
          userName,
        );

        pageCheck.currentImage.pdf = page.pdfFile;
        pageCheck.name = page.name;
        pageCheck.folderPath = page.folderPath;
        await this.processPage(pageCheck);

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
          publishingTime,
          folderPath,
          currentImage,
          history: [],
          status: 'unprocessed',
          editionId,
          editionCode,
          editionName,
          groupId,
          groupCode,
          groupName,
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
          userName,
          page._id,
          undefined,
          newPage,
        );

        //Add page to the queue to process
        await this.processPage(page);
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
      console.log('updating page...');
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

  async pageProcessed(pageId, publishedEditionId, image, thumbnail) {
    try {
      const page = await this.getPageById(pageId);
      const updatedPage = await this.PageModel.findOneAndUpdate(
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

      const updatedPublishedEdition =
        await this.PublishedEditionModel.findOneAndUpdate(
          { _id: publishedEditionId },
          { $inc: { processedPages: 1 } },
        );
      return updatedPage;
    } catch (error) {
      this.logger.log(`error in page serice : ${error}`);
    }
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

  async deletePageById(pageId: string) {
    try {
      const page = await this.PageModel.findById(pageId);
      if (!page) {
        throw new NotFoundException(`Page not found`);
      }
      archivePage(page.folderPath, page.name);
      await this.PageModel.deleteOne({ _id: pageId });
      return { data: null, message: 'Page deleted successfully' };
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Error while deleting page with id ${pageId} : ${error.message}`,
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
    await this.queue.add(
      {
        inputPdfPath,
        outputImagePath,
        outputImageThumbnailPath,
        page,
      },
      { removeOnComplete: true },
    );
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
    return new Promise(async (resolve, reject) => {
      try {
        let imageDirectory: string = process.env.SSH_SERVER_IMAGE_PATH;
        if (this.checkDate(page.publishedDate)) {
          imageDirectory = process.env.CDN_URL_2;
        }
        const inputImagePath = imageDirectory + page.currentImage.image;
        const outputClipPath =
          process.env.SSH_SERVER_CLIP_PATH + page.folderPath;
        ensureDirectoryPath(outputClipPath);

        const clipName = page.name + generateFileNameWithTimestamp() + '.jpg';

        let command = `convert ${inputImagePath} -crop ${width}x${height}+${x}+${y} ${
          outputClipPath + clipName
        }`;

        if (process.env.NODE_ENV === 'local') command = 'wsl ' + command;
        const { stdout, stderr } = await exec(command);
        resolve(clipName);
      } catch (error) {
        reject(error);
      }
    });
  }

  async addLogoAndQRToCroppedClip(page: PageDocument, clip) {
    try {
      // Determine image directory based on environment and date check
      let imageDirectory = process.env.SSH_SERVER_CLIP_PATH;
      if (
        this.checkDate(page.publishedDate) &&
        process.env.NODE_ENV !== 'local'
      ) {
        imageDirectory = process.env.CDN_URL_2;
      }

      // Set input and output paths
      const inputImagePath = `${imageDirectory}${clip.path}`;
      const outputClipPath = `${imageDirectory}${clip.path}`;

      // Helper function to capitalize words
      const capitalizeWords = (str) => {
        return str.replace(/\b\w/g, (char) => char.toUpperCase());
      };

      // Prepare information for QR code and annotations
      let {
        editionName,
        groupName,
        magazineName,
        publishedDate,
        pageNumber,
        parentType,
        name,
        id,
      } = page;
      editionName = editionName ? editionName.toLowerCase() : null;
      groupName = groupName ? groupName.toLowerCase() : null;
      magazineName = magazineName ? magazineName.toLowerCase() : null;

      const date_form1 = publishedDate.toISOString().split('T')[0];
      const date_form2 = publishedDate.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });

      const page_url =
        parentType === 'Magazine'
          ? `${process.env.CONSUMER_SITE_URL}${magazineName}/${date_form1}/${pageNumber}`
          : `${process.env.CONSUMER_SITE_URL}${groupName}/${editionName}/${date_form1}/${pageNumber}`;

      const clip_url = `${process.env.CONSUMER_SITE_URL}clip/${id}`;
      ensureDirectoryPath(process.env.SSH_SERVER_QR_PATH);
      const qr_path = `${process.env.SSH_SERVER_QR_PATH}${name}_qr.png`;

      // Capitalize words in edition, editionGroup, and magazineName
      const editionCaption =
        parentType === 'Magazine'
          ? `${date_form2}\n${capitalizeWords(magazineName)}\n${clip_url}`
          : `${date_form2}\n${capitalizeWords(editionName)}\n${clip_url}`;

      // Build the command for qrencode and convert
      const command = `qrencode -o ${qr_path} -s 10 '${page_url}' && convert '${inputImagePath}' -background white -gravity south -splice 0x60 \
        \\( ${qr_path} -resize 70x \\) -gravity southeast -geometry +5+0 -composite \
        \\( ${process.env.PK_LOGO_PATH} -resize 50x30 \\) -gravity southwest -geometry +5+20 -composite \
        -gravity southwest -geometry +5+0 -size 600x200 -font DejaVu-Sans-Mono-Bold -pointsize 8 -fill black \
        -annotate +65+15 '${editionCaption}' "${outputClipPath}"`;

      // --- DEBUG LOGGING START (ONLY FOR TODAY) ---
      const today = new Date().toDateString();
      const isDebugDay = today === 'Sat Jul 26 2025' || today === 'Sun Jul 27 2025'; // Change this date as needed
      
      if (isDebugDay) {
        console.log('[START addLogoAndQRToCroppedClip]', {
          inputImagePath,
          outputClipPath,
          qr_path,
          page_url,
          clip_url,
          editionCaption,
          PK_LOGO_PATH: process.env.PK_LOGO_PATH,
          command,
          pageId: page.id,
          clipId: clip.id,
          publishedDate: publishedDate,
          editionName,
          groupName,
          magazineName,
          pageNumber,
          parentType,
          name,
        });
      }
      // --- DEBUG LOGGING END ---

      // Execute the command
      try {
        const { stdout, stderr } = await exec(command);
        if (isDebugDay) {
          console.log('[SUCCESS addLogoAndQRToCroppedClip]', {
            inputImagePath,
            outputClipPath,
            qr_path,
            page_url,
            clip_url,
            editionCaption,
            command,
            stdout,
            stderr,
            pageId: page.id,
            clipId: clip.id,
          });
        }
      } catch (execError) {
        if (isDebugDay) {
          console.error('[ERROR addLogoAndQRToCroppedClip]', {
            inputImagePath,
            outputClipPath,
            qr_path,
            page_url,
            clip_url,
            editionCaption,
            command,
            error: execError,
            pageId: page.id,
            clipId: clip.id,
          });
        }
        throw execError;
      }

      return clip;
    } catch (error) {
      console.error('Error adding logo, QR, or text to the clip', error);
      throw error;
    }
  }

  async createClip(clipDto: createClipDto, currentUserId, images?: string[]) {
    const {
      pageId,
      folderPath,
      type,
      coordinates,
      video,
      link,
      image,
      isCrop,
      userId,
      guestId,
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
        userId,
        guestId,
        createdBy: currentUserId,
      });
      return createdClip.save();
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while creating new clip  : ${error}`,
      );
    }
  }

  async cropClip(clipDto: cropClipDto) {
    const { pageId, folderPath, type, coordinates, userId, guestId } = clipDto;
    try {
      const page = await this.PageModel.findOne({ _id: pageId });
      if (!page) {
        throw new NotFoundException('Page not found');
      }
      const clipName = await this.cropImage(
        page,
        coordinates.x,
        coordinates.y,
        coordinates.width,
        coordinates.height,
      );
      console.log('Cropped Clip Created Successfully', clipName);

      const Clip = new this.ClipModel({
        pageId,
        userId,
        guestId,
        type,
        path: folderPath + clipName,
        folderPath,
        coordinates,
      });
      const newClip = await Clip.save();
      await this.addLogoAndQRToCroppedClip(page, newClip);
      // return newClip;
      return {
        data: { clip: newClip, page: page },
        message: 'clip created successfully',
      };

      // return this.cropImage(
      //   page,
      //   coordinates.x,
      //   coordinates.y,
      //   coordinates.width,
      //   coordinates.height,
      // )
      //   .then(async (clipName) => {
      //     const createdClip = new this.ClipModel({
      //       pageId,
      //       type,
      //       path: folderPath + clipName,
      //       folderPath,
      //       coordinates,
      //     });
      //     createdClip.save()
      //     .then((clip)=>{
      //       return this.addLogoAndQRToCroppedClip(page,clip)
      //       .then((clip)=>{
      //         return clip
      //       })
      //     })
      //     .catch((error)=>error)

      //     // return { data: {clip : await createdClip.save(), page : page}, message: 'Crop clip created successfully' };
      //   })
      //   .catch((error) => error);
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while creating new clip, ${error}`,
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

  async addGroupNameToPages() {
    try {
      const editionGroups = await this.EditionGroupModel.find();
      editionGroups.map(async (editionGroup) => {
        const groupCode = editionGroup.code;
        const pagesToUpdate = await this.PageModel.updateMany(
          { groupCode: groupCode, groupName: { $exists: false } },
          { $set: { groupName: editionGroup.name } },
        );
        console.log(
          `Updated ${pagesToUpdate.modifiedCount} documents with groupName for groupCode: ${groupCode}`,
        );
      });
    } catch (error) {
      console.error(error);
    }
  }
}
/***
 * 
qrencode -o qr_code.png -s 10 'https://epaperdev.prabhatkhabar.com/ranchi/ranchi-city/2024-01-30/1' && \
convert cropped_page.jpg -background white -gravity south -splice 0x60 \
\( pk_logo.svg -resize 50x30 \) -gravity southwest -geometry +5+20 -composite \
\( qr_code.png -resize 60x \) -gravity southeast -geometry +5+0 -composite \
-gravity southwest -geometry +5+0 -size 600x200 -font DejaVu-Sans-Mono-Bold -pointsize 8 -fill black \
-annotate +65+15 'Tue 30 January 2024\nRanchi City\nhttps://epcdndev.astconsulting.in/clip/2023/11/11/pat/ptn/01/06195820240130105116.jpg' with_logo_qr_and_text.jpg
 */
