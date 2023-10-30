import { Controller, Get, Put, Post, Body  } from '@nestjs/common';
import { SchedulerService } from './file-processing.service';
import { Public } from 'src/auth/common/decorators';
import { cropImageDto } from './file-processing.dto';
import { Roles } from 'src/auth/common/decorators/roles.decorator';

@Controller('pdf-to-image')
export class SchedulerController {
    constructor(
        private readonly schedulerService : SchedulerService
    ){}

    convertPdfToImage(){
        this.schedulerService.processPdfsToImages()
    }

    @Put('retry')
    RetryPdfToImage(pageId){
        return this.schedulerService.retryProcessing(pageId)
    }

    @Post('crop')
    cropImage(@Body() cropImageDto: cropImageDto){
        return this.schedulerService.cropImage(cropImageDto)
    }
    
}
