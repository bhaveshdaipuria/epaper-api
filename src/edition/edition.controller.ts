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
import { EditionService } from './edition.service';
import {
  createEditionDto,
  createPublishedEditionDto,
  updateEditionDto,
  updatePublishedEditionDto,
} from './edition.dto';
import { updateEditionGroupDto } from 'src/edition-group/edition-group.dto';
import { GetCurrentUser, Public } from 'src/auth/common/decorators';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { PageService } from 'src/page/page.service';
import { Request, query } from 'express';

import { buildZipFile } from 'src/utils/fileProcessing';
import { Roles } from 'src/auth/common/decorators/roles.decorator';
import { UserRole } from 'src/schemas/user.schema';

@Controller('editions')
export class EditionController {
  constructor(
    private readonly EditionService: EditionService,
    private readonly PageService: PageService,
  ) {}
  /************************************GET REQUESTS*************************************************/
  @Public()
  @Get()
  getEditions(@Query() query: any, @GetCurrentUser() user : any) {
    return this.EditionService.getEditions(query);
  }
  @Public()
  @Get('subEditions')
  getSubEditions(@Query() query: any) {
    return this.EditionService.getSubEditions(query);
  }
  @Public()
  @Get('/grouped')
  getEditionsByGroup() {
    return this.EditionService.getEditionsByGroup();
  }
  @Public()
  @Get('/published')
  getPublishedEditions(@Query() query: any) {
    return this.EditionService.getPublishedEditions(query);
  }

  @Public()
  @Get('/published/grouped')
  getPublishedEditionsByGroup(@Query() query) {
    const { date } = query;
    return this.EditionService.getPublishedEditionsByGroupWithPages(date);
  }

  @Public()
  @Get('/published/grouped/:id')
  getPublishedEditionByGroupIdWithPages(
    @Query() query,
    @Param('id') id: string,
  ) {
    const { date } = query;
    return this.EditionService.getPublishedEditionByGroupIdWithPages(id, date);
  }

  @Public()
  @Get('/:id')
  getEditionById(@Param('id') id: string) {
    return this.EditionService.getEditionById(id);
  }
  @Public()
  @Get('/published/:id')
  getPublishedEditionById(@Param('id') id: string) {
    return this.EditionService.getPublishedEditionById(id);
  }
  /************************************POST REQUESTS*************************************************/

  @Roles(UserRole.SUPERADMIN, UserRole.ADMIN, UserRole.USER)
  @Post()
  createEdition(
    @GetCurrentUser() user: any,
    @Body() EditionDto: createEditionDto,
  ) {
    return this.EditionService.createEdition(EditionDto, user.sub);
  }

  @Roles(UserRole.SUPERADMIN, UserRole.ADMIN, UserRole.USER)
  @Post('/published')
  createPublishedEdition(
    @Body() publishedEdition: any,
    @GetCurrentUser() user: any,
  ) {
    return this.EditionService.createPublishedEdition(
      publishedEdition,
      user.sub,
    );
  }

  /************************************UPDATE REQUESTS*************************************************/

  @Roles(UserRole.USER, UserRole.SUPERADMIN, UserRole.ADMIN)
  @Put('/:id')
  @UseInterceptors(
    FileInterceptor('pages', {
      storage: diskStorage({
        destination: function (req, file, cb) {
          cb(null, `.${process.env.E_PAPER_PDF_HOME}`);
        },
        filename: (req, file, cb) => {
          cb(null, `${file.originalname}`);
        },
      }),
    }),
  )
  updateEdition(
    @Param('id') id: string,
    @Body() editionDto: updateEditionDto,
    @GetCurrentUser() user: any,
  ) {
    return this.EditionService.updateEdition(id, editionDto, user.sub);
  }

  @Roles(UserRole.USER, UserRole.SUPERADMIN, UserRole.ADMIN)
  @Put('/published/:id')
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
    return this.EditionService.updatePublishedEdition(
      id,
      publishedEdition,
      user.sub,
    );
  }

  /************************************DELETE REQUESTS*************************************************/

  @Roles( UserRole.SUPERADMIN, UserRole.ADMIN)
  @Delete('/:id')
  deleteEdition(@Param('id') id: string, @GetCurrentUser() user: any) {
    this.EditionService.deleteEdition(id, user.sub);
  }

  @Roles(UserRole.SUPERADMIN, UserRole.ADMIN)
  @Delete('/published/:id')
  deletePublishedEdition(@Param('id') id: string, @GetCurrentUser() user: any) {
    this.EditionService.deletePublishedEdition(id, user.sub);
  }

  /************************************TEST REQUESTS*************************************************/

  /**
   * upload a zip file.
   * The idea is we will recieve chunks from the frontend to the api uploadChunks
   * after all the chunks are recieved
   * we merge them in the api UploadComplete and also post the publishedEdition remaining data.
   *
   */
  @Roles(UserRole.USER, UserRole.SUPERADMIN, UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @Post('uploadChunks')
  async uploadChunks(@Req() req: Request, @Query() query: any) {
    return await this.EditionService.uploadChunks(query, req);
  }

  @Roles(UserRole.USER, UserRole.SUPERADMIN, UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @Post('/uploadComplete')
  UploadComplete(@Query() query: any) {
    const { totalChunks, uuid } = query;
    return this.EditionService.uploadComplete(totalChunks, uuid);
  }
}
