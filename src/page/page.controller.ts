import {
  Controller,
  UseInterceptors,
  UploadedFile,
  UploadedFiles,
  Get,
  Post,
  Body,
  Param,
  Req,
  ParseFilePipeBuilder,
  MaxFileSizeValidator,
  HttpStatus,
  HttpException,
  Query,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { PageService } from './page.service';
import { createClipDto, createPageDto } from './page.dto';
import { diskStorage } from 'multer';
import { Request } from 'express';
import { GetCurrentUser } from 'src/auth/common/decorators';
import {ensureDirectoryPath, generateFileNameWithTimestamp} from 'src/utils/fileProcessing'
import * as fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';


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
    const dateObj = new Date(body.publishedDate);
    // body.pdfFile = newFilePath;
    // return this.PageService.createPage(body)
    return 'success';
  }

  
  @Post('clip')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: function (req, file, cb) {
          const dest = process.env.SSH_SERVER_CLIP_PATH+req.body.folderPath;
          ensureDirectoryPath(dest)
          cb(null,dest );
        },
        filename: (req, file, cb) => {
          cb(null, generateFileNameWithTimestamp('clip')+'.jpg');
        },
      }),
    }),
  )
  async uploadClip(
    @UploadedFile() file: Express.Multer.File | null,
    @Body() body: any,
    @Param('id') id: string,
    @GetCurrentUser() user: any,
  ) {
    if (file) {
      // Handle the uploaded file
      const filePath = process.env.SSH_SERVER_CLIP_PATH+body.folderPath;
      return `File ${file.originalname} uploaded successfully!`;
    } else {
      // No file was uploaded
      return 'No file uploaded.';
    }
  }
 /**
  * Make two separate APIs 
  * 1. POST API create clip , send path of the clip & clip ID to load it on the frontend
  * 2. PUT API Add augmentation to the clip, multiple augmentation can be selected
  */
    @Post('clips')
    @UseInterceptors(
      FilesInterceptor('files', 10, {
        storage: diskStorage({
          destination: (req, file, cb) => {
            const folderPath = req.body.folderPath;
            if (folderPath) {
              const destination = process.env.SSH_SERVER_CLIP_PATH+folderPath+'gallery';
              ensureDirectoryPath(destination)
              cb(null, destination);
            } else {
              cb(new Error('No folderPath provided'), null);
            }
          },
          filename: (req, file, cb) => {
            cb(null, uuidv4()+'.jpg');
          },
        }),
      }),
    )
    async uploadClips(
      @UploadedFiles() files: Express.Multer.File[],
      @Body() createClipDto: createClipDto,
      @GetCurrentUser() user : any
    ) {
      const userId = user.sub
      let filePaths;
      if (createClipDto.contentType ==='image_gallery') {
        // Handle the uploaded files
        if(files && files.length > 0){
          const folderPath = createClipDto.folderPath;
          const filePaths = files.map((file) => folderPath+'gallery/'+file.filename);
          return this.PageService.createClip(createClipDto, userId, filePaths)
        }
        else{
          throw new HttpException('No files uploaded', HttpStatus.BAD_REQUEST);
        }
      }
    
      return this.PageService.createClip(createClipDto, userId, filePaths)


    }
  


}
