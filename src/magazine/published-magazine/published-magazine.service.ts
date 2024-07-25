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
import mongoose, { Model } from 'mongoose';
import {
  PublishedMagazine,
  PublishedMagazineDocument,
} from './publishedMagazine.schema';
import { PageService } from 'src/page/page.service';
import { UserService } from 'src/auth/user.service';
import { APIFeatures } from 'src/utils/apiFeatures';
import {
  createPublishedMagazineDto,
  updatePublishedMagazineDto,
} from '../magazine/magazine.dto';
import { MagazineService } from '../magazine/magazine.service';
import {
  extractZipAndSavePdfs,
  getDate,
  renameZipFile,
} from 'src/utils/fileProcessing';
import { ZipFile } from 'src/file-processing/zipFile.schema';

const { pipeline } = require('stream');
import { AuditTrailService } from 'src/audit-trail/audit-trail.service';
import { endOfDay, startOfDay } from 'date-fns';
import { getFilters } from 'src/utils/getFilters';
import { Page } from 'src/page/page.schema';
import { getStartAndEndOfDay } from 'src/utils/dateProcessing';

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
    private readonly AuditTrailService: AuditTrailService,
    @InjectModel(Page.name) private PageModel: Model<Page>,
  ) {}

  async availablePublishedDates(
    month: string,
    slug: string = '',
    magazineId: string = '',
  ): Promise<any> {
    const today = month ? new Date(month) : new Date();
    today.setUTCHours(0, 0, 0, 0);

    const currYear = today.getFullYear();
    const currMonth = today.getMonth() + 1;

    const currMonthFirstDay = `${currYear}-${currMonth}-01`;

    let nextYear, nextMonth;
    if (currMonth === 12) {
      // If the current month is December, set nextYear to the next year and nextMonth to 1 (January)
      nextYear = currYear + 1;
      nextMonth = 1;
    } else {
      // Otherwise, increment the nextMonth normally
      nextYear = currYear;
      nextMonth = currMonth + 1;
    }

    const nextMonthFirstDay = `${nextYear}-${nextMonth}-01`;

    const firstDayOfMonth = new Date(currMonthFirstDay);
    const firstDayOfNextMonth = new Date(nextMonthFirstDay);

    firstDayOfMonth.setUTCHours(0, 0, 0, 0);
    firstDayOfNextMonth.setUTCHours(0, 0, 0, 0);

    const filters = {};
    if (slug.length > 0) {
      filters['slug'] = slug;
    }
    if (magazineId.length > 0) {
      filters['magazineId'] = new mongoose.Types.ObjectId(magazineId);
    }

    const distinctDates = await this.PublishedMagazineModel.find({
      publishedDate: {
        $gte: firstDayOfMonth,
        $lt: firstDayOfNextMonth,
      },
      ...filters,
    })
      .distinct('publishedDate')
      .exec();

    const sortedDistinctDates = distinctDates.sort(
      (a, b) => b.getTime() - a.getTime(),
    );

    return { data: sortedDistinctDates };
  }

  async getPublishedMagazine(query: any): Promise<any> {
    try {
      const filters = getFilters(query);
      const tempQuery = this.PublishedMagazineModel.find({});
      const total = await this.PublishedMagazineModel.count(filters);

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

  async getPublishedMagazineWithPagesByDate(
    slug: string,
    date: string,
  ): Promise<any> {
    try {
      const startDate = startOfDay(new Date(date));
      const endDate = endOfDay(new Date(date));

      const publishedMagazine = await this.PublishedMagazineModel.findOne({
        publishedDate: {
          $gte: startDate,
          $lte: endDate,
        },
        $or: [
          { publishingTime: { $lte: new Date().toISOString() } },
          { publishingTime: { $exists: false } },
          { publishingTime: { $not: { $type: 'date' } } },
        ],
        slug,
      }).select('name publishedDate slug');

      const pages = await this.PageModel.find({
        parentType: 'Magazine',
        publishedMagazineId: publishedMagazine?.id,
      }).select('_id name pageNumber currentImage folderPath');

      let resData = null;

      if (publishedMagazine) {
        resData = {
          _id: publishedMagazine._id,
          name: publishedMagazine.name,
          publishedDate: publishedMagazine.publishedDate,
          slug: publishedMagazine.slug,
          pages,
        };
      }

      return { data: resData };
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching published magazines : ${error.message}`,
      );
    }
  }

  async getPublishedMagazineZipFile(magazineId: string, publishedDate: string) {
    try {
      const dateObj = new Date(publishedDate);
      const { startOfDay, endOfDay } = getStartAndEndOfDay(dateObj);

      const zipFile = await this.ZipFileModel.findOne({
        magazineId,
        publishedDate: {
          $gte: startOfDay,
          $lt: endOfDay,
        },
      })
        .sort({ _id: -1 })
        .limit(1)
        .select('path');

      return { data: zipFile, message: 'Zip file fetched successfully.' };
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }

      throw new InternalServerErrorException(
        `Error while fetching zip file for published magazine with id ${magazineId}: ${error.message}`,
      );
    }
  }

  async createPublishedMagazine(magazineDto: createPublishedMagazineDto, user) {
    const { magazineId, noOfPages, publishedDate, publishingTime, UUID } =
      magazineDto;

    try {
      console.log('published date chosen is ', publishedDate);
      const publishingTimeDate = new Date(publishingTime);

      //get date object
      const dateObj = new Date(publishedDate);
      const { day, month, year } = getDate(dateObj);
      const { startOfDay, endOfDay } = getStartAndEndOfDay(publishedDate);
      const magazinePublished = await this.PublishedMagazineModel.findOne({
        magazineId,
        publishedDate: {
          $gte: startOfDay,
          $lt: endOfDay,
        },
      });

      if (magazinePublished !== null) {
        console.log(
          `This magazine has been published for date ${publishedDate}`,
        );

        return this.updatePublishedMagazine(
          magazinePublished.id,
          {
            noOfPages,
            name: magazinePublished.name,
            publishedDate,
            publishingTime: publishingTimeDate,
            uuid: UUID,
          },
          user,
        );
      } else {
        console.log(
          `This magazine has not been published for the date ${publishedDate}`,
        );
        const uuid = UUID;
        let pageCheck = true;
        //validate magazine Id
        const Magazine = await this.MagazineService.getMagazineById(magazineId);

        const zipPath = renameZipFile(
          uuid,
          null,
          null,
          new Date(publishedDate),
          Magazine.name.toString(),
        );

        //save zip file in database
        const newZipFile = new this.ZipFileModel({
          name: uuid + '.zip',
          path: zipPath.split(process.env.SSH_SERVER_ZIP_PATH)[1],
          createdBy: { userId: user.sub, userName: user.name },
          status: 'pending',
          magazineId: magazineId,
          magazineName: Magazine.name,
          slug: Magazine.slug,
          publishedDate,
        });
        const zipFile = await newZipFile.save();

        const pdfFilePaths = await extractZipAndSavePdfs(
          zipFile,
          null,
          null,
          dateObj,
          Magazine.name.toString(),
        );

        if (pdfFilePaths.length != noOfPages) {
          // throw new BadRequestException("Inconsistent Page Count")
          pageCheck = false;
        }

        const newPublishedMagazine = {
          magazineId,
          magazineName: Magazine.name,
          name: `${Magazine.name}_${month}_${day}_${year}`,
          noOfPages,
          processedPages: pdfFilePaths.length,
          publishedDate,
          publishingTime,
          slug: Magazine.slug,
          createdBy: { userId: user.sub, userName: user.name },
          updatedBy: { userId: user.sub, userName: user.name },
        };
        const publishedMagazine = new this.PublishedMagazineModel(
          newPublishedMagazine,
        );
        await publishedMagazine.save();

        // Audit Trail
        await this.AuditTrailService.checkAndUpdateField(
          'Create',
          'PublishedMagazine',
          user.sub,
          user.name,
          publishedMagazine._id,
          undefined,
          newPublishedMagazine,
        );

        const pageIds = await this.PageService.createMultiplePages(
          dateObj,
          publishingTimeDate,
          'Magazine',
          user,
          pdfFilePaths,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          publishedMagazine.id,
          Magazine.id,
          Magazine.name.toString(),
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
        `Error while creating new magazine  : ${error.message}`,
      );
    }
  }

  async updatePublishedMagazine(
    id: string,
    magazineDto: any,
    currentUser: any,
  ) {
    try {
      const userId = currentUser.sub,
        userName = currentUser.name;
      const { name, noOfPages, publishedDate, publishingTime, uuid } =
        magazineDto;
      let pageCheck = true;
      //fetch group to update and throw error if not found
      let publishedMagazine = await this.getPublishedMagazineById(id);
      const Magazine = await this.MagazineService.getMagazineById(
        publishedMagazine.magazineId.toString(),
      );
      const dateObj = publishedDate
        ? new Date(publishedDate)
        : new Date(publishedMagazine.publishedDate);

      let pageIds;
      if (uuid) {
        const zipPath = renameZipFile(
          uuid,
          null,
          null,
          new Date(publishedDate),
          Magazine.name.toString(),
        );

        //save zip file in database
        const newZipFile = new this.ZipFileModel({
          name: uuid + '.zip',
          path: zipPath.split(process.env.SSH_SERVER_ZIP_PATH)[1],
          createdBy: { userId: currentUser.sub, userName: currentUser.name },
          status: 'pending',
          magazineId: Magazine.id,
          magazineName: Magazine.name,
          slug: Magazine.slug,
          publishedDate,
        });
        const zipFile = await newZipFile.save();

        /**
         * this will get me {name, pdfPath, pageNumber}
         * I can update the page numers or create if they don't exist
         */
        const pdfFilePaths = await extractZipAndSavePdfs(
          zipFile,
          null,
          null,
          dateObj,
          Magazine.name.toString(),
        );

        if (pdfFilePaths.length != noOfPages) {
          pageCheck = false;
        }

        pageIds = await this.PageService.createMultiplePages(
          dateObj,
          publishingTime,
          'Magazine',
          currentUser,
          pdfFilePaths,
          null,
          null,
          null,
          null,
          null,
          null,
          null,
          publishedMagazine.id,
          Magazine.id,
          Magazine.name.toString(),
        );
      }

      const publishedMagazineFields = {
        magazineId: publishedMagazine.magazineId,
        magazineName: publishedMagazine.magazineName,
        name: name ? name : publishedMagazine.name,
        noOfPages: noOfPages ? noOfPages : publishedMagazine.noOfPages,
        processedPages: pageIds.length,
        publishedDate: dateObj,
        publishingTime,
        slug: publishedMagazine.slug,
        updatedBy: { userId, userName },
      };

      publishedMagazine = await this.PublishedMagazineModel.findOneAndUpdate(
        { _id: id },
        { $set: publishedMagazineFields },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );
      this.logger.log(`Published Edition with id : ${id} updated`);

      //AUDIT TRAIL

      await this.AuditTrailService.checkAndUpdateField(
        'Update',
        'PublishedMagazine',
        userId,
        userName,
        publishedMagazine._id,
        publishedMagazine,
        publishedMagazineFields,
      );
      return {
        data: publishedMagazine,
        message: pageCheck
          ? 'Edition published successfully'
          : 'warning : Inconistent page count!',
      };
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
        `Error while updating published magazine ${error.message}`,
      );
    }
  }
  async deletePublishedMagazine(id: string, currentUser: any) {
    try {
      const magazinePublished = await this.PublishedMagazineModel.findById(id);
      // Audit Trail
      await this.AuditTrailService.checkAndUpdateField(
        'Delete',
        'PublishedMagazine',
        currentUser.sub,
        currentUser.name,
        magazinePublished._id,
        magazinePublished,
      );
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

  async getPublishedMagazinesByYear(query): Promise<any> {
    try {
      // Extract the year from the query
      const year = query.year;
      const startDate = new Date(`${year}-01-01T00:00:00Z`);
      const endDate = new Date(`${year}-12-31T23:59:59Z`);

      // Remove the year from the query object
      const {
        year: removedYear,
        page = query.page ? query.page : 1,
        limit = query.limit ? query.limit : 10,
        ...remainingQuery
      } = query;

      // Get initial filters from the remaining query
      const filters: any = getFilters(remainingQuery);
      filters.publishedDate = { $gte: startDate, $lte: endDate };

      const total = await this.PublishedMagazineModel.count(filters);

      const skip = (page - 1) * limit;

      const doc = await this.PublishedMagazineModel.find(filters)
        .select('publishedDate magazineName noOfPages slug')
        .skip(skip)
        .limit(limit)
        .exec();

      const magazineNames = [...new Set(doc.map((mg) => mg.magazineName))];

      const groupedMagazines = magazineNames.map((magazineName) => {
        const publishedDates = doc
          .filter((mg) => mg.magazineName === magazineName)
          .map((mg) => ({
            _id: mg._id,
            noOfPages: mg.noOfPages,
            slug: `/${mg.slug.toString()}/${mg.publishedDate.toISOString().split('T')[0]}/`,
            publishedDate: mg.publishedDate,
          }));

        return {
          magazineName,
          publishedDates,
        };
      });

      return {
        results: doc.length,
        total,
        data: groupedMagazines,
        page,
        limit,
      };
    } catch (error) {
      throw new InternalServerErrorException(
        `Error while fetching published magazines: ${error.message}`,
      );
    }
  }
}
