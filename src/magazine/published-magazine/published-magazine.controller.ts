import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  Query,
  HttpCode,
  HttpStatus,
  Req,
} from '@nestjs/common';
import { PublishedMagazineService } from './published-magazine.service';
import { GetCurrentUser, Public } from 'src/auth/common/decorators';
import {
  createPublishedMagazineDto,
  updatePublishedMagazineDto,
} from '../magazine/magazine.dto';
import { Roles } from 'src/auth/common/decorators/roles.decorator';
import { PublishedEditionService } from 'src/edition/published-edition/published-edition.service';

@Controller('published-magazines')
export class PublishedMagazineController {
  constructor(
    private readonly PublishedMagazineService: PublishedMagazineService,
    private readonly PublishedEditionService: PublishedEditionService,
  ) {}

  @Public()
  @Get()
  getPublishedMagazine(@Query() query: any) {
    return this.PublishedMagazineService.getPublishedMagazine(query);
  }

  @Public()
  @Get('by-year')
  async getPublishedEditionsByYear(@Query() query: any) {
    console.log('by year', query);
    return this.PublishedMagazineService.getPublishedMagazinesByYear(
      query.year,
    );
  }

  @Public()
  @Get('availableDates')
  getAvailablePublishedDates(
    @Query() query: { date: string; slug?: string; magazineId: string },
  ) {
    const { date, slug, magazineId } = query;
    return this.PublishedMagazineService.availablePublishedDates(
      date,
      slug,
      magazineId,
    );
  }

  @Public()
  @Get('/slug/:slug/date/:date')
  getPublishedMagazineWithPagesByDate(
    @Param() params: { slug: string; date: string },
  ) {
    const { slug, date } = params;
    return this.PublishedMagazineService.getPublishedMagazineWithPagesByDate(
      slug,
      date,
    );
  }

  @Roles()
  @Get('zip/:magazineId/date/:date')
  getPublishedMagazineZipFile(
    @Param() params: { magazineId: string; date: string },
  ) {
    const { magazineId, date } = params;
    return this.PublishedMagazineService.getPublishedMagazineZipFile(
      magazineId,
      date,
    );
  }

  @Roles()
  @HttpCode(HttpStatus.OK)
  @Post('uploadChunks')
  async uploadChunks(@Req() req: Request, @Query() query: any) {
    return await this.PublishedEditionService.uploadChunks(query, req);
  }

  @Roles()
  @HttpCode(HttpStatus.OK)
  @Post('uploadComplete')
  UploadComplete(@Query() query: any) {
    const { totalChunks, uuid } = query;
    return this.PublishedEditionService.uploadComplete(totalChunks, uuid);
  }

  @Post()
  createPublishedMagazine(
    @Body() magazineDto: createPublishedMagazineDto,
    @GetCurrentUser() user: any,
  ) {
    return this.PublishedMagazineService.createPublishedMagazine(
      magazineDto,
      user,
    );
  }

  @Put(':id')
  updatePublishedMagazine(
    @Param('id') id: string,
    @Body() magazineDto: updatePublishedMagazineDto,
    @GetCurrentUser() user: any,
  ) {
    return this.PublishedMagazineService.updatePublishedMagazine(
      id,
      magazineDto,
      user,
    );
  }

  @Delete(':id')
  deletePublishedMagazine(
    @Param('id') id: string,
    @GetCurrentUser() user: any,
  ) {
    return this.PublishedMagazineService.deletePublishedMagazine(id, user);
  }
}
