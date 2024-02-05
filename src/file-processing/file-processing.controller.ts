import { Controller, Get, Put, Post, Body, NotFoundException, BadRequestException  } from '@nestjs/common';
import { SchedulerService } from './file-processing.service';
import { Public } from 'src/auth/common/decorators';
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
    async RetryPdfToImage(@Body() body){
        if(!body.pageId) throw new BadRequestException('PageId is required');
        await this.schedulerService.retryProcessing(body.pageId)
        return {status : 200, message :'Page added to the processing queue successfully'}
    }


    
}
