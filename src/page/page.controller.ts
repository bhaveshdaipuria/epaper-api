import {
  Controller,
  UseInterceptors,
  UploadedFile,
  Get,
  Post,
  Body,
  Param,
  Req,
  ParseFilePipeBuilder,
  MaxFileSizeValidator,
  HttpStatus,
  Query,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { PageService } from './page.service';
import { createPageDto } from './page.dto';
import { diskStorage } from 'multer';
import { Request } from 'express';
import { GetCurrentUser, Public } from 'src/auth/common/decorators';
import { ensureDirectoryPath } from 'src/utils/fileProcessing';
import * as fs from 'fs';
import { Roles } from 'src/auth/common/decorators/roles.decorator';
import { UserRole } from 'src/schemas/user.schema';

@Controller('page')
export class PageController {
  constructor(private readonly PageService: PageService) {}

  @Public()
  @Get()
  getPages(@Query() query: any) {
    return this.PageService.getPages(query);
  }

  @Public()
  @Get('/slug/:slug/:pageNumber')
  getPagesBySlug(@Query() query, @Param() params: any) {
    const { slug, pageNumber } = params;
    const { date } = query;

    return this.PageService.getPagesBySlug(date, slug, pageNumber);
  }

  @Public()
  @Get('/:id')
  getPageById(@Param('id') id: string) {
    return this.PageService.getPageById(id);
  }

  @Public()
  @Get('/download/:id')
  downloadPage(@Param('id') id: string, @GetCurrentUser() user: any) {
    return this.PageService.downloadPage(id, user.sub);
  }

  @Roles(UserRole.USER, UserRole.SUPERADMIN, UserRole.ADMIN)
  @Post()
  @UseInterceptors(
    FileInterceptor('pdfFile', {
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
  createPage(
    @UploadedFile(
      new ParseFilePipeBuilder()
        .addFileTypeValidator({
          fileType: /(zip|pdf)$/,
        })

        .build({
          errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY,
        }),
    )
    file: Express.Multer.File,
    @Body() body: createPageDto,
    @Req() req: Request,
  ) {
    // return 'success';
    const dateObj = new Date(body.publishedDate);

    // body.pdfFile = newFilePath;

    // return this.PageService.createPage(body)

    return 'success';
  }
}
