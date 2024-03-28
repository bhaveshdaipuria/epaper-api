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
  HttpStatus,
  Query,
  Delete,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { PageService } from './page.service';
import { createClipDto, createPageDto, cropClipDto } from './page.dto';
import { diskStorage } from 'multer';
import { Request } from 'express';
import { GetCurrentUser, Public } from 'src/auth/common/decorators';
import { ensureDirectoryPath } from 'src/utils/fileProcessing';

import { v4 as uuidv4 } from 'uuid';
import { ClipType } from 'src/page/clip.schema';
import { Roles } from 'src/auth/common/decorators/roles.decorator';

@Controller('page')
export class PageController {
  constructor(private readonly PageService: PageService) {}

  @Public()
  @Get()
  getPages(@Query() query: any) {
    return this.PageService.getPages(query);
  }

  @Get('/user')
  getPagesByUserPermissions(@Query() query: any, @GetCurrentUser() user: any) {
    return this.PageService.getPagesByUserPermissions(query, user);
  }

  @Public()
  @Get('clips')
  getClips(@Query() query: any) {
    return this.PageService.getClips(query);
  }

  @Public()
  @Get('/clips/:pageId')
  getClipsByPageId(@Param() params: { pageId: string }) {
    const { pageId } = params;
    return this.PageService.getClipsByPageId(pageId);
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

  @Roles()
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
    return 'success';
  }

  @Roles()
  @Delete('clip/:clipId')
  deleteClipById(@Param() params: { clipId: string }) {
    const { clipId } = params;

    return this.PageService.deleteClipById(clipId);
  }

  @Roles()
  @Delete('/:id')
  deletePageById(@Param() params: { pageId: string }) {
    const { pageId } = params;

    return this.PageService.deletePageById(pageId);
  }
  /**
   * Make two separate APIs
   * 1. POST API create clip , send path of the clip & clip ID to load it on the frontend
   * 2. PUT API Add augmentation to the clip, multiple augmentation can be selected
   */

  @Public()
  @Post('crop')
  async cropClip(@Body() clip: cropClipDto) {
    try {
      const result = await this.PageService.cropClip(clip);
      return { data: result.data, message: result.message, status: 201 };
    } catch (error) {
      return { data: null, message: error.message, status: error.status };
    }
  }

  @Post('clip')
  @UseInterceptors(
    FilesInterceptor('files', 10, {
      storage: diskStorage({
        destination: (req, file, cb) => {
          const folderPath = req.body.folderPath;
          if (folderPath) {
            const destination =
              process.env.SSH_SERVER_CLIP_PATH + folderPath + 'gallery';
            ensureDirectoryPath(destination);
            cb(null, destination);
          } else {
            cb(new Error('No folderPath provided'), null);
          }
        },
        filename: (req, file, cb) => {
          cb(null, uuidv4() + '.jpg');
        },
      }),
    }),
  )
  async uploadClips(
    @UploadedFiles() files: Express.Multer.File[],
    @Body() clip: createClipDto,
    @GetCurrentUser() user: any,
  ) {
    let filePaths;
    if (clip.type == ClipType.MARKEDCLIP && files && files.length > 0) {
      const folderPath = clip.folderPath;
      filePaths = files.map((file) => folderPath + 'gallery/' + file.filename);
      return this.PageService.createClip(clip, user.sub, filePaths);
    }
    return this.PageService.createClip(clip, user.sub, filePaths);
  }
}
