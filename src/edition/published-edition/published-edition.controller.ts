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
  } from '@nestjs/common';import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { GetCurrentUser, Public } from 'src/auth/common/decorators';
import { Roles } from 'src/auth/common/decorators/roles.decorator';
import { PublishedEditionService } from './published-edition.service';

@Controller('published-editions')
export class PublishedEditionController {

    constructor(private readonly PublishedEditionService: PublishedEditionService){}


    @Public()
    @Get()
    getPublishedEditions(@Query() query: any) {
      return this.PublishedEditionService.getPublishedEditions(query);
    }

    @Public()
    @Get('grouped')
    getPublishedEditionsByGroup(@Query() query) {
      const { date } = query;
      return this.PublishedEditionService.getPublishedEditionsByGroupWithPages(date);
    }

    @Public()
    @Get('grouped/:id')
    getPublishedEditionByGroupIdWithPages(
      @Query() query,
      @Param('id') id: string,
    ) {
      const { date } = query;
      return this.PublishedEditionService.getPublishedEditionByGroupIdWithPages(id, date);
    }

    // @Public()
    // @Get(':id')
    // getPublishedEditionById(@Param('id') id: string) {
    //   return this.PublishedEditionService.getPublishedEditionById(id);
    // }
  

  /************************************POST REQUESTS*************************************************/

  @Roles()
  @Post()
  createPublishedEdition(
    @Body() publishedEdition: any,
    @GetCurrentUser() user: any,
  ) {
    return this.PublishedEditionService.createPublishedEdition(
      publishedEdition,
      user.sub,
    );
  }
  /************************************UPDATE REQUESTS*************************************************/

  @Roles()
  @Put(':id')
  @UseInterceptors(
    FileInterceptor('pages', {
      storage: diskStorage({
        destination: function (req, file, cb) {
          cb(null, `./${process.env.E_PAPER_ZIP_HOME}`);
        },
        filename: (req, file, cb) => {
          cb(null, `${file.originalname}`);
        },
      }),
    }),
  )
  updatePublishedEdtions(
    @UploadedFile() file: Express.Multer.File | null,
    @Body() publishedEdition: any,
    @Param('id') id: string,
    @GetCurrentUser() user: any,
  ) {
    return this.PublishedEditionService.updatePublishedEdition(
      id,
      publishedEdition,
      user.sub,
    );
  }
  /************************************DELETE REQUESTS*************************************************/

  @Roles()
  @Delete('/published/:id')
  deletePublishedEdition(@Param('id') id: string, @GetCurrentUser() user: any) {
    console.log('trying to delete')
    this.PublishedEditionService.deletePublishedEdition(id, user.sub);
  }

/*****************************************************************************************8 */

  @Roles()
  @HttpCode(HttpStatus.OK)
  @Post('uploadChunks')
  async uploadChunks(@Req() req: Request, @Query() query: any) {
    console.log('uploadChunks')
    return await this.PublishedEditionService.uploadChunks(query, req);
  }

  @Roles()
  @HttpCode(HttpStatus.OK)
  @Post('/uploadComplete')
  UploadComplete(@Query() query: any) {
    const { totalChunks, uuid } = query;
    return this.PublishedEditionService.uploadComplete(totalChunks, uuid);
  }

@Public()
 @Get('migrate')
 migrateOldFiles() {
  return this.PublishedEditionService.migrateOldFiles();
 }






}
