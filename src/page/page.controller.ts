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
import { GetCurrentUser } from 'src/auth/common/decorators';
import {ensureDirectoryPath} from 'src/utils/fileProcessing'
import * as fs from 'fs';


@Controller('page')
export class PageController {
  constructor(private readonly PageService: PageService) {}

  @Get()
  getPages(@Query() query: any) {
    return this.PageService.getPages(query);
  }

  @Get('/:id')
  getPageById(@Param('id') id: string) {
    return this.PageService.getPageById(id);
  }

  @Post()
  @UseInterceptors(
    FileInterceptor('pdfFile', {
      storage: diskStorage({
        destination: function (req, file, cb) {
          cb(null, `.${process.env.E_PAPER_PDF_HOME}`);
        },

        filename: (req, file, cb) => {
          // console.log(req.body)
          // const fileName = `${uuidv4()}/${req.body}`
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
        //   .addMaxSizeValidator({
        //     maxSize: 1000
        //   })
        //   .addValidator(
        //     new MaxFileSizeValidator({
        //       maxSize: 1000
        //     }),
        //   )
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
