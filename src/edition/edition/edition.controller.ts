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
import { GetCurrentUser, Public } from 'src/auth/common/decorators';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { PageService } from 'src/page/page.service';
import { Request, query } from 'express';
import { Roles } from 'src/auth/common/decorators/roles.decorator';

@Controller('editions')
export class EditionController {
  constructor(
    private readonly EditionService: EditionService
    ) {}
  /************************************GET REQUESTS*************************************************/
  @Public()
  @Get()
  getEditions(@Query() query: any) {
    return this.EditionService.getEditions(query);
  }

  @Get('user')
  getEditionsByUserPermission(@Query() query: any, @GetCurrentUser() user : any) {
    return this.EditionService.getEditionsByUserPermission(query,user);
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
  @Get('/:id')
  getEditionById(@Param('id') id: string) {
    return this.EditionService.getEditionById(id);
  }

  /************************************POST REQUESTS*************************************************/

  @Roles()
  @Post()
  createEdition(
    @GetCurrentUser() user: any,
    @Body() EditionDto: createEditionDto,
  ) {
    return this.EditionService.createEdition(EditionDto, user.sub);
  }


  /************************************UPDATE REQUESTS*************************************************/

  @Roles()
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

  /************************************DELETE REQUESTS*************************************************/

  @Roles()
  @Delete('/:id')
  deleteEdition(@Param('id') id: string, @GetCurrentUser() user: any) {
    this.EditionService.deleteEdition(id, user.sub);
  }

}
