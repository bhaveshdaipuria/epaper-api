import {
  Controller,
  Body,
  Get,
  Post,
  Res,
  Req,
  Delete,
  Put,
  Param,
  Query,
  UploadedFile,
  UseInterceptors,
  ParseFilePipeBuilder,
  HttpStatus,
  HttpCode,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { GetCurrentUser, Public } from 'src/auth/common/decorators';
import { Roles } from 'src/auth/common/decorators/roles.decorator';
import { PublishedEditionService } from './published-edition.service';
import { EditionPermissionInterceptor } from 'src/middleware/edition-permission.interceptor';
import { createPublishedEditionDto } from '../edition/edition.dto';
import { BadRequestException } from '@nestjs/common';
import { RequireParamsPipe } from 'src/utils/required-params.pipe';

@Controller('published-editions')
export class PublishedEditionController {
  constructor(
    private readonly PublishedEditionService: PublishedEditionService,
  ) {}

  @Public()
  @Get()
  getPublishedEditions(@Query() query: any) {
    return this.PublishedEditionService.getPublishedEditions(query);
  }

  @Get('user')
  getPublishedEditionsByUserPermission(
    @Query() query: any,
    @GetCurrentUser() user: any,
  ) {
    return this.PublishedEditionService.getPublishedEditionsByUserPermission(
      query,
      user,
    );
  }

  @Public()
  @Get('availableDates')
  getAvailablePublishedDates(
    @Query() query: { date: string; slug?: string; editionId?: string },
  ) {
    const { date, slug, editionId } = query;
    return this.PublishedEditionService.availablePublishedDates(
      date,
      slug,
      editionId,
    );
  }

  @Public()
  @Get('by-year')
  async getPublishedEditionsByYear(@Query() query: any) {
    console.log('by year', query);
    return this.PublishedEditionService.getPublishedEditionsByYear(query);
  }

  @Public()
  @Get('/slug/:slug/date/:date')
  getPublishedEditionByDateWithPages(
    @Param(new RequireParamsPipe(['date', 'slug'])) params: { date: string; slug: string },
  ) {
    return this.PublishedEditionService.getPublishedEditionByDateWithPages(
      params.date,
      params.slug,
    );
  }

  @Public()
  @Get('grouped')
  getPublishedEditionsByGroup(@Query() query) {
    const { date } = query;
    return this.PublishedEditionService.getPublishedEditionsByGroupWithPages(
      date,
    );
  }

  @Public()
  @Get('grouped/:slug')
  getPublishedEditionByGroupSlugWithPages(
    @Query() query,
    @Param('slug') id: string,
  ) {
    const { date } = query;
    return this.PublishedEditionService.getPublishedEditionByGroupSlugWithPages(
      id,
      date,
    );
  }

  @Get('zip/:editionId/date/:date')
  getPublishedEditionZipFile(
    @Param() params: { editionId: string; date: string },
  ) {
    const { editionId, date } = params;
    return this.PublishedEditionService.getPublishedEditionZipFile(
      editionId,
      date,
    );
  }

  @Public()
  @Get(':id')
  getPublishedEditionById(@Param('id') id: string) {
    return this.PublishedEditionService.getPublishedEditionById(id);
  }

  /************************************POST REQUESTS*************************************************/

  @Roles()
  @UseInterceptors(EditionPermissionInterceptor)
  @Post()
  async createPublishedEdition(
    @Body() publishedEdition: any,
    @GetCurrentUser() user: any,
  ) {
    const result = await this.PublishedEditionService.createPublishedEdition(
      publishedEdition,
      user,
    );
    return result;
  }
  /************************************UPDATE REQUESTS*************************************************/
  @Roles()
  @Put(':id')
  updatePublishedEdtions(
    @Body() publishedEdition: any,
    @Param('id') id: string,
    @GetCurrentUser() user: any,
  ) {
    return this.PublishedEditionService.updatePublishedEdition(
      id,
      publishedEdition,
      user,
    );
  }
  /************************************DELETE REQUESTS*************************************************/

  @Roles()
  @UseInterceptors(EditionPermissionInterceptor)
  @Delete('/published/:id')
  deletePublishedEdition(@Param('id') id: string, @GetCurrentUser() user: any) {
    this.PublishedEditionService.deletePublishedEdition(id, user);
  }

  /************************************UPLOAD REQUESTS************************************************ */
  @Roles()
  @HttpCode(HttpStatus.OK)
  @Post('uploadChunks')
  async uploadChunks(@Req() req: Request, @Query() query: any) {
    return await this.PublishedEditionService.uploadChunks(query, req);
  }

  @Roles()
  @HttpCode(HttpStatus.OK)
  @Post('/uploadComplete')
  UploadComplete(@Query() query: any) {
    const { totalChunks, uuid } = query;
    return this.PublishedEditionService.uploadComplete(totalChunks, uuid);
  }
}
