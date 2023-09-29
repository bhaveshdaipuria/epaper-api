import { Controller, Get } from '@nestjs/common';
import { SchedulerService } from './pdf-to-image.service';
import { Public } from 'src/auth/common/decorators';

@Controller('pdf-to-image')
export class SchedulerController {
    constructor(
        private readonly schedulerService : SchedulerService
    ){}

    @Public()
    @Get()
    convertPdfToImage(){
        this.schedulerService.processPdfsToImages()
    }

    @Public()
    @Get('/retry')
    RetryPdfToImage(pageId){
        this.schedulerService.retryProcessing(pageId)
    }
}
